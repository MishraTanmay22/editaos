import type { SubjectBounds } from '@/types/billboard';

export type ShotFraming = 'close-up' | 'mid-shot' | 'full-body' | 'no-subject';

export interface AutoSizingResult {
  framing: ShotFraming;
  fontSize: number;
  positionY: number;
  wrappedLines: string[];
  wrappedText: string;
  measuredWidthPx: number;
  measuredHeightPx: number;
  clipped: boolean;
  usedCanvasMeasurement: boolean;
  reasoning: string;
}

export interface AutoTextSizeOptions {
  text: string;
  bounds: SubjectBounds;
  frameWidth: number;
  frameHeight: number;
  fontFamily?: string;
  fontWeight?: number;
  letterSpacing?: number;
  lineHeight?: number;
  strategy?: 'fit-width' | 'oversized-editorial' | 'subject-relative';
  safeMarginXRatio?: number;
  safeMarginYRatio?: number;
  minFontSize?: number;
  maxFontSize?: number;
  measureTextFn?: (text: string, fontSizePx: number) => number;
}

function segmentGraphemes(text: string): string[] {
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    return [...seg.segment(text)].map((s) => s.segment);
  }
  return Array.from(text);
}

let cachedMeasureCanvas: HTMLCanvasElement | null = null;

function createTextMeasurer(
  fontFamily: string,
  fontWeight: number,
  letterSpacingRatio: number,
  customFn?: (text: string, fontSizePx: number) => number
): { measure: (text: string, fontSizePx: number) => number; usedCanvas: boolean } {
  if (customFn) {
    return { measure: customFn, usedCanvas: true };
  }
  if (typeof document !== 'undefined') {
    try {
      if (!cachedMeasureCanvas) {
        cachedMeasureCanvas = document.createElement('canvas');
      }
      const ctx = cachedMeasureCanvas.getContext('2d');
      if (ctx) {
        return {
          usedCanvas: true,
          measure: (text: string, fontSizePx: number) => {
            if (!text) return 0;
            ctx.font = `${fontWeight} ${fontSizePx}px "${fontFamily}", sans-serif`;
            const baseW = ctx.measureText(text).width;
            const graphemes = segmentGraphemes(text);
            const trackingPx = letterSpacingRatio * fontSizePx * Math.max(0, graphemes.length - 1);
            return Math.max(0, baseW + trackingPx);
          },
        };
      }
    } catch {
      // Fall through to deterministic grapheme-aware fallback for headless environments
    }
  }

  return {
    usedCanvas: false,
    measure: (text: string, fontSizePx: number) => {
      const graphemes = segmentGraphemes(text);
      const weightFactor = 1 + Math.max(0, (fontWeight - 400) / 1000) * 0.14;
      const charFactor = 0.56 * weightFactor;
      const tracking = letterSpacingRatio * Math.max(0, graphemes.length - 1);
      return Math.max(0, (graphemes.length * charFactor + tracking) * fontSizePx);
    },
  };
}

/**
 * Wrap text into lines that fit within maxWidthPx, breaking overly long words
 * cleanly at grapheme boundaries (supports Hindi/Devanagari, Latin, emoji).
 */
export function wrapTextToWidth(
  text: string,
  maxWidthPx: number,
  fontSizePx: number,
  measure: (text: string, fontSizePx: number) => number
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const trimmed = para.trim();
    if (!trimmed) {
      lines.push('');
      continue;
    }

    const words = trimmed.split(/\s+/);
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measure(candidate, fontSizePx) <= maxWidthPx) {
        current = candidate;
        continue;
      }

      if (current) {
        lines.push(current);
        current = '';
      }

      if (measure(word, fontSizePx) <= maxWidthPx) {
        current = word;
      } else {
        // Long-word overflow handling at grapheme boundaries
        let chunk = '';
        for (const g of segmentGraphemes(word)) {
          const next = chunk + g;
          if (chunk && measure(next, fontSizePx) > maxWidthPx) {
            lines.push(chunk);
            chunk = g;
          } else {
            chunk = next;
          }
        }
        current = chunk;
      }
    }

    if (current) {
      lines.push(current);
    }
  }

  return lines.length > 0 ? lines : [''];
}

export function classifyShotFraming(bounds: SubjectBounds): ShotFraming {
  if (bounds.isEmpty || bounds.coverage < 0.02) {
    return 'no-subject';
  }
  if (bounds.height >= 0.78 || bounds.coverage >= 0.35) {
    return 'close-up';
  }
  if (bounds.height >= 0.5 && bounds.coverage >= 0.14) {
    return 'mid-shot';
  }
  return 'full-body';
}

