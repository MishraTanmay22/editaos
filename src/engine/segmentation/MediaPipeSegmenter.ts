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

    const delegatesToTry: Array<'GPU' | 'CPU'> =
      this.options.preferredDelegate === 'GPU' ? ['GPU', 'CPU'] : ['CPU'];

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
    frame: ImageBitmap | HTMLVideoElement,
    timestampMs: number
  ): RawSegmentationMask | null {
    if (!this.segmenter) {
      throw new Error('MediaPipeSegmenter is not initialized. Call init() first.');
    }

    // MediaPipe VIDEO mode requires strictly monotonically increasing timestamps
    const safeTimestamp =
      timestampMs > this.lastTimestampMs ? timestampMs : this.lastTimestampMs + 1;
    this.lastTimestampMs = safeTimestamp;

    const start = performance.now();
    const result = this.segmenter.segmentForVideo(frame, safeTimestamp);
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
    this.backend = 'UNINITIALIZED';
    this.labels = [];
    this.lastTimestampMs = -1;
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
