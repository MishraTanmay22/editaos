import { describe, expect, it, vi } from 'vitest';
import {
  alignMaskToSample,
  extractColoursFromAlignedFrames,
} from '@/engine/colour/FrameColourAnalyzer';
import { calculateAutoTextSize, wrapTextToWidth } from '@/engine/typography/TextSizingEngine';
import { FONT_REGISTRY } from '@/engine/typography/FontRegistry';
import { evaluateKeyframeTracks } from '@/engine/animation/KeyframeEvaluator';
import { renderMotionGraphic } from '@/engine/motion/MotionPrimitives';
import { reelicProjectSchema } from '@/engine/project/ProjectSchema';
import { createDefaultBillboardConfig } from '@/engine/billboard/BillboardConfig';
import type { SubjectBounds } from '@/types/billboard';
import type { AnimationTrack, MotionGraphicLayer } from '@/types/phase4';

const DEFAULT_BOUNDS: SubjectBounds = {
  minX: 0.25,
  minY: 0.15,
  maxX: 0.75,
  maxY: 0.9,
  width: 0.5,
  height: 0.75,
  centerX: 0.5,
  centerY: 0.525,
  coverage: 0.28,
  isEmpty: false,
};

describe('Blocker 1 — Foreground-aware multi-frame colour extraction', () => {
  it('excludes bright red foreground speaker pixels and extracts blue background palette', () => {
    const w = 64;
    const h = 36;
    const frame = new Uint8ClampedArray(w * h * 4);
    const mask = new Uint8ClampedArray(w * h);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const p = i * 4;
        // Speaker occupies center 60% wearing bright red clothing
        const isForeground = x >= 12 && x < 52 && y >= 4 && y < 34;
        if (isForeground) {
          frame[p] = 240;
          frame[p + 1] = 20;
          frame[p + 2] = 20;
          frame[p + 3] = 255;
          mask[i] = 255;
        } else {
          // Pure blue studio background
          frame[p] = 20;
          frame[p + 1] = 80;
          frame[p + 2] = 220;
          frame[p + 3] = 255;
          mask[i] = 0;
        }
      }
    }

    const withMask = extractColoursFromAlignedFrames([frame], [mask], w, h);
    expect(withMask.sampleCount).toBeGreaterThan(0);
    // Blue channel must dominate dominantBackground (red speaker excluded)
    const hex = withMask.dominantBackground.replace('#', '');
    const r = parseInt(hex.slice(0, 2), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    expect(b).toBeGreaterThan(r * 2);

    // Without mask, the larger red foreground dominates (proving mask genuinely matters)
    const withoutMask = extractColoursFromAlignedFrames([frame], [null], w, h);
    const hexNoMask = withoutMask.dominantBackground.replace('#', '');
    const rNoMask = parseInt(hexNoMask.slice(0, 2), 16);
    const bNoMask = parseInt(hexNoMask.slice(4, 6), 16);
    expect(rNoMask).toBeGreaterThan(bNoMask * 2);
  });

  it('reports background coverage accurately when aligning float masks', () => {
    const conf = new Float32Array(16 * 16).fill(0.95);
    const res = alignMaskToSample({ confidence: conf, width: 16, height: 16 }, 8, 8);
    expect(res.backgroundCoverage).toBe(0);
    expect(res.aligned.every((v) => v >= 128)).toBe(true);
  });
});

describe('Blocker 2 — Font-aware typography sizing across 56 fonts and multilingual text', () => {
  it('wraps long words and multilingual Hindi/Unicode graphemes safely', () => {
    const measure = (t: string, px: number) => Array.from(t).length * px * 0.55;
    const wrapped = wrapTextToWidth('नमस्ते दुनिया SUPERLONGUNBROKENWORD', 180, 32, measure);
    expect(wrapped.length).toBeGreaterThan(1);
    for (const line of wrapped) {
      expect(measure(line, 32)).toBeLessThanOrEqual(180 + 1);
    }
  });

  it('computes valid fitted sizes for all 56 catalog fonts across landscape, portrait and square', () => {
    const aspects: Array<[number, number]> = [
      [1920, 1080],
      [1080, 1920],
      [1080, 1080],
    ];
    expect(FONT_REGISTRY.length).toBeGreaterThanOrEqual(56);
    for (const font of FONT_REGISTRY) {
      for (const [fw, fh] of aspects) {
        const res = calculateAutoTextSize({
          text: 'BOLD EDITORIAL HEADLINE',
          bounds: DEFAULT_BOUNDS,
          frameWidth: fw,
          frameHeight: fh,
          fontFamily: font.fontFamily,
          fontWeight: font.weights[0],
          letterSpacing: 0.04,
          lineHeight: 1.05,
        });
        expect(res.fontSize).toBeGreaterThanOrEqual(0.04);
        expect(res.fontSize).toBeLessThanOrEqual(0.32);
        expect(res.wrappedLines.length).toBeGreaterThanOrEqual(1);
        expect(Number.isFinite(res.positionY)).toBe(true);
      }
    }
  });
});

describe('Blocker 3 — Keyframe interpolation and project serialization', () => {
  it('interpolates x from 0.2 at 0s to 0.8 at 4s and serializes tracks cleanly', () => {
    const tracks: AnimationTrack[] = [
      {
        id: 'trk-1',
        layerId: 'text-1',
        property: 'x',
        keyframes: [
          { timeSec: 0, value: 0.2, easing: 'linear' },
          { timeSec: 4, value: 0.8, easing: 'linear' },
        ],
      },
    ];
    expect(evaluateKeyframeTracks(tracks, 'text-1', 0).x).toBeCloseTo(0.2, 4);
    expect(evaluateKeyframeTracks(tracks, 'text-1', 2).x).toBeCloseTo(0.5, 4);
    expect(evaluateKeyframeTracks(tracks, 'text-1', 4).x).toBeCloseTo(0.8, 4);

    const parsed = reelicProjectSchema.parse({
      schemaVersion: 1,
      projectId: 'p1',
      activeSkill: 'billboard',
      revision: 1,
      mediaAssets: [],
      billboard: createDefaultBillboardConfig(),
      animationTracks: tracks,
      graphicLayers: [],
    });
    expect(parsed.animationTracks).toHaveLength(1);
    expect(parsed.animationTracks[0].keyframes[1].value).toBe(0.8);
  });
});

describe('Blocker 6 — Motion graphics time-range gating', () => {
  it('skips rendering graphics outside [startTimeSec, endTimeSec]', () => {
    const ctx = {
      save: vi.fn(),
      restore: vi.fn(),
      fillRect: vi.fn(),
    } as unknown as CanvasRenderingContext2D;
    const gfx: MotionGraphicLayer = {
      id: 'g1',
      type: 'highlight-box',
      visible: true,
      opacity: 0.8,
      zIndex: 1,
      x: 0.5,
      y: 0.5,
      width: 0.4,
      height: 0.2,
      color: '#D4F94B',
      startTimeSec: 1.0,
      endTimeSec: 3.0,
      durationSec: 0.5,
    };
    renderMotionGraphic(ctx, gfx, 1280, 720, 0.5);
    expect(ctx.fillRect).not.toHaveBeenCalled();
    renderMotionGraphic(ctx, gfx, 1280, 720, 2.0);
    expect(ctx.fillRect).toHaveBeenCalledTimes(1);
    renderMotionGraphic(ctx, gfx, 1280, 720, 3.5);
    expect(ctx.fillRect).toHaveBeenCalledTimes(1);
  });
});
