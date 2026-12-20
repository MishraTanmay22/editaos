# Billboard — Local AI Video Editing Skill

Billboard transforms ordinary talking-head footage into cinematic Instagram Reels with oversized editorial typography positioned **behind the speaker**.

All video processing, segmentation, font loading, colour extraction, palette generation, typography rendering, and compositing happen **100% locally on the user's device** (zero cloud GPUs, zero external uploads, zero paid video APIs, zero external runtime font requests).

## Current Status

- **Phase 1 (Complete & Hardened)**: Local video import, auto-skip past pure-black frame 0 previews, playback/seeking (`onSeeked` paused frame capture), MediaPipe person segmentation (main-thread GPU fast path with CPU fallback), optimized `MaskProcessor` (pooled typed-array scratch buffers + O(N) sliding-window separable blur + bilinear resize), morphology (`erode/dilate`), feathering, softness, temporal smoothing with generation-based resets, bounded queueing, and lifecycle recovery.
- **Phase 2 (Complete & Hardened)**: Hardware-accelerated **WebGL2/GLSL** compositing (straight-alpha Porter-Duff math, `texSubImage2D` texture reuse, context loss/restoration handling) + **Canvas 2D** fallback via separate presentation surface, drag-to-position, preserved source resolution, preview quality modes, and Zod-validated serializable JSON configuration.
- **Phase 3 (Complete)**:
  - **Curated Font Registry (56/56 Bundled)**: All **56** SIL OFL-1.1 font families across 6 categories are locally bundled as WOFF2 via `@fontsource/*` (`src/app/local-fonts.ts`, 96 weight stylesheets, zero external runtime font requests) with verified weight syncing and deterministic font pairing recommendations.
  - **Subject-Relative Text Sizing**: `TextSizingEngine` wired into the editor (`Auto Fit` / `Subject` modes) classifying `close-up`, `mid-shot`, `full-body`, and `no-subject` framing.
  - **Advanced Static Typography**: Solid fill, linear/radial gradient fill (with per-stop opacity), outline (filled+outline / hollow outline-only), drop shadow (with independent shadow opacity), static dimensional 3D extrusion, and multiple independent text layers with bounded cache invalidation.
  - **Colour Intelligence Engine**: Zero-dependency perceptual `OKLCH` / `OKLab` / `HSL` / `RGB` / `HEX` conversions, foreground-aware current-frame and multi-frame representative video colour extraction (`FrameColourAnalyzer`), WCAG contrast evaluation, and deterministic seeded procedural palette generator supporting **17 harmony strategies** (`10,000+` distinct valid palettes verified by unit test).
  - **Typography Presets & Property Locks**: 36 adaptable static typography presets across 10 categories with live font previews, deterministic `Generate Variations`, and property locking (`fontFamily`, `fontWeight`, `color` including gradients, `fontSize`, `position`, `rotation`, `styling`).

## Development Commands

```bash
npm install
npm run dev          # Start local development server
npm test             # Run Vitest unit tests
npm run typecheck    # Run TypeScript compiler check
npm run lint         # Run ESLint
npm run test:e2e     # Run Playwright browser tests
npm run build        # Build production Next.js bundle
```

## Dependency & Asset Licenses

- `next`, `react`, `react-dom`, `tailwindcss`, `zod`, `vitest`, `@playwright/test`: MIT
- `@mediapipe/tasks-vision` & `public/models/selfie_segmenter.tflite`: Apache-2.0
- `@fontsource/anton`, `bebas-neue`, `oswald`, `inter`, `montserrat`, `archivo-black`, `barlow-condensed`: SIL Open Font License 1.1 (OFL-1.1)

## Measured Performance (1280×720 TEDx MP4, Headless Chrome SwiftShader)

- **Before (`1280×720` mask refinement)**: `Seg 16.9ms / Mask 31.6ms / Comp 1.2ms` (`4 FPS`)
- **After (`≤320px` refinement + WebGL2 `LINEAR` upscale)**: `Seg 17.4ms / Mask 3.9ms / Comp 1.3ms` (`5 FPS` software SwiftShader; higher on real hardware GPUs)
- **Bundled local fonts loaded**: `56 / 56` (`0` failed, `0` external font requests)

## Known Limitations

- `selfie_segmenter.tflite` (244 KB) prioritizes local speed; fine curly hair strands and fast-moving hands may exhibit minor softness. The `SegmentationEngine` interface keeps the model replaceable for future phases.
- MediaPipe's WASM runtime emits a lightweight internal telemetry request to `odml.pa.googleapis.com/v1/log`; zero video frames, images, or user media ever leave the device.
