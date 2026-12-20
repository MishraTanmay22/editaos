# Billboard — Local AI Video Editing Skill

Billboard transforms ordinary talking-head footage into cinematic Instagram Reels with oversized typography positioned **behind the speaker**.

All video processing, segmentation, font loading, typography rendering, and compositing happen **100% locally on the user's device** (zero cloud GPUs, zero external uploads, zero paid video APIs, zero external runtime font requests).

## Current Status

- **Phase 1 (Complete & Hardened)**: Local video import, auto-skip past pure-black frame 0 previews, playback/seeking (`onSeeked` paused frame capture), MediaPipe person segmentation (main-thread GPU fast path with CPU fallback), mask refinement (threshold, softness, morphology erode/dilate, feathering, temporal smoothing with generation-based resets, bilinear resizing), bounded queueing, stale-frame invalidation, and lifecycle recovery.
- **Phase 2 (Complete & Hardened)**:
  - Hardware-accelerated **WebGL2/GLSL** compositing (with `texSubImage2D` texture reuse, straight-alpha compositing math, and context loss/restoration handling) + **Canvas 2D** fallback via separate presentation surface (seamless backend switching).
  - **7 locally bundled OFL-1.1 WOFF2 fonts** (`@fontsource/anton`, `bebas-neue`, `oswald`, `inter`, `montserrat`, `archivo-black`, `barlow-condensed`) with supported weight validation and automatic paused-frame rerendering after font load.
  - **Bounded multi-layer typography cache** (`TextRenderer`) keyed by layer properties + font load version.
  - **Complete Phase 2 typography controls**: multiline text, font family, supported font weight, colour picker + custom HEX input, opacity, tracking (letter spacing), line height, alignment, uppercase/lowercase, scale, rotation, drag-to-position on composite canvas, fit-to-frame, reset, and layer visibility.
  - **Performance telemetry** with FPS decay, throttled React updates, and separate segmentation / mask-refinement / compositing latency tracking.
  - **Subject-aware placement suggestions** and Zod-validated serializable JSON configuration.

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

## Known Limitations

- The bundled `selfie_segmenter.tflite` (244 KB) prioritizes local speed; fine curly hair strands and fast-moving hands may exhibit minor softness. The `SegmentationEngine` interface keeps the model replaceable for future phases.
- Real-time preview FPS depends on local GPU/WebGL2 acceleration and video resolution; use the Preview Quality selector (`50%` / `75%` / `90%` / `100%`) for slower hardware.
