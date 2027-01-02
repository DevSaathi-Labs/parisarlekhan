FROM node:22.12-alpine3.20 AS base

COPY --from=mwader/static-ffmpeg:7.1 /ffmpeg /usr/local/bin/ffmpeg
COPY --from=mwader/static-ffmpeg:7.1 /ffprobe /usr/local/bin/ffprobe

RUN apk add --no-cache \
  imagemagick \
  imagemagick-heic \
  imagemagick-jpeg \
  imagemagick-webp \
  imagemagick-tiff \
  fontconfig \
  ttf-dejavu \
  wget \
  && fc-cache -f \
  && npm install -g pnpm@9.15.0 \
  && mkdir -p /tmp/convertonlinething/jobs \
  && chown -R node:node /tmp/convertonlinething

COPY apps/processor/imagemagick-policy.xml /etc/ImageMagick-7/policy.xml

WORKDIR /app

COPY --chown=node:node pnpm-workspace.yaml package.json tsconfig.base.json ./
COPY --chown=node:node packages/shared ./packages/shared
COPY --chown=node:node packages/media-engine ./packages/media-engine
COPY --chown=node:node apps/processor ./apps/processor

RUN pnpm install --filter @convertonlinething/processor... && chown -R node:node /app

USER node

ENV NODE_ENV=production
ENV PROCESSOR_PORT=4000
ENV TEMP_DIR=/tmp/convertonlinething

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4000/v1/health || exit 1

CMD ["pnpm", "--filter", "@convertonlinething/processor", "exec", "tsx", "src/server.ts"]
