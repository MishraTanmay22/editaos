import type { StylePreset, StylePresetCategory } from '@/types/phase3';

/**
 * 36 curated, adaptable static typography presets across 10 visual categories.
 * Every preset works with arbitrary text, aspect ratios, and locally generated palettes.
 */
export const STYLE_PRESETS: readonly StylePreset[] = [
  // Bold Editorial (4)
  { id: 'bold-anton-classic', name: 'Editorial Punch', category: 'bold-editorial', fontFamily: 'Anton', fontWeight: 400, fontSize: 0.18, letterSpacing: 0.02, lineHeight: 0.92, textCase: 'uppercase', alignment: 'center', harmony: 'high-contrast-editorial', fillMode: 'solid', defaultColor: '#F7F7F2', positionY: 0.28, scale: 1.05, rotation: 0 },
  { id: 'bold-bebas-tall', name: 'Tall Magazine', category: 'bold-editorial', fontFamily: 'Bebas Neue', fontWeight: 400, fontSize: 0.22, letterSpacing: 0.04, lineHeight: 0.88, textCase: 'uppercase', alignment: 'center', harmony: 'warm-cinematic', fillMode: 'solid', defaultColor: '#FFB703', positionY: 0.27, scale: 1.05, rotation: 0 },
  { id: 'bold-archivo-slab', name: 'Impact Block', category: 'bold-editorial', fontFamily: 'Archivo Black', fontWeight: 400, fontSize: 0.15, letterSpacing: -0.02, lineHeight: 0.95, textCase: 'uppercase', alignment: 'center', harmony: 'complementary', fillMode: 'solid', defaultColor: '#FF595E', positionY: 0.3, scale: 1.05, rotation: 0 },
  { id: 'bold-oswald-press', name: 'Press Headline', category: 'bold-editorial', fontFamily: 'Oswald', fontWeight: 700, fontSize: 0.18, letterSpacing: 0.03, lineHeight: 0.94, textCase: 'uppercase', alignment: 'center', harmony: 'neutral-accent', fillMode: 'solid', defaultColor: '#E63946', positionY: 0.29, scale: 1.05, rotation: 0 },

  // Minimal Premium (4)
  { id: 'min-inter-clean', name: 'Clean Studio', category: 'minimal-premium', fontFamily: 'Inter', fontWeight: 800, fontSize: 0.14, letterSpacing: -0.03, lineHeight: 0.96, textCase: 'uppercase', alignment: 'center', harmony: 'muted-editorial', fillMode: 'solid', defaultColor: '#EDEDEA', positionY: 0.28, scale: 1.0, rotation: 0 },
  { id: 'min-barlow-air', name: 'Quiet Condensed', category: 'minimal-premium', fontFamily: 'Barlow Condensed', fontWeight: 700, fontSize: 0.19, letterSpacing: 0.05, lineHeight: 0.92, textCase: 'uppercase', alignment: 'center', harmony: 'cool-cinematic', fillMode: 'solid', defaultColor: '#DCE6F2', positionY: 0.26, scale: 1.0, rotation: 0 },
  { id: 'min-mont-soft', name: 'Modern Whisper', category: 'minimal-premium', fontFamily: 'Montserrat', fontWeight: 700, fontSize: 0.13, letterSpacing: 0.06, lineHeight: 1.0, textCase: 'uppercase', alignment: 'center', harmony: 'pastel', fillMode: 'solid', defaultColor: '#F2E9E4', positionY: 0.27, scale: 1.0, rotation: 0 },
  { id: 'min-inter-lower', name: 'Lowercase Editorial', category: 'minimal-premium', fontFamily: 'Inter', fontWeight: 700, fontSize: 0.15, letterSpacing: -0.04, lineHeight: 0.95, textCase: 'lowercase', alignment: 'center', harmony: 'monochromatic', fillMode: 'solid', defaultColor: '#D8DEE9', positionY: 0.3, scale: 1.0, rotation: 0 },

  // Luxury Editorial (3)
  { id: 'lux-champagne', name: 'Champagne Glow', category: 'luxury-editorial', fontFamily: 'Montserrat', fontWeight: 600, fontSize: 0.14, letterSpacing: 0.12, lineHeight: 1.0, textCase: 'uppercase', alignment: 'center', harmony: 'luxury-minimal', fillMode: 'solid', defaultColor: '#E5C890', positionY: 0.26, scale: 1.0, rotation: 0 },
  { id: 'lux-ivory', name: 'Ivory Classic', category: 'luxury-editorial', fontFamily: 'Oswald', fontWeight: 500, fontSize: 0.16, letterSpacing: 0.08, lineHeight: 0.98, textCase: 'uppercase', alignment: 'center', harmony: 'earth-tone', fillMode: 'solid', defaultColor: '#F4EAE0', positionY: 0.28, scale: 1.0, rotation: 0 },
  { id: 'lux-obsidian-gold', name: 'Gilded Shadow', category: 'luxury-editorial', fontFamily: 'Barlow Condensed', fontWeight: 800, fontSize: 0.18, letterSpacing: 0.06, lineHeight: 0.92, textCase: 'uppercase', alignment: 'center', harmony: 'luxury-minimal', fillMode: 'solid', shadowEnabled: true, defaultColor: '#D4AF37', positionY: 0.29, scale: 1.05, rotation: 0 },

  // Modern Technology (4)
  { id: 'tech-cyan-pulse', name: 'Electric Slate', category: 'modern-technology', fontFamily: 'Inter', fontWeight: 900, fontSize: 0.15, letterSpacing: -0.04, lineHeight: 0.92, textCase: 'uppercase', alignment: 'center', harmony: 'cool-cinematic', fillMode: 'solid', defaultColor: '#38BDF8', positionY: 0.28, scale: 1.05, rotation: 0 },
  { id: 'tech-mont-grid', name: 'Geometric Grid', category: 'modern-technology', fontFamily: 'Montserrat', fontWeight: 800, fontSize: 0.14, letterSpacing: 0.04, lineHeight: 0.95, textCase: 'uppercase', alignment: 'center', harmony: 'analogous', fillMode: 'solid', defaultColor: '#A78BFA', positionY: 0.27, scale: 1.05, rotation: 0 },
  { id: 'tech-barlow-sharp', name: 'Precision UI', category: 'modern-technology', fontFamily: 'Barlow Condensed', fontWeight: 800, fontSize: 0.19, letterSpacing: 0.03, lineHeight: 0.9, textCase: 'uppercase', alignment: 'center', harmony: 'vibrant-digital', fillMode: 'solid', defaultColor: '#2DD4BF', positionY: 0.28, scale: 1.05, rotation: 0 },
  { id: 'tech-archivo-heavy', name: 'Launch Key', category: 'modern-technology', fontFamily: 'Archivo Black', fontWeight: 400, fontSize: 0.14, letterSpacing: -0.02, lineHeight: 0.96, textCase: 'uppercase', alignment: 'center', harmony: 'split-complementary', fillMode: 'solid', defaultColor: '#60A5FA', positionY: 0.3, scale: 1.0, rotation: 0 },

  // Documentary (3)
  { id: 'doc-newsprint', name: 'Field Report', category: 'documentary', fontFamily: 'Oswald', fontWeight: 600, fontSize: 0.15, letterSpacing: 0.04, lineHeight: 0.98, textCase: 'uppercase', alignment: 'center', harmony: 'earth-tone', fillMode: 'solid', shadowEnabled: true, defaultColor: '#F1FAEE', positionY: 0.26, scale: 1.0, rotation: 0 },
  { id: 'doc-archive', name: 'Archival Print', category: 'documentary', fontFamily: 'Barlow Condensed', fontWeight: 600, fontSize: 0.17, letterSpacing: 0.03, lineHeight: 0.96, textCase: 'uppercase', alignment: 'center', harmony: 'muted-editorial', fillMode: 'solid', defaultColor: '#CBD5E1', positionY: 0.28, scale: 1.0, rotation: 0 },
  { id: 'doc-amber', name: 'Cinema Title', category: 'documentary', fontFamily: 'Bebas Neue', fontWeight: 400, fontSize: 0.2, letterSpacing: 0.06, lineHeight: 0.9, textCase: 'uppercase', alignment: 'center', harmony: 'warm-cinematic', fillMode: 'solid', shadowEnabled: true, defaultColor: '#F4D35E', positionY: 0.27, scale: 1.0, rotation: 0 },

  // High-Impact Creator (4)
  { id: 'creator-lime', name: 'Voltage Pop', category: 'high-impact-creator', fontFamily: 'Anton', fontWeight: 400, fontSize: 0.17, letterSpacing: 0.02, lineHeight: 0.94, textCase: 'uppercase', alignment: 'center', harmony: 'neon-accent', fillMode: 'solid', defaultColor: '#D4F94B', positionY: 0.3, scale: 1.05, rotation: 0 },
  { id: 'creator-coral', name: 'Reel Hook', category: 'high-impact-creator', fontFamily: 'Archivo Black', fontWeight: 400, fontSize: 0.16, letterSpacing: -0.01, lineHeight: 0.92, textCase: 'uppercase', alignment: 'center', harmony: 'vibrant-digital', fillMode: 'solid', shadowEnabled: true, defaultColor: '#FF6B6B', positionY: 0.28, scale: 1.08, rotation: -2 },
  { id: 'creator-hyper', name: 'Neon Magenta', category: 'high-impact-creator', fontFamily: 'Bebas Neue', fontWeight: 400, fontSize: 0.22, letterSpacing: 0.02, lineHeight: 0.88, textCase: 'uppercase', alignment: 'center', harmony: 'neon-accent', fillMode: 'solid', extrusionEnabled: true, defaultColor: '#F72585', positionY: 0.29, scale: 1.05, rotation: 0 },
  { id: 'creator-sun', name: 'Solar Burst', category: 'high-impact-creator', fontFamily: 'Anton', fontWeight: 400, fontSize: 0.18, letterSpacing: 0.01, lineHeight: 0.92, textCase: 'uppercase', alignment: 'center', harmony: 'triadic', fillMode: 'solid', extrusionEnabled: true, defaultColor: '#FFBE0B', positionY: 0.3, scale: 1.05, rotation: 1 },

  // Outline Billboard (4)
  { id: 'out-anton-hollow', name: 'Hollow Giant', category: 'outline-billboard', fontFamily: 'Anton', fontWeight: 400, fontSize: 0.2, letterSpacing: 0.03, lineHeight: 0.9, textCase: 'uppercase', alignment: 'center', harmony: 'high-contrast-editorial', fillMode: 'solid', outlineOnly: true, outlineEnabled: true, defaultColor: '#FFFFFF', positionY: 0.28, scale: 1.08, rotation: 0 },
  { id: 'out-bebas-wire', name: 'Wireframe Tall', category: 'outline-billboard', fontFamily: 'Bebas Neue', fontWeight: 400, fontSize: 0.24, letterSpacing: 0.05, lineHeight: 0.88, textCase: 'uppercase', alignment: 'center', harmony: 'cool-cinematic', fillMode: 'solid', outlineOnly: true, outlineEnabled: true, defaultColor: '#38BDF8', positionY: 0.27, scale: 1.05, rotation: 0 },
  { id: 'out-archivo-ink', name: 'Poster Stroke', category: 'outline-billboard', fontFamily: 'Archivo Black', fontWeight: 400, fontSize: 0.16, letterSpacing: 0.01, lineHeight: 0.94, textCase: 'uppercase', alignment: 'center', harmony: 'complementary', fillMode: 'solid', outlineEnabled: true, defaultColor: '#FDE047', positionY: 0.29, scale: 1.05, rotation: 0 },
  { id: 'out-mont-ghost', name: 'Ghost Frame', category: 'outline-billboard', fontFamily: 'Montserrat', fontWeight: 900, fontSize: 0.15, letterSpacing: 0.04, lineHeight: 0.94, textCase: 'uppercase', alignment: 'center', harmony: 'monochromatic', fillMode: 'solid', outlineOnly: true, outlineEnabled: true, defaultColor: '#E4E4E7', positionY: 0.28, scale: 1.05, rotation: 0 },

  // Gradient Billboard (4)
  { id: 'grad-sunset', name: 'Sunset Fade', category: 'gradient-billboard', fontFamily: 'Anton', fontWeight: 400, fontSize: 0.18, letterSpacing: 0.02, lineHeight: 0.92, textCase: 'uppercase', alignment: 'center', harmony: 'warm-cinematic', fillMode: 'gradient', defaultGradient: ['#FF6B6B', '#FFD166'], positionY: 0.28, scale: 1.05, rotation: 0 },
  { id: 'grad-aurora', name: 'Aurora Drift', category: 'gradient-billboard', fontFamily: 'Bebas Neue', fontWeight: 400, fontSize: 0.22, letterSpacing: 0.03, lineHeight: 0.88, textCase: 'uppercase', alignment: 'center', harmony: 'cool-cinematic', fillMode: 'gradient', defaultGradient: ['#38BDF8', '#A78BFA'], positionY: 0.27, scale: 1.05, rotation: 0 },
  { id: 'grad-cyber', name: 'Prism Pop', category: 'gradient-billboard', fontFamily: 'Archivo Black', fontWeight: 400, fontSize: 0.15, letterSpacing: 0.0, lineHeight: 0.95, textCase: 'uppercase', alignment: 'center', harmony: 'neon-accent', fillMode: 'gradient', defaultGradient: ['#00F5D4', '#9B5DE5'], positionY: 0.29, scale: 1.05, rotation: 0 },
  { id: 'grad-metal', name: 'Brushed Silver', category: 'gradient-billboard', fontFamily: 'Oswald', fontWeight: 700, fontSize: 0.18, letterSpacing: 0.04, lineHeight: 0.92, textCase: 'uppercase', alignment: 'center', harmony: 'high-contrast-editorial', fillMode: 'gradient', defaultGradient: ['#FFFFFF', '#71717A'], positionY: 0.28, scale: 1.05, rotation: 0 },

  // Monochrome (3)
  { id: 'mono-pure-white', name: 'Pure White', category: 'monochrome', fontFamily: 'Anton', fontWeight: 400, fontSize: 0.18, letterSpacing: 0.02, lineHeight: 0.92, textCase: 'uppercase', alignment: 'center', harmony: 'monochromatic', fillMode: 'solid', defaultColor: '#FFFFFF', positionY: 0.28, scale: 1.05, rotation: 0 },
  { id: 'mono-ash', name: 'Studio Ash', category: 'monochrome', fontFamily: 'Inter', fontWeight: 900, fontSize: 0.15, letterSpacing: -0.04, lineHeight: 0.94, textCase: 'uppercase', alignment: 'center', harmony: 'monochromatic', fillMode: 'solid', defaultColor: '#A1A1AA', positionY: 0.29, scale: 1.0, rotation: 0 },
  { id: 'mono-obsidian', name: 'Noir Dark', category: 'monochrome', fontFamily: 'Bebas Neue', fontWeight: 400, fontSize: 0.22, letterSpacing: 0.04, lineHeight: 0.88, textCase: 'uppercase', alignment: 'center', harmony: 'monochromatic', fillMode: 'solid', defaultColor: '#18181B', positionY: 0.28, scale: 1.05, rotation: 0 },

  // Experimental Editorial (3)
  { id: 'exp-tilt-left', name: 'Skewed Left', category: 'experimental-editorial', fontFamily: 'Barlow Condensed', fontWeight: 900, fontSize: 0.2, letterSpacing: 0.02, lineHeight: 0.88, textCase: 'uppercase', alignment: 'left', harmony: 'duotone', fillMode: 'solid', extrusionEnabled: true, defaultColor: '#FB7185', positionY: 0.3, scale: 1.05, rotation: -6 },
  { id: 'exp-right-stack', name: 'Right Editorial', category: 'experimental-editorial', fontFamily: 'Oswald', fontWeight: 700, fontSize: 0.17, letterSpacing: 0.01, lineHeight: 0.9, textCase: 'uppercase', alignment: 'right', harmony: 'tetradic', fillMode: 'solid', defaultColor: '#FDE68A', positionY: 0.32, scale: 1.05, rotation: 0 },
  { id: 'exp-depth-card', name: '3D Poster', category: 'experimental-editorial', fontFamily: 'Archivo Black', fontWeight: 400, fontSize: 0.16, letterSpacing: -0.02, lineHeight: 0.92, textCase: 'uppercase', alignment: 'center', harmony: 'vibrant-digital', fillMode: 'gradient', extrusionEnabled: true, defaultGradient: ['#F472B6', '#38BDF8'], positionY: 0.28, scale: 1.05, rotation: -3 },
];

export function listStylePresets(category?: StylePresetCategory): StylePreset[] {
  if (!category) return [...STYLE_PRESETS];
  return STYLE_PRESETS.filter((p) => p.category === category);
}
