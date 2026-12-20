import { describe, it, expect } from 'vitest';
import { computeOrientation, isSupportedVideoFile } from '@/engine/video/VideoSource';

describe('VideoSource helpers', () => {
  it('validates supported video files by mime type or extension', () => {
    expect(isSupportedVideoFile(new File([''], 'clip.mp4', { type: 'video/mp4' }))).toBe(true);
    expect(isSupportedVideoFile(new File([''], 'clip.webm', { type: 'video/webm' }))).toBe(true);
    expect(isSupportedVideoFile(new File([''], 'clip.mov', { type: '' }))).toBe(true);
    expect(isSupportedVideoFile(new File([''], 'notes.txt', { type: 'text/plain' }))).toBe(false);
  });

  it('computes video orientation', () => {
    expect(computeOrientation(1080, 1920)).toBe('vertical');
    expect(computeOrientation(1920, 1080)).toBe('horizontal');
    expect(computeOrientation(1080, 1080)).toBe('square');
  });
});
