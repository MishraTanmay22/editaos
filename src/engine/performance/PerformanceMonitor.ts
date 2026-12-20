import type {
  InferenceBackend,
  RenderingBackend,
  SegmentationMetrics,
  WorkerLifecycleState,
} from '@/types/billboard';

export class PerformanceMonitor {
  private backend: InferenceBackend = 'UNINITIALIZED';
  private renderingBackend: RenderingBackend = 'UNINITIALIZED';
  private workerState: WorkerLifecycleState = 'initializing';
  private latencySamples: number[] = [];
  private maskLatencySamples: number[] = [];
  private compositingSamples: number[] = [];
  private frameTimestamps: number[] = [];
  private droppedFrames = 0;
  private processedFrames = 0;
  private lastFrameTimestampMs = 0;
  private readonly maxSamples = 30;

  public setBackend(backend: InferenceBackend): void {
    this.backend = backend;
  }

  public setRenderingBackend(renderingBackend: RenderingBackend): void {
    this.renderingBackend = renderingBackend;
  }

  public setWorkerState(workerState: WorkerLifecycleState): void {
    this.workerState = workerState;
  }

  public recordProcessedFrame(
    inferenceLatencyMs: number,
    sourceTimestampMs: number,
    maskRefinementLatencyMs = 0
  ): void {
    const now = performance.now();
    this.processedFrames += 1;
    this.lastFrameTimestampMs = sourceTimestampMs;

    this.latencySamples.push(inferenceLatencyMs);
    if (this.latencySamples.length > this.maxSamples) {
      this.latencySamples.shift();
    }

    this.maskLatencySamples.push(maskRefinementLatencyMs);
    if (this.maskLatencySamples.length > this.maxSamples) {
      this.maskLatencySamples.shift();
    }

    this.frameTimestamps.push(now);
    this.pruneTimestamps(now);
  }

  public recordCompositingLatency(latencyMs: number): void {
    this.compositingSamples.push(latencyMs);
    if (this.compositingSamples.length > this.maxSamples) {
      this.compositingSamples.shift();
    }
  }

  public recordDroppedFrame(): void {
    this.droppedFrames += 1;
  }

  public getMetrics(): SegmentationMetrics {
    const now = performance.now();
    this.pruneTimestamps(now);

    const avg = (arr: number[]) =>
      arr.length > 0 ? Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10 : 0;

    return {
      backend: this.backend,
      renderingBackend: this.renderingBackend,
      workerState: this.workerState,
      inferenceLatencyMs: avg(this.latencySamples),
      maskRefinementLatencyMs: avg(this.maskLatencySamples),
      compositingLatencyMs: avg(this.compositingSamples),
      processingFps: this.frameTimestamps.length,
      droppedFrames: this.droppedFrames,
      processedFrames: this.processedFrames,
      lastFrameTimestampMs: this.lastFrameTimestampMs,
    };
  }

  public reset(): void {
    this.latencySamples = [];
    this.maskLatencySamples = [];
    this.compositingSamples = [];
    this.frameTimestamps = [];
    this.droppedFrames = 0;
    this.processedFrames = 0;
    this.lastFrameTimestampMs = 0;
  }

  private pruneTimestamps(now: number): void {
    const cutoff = now - 1000;
    while (this.frameTimestamps.length > 0 && this.frameTimestamps[0] < cutoff) {
      this.frameTimestamps.shift();
    }
  }
}
