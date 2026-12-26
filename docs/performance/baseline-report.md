# ParisarLekhan — Performance Baseline Report

**Branch:** `feat/parisarlekhan-performance-architecture` (branched from `220d1cb`)  
**Repository:** `DevSaathi-Labs/parisarlekhan`  
**Output Mode:** Next.js `16.5.1` (`output: 'export'`, Webpack bundler)

## Test Environment

| Property | Value |
|---|---|
| OS | Windows `10.0.26300` (`win32`, `x64`) |
| CPU | `11th Gen Intel(R) Core(TM) i5-11260H @ 2.60GHz` (12 logical CPUs) |
| RAM | `15.7 GB` total (`1.1 GB` free at baseline measurement) |
| Runtime | Node.js `v22.19.0`, npm `10.9.3` |

## A. Development & Compilation Baseline

Measured sequentially in a single session:

| Command | Duration | Result |
|---|---:|---|
| `npm run typecheck` (`tsc --noEmit`) | `3.12 s` | Passed (`0` errors) |
| `npm run lint` (`eslint .`) | `26.42 s` | Passed (`0` errors, `7` warnings) |
| `npm test` (`vitest run`) | `12.51 s` | Passed (`59` files, `429` tests) |
| `npm run build` (`validate-env` + `next build --webpack` + `generate-sw`) | `26.49 s` | Passed (`51/51` static pages) |
| — Webpack compile phase | `5.7 s` | — |
| — Build TypeScript check | `1.83 s` | — |
| — Static page generation (`51` pages) | `2.4 s` | — |

### Limitations (Not Measured)
- Clean `npm ci` install time and HMR latency were not re-measured in this offline sandbox session.
- Field Core Web Vitals (CrUX / real-user INP/LCP) are unavailable locally; all runtime metrics below are local synthetic Playwright measurements against `out/`.

## B. Route Bundle Baseline (`out/`)

Measured directly from static HTML `<script>` / `<link rel="stylesheet">` references and gzip level-6 (`zlib.gzipSync`):

| Route | HTML (gz) | JS Files | JS Raw | JS Gzip | CSS Raw | CSS Gzip |
|---|---:|---:|---:|---:|---:|---:|
| `/` | `17.8 KB` | `11` | `614.1 KB` | `192.5 KB` | `112.8 KB` | `19.9 KB` |
| `/tools` | `15.5 KB` | `13` | `636.4 KB` | `200.6 KB` | `112.8 KB` | `19.9 KB` |
| `/smart-assignment` | `15.1 KB` | `18` | `1194.1 KB` | `419.9 KB` | `112.8 KB` | `19.9 KB` |
| `/tools/merge-pdf` | `18.6 KB` | `16` | `641.8 KB` | `204.7 KB` | `193.4 KB` | `33.3 KB` |
| `/tools/split-pdf` | `18.4 KB` | `17` | `664.6 KB` | `213.6 KB` | `193.4 KB` | `33.3 KB` |
| `/tools/compress-pdf` | `18.5 KB` | `20` | `1116.9 KB` | `402.1 KB` | `192.1 KB` | `32.8 KB` |
| `/tools/pdf-to-jpg` | `18.3 KB` | `17` | `662.4 KB` | `212.8 KB` | `196.6 KB` | `34.0 KB` |
| `/tools/pdf-to-word` | `18.7 KB` | `17` | `686.0 KB` | `217.5 KB` | `195.1 KB` | `33.6 KB` |
| `/tools/edit-pdf` | `18.3 KB` | `20` | `1128.0 KB` | `404.3 KB` | `193.4 KB` | `33.3 KB` |
| `/tools/html-to-pdf` | `19.0 KB` | `17` | `679.2 KB` | `219.2 KB` | `193.4 KB` | `33.3 KB` |
| `/tools/scan-to-pdf` | `18.7 KB` | `16` | `648.0 KB` | `206.6 KB` | `193.4 KB` | `33.3 KB` |
| `/offers` | `14.3 KB` | `17` | `938.6 KB` | `281.5 KB` | `192.1 KB` | `32.8 KB` |
| `/offers/all` | `14.0 KB` | `17` | `938.4 KB` | `281.4 KB` | `192.1 KB` | `32.8 KB` |
| `/offers/category` | `14.1 KB` | `17` | `938.4 KB` | `281.4 KB` | `192.1 KB` | `32.8 KB` |
| `/vidcompressor` | `14.5 KB` | `14` | `644.7 KB` | `203.7 KB` | `126.9 KB` | `22.8 KB` |
| `/vidcompressor/privacy` | `13.7 KB` | `13` | `615.4 KB` | `194.2 KB` | `126.9 KB` | `22.8 KB` |

### Largest Baseline JS Chunks

- `4100.166ecc9614c127cb.js`: `610.2 KB` raw / `159.4 KB` gz (`mediabunny` — lazy VidCompressor engine)
- `3649-4a2d48271938011b.js`: `390.0 KB` raw / `169.6 KB` gz (`pdf-lib` — **leaked eagerly** into `/smart-assignment`, `/tools/compress-pdf`, `/tools/edit-pdf`)
- `9b0008ae.c8dcbbd637a48f65.js`: `322.7 KB` raw / `93.9 KB` gz (`pdfjs-dist` — lazy chunk)
- `3794-42c3b539b0413206.js`: `239.8 KB` raw / `66.4 KB` gz (shared runtime chunk)
- `framework-0203c421f2bfabf7.js`: `213.8 KB` raw / `67.3 KB` gz (React framework)
- `4bd1b696-592e908d1f592e43.js`: `199.9 KB` raw / `62.8 KB` gz (Next/framework chunk)
- `6765-6cbca28e35669680.js`: `157.7 KB` raw / `43.8 KB` gz (`@supabase/supabase-js` — `/offers*` routes)
- `main-6f54d4cf228ed876.js`: `129.8 KB` raw / `38.8 KB` gz
- `polyfills-42372ed130431b0a.js`: `110.0 KB` raw / `38.7 KB` gz
