import { describe, it, expect, vi } from 'vitest';
import { renderMotionGraphic } from '@/engine/motion/MotionPrimitives';
import type { MotionGraphicLayer, MotionGraphicType } from '@/types/phase4';

const ALL_TYPES: MotionGraphicType[] = [
  'line',
  'arrow',
  'underline',
  'highlight-box',
  'info-card',
  'glass-panel',
  'counter',
  'progress-bar',
  'bar-chart',
  'particles',
  'gradient-bg',
  'grain',
];

function makeMockCtx() {
  return {
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    fill: vi.fn(),
    fillRect: vi.fn(),
    fillText: vi.fn(),
    roundRect: vi.fn(),
    arc: vi.fn(),
    createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    globalAlpha: 1,
    strokeStyle: '',
    fillStyle: '',
    lineWidth: 1,
    font: '',
    textAlign: 'center',
    textBaseline: 'middle',
  } as unknown as CanvasRenderingContext2D;
}

describe('MotionPrimitives', () => {
  it('strictly skips drawing before startTimeSec and draws all 12 types after startTimeSec', () => {
    for (const type of ALL_TYPES) {
      const layer: MotionGraphicLayer = {
        id: `gfx-${type}`,
        type,
        visible: true,
        opacity: 1,
        zIndex: 1,
        x: 0.5,
        y: 0.5,
        width: 0.4,
        height: 0.2,
        color: '#D4F94B',
        label: 'TEST',
        value: 50,
        maxValue: 100,
        startTimeSec: 2.0,
        durationSec: 1.0,
      };

      const ctxBefore = makeMockCtx();
      renderMotionGraphic(ctxBefore, layer, 1280, 720, 1.0);
      expect(ctxBefore.save).not.toHaveBeenCalled();

      const ctxDuring = makeMockCtx();
      renderMotionGraphic(ctxDuring, layer, 1280, 720, 2.5);
      expect(ctxDuring.save).toHaveBeenCalled();
    }
  });
});
