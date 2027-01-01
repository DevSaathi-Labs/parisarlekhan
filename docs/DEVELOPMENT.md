# Development Guide — `convertonlinething`

## Prerequisites
- Node.js >= 20, pnpm >= 9
- FFmpeg & FFprobe
- ImageMagick 7 (`magick`)

### Installing native binaries
- **Windows:** `winget install Gyan.FFmpeg` and `winget install ImageMagick.Q16-HDRI`
- **macOS:** `brew install ffmpeg imagemagick`
- **Linux:** `sudo apt install ffmpeg imagemagick` (or use Docker Compose)

## Commands
```bash
cp .env.example .env
pnpm install

# Processor (local or Docker)
pnpm dev:processor
# docker compose -f infra/docker-compose.yml up --build processor

# Frontend
pnpm dev:web

# Verification
pnpm typecheck
pnpm build
pnpm test:unit
pnpm test:integration
pnpm test:e2e
```

## Deploying the web app to Vercel
- Set the Vercel project's **Root Directory** to `apps/web` so Vercel detects the Next.js dependency declared by the web app.
- Keep the framework setting on **Next.js** (or let Vercel detect it) and use the default build command, `pnpm build`.
- Set `NEXT_PUBLIC_PROCESSOR_URL` to the public URL of the separately deployed processor service.
