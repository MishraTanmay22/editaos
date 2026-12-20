import { describe, it, expect } from 'vitest';
import { PerformanceMonitor } from '@/engine/performance/PerformanceMonitor';

describe('PerformanceMonitor', () => {
  it('tracks backend, latency, processed frames, and dropped frames', () => {
    const monitor = new PerformanceMonitor();
    monitor.setBackend('GPU');
    monitor.recordProcessedFrame(10, 100);
    monitor.recordProcessedFrame(20, 133);
    monitor.recordDroppedFrame();

    const metrics = monitor.getMetrics();
    expect(metrics.backend).toBe('GPU');
    expect(metrics.inferenceLatencyMs).toBe(15);
    expect(metrics.processedFrames).toBe(2);
    expect(metrics.droppedFrames).toBe(1);
    expect(metrics.lastFrameTimestampMs).toBe(133);

    monitor.reset();
    const afterReset = monitor.getMetrics();
    expect(afterReset.processedFrames).toBe(0);
    expect(afterReset.droppedFrames).toBe(0);
    expect(afterReset.inferenceLatencyMs).toBe(0);
  });
});
