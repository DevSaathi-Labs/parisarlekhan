# Local Image Segmentation — Model Evaluation & Architecture

This document governs foreground/background segmentation for **`Change background`** (`/tools/change-background`) and future **`Remove background`** workflows in `convertonlinething`.

> **Policy:** No uploaded user photos are sent to a paid or unapproved third-party remote inference API. Segmentation must run locally inside the processor service behind a replaceable `SegmentationProvider` interface. No placeholder masks or CSS-only fakes are permitted.

## 1. Candidate Open-Source Models & Licensing

| Model / Runtime | Source | License | Commercial SaaS Use | Approx. Weight Size | Strengths & Caveats |
| --- | --- | --- | --- | --- | --- |
| **U²-Net / U²-Netp** | `xuebinqin/U-2-Net` (ONNX export) | **Apache 2.0** | **Allowed** (with notice & license copy) | `u2net.onnx` (~176 MB) / `u2netp.onnx` (~4.7 MB) | General-purpose salient object segmentation. Good on clear subjects and products; `u2netp` trades fine edge detail for speed/memory. Struggles with fine hair, fur, glass, and low-contrast edges. |
| **MODNet** | `ZHKKKe/MODNet` (ONNX export) | **Apache 2.0** | **Allowed** (with notice & license copy) | ~25 MB | Specialized for **human / portrait** matting; weaker on non-human objects/products. Requires RGB input normalization. |
| **@imgly/background-removal-node** | IMG.LY | **AGPL-3.0** | **Restricted** (copyleft triggers source disclosure for network SaaS unless a commercial license is purchased from IMG.LY) | Bundles ONNX models | Easy Node integration, but AGPL-3.0 is incompatible with closed-source hosted SaaS without a commercial agreement. |
| **BRIA RMBG-1.4** | BRIA AI | **BRIA Non-Commercial** | **Not allowed** without a paid commercial license | ~176 MB | Strong quality, but prohibited for commercial/revenue-generating use without licensing from BRIA AI. |

### Recommended Production Choice
**`U²-Net` (`u2net.onnx`, Apache 2.0)** or **`u2netp.onnx` (Apache 2.0)** running locally via `onnxruntime-node` behind `SegmentationProvider`. Keep the Apache 2.0 license text and Xuebin Qin attribution in the deployed processor image.

## 2. Current Implementation Status & Blocker
- **Provider interface:** Implemented in `packages/media-engine/src/segmentation/provider.ts` (`SegmentationProvider`, `SegmentationMaskResult`, `getConfiguredSegmentationProvider`).
- **Compositing & mask refinement:** Implemented in `packages/media-engine/src/workflows/change-background.ts` using ImageMagick (alpha mask copy, bounded Gaussian feathering, background colour/image/transparent compositing, orientation normalization, ICC preservation, atomic output validation).
- **Current blocker:** Neither `onnxruntime-node` nor verified local ONNX model weights (`u2net.onnx` / `u2netp.onnx`) are installed in `apps/processor/package.json` or `apps/processor/Dockerfile` yet, and local shell execution is pending workspace directory alignment.
- **Runtime behaviour when unconfigured:** `changeBackground()` throws an explicit, safe error explaining that no local segmentation model is installed. It **never** falls back to a hard-coded mask, colour filter, or unchanged image.
- **Catalogue status:** `image-change-background` remains **`under-development`** until a real local provider is installed, model weights are verified on disk, and integration tests pass offline.

## 3. Known Quality Limitations
Even once `U²-Net` / `MODNet` is installed, users must be informed that:
- Complex **hair, fur, feathers**, and **semi-transparent objects** (glass, smoke, veils) can produce halos or missing edges without manual refinement.
- **Low-contrast** scenes (subject colour similar to background) and **motion blur** reduce mask accuracy.
- Fine manual brush refinement is not part of this initial release.

## 4. Provider Wiring Guide (When Installing Locally)
1. Install `onnxruntime-node` in `packages/media-engine` (or `apps/processor`).
2. Bundle or mount the verified Apache 2.0 ONNX weights (`u2net.onnx` or `u2netp.onnx`) inside the processor container with a checksum check and no runtime network downloads.
3. Implement `SegmentationProvider` (`id`, `isAvailable()`, `segmentForeground(inputPath, maskOutputPath, signal)`) and register it via `registerSegmentationProvider()`.
4. Run `pnpm test:unit && pnpm test:integration` offline using synthetic fixtures (simple background, low contrast, hair-like geometry, alpha input) before promoting `image-change-background` to `available`.
