# ADR 0001: Technology Stack for VidCompressor

- **Status:** Accepted
- **Context:** DevSaathi Labs needs a local, zero-upload video compression tool integrated as the third product in the DevSaathi Labs Next.js/React platform.
- **Decision:** Use **TypeScript (strict mode)**, **Mediabunny (`MPL-2.0`)**, **WebCodecs API**, **Dedicated Web Workers**, and **Vitest + Playwright**. Exclude **FFmpeg.wasm** from the MVP.
- **Consequences:**
  - Zero server uploads and zero multi-megabyte WASM binary downloads (~20–31 MB+ avoided).
  - Avoids GPL/LGPL codec redistribution (`x264`/`x265`) and COOP/COEP `SharedArrayBuffer` header constraints.
  - Requires runtime `isConfigSupported()` probing because codec availability depends on the user's browser and GPU/OS.
