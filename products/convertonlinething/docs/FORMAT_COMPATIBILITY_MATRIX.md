# Audio Format Compatibility Matrix (All 11 Converters)

| Format | Extension(s) | Container | Codec | Kind | Encoder Candidates | Muxer Candidates | Browser Playable | Artwork |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| MP3 | `.mp3` | `mp3` | `mp3` | Lossy | `libmp3lame`, `mp3` | `mp3` | Yes | Yes |
| AIFF | `.aiff`, `.aif` | `aiff` | `pcm_s16be` | PCM | `pcm_s16be`, `pcm_s24be` | `aiff` | No | No |
| ALAC | `.m4a` | `mp4` | `alac` | Lossless | `alac` | `ipod`, `mp4` | No | Yes |
| AMR | `.amr` | `amr` | `amr_nb` | Lossy | `libopencore_amrnb`, `amr_nb` | `amr` | No | No |
| FLAC | `.flac` | `flac` | `flac` | Lossless | `flac` | `flac` | Yes | Yes |
| M4A | `.m4a` | `mp4` | `aac` | Lossy | `aac`, `libfdk_aac` | `ipod`, `mp4` | Yes | Yes |
| M4R | `.m4r` | `mp4` | `aac` | Lossy | `aac` | `ipod`, `mp4` | No | No |
| OGG | `.ogg`, `.oga` | `ogg` | `vorbis` | Lossy | `libvorbis`, `vorbis` | `ogg` | Yes | Yes |
| OPUS | `.opus` | `ogg` | `opus` | Lossy | `libopus` | `opus`, `ogg` | Yes | No |
| WAV | `.wav` | `wav` | `pcm_s16le` | PCM | `pcm_s16le`, `pcm_s24le`, `pcm_f32le` | `wav` | Yes | No |
| WMA | `.wma` | `asf` | `wmav2` | Lossy | `wmav2`, `wmav1` | `asf` | No | No |

> **Runtime Note:** Actual availability is gated dynamically by `detectAudioFormatCapabilities()` against the installed FFmpeg build (`GET /v1/capabilities`). Optional external encoders (`libopencore_amrnb`, `libvorbis`, `libopus`, `libmp3lame`) are only advertised when installed.
