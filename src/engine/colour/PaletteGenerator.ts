import type { ColourHarmony, GeneratedPalette } from '@/types/phase3';
import { hexToOklch, oklchToHex, relativeLuminance } from './ColourUtils';

export const COLOUR_HARMONIES: readonly ColourHarmony[] = [
  'monochromatic',
  'analogous',
  'complementary',
  'split-complementary',
  'triadic',
  'tetradic',
  'neutral-accent',
  'high-contrast-editorial',
  'warm-cinematic',
  'cool-cinematic',
  'muted-editorial',
  'vibrant-digital',
  'pastel',
  'earth-tone',
  'luxury-minimal',
  'neon-accent',
  'duotone',
] as const;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HARMONY_OFFSETS: Record<ColourHarmony, [number, number]> = {
  monochromatic: [0, 0],
  analogous: [28, -28],
  complementary: [180, 180],
  'split-complementary': [150, 210],
  triadic: [120, 240],
  tetradic: [90, 180],
  'neutral-accent': [0, 180],
  'high-contrast-editorial': [0, 180],
  'warm-cinematic': [24, 42],
  'cool-cinematic': [20, -25],
  'muted-editorial': [18, -18],
  'vibrant-digital': [135, 225],
  pastel: [35, -35],
  'earth-tone': [22, 48],
  'luxury-minimal': [0, 35],
  'neon-accent': [140, 200],
  duotone: [180, 15],
};

/**
 * Deterministic procedural palette generator in perceptual OKLCH space.
 * Supports 10,000+ distinct valid palette combinations lazily via seed + harmony + baseHue.
 */
export function generatePalette(options: {
  seed: number;
  harmony?: ColourHarmony;
  baseHex?: string;
  backgroundHex?: string;
}): GeneratedPalette {
  const rng = mulberry32(options.seed);
  const harmony =
    options.harmony ?? COLOUR_HARMONIES[Math.floor(rng() * COLOUR_HARMONIES.length)];

  const bgLuma = options.backgroundHex ? relativeLuminance(options.backgroundHex) : 0.1;
  const isDarkBg = bgLuma < 0.45;

  let baseHue = Math.floor(rng() * 360);
  if (options.baseHex) {
    baseHue = hexToOklch(options.baseHex).h;
  } else if (harmony === 'warm-cinematic' || harmony === 'earth-tone') {
    baseHue = 20 + rng() * 50;
  } else if (harmony === 'cool-cinematic') {
    baseHue = 190 + rng() * 65;
  } else if (harmony === 'luxury-minimal') {
    baseHue = 45 + rng() * 35;
  }

  const [off1, off2] = HARMONY_OFFSETS[harmony];
  const jitter = (rng() - 0.5) * 14;

  let primaryL = isDarkBg ? 0.84 + rng() * 0.1 : 0.24 + rng() * 0.14;
  let primaryC = 0.14 + rng() * 0.1;

  if (harmony === 'muted-editorial' || harmony === 'earth-tone') {
    primaryC = 0.05 + rng() * 0.07;
  } else if (harmony === 'pastel') {
    primaryL = isDarkBg ? 0.88 + rng() * 0.07 : 0.35 + rng() * 0.1;
    primaryC = 0.08 + rng() * 0.06;
  } else if (harmony === 'neon-accent' || harmony === 'vibrant-digital') {
    primaryL = isDarkBg ? 0.88 + rng() * 0.08 : 0.48 + rng() * 0.08;
    primaryC = 0.2 + rng() * 0.1;
  } else if (harmony === 'high-contrast-editorial' || harmony === 'luxury-minimal') {
    primaryL = isDarkBg ? 0.94 + rng() * 0.05 : 0.15 + rng() * 0.08;
    primaryC = harmony === 'luxury-minimal' ? 0.06 + rng() * 0.05 : 0.02 + rng() * 0.04;
  }

  const primary = oklchToHex({ L: primaryL, C: primaryC, h: baseHue });
  const secondary = oklchToHex({
    L: isDarkBg ? Math.max(0.65, primaryL - 0.12) : Math.min(0.45, primaryL + 0.14),
    C: Math.max(0.04, primaryC * 0.85),
    h: baseHue + off1 + jitter,
  });
  const accent = oklchToHex({
    L: isDarkBg ? 0.78 + rng() * 0.14 : 0.42 + rng() * 0.14,
    C: Math.min(0.32, primaryC + 0.06),
    h: baseHue + off2 - jitter,
  });

  const lightNeutral = oklchToHex({ L: 0.96, C: 0.01, h: baseHue });
  const darkNeutral = oklchToHex({ L: 0.14, C: 0.015, h: baseHue });

  return {
    id: `pal-${harmony}-${options.seed}`,
    seed: options.seed,
    harmony,
    mood: isDarkBg ? 'dark-background' : 'light-background',
    primary,
    secondary,
    accent,
    outline: isDarkBg ? darkNeutral : lightNeutral,
    shadow: darkNeutral,
    lightNeutral,
    darkNeutral,
    gradientStops: [
      { color: primary, position: 0 },
      { color: accent, position: 1 },
    ],
  };
}

export function generatePaletteBatch(options: {
  startSeed: number;
  count: number;
  harmony?: ColourHarmony;
  baseHex?: string;
  backgroundHex?: string;
}): GeneratedPalette[] {
  const result: GeneratedPalette[] = [];
  for (let i = 0; i < options.count; i++) {
    result.push(
      generatePalette({
        seed: options.startSeed + i * 7919,
        harmony: options.harmony,
        baseHex: options.baseHex,
        backgroundHex: options.backgroundHex,
      })
    );
  }
  return result;
}
