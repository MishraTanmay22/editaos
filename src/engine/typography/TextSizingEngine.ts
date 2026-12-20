import type { SubjectBounds } from '@/types/billboard';

export type ShotFraming = 'close-up' | 'mid-shot' | 'full-body' | 'no-subject';

export interface AutoSizingResult {
  framing: ShotFraming;
  fontSize: number;
  positionY: number;
  reasoning: string;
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
 * Deterministic subject-relative typography sizing based on shot framing,
 * frame aspect ratio, and character count (preserves manual overrides).
 */
export function calculateAutoTextSize(options: {
  text: string;
  bounds: SubjectBounds;
  frameWidth: number;
  frameHeight: number;
  strategy?: 'fit-width' | 'oversized-editorial' | 'subject-relative';
}): AutoSizingResult {
  const framing = classifyShotFraming(options.bounds);
  const aspect = options.frameHeight > 0 ? options.frameWidth / options.frameHeight : 1;
  const longestLine = Math.max(
    1,
    ...options.text
      .split('\n')
      .map((l) => l.trim().length)
  );

  // Target width coverage adjusted for condensed/billboard aspect ratio
  const targetWidthRatio = options.strategy === 'fit-width' ? 0.85 : 0.92;
  const widthConstrained = (targetWidthRatio * aspect) / Math.max(1, longestLine * 0.52);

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

  const fontSize = Math.max(
    0.06,
    Math.min(0.32, Math.round(Math.min(baseSize * 1.35, widthConstrained) * 100) / 100)
  );

  return {
    framing,
    fontSize,
    positionY: Math.round(positionY * 100) / 100,
    reasoning,
  };
}
