import type {
  AnimationConfig,
  AnimationPresetDefinition,
  AnimationPresetId,
} from '@/types/phase4';

/**
 * 30 genuinely distinct, original, deterministic animation presets.
 */
export const ANIMATION_PRESETS: readonly AnimationPresetDefinition[] = [
  { id: 'smooth-fade', name: 'Smooth Fade', category: 'entrance', defaultDurationSec: 0.6, defaultEasing: 'ease-out', defaultScope: 'block', defaultDirection: 'center', defaultStaggerSec: 0, description: 'Clean opacity fade-in' },
  { id: 'scale-reveal', name: 'Scale Reveal', category: 'entrance', defaultDurationSec: 0.55, defaultEasing: 'ease-out', defaultScope: 'block', defaultDirection: 'center', defaultStaggerSec: 0, description: 'Expands smoothly from compact scale' },
  { id: 'overshoot-pop', name: 'Overshoot Pop', category: 'entrance', defaultDurationSec: 0.55, defaultEasing: 'overshoot', defaultScope: 'block', defaultDirection: 'center', defaultStaggerSec: 0, description: 'Pops past target scale before settling' },
  { id: 'elastic-pop', name: 'Elastic Pop', category: 'entrance', defaultDurationSec: 0.85, defaultEasing: 'elastic', defaultScope: 'block', defaultDirection: 'center', defaultStaggerSec: 0, description: 'Elastic spring settle with secondary oscillation' },
  { id: 'vertical-slide', name: 'Vertical Slide', category: 'entrance', defaultDurationSec: 0.6, defaultEasing: 'cubic-bezier', defaultScope: 'block', defaultDirection: 'up', defaultStaggerSec: 0, description: 'Slides vertically into final rest position' },
  { id: 'horizontal-slide', name: 'Horizontal Slide', category: 'entrance', defaultDurationSec: 0.6, defaultEasing: 'cubic-bezier', defaultScope: 'block', defaultDirection: 'left', defaultStaggerSec: 0, description: 'Glides horizontally into composition' },
  { id: 'blur-reveal', name: 'Blur Reveal', category: 'reveal', defaultDurationSec: 0.7, defaultEasing: 'ease-out', defaultScope: 'block', defaultDirection: 'center', defaultStaggerSec: 0, description: 'Focuses in from soft optical blur' },
  { id: 'word-cascade', name: 'Word Cascade', category: 'kinetic', defaultDurationSec: 0.8, defaultEasing: 'ease-out', defaultScope: 'word', defaultDirection: 'up', defaultStaggerSec: 0.08, description: 'Reveals words sequentially with vertical motion' },
  { id: 'char-cascade', name: 'Character Cascade', category: 'kinetic', defaultDurationSec: 0.9, defaultEasing: 'ease-out', defaultScope: 'char', defaultDirection: 'up', defaultStaggerSec: 0.03, description: 'Per-character staggered rise' },
  { id: 'typewriter', name: 'Typewriter', category: 'kinetic', defaultDurationSec: 0.95, defaultEasing: 'linear', defaultScope: 'char', defaultDirection: 'right', defaultStaggerSec: 0.04, description: 'Crisp sequential character reveal' },
  { id: 'fluid-expansion', name: 'Fluid Expansion', category: 'reveal', defaultDurationSec: 0.7, defaultEasing: 'spring', defaultScope: 'block', defaultDirection: 'center', defaultStaggerSec: 0, description: 'Horizontally stretches and settles organically' },
  { id: 'tracking-expansion', name: 'Tracking Expansion', category: 'reveal', defaultDurationSec: 0.8, defaultEasing: 'ease-out', defaultScope: 'block', defaultDirection: 'center', defaultStaggerSec: 0, description: 'Opens letter spacing into editorial lock' },
  { id: 'masked-reveal', name: 'Masked Reveal', category: 'reveal', defaultDurationSec: 0.65, defaultEasing: 'cubic-bezier', defaultScope: 'block', defaultDirection: 'center', defaultStaggerSec: 0, description: 'Opens from center clip mask outward' },
  { id: 'vertical-wipe', name: 'Vertical Wipe', category: 'reveal', defaultDurationSec: 0.6, defaultEasing: 'ease-in-out', defaultScope: 'block', defaultDirection: 'up', defaultStaggerSec: 0, description: 'Top-to-bottom or bottom-to-top crisp clip wipe' },
  { id: 'horizontal-wipe', name: 'Horizontal Wipe', category: 'reveal', defaultDurationSec: 0.6, defaultEasing: 'ease-in-out', defaultScope: 'block', defaultDirection: 'right', defaultStaggerSec: 0, description: 'Left-to-right horizontal mask wipe' },
  { id: 'diagonal-wipe', name: 'Diagonal Wipe', category: 'reveal', defaultDurationSec: 0.65, defaultEasing: 'ease-in-out', defaultScope: 'block', defaultDirection: 'right', defaultStaggerSec: 0, description: 'Angled editorial reveal wipe' },
  { id: 'rotational-entrance', name: 'Rotational Entrance', category: 'entrance', defaultDurationSec: 0.65, defaultEasing: 'overshoot', defaultScope: 'block', defaultDirection: 'center', defaultStaggerSec: 0, description: 'Rotates swiftly into horizontal balance' },
  { id: 'perspective-flip', name: 'Perspective Flip', category: 'entrance', defaultDurationSec: 0.65, defaultEasing: 'ease-out', defaultScope: 'block', defaultDirection: 'up', defaultStaggerSec: 0, description: 'Simulates vertical card-flip via scaleY + skew' },
  { id: 'bounce-emphasis', name: 'Bounce Emphasis', category: 'emphasis', defaultDurationSec: 0.75, defaultEasing: 'bounce', defaultScope: 'block', defaultDirection: 'up', defaultStaggerSec: 0, description: 'Energetic bounce settle onto baseline' },
  { id: 'pulse-emphasis', name: 'Pulse Emphasis', category: 'continuous', defaultDurationSec: 0.5, defaultEasing: 'ease-in-out', defaultScope: 'block', defaultDirection: 'center', defaultStaggerSec: 0, description: 'Subtle rhythmic scale breathing loop' },
  { id: 'sweep-highlight', name: 'Sweep Highlight', category: 'emphasis', defaultDurationSec: 0.8, defaultEasing: 'ease-in-out', defaultScope: 'block', defaultDirection: 'right', defaultStaggerSec: 0, description: 'Sweeps luminous highlight bar across text' },
  { id: 'gradient-movement', name: 'Gradient Movement', category: 'continuous', defaultDurationSec: 0.5, defaultEasing: 'linear', defaultScope: 'block', defaultDirection: 'right', defaultStaggerSec: 0, description: 'Continuously shifts gradient fill across glyphs' },
  { id: 'outline-reveal', name: 'Outline Reveal', category: 'reveal', defaultDurationSec: 0.7, defaultEasing: 'ease-out', defaultScope: 'block', defaultDirection: 'center', defaultStaggerSec: 0, description: 'Draws outline stroke before solid fill emerges' },
  { id: 'shadow-expansion', name: 'Shadow Expansion', category: 'emphasis', defaultDurationSec: 0.75, defaultEasing: 'ease-out', defaultScope: 'block', defaultDirection: 'down', defaultStaggerSec: 0, description: 'Expands dimensional shadow depth outward' },
  { id: 'split-line-reveal', name: 'Split-Line Reveal', category: 'kinetic', defaultDurationSec: 0.75, defaultEasing: 'cubic-bezier', defaultScope: 'line', defaultDirection: 'up', defaultStaggerSec: 0.12, description: 'Staggers multiline rows into locked grid' },
  { id: 'floating-motion', name: 'Floating Motion', category: 'continuous', defaultDurationSec: 0.5, defaultEasing: 'ease-in-out', defaultScope: 'block', defaultDirection: 'up', defaultStaggerSec: 0, description: 'Gentle sinusoidal vertical hover motion' },
  { id: 'wave-motion', name: 'Wave Motion', category: 'continuous', defaultDurationSec: 0.5, defaultEasing: 'ease-in-out', defaultScope: 'word', defaultDirection: 'up', defaultStaggerSec: 0.08, description: 'Rhythmic wave oscillation with subtle tilt' },
  { id: 'compression-reveal', name: 'Compression Reveal', category: 'reveal', defaultDurationSec: 0.65, defaultEasing: 'spring', defaultScope: 'block', defaultDirection: 'center', defaultStaggerSec: 0, description: 'Compresses wide tracking inward sharply' },
  { id: 'cinematic-slow-reveal', name: 'Cinematic Slow Reveal', category: 'reveal', defaultDurationSec: 1.4, defaultEasing: 'cubic-bezier', defaultScope: 'block', defaultDirection: 'center', defaultStaggerSec: 0, description: 'Slow luxury drift, fade, and focus settle' },
  { id: 'dynamic-word-emphasis', name: 'Dynamic Word Emphasis', category: 'kinetic', defaultDurationSec: 0.8, defaultEasing: 'overshoot', defaultScope: 'word', defaultDirection: 'center', defaultStaggerSec: 0.1, description: 'Staggered punchy scale emphasis per word' },
] as const;

export function getAnimationPreset(id: AnimationPresetId): AnimationPresetDefinition {
  return ANIMATION_PRESETS.find((p) => p.id === id) ?? ANIMATION_PRESETS[0];
}

export function createDefaultAnimationConfig(
  presetId: AnimationPresetId = 'smooth-fade',
  startTimeSec = 0
): AnimationConfig {
  const preset = getAnimationPreset(presetId);
  return {
    enabled: false,
    presetId: preset.id,
    startTimeSec,
    durationSec: preset.defaultDurationSec,
    exitDurationSec: 0.35,
    delaySec: 0,
    intensity: 1,
    direction: preset.defaultDirection,
    easing: preset.defaultEasing,
    scope: preset.defaultScope,
    staggerSec: preset.defaultStaggerSec,
  };
}
