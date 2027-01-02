"""
Lightweight local foreground segmentation sidecar for convertonlinething.

Uses Apache-2.0 U^2-Netp (u2netp.onnx, ~4.7 MB) via ONNX Runtime on CPU.
No images leave the operator's infrastructure and no paid external APIs are used.
"""

from __future__ import annotations

import io
import os
from typing import Optional

import numpy as np
import onnxruntime as ort
from fastapi import FastAPI, File, Header, HTTPException, UploadFile
from fastapi.responses import Response
from PIL import Image

MODEL_PATH = os.environ.get("U2NETP_MODEL_PATH", "/app/models/u2netp.onnx")
MODEL_ID = "u2netp-onnx"
MODEL_LICENSE = "Apache-2.0"
INPUT_SIZE = 320
MAX_UPLOAD_BYTES = int(os.environ.get("MAX_UPLOAD_BYTES", str(20 * 1024 * 1024)))
API_TOKEN = os.environ.get("SEGMENTATION_SERVICE_TOKEN", "").strip()

app = FastAPI(title="convertonlinething-segmentation", version="0.1.0")

_session: Optional[ort.InferenceSession] = None
_input_name: Optional[str] = None


def get_session() -> tuple[ort.InferenceSession, str]:
    global _session, _input_name
    if _session is None:
        if not os.path.isfile(MODEL_PATH):
            raise RuntimeError(f"Model file not found at {MODEL_PATH}")
        _session = ort.InferenceSession(MODEL_PATH, providers=["CPUExecutionProvider"])
        _input_name = _session.get_inputs()[0].name
    return _session, _input_name  # type: ignore[return-value]


def preprocess(image: Image.Image) -> np.ndarray:
    rgb = image.convert("RGB").resize((INPUT_SIZE, INPUT_SIZE), Image.Resampling.BILINEAR)
    arr = np.asarray(rgb, dtype=np.float32) / 255.0
    mean = np.array([0.485, 0.456, 0.406], dtype=np.float32)
    std = np.array([0.229, 0.224, 0.225], dtype=np.float32)
    norm = (arr - mean) / std
    chw = np.transpose(norm, (2, 0, 1))
    return np.expand_dims(chw, axis=0)


def postprocess(pred: np.ndarray, orig_size: tuple[int, int]) -> bytes:
    mask = np.squeeze(pred)
    min_val = float(mask.min())
    max_val = float(mask.max())
    if max_val - min_val > 1e-6:
        mask = (mask - min_val) / (max_val - min_val)
    else:
        mask = np.zeros_like(mask, dtype=np.float32)
    uint8_mask = np.clip(mask * 255.0, 0, 255).astype(np.uint8)
    mask_img = Image.fromarray(uint8_mask, mode="L").resize(orig_size, Image.Resampling.BILINEAR)
    out = io.BytesIO()
    mask_img.save(out, format="PNG")
    return out.getvalue()


@app.get("/health")
def health() -> dict:
    model_ok = os.path.isfile(MODEL_PATH)
    return {
        "status": "ok" if model_ok else "degraded",
        "modelId": MODEL_ID,
        "license": MODEL_LICENSE,
        "modelAvailable": model_ok,
    }


@app.post("/v1/segment")
async def segment(
    image: UploadFile = File(...),
    authorization: Optional[str] = Header(default=None),
) -> Response:
    if API_TOKEN:
        expected = f"Bearer {API_TOKEN}"
        if authorization != expected:
            raise HTTPException(status_code=401, detail="Unauthorized.")

    raw = await image.read(MAX_UPLOAD_BYTES + 1)
    if len(raw) == 0:
        raise HTTPException(status_code=400, detail="Empty image upload.")
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds maximum allowed size.")

    try:
        pil_img = Image.open(io.BytesIO(raw))
        orig_size = pil_img.size
        tensor = preprocess(pil_img)
    except Exception:
        raise HTTPException(status_code=400, detail="Could not decode uploaded image.")

    try:
        session, input_name = get_session()
        outputs = session.run(None, {input_name: tensor})
        png_bytes = postprocess(outputs[0], orig_size)
    except Exception:
        raise HTTPException(status_code=500, detail="Segmentation inference failed.")

    return Response(
        content=png_bytes,
        media_type="image/png",
        headers={
            "X-Model-Id": MODEL_ID,
            "X-Model-License": MODEL_LICENSE,
        },
    )
