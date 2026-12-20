import type { FontCategory, FontMetadataEntry } from '@/types/phase3';

/**
 * Curated catalog of 56 commercially usable SIL OFL-1.1 font families.
 * Fonts marked `locallyBundled: true` have WOFF2 assets bundled directly via @fontsource
 * with zero external runtime requests.
 */
export const FONT_REGISTRY: readonly FontMetadataEntry[] = [
  // Bold editorial & condensed (12)
  { id: 'anton', displayName: 'Anton', fontFamily: 'Anton', category: 'bold-editorial', weights: [400], license: 'OFL-1.1', locallyBundled: true, characteristics: ['condensed', 'bold', 'high-impact', 'editorial'], recommendedRoles: ['primary-headline'] },
  { id: 'bebas-neue', displayName: 'Bebas Neue', fontFamily: 'Bebas Neue', category: 'bold-editorial', weights: [400], license: 'OFL-1.1', locallyBundled: true, characteristics: ['condensed', 'bold', 'editorial', 'minimal'], recommendedRoles: ['primary-headline', 'secondary-headline'] },
  { id: 'oswald', displayName: 'Oswald', fontFamily: 'Oswald', category: 'bold-editorial', weights: [400, 500, 600, 700], license: 'OFL-1.1', locallyBundled: true, characteristics: ['condensed', 'editorial', 'bold'], recommendedRoles: ['primary-headline', 'secondary-headline'] },
  { id: 'archivo-black', displayName: 'Archivo Black', fontFamily: 'Archivo Black', category: 'bold-editorial', weights: [400], license: 'OFL-1.1', locallyBundled: true, characteristics: ['bold', 'high-impact', 'geometric'], recommendedRoles: ['primary-headline'] },
  { id: 'barlow-condensed', displayName: 'Barlow Condensed', fontFamily: 'Barlow Condensed', category: 'bold-editorial', weights: [400, 600, 700, 800, 900], license: 'OFL-1.1', locallyBundled: true, characteristics: ['condensed', 'minimal', 'editorial'], recommendedRoles: ['primary-headline', 'secondary-headline', 'label'] },
  { id: 'teko', displayName: 'Teko', fontFamily: 'Teko', category: 'bold-editorial', weights: [400, 500, 600, 700], license: 'OFL-1.1', locallyBundled: false, characteristics: ['condensed', 'technical', 'bold'], recommendedRoles: ['primary-headline'] },
  { id: 'league-spartan', displayName: 'League Spartan', fontFamily: 'League Spartan', category: 'bold-editorial', weights: [400, 600, 700, 800, 900], license: 'OFL-1.1', locallyBundled: false, characteristics: ['geometric', 'bold', 'high-impact'], recommendedRoles: ['primary-headline'] },
  { id: 'big-shoulders-display', displayName: 'Big Shoulders Display', fontFamily: 'Big Shoulders Display', category: 'bold-editorial', weights: [400, 600, 700, 800, 900], license: 'OFL-1.1', locallyBundled: false, characteristics: ['condensed', 'editorial', 'high-impact'], recommendedRoles: ['primary-headline'] },
  { id: 'roboto-condensed', displayName: 'Roboto Condensed', fontFamily: 'Roboto Condensed', category: 'bold-editorial', weights: [400, 700], license: 'OFL-1.1', locallyBundled: false, characteristics: ['condensed', 'minimal'], recommendedRoles: ['primary-headline', 'secondary-headline'] },
  { id: 'saira-condensed', displayName: 'Saira Condensed', fontFamily: 'Saira Condensed', category: 'bold-editorial', weights: [400, 600, 700, 800], license: 'OFL-1.1', locallyBundled: false, characteristics: ['condensed', 'technical'], recommendedRoles: ['primary-headline'] },
  { id: 'bungee', displayName: 'Bungee', fontFamily: 'Bungee', category: 'bold-editorial', weights: [400], license: 'OFL-1.1', locallyBundled: false, characteristics: ['bold', 'playful', 'high-impact'], recommendedRoles: ['primary-headline', 'accent'] },
  { id: 'chivo', displayName: 'Chivo', fontFamily: 'Chivo', category: 'bold-editorial', weights: [400, 700, 900], license: 'OFL-1.1', locallyBundled: false, characteristics: ['bold', 'editorial', 'minimal'], recommendedRoles: ['primary-headline', 'secondary-headline'] },

  // Modern geometric (12)
  { id: 'montserrat', displayName: 'Montserrat', fontFamily: 'Montserrat', category: 'modern-geometric', weights: [400, 600, 700, 800, 900], license: 'OFL-1.1', locallyBundled: true, characteristics: ['geometric', 'bold', 'minimal'], recommendedRoles: ['primary-headline', 'secondary-headline', 'supporting'] },
  { id: 'space-grotesk', displayName: 'Space Grotesk', fontFamily: 'Space Grotesk', category: 'modern-geometric', weights: [400, 500, 600, 700], license: 'OFL-1.1', locallyBundled: false, characteristics: ['geometric', 'technical', 'editorial'], recommendedRoles: ['primary-headline', 'secondary-headline'] },
  { id: 'sora', displayName: 'Sora', fontFamily: 'Sora', category: 'modern-geometric', weights: [400, 600, 700, 800], license: 'OFL-1.1', locallyBundled: false, characteristics: ['geometric', 'minimal', 'technical'], recommendedRoles: ['primary-headline', 'supporting'] },
  { id: 'outfit', displayName: 'Outfit', fontFamily: 'Outfit', category: 'modern-geometric', weights: [400, 600, 700, 800, 900], license: 'OFL-1.1', locallyBundled: false, characteristics: ['geometric', 'minimal'], recommendedRoles: ['primary-headline', 'supporting', 'label'] },
  { id: 'poppins', displayName: 'Poppins', fontFamily: 'Poppins', category: 'modern-geometric', weights: [400, 600, 700, 800, 900], license: 'OFL-1.1', locallyBundled: false, characteristics: ['geometric', 'playful', 'bold'], recommendedRoles: ['primary-headline', 'supporting'] },
  { id: 'urbanist', displayName: 'Urbanist', fontFamily: 'Urbanist', category: 'modern-geometric', weights: [400, 600, 700, 800, 900], license: 'OFL-1.1', locallyBundled: false, characteristics: ['geometric', 'minimal', 'elegant'], recommendedRoles: ['primary-headline', 'supporting'] },
  { id: 'manrope', displayName: 'Manrope', fontFamily: 'Manrope', category: 'modern-geometric', weights: [400, 600, 700, 800], license: 'OFL-1.1', locallyBundled: false, characteristics: ['geometric', 'humanist', 'minimal'], recommendedRoles: ['supporting', 'label', 'caption'] },
  { id: 'plus-jakarta-sans', displayName: 'Plus Jakarta Sans', fontFamily: 'Plus Jakarta Sans', category: 'modern-geometric', weights: [400, 600, 700, 800], license: 'OFL-1.1', locallyBundled: false, characteristics: ['geometric', 'minimal', 'editorial'], recommendedRoles: ['primary-headline', 'supporting'] },
  { id: 'dm-sans', displayName: 'DM Sans', fontFamily: 'DM Sans', category: 'modern-geometric', weights: [400, 500, 700], license: 'OFL-1.1', locallyBundled: false, characteristics: ['geometric', 'minimal'], recommendedRoles: ['supporting', 'label', 'caption'] },
  { id: 'lexend', displayName: 'Lexend', fontFamily: 'Lexend', category: 'modern-geometric', weights: [400, 600, 700, 800], license: 'OFL-1.1', locallyBundled: false, characteristics: ['geometric', 'humanist', 'minimal'], recommendedRoles: ['supporting', 'caption'] },
  { id: 'syne', displayName: 'Syne', fontFamily: 'Syne', category: 'modern-geometric', weights: [400, 600, 700, 800], license: 'OFL-1.1', locallyBundled: false, characteristics: ['extended', 'editorial', 'playful'], recommendedRoles: ['primary-headline', 'accent'] },
  { id: 'unbounded', displayName: 'Unbounded', fontFamily: 'Unbounded', category: 'modern-geometric', weights: [400, 600, 700, 800, 900], license: 'OFL-1.1', locallyBundled: false, characteristics: ['extended', 'bold', 'high-impact'], recommendedRoles: ['primary-headline'] },

  // Minimal & professional (8)
  { id: 'inter', displayName: 'Inter', fontFamily: 'Inter', category: 'minimal-professional', weights: [400, 600, 700, 800, 900], license: 'OFL-1.1', locallyBundled: true, characteristics: ['minimal', 'humanist', 'bold'], recommendedRoles: ['primary-headline', 'supporting', 'label', 'caption'] },
  { id: 'ibm-plex-sans', displayName: 'IBM Plex Sans', fontFamily: 'IBM Plex Sans', category: 'minimal-professional', weights: [400, 500, 600, 700], license: 'OFL-1.1', locallyBundled: false, characteristics: ['minimal', 'technical', 'humanist'], recommendedRoles: ['supporting', 'label', 'caption'] },
  { id: 'work-sans', displayName: 'Work Sans', fontFamily: 'Work Sans', category: 'minimal-professional', weights: [400, 600, 700, 800, 900], license: 'OFL-1.1', locallyBundled: false, characteristics: ['minimal', 'editorial'], recommendedRoles: ['primary-headline', 'supporting'] },
  { id: 'public-sans', displayName: 'Public Sans', fontFamily: 'Public Sans', category: 'minimal-professional', weights: [400, 600, 700, 800], license: 'OFL-1.1', locallyBundled: false, characteristics: ['minimal', 'humanist'], recommendedRoles: ['supporting', 'label'] },
  { id: 'figtree', displayName: 'Figtree', fontFamily: 'Figtree', category: 'minimal-professional', weights: [400, 600, 700, 800, 900], license: 'OFL-1.1', locallyBundled: false, characteristics: ['minimal', 'geometric', 'humanist'], recommendedRoles: ['supporting', 'caption'] },
  { id: 'source-sans-3', displayName: 'Source Sans 3', fontFamily: 'Source Sans 3', category: 'minimal-professional', weights: [400, 600, 700, 800, 900], license: 'OFL-1.1', locallyBundled: false, characteristics: ['humanist', 'minimal'], recommendedRoles: ['supporting', 'caption'] },
  { id: 'libre-franklin', displayName: 'Libre Franklin', fontFamily: 'Libre Franklin', category: 'minimal-professional', weights: [400, 600, 700, 800, 900], license: 'OFL-1.1', locallyBundled: false, characteristics: ['editorial', 'minimal', 'bold'], recommendedRoles: ['primary-headline', 'supporting'] },
  { id: 'noto-sans', displayName: 'Noto Sans', fontFamily: 'Noto Sans', category: 'minimal-professional', weights: [400, 600, 700, 800, 900], license: 'OFL-1.1', locallyBundled: false, characteristics: ['minimal', 'humanist'], recommendedRoles: ['supporting', 'caption'] },

  // Luxury & editorial serif (9)
  { id: 'playfair-display', displayName: 'Playfair Display', fontFamily: 'Playfair Display', category: 'luxury-serif', weights: [400, 600, 700, 800, 900], license: 'OFL-1.1', locallyBundled: false, characteristics: ['elegant', 'editorial', 'bold'], recommendedRoles: ['primary-headline', 'accent'] },
  { id: 'bodoni-moda', displayName: 'Bodoni Moda', fontFamily: 'Bodoni Moda', category: 'luxury-serif', weights: [400, 600, 700, 800, 900], license: 'OFL-1.1', locallyBundled: false, characteristics: ['elegant', 'editorial', 'high-impact'], recommendedRoles: ['primary-headline'] },
  { id: 'cormorant-garamond', displayName: 'Cormorant Garamond', fontFamily: 'Cormorant Garamond', category: 'luxury-serif', weights: [400, 500, 600, 700], license: 'OFL-1.1', locallyBundled: false, characteristics: ['elegant', 'editorial', 'minimal'], recommendedRoles: ['primary-headline', 'accent'] },
  { id: 'dm-serif-display', displayName: 'DM Serif Display', fontFamily: 'DM Serif Display', category: 'luxury-serif', weights: [400], license: 'OFL-1.1', locallyBundled: false, characteristics: ['elegant', 'editorial'], recommendedRoles: ['primary-headline'] },
  { id: 'fraunces', displayName: 'Fraunces', fontFamily: 'Fraunces', category: 'luxury-serif', weights: [400, 600, 700, 800, 900], license: 'OFL-1.1', locallyBundled: false, characteristics: ['editorial', 'playful', 'elegant'], recommendedRoles: ['primary-headline'] },
  { id: 'libre-baskerville', displayName: 'Libre Baskerville', fontFamily: 'Libre Baskerville', category: 'luxury-serif', weights: [400, 700], license: 'OFL-1.1', locallyBundled: false, characteristics: ['elegant', 'editorial'], recommendedRoles: ['secondary-headline', 'accent'] },
  { id: 'prata', displayName: 'Prata', fontFamily: 'Prata', category: 'luxury-serif', weights: [400], license: 'OFL-1.1', locallyBundled: false, characteristics: ['elegant', 'minimal'], recommendedRoles: ['primary-headline'] },
  { id: 'instrument-serif', displayName: 'Instrument Serif', fontFamily: 'Instrument Serif', category: 'luxury-serif', weights: [400], license: 'OFL-1.1', locallyBundled: false, characteristics: ['elegant', 'editorial', 'condensed'], recommendedRoles: ['primary-headline', 'accent'] },
  { id: 'gfs-didot', displayName: 'GFS Didot', fontFamily: 'GFS Didot', category: 'luxury-serif', weights: [400], license: 'OFL-1.1', locallyBundled: false, characteristics: ['elegant', 'editorial'], recommendedRoles: ['primary-headline'] },

  // Expressive & creative (8)
  { id: 'rubik-mono-one', displayName: 'Rubik Mono One', fontFamily: 'Rubik Mono One', category: 'expressive-creative', weights: [400], license: 'OFL-1.1', locallyBundled: false, characteristics: ['bold', 'extended', 'high-impact'], recommendedRoles: ['primary-headline'] },
  { id: 'righteous', displayName: 'Righteous', fontFamily: 'Righteous', category: 'expressive-creative', weights: [400], license: 'OFL-1.1', locallyBundled: false, characteristics: ['playful', 'geometric', 'bold'], recommendedRoles: ['primary-headline'] },
  { id: 'bangers', displayName: 'Bangers', fontFamily: 'Bangers', category: 'expressive-creative', weights: [400], license: 'OFL-1.1', locallyBundled: false, characteristics: ['playful', 'high-impact', 'condensed'], recommendedRoles: ['primary-headline', 'accent'] },
  { id: 'staatliches', displayName: 'Staatliches', fontFamily: 'Staatliches', category: 'expressive-creative', weights: [400], license: 'OFL-1.1', locallyBundled: false, characteristics: ['condensed', 'editorial', 'bold'], recommendedRoles: ['primary-headline'] },
  { id: 'black-ops-one', displayName: 'Black Ops One', fontFamily: 'Black Ops One', category: 'expressive-creative', weights: [400], license: 'OFL-1.1', locallyBundled: false, characteristics: ['bold', 'technical', 'high-impact'], recommendedRoles: ['primary-headline'] },
  { id: 'russo-one', displayName: 'Russo One', fontFamily: 'Russo One', category: 'expressive-creative', weights: [400], license: 'OFL-1.1', locallyBundled: false, characteristics: ['bold', 'technical', 'high-impact'], recommendedRoles: ['primary-headline'] },
  { id: 'alfa-slab-one', displayName: 'Alfa Slab One', fontFamily: 'Alfa Slab One', category: 'expressive-creative', weights: [400], license: 'OFL-1.1', locallyBundled: false, characteristics: ['bold', 'editorial', 'high-impact'], recommendedRoles: ['primary-headline'] },
  { id: 'lilita-one', displayName: 'Lilita One', fontFamily: 'Lilita One', category: 'expressive-creative', weights: [400], license: 'OFL-1.1', locallyBundled: false, characteristics: ['playful', 'bold'], recommendedRoles: ['primary-headline'] },

  // Technical & futuristic (7)
  { id: 'space-mono', displayName: 'Space Mono', fontFamily: 'Space Mono', category: 'technical-futuristic', weights: [400, 700], license: 'OFL-1.1', locallyBundled: false, characteristics: ['technical', 'minimal'], recommendedRoles: ['label', 'caption', 'secondary-headline'] },
  { id: 'jetbrains-mono', displayName: 'JetBrains Mono', fontFamily: 'JetBrains Mono', category: 'technical-futuristic', weights: [400, 600, 700], license: 'OFL-1.1', locallyBundled: false, characteristics: ['technical', 'minimal'], recommendedRoles: ['label', 'caption'] },
  { id: 'ibm-plex-mono', displayName: 'IBM Plex Mono', fontFamily: 'IBM Plex Mono', category: 'technical-futuristic', weights: [400, 600, 700], license: 'OFL-1.1', locallyBundled: false, characteristics: ['technical', 'editorial'], recommendedRoles: ['label', 'caption'] },
  { id: 'rajdhani', displayName: 'Rajdhani', fontFamily: 'Rajdhani', category: 'technical-futuristic', weights: [400, 600, 700], license: 'OFL-1.1', locallyBundled: false, characteristics: ['technical', 'condensed', 'bold'], recommendedRoles: ['primary-headline', 'label'] },
  { id: 'orbitron', displayName: 'Orbitron', fontFamily: 'Orbitron', category: 'technical-futuristic', weights: [400, 600, 700, 900], license: 'OFL-1.1', locallyBundled: false, characteristics: ['technical', 'extended', 'high-impact'], recommendedRoles: ['primary-headline'] },
  { id: 'chakra-petch', displayName: 'Chakra Petch', fontFamily: 'Chakra Petch', category: 'technical-futuristic', weights: [400, 600, 700], license: 'OFL-1.1', locallyBundled: false, characteristics: ['technical', 'bold'], recommendedRoles: ['primary-headline', 'label'] },
  { id: 'exo-2', displayName: 'Exo 2', fontFamily: 'Exo 2', category: 'technical-futuristic', weights: [400, 600, 700, 800, 900], license: 'OFL-1.1', locallyBundled: false, characteristics: ['technical', 'geometric'], recommendedRoles: ['primary-headline', 'supporting'] },
];

export function listAvailableFonts(options?: {
  category?: FontCategory;
  search?: string;
  bundledOnly?: boolean;
}): FontMetadataEntry[] {
  const query = options?.search?.trim().toLowerCase() ?? '';
  return FONT_REGISTRY.filter((entry) => {
    if (options?.bundledOnly && !entry.locallyBundled) return false;
    if (options?.category && entry.category !== options.category) return false;
    if (
      query &&
      !entry.displayName.toLowerCase().includes(query) &&
      !entry.category.toLowerCase().includes(query) &&
      !entry.characteristics.some((c) => c.includes(query))
    ) {
      return false;
    }
    return true;
  });
}

export function getFontMetadata(fontFamily: string): FontMetadataEntry | undefined {
  return FONT_REGISTRY.find(
    (f) => f.fontFamily.toLowerCase() === fontFamily.toLowerCase()
  );
}
