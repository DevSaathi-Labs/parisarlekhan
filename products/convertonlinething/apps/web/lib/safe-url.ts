const ALLOWED_MEDIA_PROTOCOLS = new Set(["blob:", "http:", "https:"]);

/**
 * Validates and normalizes a media preview or download URL before passing it
 * to DOM sinks (`<img src>`, `<audio src>`, `<video src>`, `audio.src`).
 * Only `blob:`, `http:`, and `https:` URLs are permitted.
 */
export function sanitizeMediaUrl(rawUrl: string | null | undefined): string | undefined {
  if (!rawUrl || typeof rawUrl !== "string") return undefined;
  const trimmed = rawUrl.trim();
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed, typeof window !== "undefined" ? window.location.origin : "http://localhost");
    if (!ALLOWED_MEDIA_PROTOCOLS.has(parsed.protocol)) {
      return undefined;
    }
    return parsed.href;
  } catch {
    return undefined;
  }
}
