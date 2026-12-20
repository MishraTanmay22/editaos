import { describe, it, expect } from 'vitest';
import { inspectSubjectBounds } from '@/engine/geometry/SubjectBounds';
import { estimateTextOcclusion, getPlacementSuggestions } from '@/engine/geometry/PlacementEngine';

describe('SubjectBounds & PlacementEngine', () => {
  it('detects empty mask safely', () => {
    const mask = new Uint8ClampedArray(16).fill(0);
    const bounds = inspectSubjectBounds(mask, 4, 4);
    expect(bounds.isEmpty).toBe(true);
    expect(bounds.coverage).toBe(0);
  });

  it('computes normalized bounds and occlusion estimates', () => {
    // 4x4 mask with foreground occupying middle 2x2 pixels (x=1..2, y=1..2)
    const mask = new Uint8ClampedArray([
      0, 0, 0, 0,
      0, 255, 255, 0,
      0, 255, 255, 0,
      0, 0, 0, 0,
    ]);
    const bounds = inspectSubjectBounds(mask, 4, 4);
    expect(bounds.isEmpty).toBe(false);
    expect(bounds.minX).toBe(0.25);
    expect(bounds.maxX).toBe(0.75);
    expect(bounds.minY).toBe(0.25);
    expect(bounds.maxY).toBe(0.75);
    expect(bounds.coverage).toBe(0.25);

    const occ = estimateTextOcclusion(mask, 4, 4, { x: 0.5, y: 0.5 }, 0.5, 0.5);
    expect(occ.occludedFraction).toBeGreaterThan(0);

    const suggestions = getPlacementSuggestions(bounds, mask, 4, 4);
    expect(suggestions.length).toBe(6);
    expect(suggestions.some((s) => s.preset === 'behind-head')).toBe(true);
  });
});
