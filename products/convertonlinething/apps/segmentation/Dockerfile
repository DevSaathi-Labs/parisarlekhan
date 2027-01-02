FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends curl \
  && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Apache-2.0 U^2-Netp weights (~4.7 MB) baked into image so runtime makes zero external calls.
RUN mkdir -p /app/models \
  && curl -fSL "https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx" -o /app/models/u2netp.onnx

COPY app.py .

ENV U2NETP_MODEL_PATH=/app/models/u2netp.onnx
ENV PORT=5000

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD curl -fsS http://127.0.0.1:${PORT}/health || exit 1

CMD ["sh", "-c", "uvicorn app:app --host 0.0.0.0 --port ${PORT}"]
