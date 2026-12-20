import type { InferenceBackend, SegmentationMetrics } from '@/types/billboard';

export class PerformanceMonitor {
  private backend: InferenceBackend = 'UNINITIALIZED';
  private latencySamples: number[] = [];
  private frameTimestamps: number[] = [];
  private droppedFrames = 0;
  private processedFrames = 0;
  private lastFrameTimestampMs = 0;
  private readonly maxSamples = 30;

  public setBackend(backend: InferenceBackend): void {
    this.backend = backend;
  }

  public recordProcessedFrame(inferenceLatencyMs: number, sourceTimestampMs: number): void {
    const now = performance.now();
    this.processedFrames += 1;
    this.lastFrameTimestampMs = sourceTimestampMs;

    this.latencySamples.push(inferenceLatencyMs);
    if (this.latencySamples.length > this.maxSamples) {
      this.latencySamples.shift();
    }

    this.frameTimestamps.push(now);
    // Keep only timestamps within the last 1000ms for accurate FPS
    const cutoff = now - 1000;
    while (this.frameTimestamps.length > 0 && this.frameTimestamps[0] < cutoff) {
      this.frameTimestamps.shift();
    }
  }

  public recordDroppedFrame(): void {
    this.droppedFrames += 1;
  }

  public getMetrics(): SegmentationMetrics {
    const avgLatency =
      this.latencySamples.length > 0
        ? this.latencySamples.reduce((a, b) => a + b, 0) / this.latencySamples.length
        : 0;

    return {
      backend: this.backend,
      inferenceLatencyMs: Math.round(avgLatency * 10) / 10,
      processingFps: this.frameTimestamps.length,
      droppedFrames: this.droppedFrames,
      processedFrames: this.processedFrames,
      lastFrameTimestampMs: this.lastFrameTimestampMs,
    };
  }

  public reset(): void {
    this.latencySamples = [];
    this.frameTimestamps = [];
    this.droppedFrames = 0;
    this.processedFrames = 0;
    this.lastFrameTimestampMs = 0;
  }
}
