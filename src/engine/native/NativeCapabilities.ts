import type { BrowserCapabilityReport } from '@/types/phase4';

/**
 * Detects local browser processing capabilities (WebGL2, WebCodecs, OffscreenCanvas, etc.)
 * without requiring WebCodecs or dedicated GPUs.
 */
export function detectBrowserCapabilities(): BrowserCapabilityReport {
  if (typeof window === 'undefined') {
    return {
      webgl2: false,
      webcodecs: false,
      offscreenCanvas: false,
      sharedArrayBuffer: false,
      requestVideoFrameCallback: false,
      hardwareConcurrency: 1,
      deviceMemoryGb: null,
    };
  }

  let webgl2 = false;
  try {
    const c = document.createElement('canvas');
    webgl2 = Boolean(c.getContext('webgl2'));
  } catch {
    webgl2 = false;
  }

  const nav = navigator as Navigator & { deviceMemory?: number };
  return {
    webgl2,
    webcodecs: typeof window.VideoDecoder === 'function' && typeof window.VideoEncoder === 'function',
    offscreenCanvas: typeof OffscreenCanvas !== 'undefined',
    sharedArrayBuffer: typeof SharedArrayBuffer !== 'undefined',
    requestVideoFrameCallback:
      typeof HTMLVideoElement !== 'undefined' &&
      'requestVideoFrameCallback' in HTMLVideoElement.prototype,
    hardwareConcurrency: navigator.hardwareConcurrency || 1,
    deviceMemoryGb: nav.deviceMemory ?? null,
  };
}

/**
 * Contracts for future local FFmpeg / ffprobe native worker integration.
 */
export interface LocalMediaProbeResult {
  path: string;
  durationSec: number;
  width: number;
  height: number;
  fps: number;
  videoCodec: string;
  audioCodec: string | null;
}

export interface NativeExportJobContract {
  jobId: string;
  inputPath: string;
  outputPath: string;
  width: number;
  height: number;
  fps: number;
  hardwareAcceleration: 'auto' | 'cpu-only';
}

export interface NativeExportProgress {
  jobId: string;
  frame: number;
  totalFrames: number;
  progress: number;
  cancelled: boolean;
}

/**
 * Validates that a future local output path is safe (no traversal or shell metacharacters).
 */
export function isSafeLocalOutputPath(path: string): boolean {
  if (!path || path.length > 260) return false;
  if (path.includes('..')) return false;
  if (/[;&|`$<>]/.test(path)) return false;
  return /\.(mp4|webm|mov)$/i.test(path.trim());
}
