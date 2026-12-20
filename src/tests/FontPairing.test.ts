import { describe, it, expect } from 'vitest';
import { FONT_REGISTRY, listAvailableFonts } from '@/engine/typography/FontRegistry';
import { recommendFontPairings } from '@/engine/typography/FontPairingEngine';

describe('FontRegistry & FontPairingEngine', () => {
  it('contains 50+ SIL OFL-1.1 curated font families including 20 bundled local fonts', () => {
    expect(FONT_REGISTRY.length).toBeGreaterThanOrEqual(50);
    const bundled = listAvailableFonts({ bundledOnly: true });
    expect(bundled.length).toBe(20);
    expect(FONT_REGISTRY.every((f) => f.license === 'OFL-1.1')).toBe(true);
  });

  it('filters by category and search query', () => {
    const serifs = listAvailableFonts({ category: 'luxury-serif' });
    expect(serifs.length).toBeGreaterThan(0);
    const found = listAvailableFonts({ search: 'anton' });
    expect(found.some((f) => f.fontFamily === 'Anton')).toBe(true);
  });

  it('recommends deterministic font pairings', () => {
    const pairings = recommendFontPairings('Anton');
    expect(pairings.length).toBeGreaterThan(0);
    expect(pairings[0].supportingFamily).toBe('Inter');
  });
});
