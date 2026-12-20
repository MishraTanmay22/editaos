import type { FontPairingRecommendation } from '@/types/phase3';
import { FONT_REGISTRY, getFontMetadata } from './FontRegistry';

const CURATED_PAIRINGS: readonly FontPairingRecommendation[] = [
  { id: 'anton-inter', headlineFamily: 'Anton', supportingFamily: 'Inter', mood: 'bold-editorial', contrastReason: 'Condensed ultra-heavy display paired with clean humanist sans' },
  { id: 'bebas-montserrat', headlineFamily: 'Bebas Neue', supportingFamily: 'Montserrat', mood: 'high-impact', contrastReason: 'Tall uppercase headline balanced by geometric sans' },
  { id: 'archivo-inter', headlineFamily: 'Archivo Black', supportingFamily: 'Inter', mood: 'modern-bold', contrastReason: 'Heavy wide block headline with neutral supporting text' },
  { id: 'oswald-inter', headlineFamily: 'Oswald', supportingFamily: 'Inter', mood: 'documentary', contrastReason: 'Editorial condensed display paired with crisp body sans' },
  { id: 'barlow-inter', headlineFamily: 'Barlow Condensed', supportingFamily: 'Inter', mood: 'clean-editorial', contrastReason: 'Compact athletic headline with minimal UI sans' },
  { id: 'montserrat-inter', headlineFamily: 'Montserrat', supportingFamily: 'Inter', mood: 'modern-minimal', contrastReason: 'Geometric headline matched with ultra-legible supporting copy' },
  { id: 'bebas-dm-sans', headlineFamily: 'Bebas Neue', supportingFamily: 'DM Sans', mood: 'creator', contrastReason: 'Tall editorial display paired with soft geometric supporting text' },
  { id: 'space-grotesk-manrope', headlineFamily: 'Space Grotesk', supportingFamily: 'Manrope', mood: 'tech-modern', contrastReason: 'Expressive tech grotesk with calm humanist balance' },
  { id: 'bodoni-inter', headlineFamily: 'Bodoni Moda', supportingFamily: 'Inter', mood: 'luxury-editorial', contrastReason: 'High-contrast serif elegance balanced by neutral sans' },
  { id: 'instrument-outfit', headlineFamily: 'Instrument Serif', supportingFamily: 'Outfit', mood: 'luxury-minimal', contrastReason: 'Condensed editorial serif with clean geometric support' },
];

export function recommendFontPairings(headlineFamily?: string): FontPairingRecommendation[] {
  if (!headlineFamily) {
    return [...CURATED_PAIRINGS];
  }

  const direct = CURATED_PAIRINGS.filter(
    (p) => p.headlineFamily.toLowerCase() === headlineFamily.toLowerCase()
  );
  if (direct.length > 0) {
    return direct;
  }

  const meta = getFontMetadata(headlineFamily);
  if (!meta) {
    return CURATED_PAIRINGS.slice(0, 3);
  }

  const supportingPool = FONT_REGISTRY.filter(
    (f) =>
      f.locallyBundled &&
      f.fontFamily !== meta.fontFamily &&
      (f.category === 'minimal-professional' || f.category === 'modern-geometric')
  );

  const primarySupport = supportingPool[0]?.fontFamily ?? 'Inter';
  return [
    {
      id: `${meta.id}-auto`,
      headlineFamily: meta.fontFamily,
      supportingFamily: primarySupport,
      mood: meta.category,
      contrastReason: `Contrasts ${meta.category} headline with clean ${primarySupport} supporting type`,
    },
    ...CURATED_PAIRINGS.slice(0, 2),
  ];
}