/**
 * Font-aware, grapheme-safe typography sizing engine using real Canvas2D
 * measureText() metrics, automatic line wrapping, safe-area constraints,
 * multiline bounding-box fitting, and subject-relative placement.
 */
export function calculateAutoTextSize(options: AutoTextSizeOptions): AutoSizingResult {
  const framing = classifyShotFraming(options.bounds);
  const frameW = Math.max(1, options.frameWidth);
  const frameH = Math.max(1, options.frameHeight);
  const fontFamily = options.fontFamily ?? 'Inter';
  const fontWeight = options.fontWeight ?? 800;
  const letterSpacing = options.letterSpacing ?? 0;
  const lineHeight = Math.max(0.75, options.lineHeight ?? 1.05);
  const safeX = options.safeMarginXRatio ?? (options.strategy === 'fit-width' ? 0.075 : 0.05);
  const safeY = options.safeMarginYRatio ?? 0.08;
  const minSize = options.minFontSize ?? 0.04;
  const maxSize = options.maxFontSize ?? 0.32;

  const { measure, usedCanvas } = createTextMeasurer(
    fontFamily,
    fontWeight,
    letterSpacing,
    options.measureTextFn
  );

  let baseSize = 0.16;
  let positionY = 0.28;
  let reasoning = 'Default balanced framing';

  if (framing === 'close-up') {
    baseSize = 0.2;
    positionY = Math.max(0.18, options.bounds.minY + 0.08);
    reasoning = 'Close-up framing: larger editorial headline positioned behind upper head';
  } else if (framing === 'mid-shot') {
    baseSize = 0.17;
    positionY = Math.max(0.2, options.bounds.minY + options.bounds.height * 0.16);
    reasoning = 'Mid-shot framing: balanced headline spanning behind shoulders and head';
  } else if (framing === 'full-body') {
    baseSize = 0.15;
    positionY = Math.max(0.18, options.bounds.minY + options.bounds.height * 0.12);
    reasoning = 'Full-body framing: compact headline anchored cleanly in upper background';
  } else {
    baseSize = 0.16;
    positionY = 0.35;
    reasoning = 'No subject detected: centered headline composition';
  }

  const maxAllowedW = frameW * Math.max(0.2, 1 - safeX * 2);
  const maxAllowedH = frameH * Math.max(0.2, 1 - safeY * 2);
  const candidateStart = Math.min(maxSize, Math.max(minSize, baseSize * (options.strategy === 'oversized-editorial' ? 1.35 : 1.15)));

  let bestSize = minSize;
  let bestLines = [options.text || ''];
  let bestW = 0;
  let bestH = 0;
  let clipped = false;

  const step = 0.005;
  for (let size = candidateStart; size >= minSize - 1e-6; size -= step) {
    const clampedSize = Math.max(minSize, Math.round(size * 1000) / 1000);
    const fontSizePx = clampedSize * frameH;
    const lines = wrapTextToWidth(options.text || '', maxAllowedW, fontSizePx, measure);
    const maxLineW = Math.max(0, ...lines.map((l) => measure(l, fontSizePx)));
    const totalH = lines.length * fontSizePx * lineHeight;

    bestSize = clampedSize;
    bestLines = lines;
    bestW = maxLineW;
    bestH = totalH;

    if (maxLineW <= maxAllowedW + 0.5 && totalH <= maxAllowedH + 0.5) {
      clipped = false;
      break;
    }
    clipped = true;
  }

  // Clamp positionY so wrapped multiline block stays inside vertical safe area
  const halfHeightRatio = bestH / (2 * frameH);
  const clampedY = Math.max(
    safeY + halfHeightRatio,
    Math.min(1 - safeY - halfHeightRatio, positionY)
  );

  return {
    framing,
    fontSize: Math.round(bestSize * 100) / 100,
    positionY: Math.round(clampedY * 100) / 100,
    wrappedLines: bestLines,
    wrappedText: bestLines.join('\n'),
    measuredWidthPx: Math.round(bestW * 10) / 10,
    measuredHeightPx: Math.round(bestH * 10) / 10,
    clipped,
    usedCanvasMeasurement: usedCanvas,
    reasoning: `${reasoning} (${usedCanvas ? 'Canvas2D measureText' : 'grapheme fallback'}, ${bestLines.length} line${bestLines.length === 1 ? '' : 's'})`,
  };
}
