import type {
  NormalizedPoint,
  PlacementPreset,
  PlacementSuggestion,
  SubjectBounds,
} from '@/types/billboard';

/**
 * Estimates what fraction [0..1] of a text box centered at `position`
 * remains visible (not occluded by foreground mask pixels >= 128).
 */
export function estimateTextOcclusion(
  mask: Uint8ClampedArray,
  maskWidth: number,
  maskHeight: number,
  position: NormalizedPoint,
  boxWidth = 0.7,
  boxHeight = 0.18
): { occludedFraction: number; visibleFraction: number } {
  if (maskWidth <= 0 || maskHeight <= 0 || mask.length === 0) {
    return { occludedFraction: 0, visibleFraction: 1 };
  }

  const x0 = Math.max(0, Math.floor((position.x - boxWidth * 0.5) * maskWidth));
  const x1 = Math.min(maskWidth - 1, Math.floor((position.x + boxWidth * 0.5) * maskWidth));
  const y0 = Math.max(0, Math.floor((position.y - boxHeight * 0.5) * maskHeight));
  const y1 = Math.min(maskHeight - 1, Math.floor((position.y + boxHeight * 0.5) * maskHeight));

  if (x1 < x0 || y1 < y0) {
    return { occludedFraction: 0, visibleFraction: 1 };
  }

  let total = 0;
  let occluded = 0;
  for (let y = y0; y <= y1; y++) {
    const row = y * maskWidth;
    for (let x = x0; x <= x1; x++) {
      total++;
      if (mask[row + x] >= 128) {
        occluded++;
      }
    }
  }

  const occludedFraction = total > 0 ? occluded / total : 0;
  return {
    occludedFraction,
    visibleFraction: 1 - occludedFraction,
  };
}

export function getPlacementSuggestions(
  bounds: SubjectBounds,
  mask?: Uint8ClampedArray,
  maskWidth = 0,
  maskHeight = 0
): PlacementSuggestion[] {
  const headY = bounds.isEmpty ? 0.25 : Math.max(0.1, bounds.minY + bounds.height * 0.15);
  const bodyY = bounds.isEmpty ? 0.5 : Math.min(0.85, bounds.minY + bounds.height * 0.45);
  const upperBgY = bounds.isEmpty ? 0.16 : Math.max(0.1, bounds.minY * 0.55);
  const lowerBgY = bounds.isEmpty ? 0.84 : Math.min(0.9, Math.max(0.75, bounds.maxY + 0.08));
  const cx = bounds.isEmpty ? 0.5 : bounds.centerX;

  const candidates: Array<{
    preset: PlacementPreset;
    label: string;
    position: NormalizedPoint;
    fontSize: number;
  }> = [
    { preset: 'behind-head', label: 'Behind Head', position: { x: cx, y: headY }, fontSize: 0.18 },
    { preset: 'behind-upper-body', label: 'Behind Upper Body', position: { x: cx, y: bodyY }, fontSize: 0.16 },
    { preset: 'upper-background', label: 'Upper Background', position: { x: 0.5, y: upperBgY }, fontSize: 0.14 },
    { preset: 'center-background', label: 'Center Background', position: { x: 0.5, y: 0.5 }, fontSize: 0.16 },
    { preset: 'full-width-billboard', label: 'Full-Width Billboard', position: { x: 0.5, y: headY }, fontSize: 0.24 },
    { preset: 'lower-background', label: 'Lower Background', position: { x: 0.5, y: lowerBgY }, fontSize: 0.14 },
  ];

  return candidates.map((c) => {
    const est =
      mask && maskWidth > 0 && maskHeight > 0
        ? estimateTextOcclusion(mask, maskWidth, maskHeight, c.position, 0.7, c.fontSize)
        : { visibleFraction: 1 };
    return {
      ...c,
      estimatedVisibility: Math.round(est.visibleFraction * 100) / 100,
    };
  });
}
