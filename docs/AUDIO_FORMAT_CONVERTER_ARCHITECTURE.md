# Audio Format Converter Architecture (`convertonlinething`)

All 11 individual audio converters share one conversion engine and one reusable UI workbench:

```text
packages/shared/src/constants/audio-format-registry.ts
  └─ AUDIO_FORMAT_PROFILES (11 profiles: container, codec, kind, candidates, metadata, limits)
  └─ isNoOpAudioConversion() (codec-aware, distinguishes M4A/AAC vs M4A/ALAC and OGG/Vorbis vs OGG/Opus)
  └─ getCompatibleTargetFormats(direction, focusFormat, enabledFormats)

packages/media-engine/src/audio/conversion-service.ts
  └─ detectAudioFormatCapabilities() (dynamic FFmpeg encoder/muxer probing)
  └─ resolveAudioFormatConversionPlan() (FFprobe inspection + no-op detection + warnings)
  └─ audioConversionService.convert() (reuses convertAudio() + validateAudioOutput())

apps/web/components/converter/AudioFormatConverterWorkbench.tsx
  └─ Single reusable two-direction component ("Convert to <Format>" / "Convert from <Format>")
  └─ Driven strictly by AUDIO_FORMAT_PROFILES and GET /v1/capabilities
```

## Two Conversion Directions
- **Mode A (`to-format`):** Accepts any verified supported audio file and outputs the page's target format (rejects no-op same-codec conversions).
- **Mode B (`from-format`):** Accepts the page's source format and lets the user pick any other capability-verified output format.

## Quality & Metadata Policy
- Lossy outputs expose bitrate, sample rate, and channel options only where the encoder supports them.
- Lossless/PCM outputs warn that converting from a lossy source cannot restore lost detail.
- Source stereo channels and sample rates are preserved by default unless explicitly overridden.
- All outputs pass `validateAudioOutput()` (non-empty check + FFprobe stream check + FFmpeg null decode) before becoming downloadable.
