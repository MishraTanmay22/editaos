export type FontCategory =
  | 'bold-editorial'
  | 'modern-geometric'
  | 'minimal-professional'
  | 'luxury-serif'
  | 'expressive-creative'
  | 'technical-futuristic';

export type TypographyRole =
  | 'primary-headline'
  | 'secondary-headline'
  | 'supporting'
  | 'label'
  | 'accent'
  | 'caption';

export interface FontMetadataEntry {
  id: string;
  displayName: string;
  fontFamily: string;
  category: FontCategory;
  weights: readonly number[];
  license: 'OFL-1.1';
  /** True when WOFF2 assets are locally bundled in the app via @fontsource */
  locallyBundled: boolean;
  characteristics: readonly string[];
  recommendedRoles: readonly TypographyRole[];
}

export interface FontPairingRecommendation {
  id: string;
  headlineFamily: string;
  supportingFamily: string;
  mood: string;
  contrastReason: string;
}

export interface GradientStop {
  color: string;
  position: number;
  opacity?: number;
}

export interface TextGradientConfig {
  type: 'linear' | 'radial';
  angleDeg: number;
  stops: GradientStop[];
}

export interface TextOutlineConfig {
  enabled: boolean;
  color: string;
  /** Relative to font size (e.g. 0.04 = 4% of font size) */
  widthRatio: number;
  opacity: number;
  outlineOnly: boolean;
}

export interface TextShadowConfig {
  enabled: boolean;
  color: string;
  blurRatio: number;
  offsetXRatio: number;
  offsetYRatio: number;
  opacity: number;
}

export interface TextExtrusionConfig {
  enabled: boolean;
  color: string;
  depthSteps: number;
  stepOffsetXRatio: number;
  stepOffsetYRatio: number;
}

export type ColourHarmony =
  | 'monochromatic'
  | 'analogous'
  | 'complementary'
  | 'split-complementary'
  | 'triadic'
  | 'tetradic'
  | 'neutral-accent'
  | 'high-contrast-editorial'
  | 'warm-cinematic'
  | 'cool-cinematic'
  | 'muted-editorial'
  | 'vibrant-digital'
  | 'pastel'
  | 'earth-tone'
  | 'luxury-minimal'
  | 'neon-accent'
  | 'duotone';

export type ColourMode =
  | 'auto'
  | 'video-derived'
  | 'contrast-first'
  | 'editorial'
  | 'brand'
  | 'random-curated'
  | 'manual';

export interface RGBColour {
  r: number;
  g: number;
  b: number;
}

export interface HSLColour {
  h: number;
  s: number;
  l: number;
}

export interface OKLabColour {
  L: number;
  a: number;
  b: number;
}

export interface OKLCHColour {
  L: number;
  C: number;
  h: number;
}

export interface GeneratedPalette {
  id: string;
  seed: number;
  harmony: ColourHarmony;
  mood: string;
  primary: string;
  secondary: string;
  accent: string;
  outline: string;
  shadow: string;
  lightNeutral: string;
  darkNeutral: string;
  gradientStops: [GradientStop, GradientStop];
}

export interface ExtractedVideoColours {
  dominantBackground: string;
  secondaryBackground: string;
  highlight: string;
  shadow: string;
  averageLuminance: number;
  palette: string[];
  sampleCount: number;
}

export type PropertyLockKey =
  | 'content'
  | 'fontFamily'
  | 'fontWeight'
  | 'color'
  | 'fontSize'
  | 'position'
  | 'rotation'
  | 'styling'
  | 'layerOrder';

export type StylePresetCategory =
  | 'bold-editorial'
  | 'minimal-premium'
  | 'luxury-editorial'
  | 'modern-technology'
  | 'documentary'
  | 'high-impact-creator'
  | 'outline-billboard'
  | 'gradient-billboard'
  | 'monochrome'
  | 'experimental-editorial';

export interface StylePreset {
  id: string;
  name: string;
  category: StylePresetCategory;
  fontFamily: string;
  fontWeight: number;
  fontSize: number;
  letterSpacing: number;
  lineHeight: number;
  textCase: 'none' | 'uppercase' | 'lowercase';
  alignment: 'left' | 'center' | 'right';
  harmony: ColourHarmony;
  fillMode: 'solid' | 'gradient';
  outlineOnly?: boolean;
  outlineEnabled?: boolean;
  shadowEnabled?: boolean;
  extrusionEnabled?: boolean;
  defaultColor?: string;
  defaultGradient?: [string, string];
  positionY: number;
  scale: number;
  rotation: number;
}
