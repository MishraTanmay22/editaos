import { FilesetResolver, ImageSegmenter } from '@mediapipe/tasks-vision';
import type { InferenceBackend } from '@/types/billboard';
import type { RawSegmentationMask, SegmentationEngine } from './SegmentationEngine';

export interface MediaPipeSegmenterOptions {
  wasmBasePath?: string;
  modelAssetPath?: string;
  preferredDelegate?: 'GPU' | 'CPU';
}

const FOREGROUND_LABEL_CANDIDATES = ['person', 'selfie', 'foreground', 'human'];

export class MediaPipeSegmenter implements SegmentationEngine {
  private segmenter: ImageSegmenter | null = null;
  private backend: InferenceBackend = 'UNINITIALIZED';
  private labels: string[] = [];
  private foregroundIndex = 0;
  private lastTimestampMs = -1;
  private options: Required<MediaPipeSegmenterOptions>;
  private scratchCanvas: OffscreenCanvas | null = null;
  private scratchCtx: OffscreenCanvasRenderingContext2D | null = null;

  constructor(options: MediaPipeSegmenterOptions = {}) {
    this.options = {
      wasmBasePath: options.wasmBasePath ?? '/mediapipe/wasm',
      modelAssetPath: options.modelAssetPath ?? '/models/selfie_segmenter.tflite',
      preferredDelegate: options.preferredDelegate ?? 'GPU',
    };
  }

  public async init(): Promise<InferenceBackend> {
    if (this.segmenter) {
      return this.backend;
    }

    const vision = await FilesetResolver.forVisionTasks(this.options.wasmBasePath);

    const isWorker = typeof document === 'undefined';
    const delegatesToTry: Array<'GPU' | 'CPU'> =
      this.options.preferredDelegate === 'GPU' && !isWorker ? ['GPU', 'CPU'] : ['CPU'];

    let lastError: unknown = null;

    for (const delegate of delegatesToTry) {
      try {
        const segmenter = await ImageSegmenter.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: this.options.modelAssetPath,
            delegate,
          },
          runningMode: 'VIDEO',
          outputCategoryMask: false,
          outputConfidenceMasks: true,
        });

        this.segmenter = segmenter;
        this.backend = delegate;
        this.labels = segmenter.getLabels() ?? [];
        this.foregroundIndex = this.resolveForegroundClassIndex(this.labels);
        this.lastTimestampMs = -1;
        return this.backend;
      } catch (err) {
        lastError = err;
      }
    }

    throw new Error(
      `Failed to initialize MediaPipe ImageSegmenter (tried ${delegatesToTry.join(', ')}): ${
        lastError instanceof Error ? lastError.message : String(lastError)
      }`
    );
  }

  public segmentFrame(
    frame: ImageBitmap | HTMLVideoElement | HTMLCanvasElement,
    timestampMs: number
  ): RawSegmentationMask | null {
    if (!this.segmenter) {
      throw new Error('MediaPipeSegmenter is not initialized. Call init() first.');
    }

    // MediaPipe VIDEO mode requires strictly monotonically increasing timestamps
    const safeTimestamp =
      timestampMs > this.lastTimestampMs ? timestampMs : this.lastTimestampMs + 1;
    this.lastTimestampMs = safeTimestamp;

    const input = this.toSegmenterInput(frame);
    const start = performance.now();
    const result = this.segmenter.segmentForVideo(input, safeTimestamp);
    const inferenceLatencyMs = performance.now() - start;

    try {
      const masks = result.confidenceMasks;
      if (!masks || masks.length === 0) {
        return null;
      }

      const index = Math.min(this.foregroundIndex, masks.length - 1);
      const mask = masks[index];
      const floatData = mask.getAsFloat32Array();
      const confidence = new Float32Array(floatData.length);
      confidence.set(floatData);

      return {
        width: mask.width,
        height: mask.height,
        confidence,
        inferenceLatencyMs,
        backend: this.backend,
      };
    } finally {
      result.close();
    }
  }

  public getBackend(): InferenceBackend {
    return this.backend;
  }

  public getLabels(): string[] {
    return [...this.labels];
  }

  public reset(): void {
    this.lastTimestampMs = -1;
  }

  public dispose(): void {
    if (this.segmenter) {
      this.segmenter.close();
      this.segmenter = null;
    }
    this.scratchCanvas = null;
    this.scratchCtx = null;
    this.backend = 'UNINITIALIZED';
    this.labels = [];
    this.lastTimestampMs = -1;
  }

  private toSegmenterInput(
    frame: ImageBitmap | HTMLVideoElement | HTMLCanvasElement
  ): ImageBitmap | HTMLVideoElement | HTMLCanvasElement | OffscreenCanvas | ImageData {
    // Only read back to ImageData on CPU backend; on GPU keep ImageBitmap/video directly to avoid readback stalls
    if (
      this.backend === 'CPU' &&
      typeof OffscreenCanvas !== 'undefined' &&
      typeof ImageBitmap !== 'undefined' &&
      frame instanceof ImageBitmap
    ) {
      const w = frame.width;
      const h = frame.height;
      if (!this.scratchCanvas || this.scratchCanvas.width !== w || this.scratchCanvas.height !== h) {
        this.scratchCanvas = new OffscreenCanvas(w, h);
        this.scratchCtx = this.scratchCanvas.getContext('2d', { willReadFrequently: true });
      }
      if (this.scratchCtx) {
        this.scratchCtx.drawImage(frame, 0, 0, w, h);
        return this.scratchCtx.getImageData(0, 0, w, h);
      }
    }
    return frame;
  }

  private resolveForegroundClassIndex(labels: string[]): number {
    if (labels.length <= 1) {
      return 0;
    }
    const lowerLabels = labels.map((l) => l.toLowerCase().trim());
    for (const candidate of FOREGROUND_LABEL_CANDIDATES) {
      const idx = lowerLabels.findIndex((l) => l.includes(candidate));
      if (idx !== -1) {
        return idx;
      }
    }
    // If labels are e.g. ["background", "person"] or unknown, prefer non-background index
    const bgIdx = lowerLabels.findIndex((l) => l.includes('background'));
    if (bgIdx === 0 && labels.length > 1) {
      return 1;
    }
    return 0;
  }
}
