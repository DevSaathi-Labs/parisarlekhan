# VidCompressor — Controlled Beta Testing Guide

1. **Supported Browsers & Size Limits:**
   - Desktop **Google Chrome** / **Microsoft Edge** (with Save File Picker): 8-bit SDR videos up to **1 GiB** using direct-to-disk streaming (for files `> 250 MiB`, your browser prompts where to save before compression starts).
   - Other WebCodecs browsers without Save File Picker: 8-bit SDR videos up to **250 MiB**.
2. **Use Non-Sensitive Sample Videos:** Processing happens locally in your browser (never uploaded), and beta feedback must **never** include video files, local file paths, or sensitive filenames.
3. **How to Test:**
   - Open `/vidcompressor`.
   - Select or drop a sample video (`<= 250 MiB`).
   - Confirm detected dimensions, duration, codec, and audio track status.
   - Try `Smaller File`, `Balanced`, or `Higher Quality`, click **Compress video**, and test **Cancel compression** on at least one run.
4. **Verify Downloaded Output:**
   - Play the in-page preview and the downloaded file in VLC/QuickTime/Windows Media Player.
   - Confirm orientation, visual quality, and audio/video synchronization.
5. **Known Limitations:**
   - HDR and 10-bit/12-bit clips are intentionally blocked (`UNSUPPORTED_HDR` / `UNSUPPORTED_BIT_DEPTH`).
   - Files over `250 MiB` are blocked cleanly during the beta (`FILE_TOO_LARGE_FOR_MEMORY`).
   - Small already-compressed clips may produce a slightly larger output (`Larger by ...` notice).
6. **How to Report Feedback / Bugs:**
   - Click **Send beta feedback** (`mailto:feedback.devsaathilabs@gmail.com`) and include: Device & OS, Browser & version, approximate file size & format, preset & output format, whether compression/playback/A-V sync succeeded, any error code shown, and notes.
