import type { SubjectBounds } from '@/types/billboard';

export function inspectSubjectBounds(
  mask: Uint8ClampedArray,
  width: number,
  height: number,
  threshold = 128
): SubjectBounds {
  if (width <= 0 || height <= 0 || mask.length === 0) {
    return {
      minX: 0,
      minY: 0,
      maxX: 0,
      maxY: 0,
      width: 0,
      height: 0,
      centerX: 0.5,
      centerY: 0.5,
      coverage: 0,
      isEmpty: true,
    };
  }

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  let foregroundCount = 0;

  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      if (mask[row + x] >= threshold) {
        foregroundCount++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (foregroundCount === 0 || maxX < minX || maxY < minY) {
    return {
      minX: 0,
      minY: 0,
      maxX: 0,
      maxY: 0,
      width: 0,
      height: 0,
      centerX: 0.5,
      centerY: 0.5,
      coverage: 0,
      isEmpty: true,
    };
  }

  const nMinX = minX / width;
  const nMinY = minY / height;
  const nMaxX = (maxX + 1) / width;
  const nMaxY = (maxY + 1) / height;

  return {
    minX: nMinX,
    minY: nMinY,
    maxX: nMaxX,
    maxY: nMaxY,
    width: nMaxX - nMinX,
    height: nMaxY - nMinY,
    centerX: (nMinX + nMaxX) * 0.5,
    centerY: (nMinY + nMaxY) * 0.5,
    coverage: foregroundCount / (width * height),
    isEmpty: false,
  };
}
