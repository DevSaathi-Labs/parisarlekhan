# convertonlinething — Known Limitations

**Date:** 2027-01-02

1. **Single-instance in-memory job queue:** `JobManager` keeps job records in memory (`new Map()`). Restarting the Render container clears active/completed jobs and invalidates existing download tokens. Horizontal scaling requires Redis/shared storage.
2. **Render free tier cold starts:** The processor at `https://parisarlekhan.onrender.com` spins down after 15 minutes of inactivity; the first request after idle takes ~30–60 seconds.
3. **No AMR encoding in Alpine FFmpeg:** Live `/v1/capabilities` reports `libopencore_amrnb: false`. AMR output is disabled until a build with `libopencore-amr` is used.
4. **No ML background segmentation deployed:** Live `/v1/health` reports `segmentation.available: false`. `remove-background` and `change-background` remain Coming soon.
5. **Server-side processing:** Unlike ParisarLekhan's browser-local PDF tools and VidCompressor, `convertonlinething` processes media on the Render backend container. Temporary files are stored under `/tmp/convertonlinething/jobs/` and swept after TTL (`3600s` default).
6. **Live integration test execution:** `tests/integration` requires native `ffmpeg`/`ffprobe`/`magick` binaries and must be run inside the Docker container or a host with those binaries installed.
