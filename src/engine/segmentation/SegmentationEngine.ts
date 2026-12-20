import type { InferenceBackend } from '@/types/billboard';

export interface RawSegmentationMask {
  width: number;
  height: number;
  /** Confidence values in [0, 1] for foreground person */
  confidence: Float32Array;
  inferenceLatencyMs: number;
  backend: InferenceBackend;
}

export interface SegmentationEngine {
  init(): Promise<InferenceBackend>;
  segmentFrame(
    frame: ImageBitmap | HTMLVideoElement,
    timestampMs: number
  ): RawSegmentationMask | null;
  getBackend(): InferenceBackend;
  getLabels(): string[];
  reset(): void;
  dispose(): void;
}
