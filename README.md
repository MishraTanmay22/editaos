# Billboard — Local AI Video Editing Skill

Billboard transforms ordinary talking-head footage into cinematic Instagram Reels with oversized typography positioned **behind the speaker**.

All video processing, segmentation, and compositing happen **100% locally on the user's device** (zero cloud GPUs, zero external uploads, zero paid video APIs).

## Current Status

- **Phase 1 (Complete & Hardened)**: Local video import, playback/seeking, MediaPipe person segmentation in a Web Worker, GPU-first with CPU fallback, mask refinement (threshold, soft alpha, erosion/dilation, feathering, temporal smoothing, bilinear resizing), bounded queueing, stale-frame invalidation, and worker lifecycle recovery.
- **Phase 2 (Complete)**: Hardware-accelerated **Billboard Compositing Engine** (WebGL2/GLSL with Canvas 2D fallback), preserved source-resolution compositing, configurable preview quality, reusable typography renderer with texture caching, subject-aware placement suggestions, versioned Zod-validated JSON configuration, and updated dark-themed development workspace.

## Architecture

```text
src/
  engine/
    BillboardPipeline.ts          # Pipeline coordinator + worker lifecycle & recovery
    video/
      VideoSource.ts              # Local Object URL import & metadata probing
      PlaybackController.ts       # Play/pause/seek/restart + generation tracking
      FrameProvider.ts            # requestVideoFrameCallback / rAF frame capture
    segmentation/
      SegmentationEngine.ts       # Replaceable segmentation interface
      MediaPipeSegmenter.ts       # Local MediaPipe ImageSegmenter (GPU/CPU)
      MaskProcessor.ts            # Threshold, morphology, feathering, smoothing, bilinear resize
    compositing/
      ForegroundExtractor.ts      # Debug mask & isolated RGBA foreground rendering
      CompositingShader.ts        # WebGL2 GLSL alpha compositing shaders
      CanvasRenderer.ts           # Pure pixel-level alpha compositing fallback/math
      BillboardCompositor.ts      # WebGL2/Canvas2D dual-backend compositor
    typography/
      TextRenderer.ts             # Reusable typography renderer with texture caching
    geometry/
      SubjectBounds.ts            # Normalized foreground bounding box estimation
      PlacementEngine.ts          # Deterministic placement suggestions & occlusion estimation
    billboard/
      BillboardConfig.ts          # Default config & pure typed MCP-ready layer operations
      BillboardSchema.ts          # Zod schema validation & JSON serialization
    performance/
      PerformanceMonitor.ts       # Latency, FPS, backend & worker state tracking
  workers/
    segmentation.worker.ts        # Background inference + guaranteed terminal responses
  components/
    BillboardWorkspace.tsx        # Minimal development workspace UI
  types/
    billboard.ts                  # Shared TypeScript definitions
  tests/                          # Vitest unit tests
e2e/
  billboard.spec.ts               # Playwright browser test
```

## Development Commands

```bash
npm install
npm run dev          # Start local development server
npm test             # Run Vitest unit tests
npm run typecheck    # Run TypeScript compiler check
npm run lint         # Run ESLint
npm run build        # Build production Next.js bundle
npx playwright install chromium && npm run test:e2e  # Run browser tests
```

## Dependency Licenses

- `next`, `react`, `react-dom`, `tailwindcss`, `zod`, `vitest`, `@playwright/test`: MIT
- `@mediapipe/tasks-vision` & `public/models/selfie_segmenter.tflite`: Apache-2.0

## Known Limitations

- The bundled `selfie_segmenter.tflite` (244 KB) prioritizes real-time local speed; fine curly hair strands, glasses frames, and fast-moving hands may exhibit softness. The `SegmentationEngine` interface keeps the model replaceable.
- Playwright Chromium binary must be installed (`npx playwright install chromium`) to run `npm run test:e2e` in headless environments.
