# API Reference — `@convertonlinething/processor`

Base URL: `NEXT_PUBLIC_PROCESSOR_URL` (default `http://localhost:4000`).  
No local filesystem paths or raw FFmpeg command lines are ever returned.

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/v1/health` | Dependency check (`ffmpeg`, `ffprobe`, `magick`, `tempWritable`) + queue counts (`200` ok / `503` degraded). |
| `GET` | `/v1/capabilities` | Live FFmpeg encoder & muxer capability matrix for `video-to-audio`, `audio-converter`, and `video-converter`. |
| `POST` | `/v1/inspect` | Streaming single-file inspection (`audio`, `image`, or `video` field). |
| `POST` | `/v1/jobs` | Create `add-image-to-mp3` job (`audio` + `image` + JSON `options`). Returns `downloadToken`. |
| `POST` | `/v1/jobs/video-to-audio` | Create `video-to-audio` job (`video` + JSON `options`). Returns `downloadToken`. |
| `POST` | `/v1/jobs/convert-audio` | Create `audio-converter` job (`audio` + JSON `options`). Returns `downloadToken`. |
| `POST` | `/v1/jobs/convert-video` | Create `video-converter` job (`video` + JSON `options`). Returns `downloadToken`. |
| `GET` | `/v1/jobs/:jobId` | Poll job status, progress snapshot, warnings, output metadata (never leaks `downloadToken`). |
| `GET` | `/v1/jobs/:jobId/events` | SSE stream of real upload/FFmpeg progress updates. |
| `GET` | `/v1/jobs/:jobId/download?token=...` | Constant-time token-verified file stream with sanitized `Content-Disposition`. |
| `DELETE` | `/v1/jobs/:jobId?token=...` | Constant-time token-verified cancellation and temp/output directory deletion. |
