'use client';

import React, { useMemo, useRef, useState } from 'react';
import { FONT_REGISTRY, getFontMetadata, listAvailableFonts } from '@/engine/typography/FontRegistry';
import { recommendFontPairings } from '@/engine/typography/FontPairingEngine';
import { calculateAutoTextSize } from '@/engine/typography/TextSizingEngine';
import { COLOUR_HARMONIES, generatePaletteBatch } from '@/engine/colour/PaletteGenerator';
import { evaluateColourContrast } from '@/engine/colour/ContrastAnalyzer';
import { STYLE_PRESETS } from '@/engine/styling/StylePresetRegistry';
import {
  applyPresetToLayer,
  generateStyleVariations,
  type StyleVariation,
} from '@/engine/styling/StyleVariationEngine';
import type {
  BillboardConfig,
  SubjectBounds,
  TextAlignment,
  TextCase,
  TextLayerConfig,
} from '@/types/billboard';
import {
  ANIMATION_PRESETS,
  createDefaultAnimationConfig,
} from '@/engine/animation/AnimationPresets';
import type {
  AnimationDirection,
  AnimationPresetId,
  AnimationScope,
  AnimationTrack,
  EasingType,
  MotionGraphicLayer,
  MotionGraphicType,
} from '@/types/phase4';
import type {
  ColourHarmony,
  ExtractedVideoColours,
  FontCategory,
  PropertyLockKey,
  StylePresetCategory,
} from '@/types/phase3';

type EditorTab = 'typography' | 'animation' | 'graphics' | 'colours' | 'styles' | 'layers';

const GRAPHIC_TYPES: readonly MotionGraphicType[] = [
  'line',
  'arrow',
  'underline',
  'highlight-box',
  'info-card',
  'glass-panel',
  'counter',
  'progress-bar',
  'bar-chart',
  'particles',
  'gradient-bg',
  'grain',
];

const LOCK_LABELS: Array<{ key: PropertyLockKey; label: string }> = [
  { key: 'fontFamily', label: 'Font' },
  { key: 'fontWeight', label: 'Weight' },
  { key: 'color', label: 'Colour' },
  { key: 'fontSize', label: 'Size' },
  { key: 'position', label: 'Position' },
  { key: 'rotation', label: 'Rotation' },
  { key: 'styling', label: 'Styling' },
];

interface Phase3ControlsProps {
  billboardConfig: BillboardConfig;
  activeLayer: TextLayerConfig;
  onUpdateLayer: (updates: Partial<Omit<TextLayerConfig, 'id' | 'type'>>) => void;
  onSelectLayer: (layerId: string) => void;
  onAddTextLayer: () => void;
  onDuplicateLayer: () => void;
  onDeleteLayer: (layerId: string) => void;
  onToggleVisibility: (layerId: string) => void;
  onToggleFront: () => void;
  textInFront: boolean;
  onReset: () => void;
  onExtractColours: () => ExtractedVideoColours | null;
  onAnalyzeVideoColours: () => Promise<ExtractedVideoColours | null>;
  subjectBounds: SubjectBounds | null;
  videoWidth: number;
  videoHeight: number;
  videoDurationSec: number;
  currentTimeSec: number;
  onSeek: (timeSec: number) => void;
  graphicLayers: MotionGraphicLayer[];
  onChangeGraphicLayers: (layers: MotionGraphicLayer[]) => void;
  animationTracks: AnimationTrack[];
  onChangeAnimationTracks: (tracks: AnimationTrack[]) => void;
}

export default function Phase3Controls({
  billboardConfig,
  activeLayer,
  onUpdateLayer,
  onSelectLayer,
  onAddTextLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onToggleVisibility,
  onToggleFront,
  textInFront,
  onReset,
  onExtractColours,
  onAnalyzeVideoColours,
  subjectBounds,
  videoWidth,
  videoHeight,
  videoDurationSec,
  currentTimeSec,
  onSeek,
  graphicLayers,
  onChangeGraphicLayers,
  animationTracks,
  onChangeAnimationTracks,
}: Phase3ControlsProps) {
  const [tab, setTab] = useState<EditorTab>('typography');
  const [fontSearch, setFontSearch] = useState('');
  const [fontCategory, setFontCategory] = useState<FontCategory | 'all'>('all');
  const [hexDraft, setHexDraft] = useState(activeLayer.color);
  const [isAnalyzingVideo, setIsAnalyzingVideo] = useState(false);
  const [colourAnalysisStatus, setColourAnalysisStatus] = useState<string | null>(null);
  const [sizingNote, setSizingNote] = useState<string | null>(null);
  const [kfProperty, setKfProperty] = useState<AnimationTrack['property']>('x');
  const analysisReqRef = useRef(0);

  const [harmony, setHarmony] = useState<ColourHarmony>('high-contrast-editorial');
  const [paletteSeed, setPaletteSeed] = useState(101);
  const [brandHex, setBrandHex] = useState('');
  const [extracted, setExtracted] = useState<ExtractedVideoColours | null>(null);

  const [presetCategory, setPresetCategory] = useState<StylePresetCategory | 'all'>('all');
  const [variationSeed, setVariationSeed] = useState(42);
  const [variations, setVariations] = useState<StyleVariation[]>([]);
  const [locks, setLocks] = useState<Set<PropertyLockKey>>(() => new Set());

  const filteredFonts = useMemo(
    () =>
      listAvailableFonts({
        category: fontCategory === 'all' ? undefined : fontCategory,
        search: fontSearch,
      }),
    [fontCategory, fontSearch]
  );

  const pairings = useMemo(
    () => recommendFontPairings(activeLayer.fontFamily),
    [activeLayer.fontFamily]
  );

  const palettes = useMemo(
    () =>
      generatePaletteBatch({
        startSeed: paletteSeed,
        count: 8,
        harmony,
        baseHex: /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(brandHex) ? brandHex : undefined,
        backgroundHex: extracted?.dominantBackground,
      }),
    [paletteSeed, harmony, brandHex, extracted]
  );

  const contrast = useMemo(
    () =>
      evaluateColourContrast(
        activeLayer.color,
        extracted?.dominantBackground ?? '#101014'
      ),
    [activeLayer.color, extracted]
  );

  const filteredPresets = useMemo(
    () =>
      presetCategory === 'all'
        ? STYLE_PRESETS
        : STYLE_PRESETS.filter((p) => p.category === presetCategory),
    [presetCategory]
  );

  const toggleLock = (key: PropertyLockKey) => {
    setLocks((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const textLayers = billboardConfig.layers.filter(
    (l): l is TextLayerConfig => l.type === 'text'
  );

  const availableWeights = getFontMetadata(activeLayer.fontFamily)?.weights ?? [400];

  const runAutoSize = (strategy: 'fit-width' | 'oversized-editorial' | 'subject-relative') => {
    const bounds: SubjectBounds = subjectBounds ?? {
      minX: 0.25,
      minY: 0.15,
      maxX: 0.75,
      maxY: 0.85,
      width: 0.5,
      height: 0.7,
      centerX: 0.5,
      centerY: 0.5,
      coverage: 0.22,
      isEmpty: false,
    };
    const res = calculateAutoTextSize({
      text: activeLayer.content || 'BILLBOARD',
      bounds,
      frameWidth: videoWidth || 1280,
      frameHeight: videoHeight || 720,
      fontFamily: activeLayer.fontFamily,
      fontWeight: activeLayer.fontWeight,
      letterSpacing: activeLayer.letterSpacing,
      strategy,
    });
    const updates: Partial<Omit<TextLayerConfig, 'id' | 'type'>> = {};
    if (!locks.has('fontSize')) updates.fontSize = res.fontSize;
    if (!locks.has('position')) updates.position = { x: activeLayer.position.x, y: res.positionY };
    if (res.wrappedText && res.wrappedText !== activeLayer.content) {
      updates.content = res.wrappedText;
    }
    onUpdateLayer(updates);
    setSizingNote(`${res.framing} — ${res.reasoning}`);
  };

  return (
    <div className="lg:col-span-2 rounded-lg border border-zinc-800 bg-zinc-900/40 p-4 flex flex-col gap-3">
      {/* Header + Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-2.5">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {(['typography', 'animation', 'graphics', 'colours', 'styles', 'layers'] as EditorTab[]).map((t) => (
            <button
              key={t}
              type="button"
              data-testid={`tab-${t}`}
              onClick={() => setTab(t)}
              className={`px-2.5 py-1 rounded capitalize transition-colors ${
                tab === t
                  ? 'bg-zinc-100 text-zinc-950 font-medium'
                  : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={onToggleFront}
            className="px-2 py-1 rounded border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-300"
          >
            {textInFront ? 'Send Behind Speaker' : 'Bring In Front (Debug)'}
          </button>
          <button
            type="button"
            onClick={onReset}
            className="px-2 py-1 rounded border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-300"
          >
            Reset
          </button>
        </div>
      </div>

      {/* TYPOGRAPHY TAB */}
      {tab === 'typography' && (
        <div className="flex flex-col gap-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <label className="sm:col-span-2 flex flex-col gap-1">
              <span className="text-zinc-400">Text Content (Multiline)</span>
              <textarea
                rows={2}
                value={activeLayer.content}
                onChange={(e) => onUpdateLayer({ content: e.target.value })}
                className="px-2.5 py-1.5 rounded bg-zinc-950 border border-zinc-700 text-zinc-100 resize-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-zinc-400">Font ({FONT_REGISTRY.length} catalog)</span>
              <select
                data-testid="font-select"
                value={activeLayer.fontFamily}
                onChange={(e) => {
                  const ff = e.target.value;
                  const ws = getFontMetadata(ff)?.weights ?? [400];
                  onUpdateLayer({
                    fontFamily: ff,
                    fontWeight: ws.includes(activeLayer.fontWeight) ? activeLayer.fontWeight : ws[0],
                  });
                }}
                className="px-2 py-1.5 rounded bg-zinc-950 border border-zinc-700 text-zinc-100"
              >
                {FONT_REGISTRY.map((f) => (
                  <option key={f.id} value={f.fontFamily}>
                    {f.displayName}{f.locallyBundled ? ' ★' : ''}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-zinc-400">Weight</span>
              <select
                value={activeLayer.fontWeight}
                onChange={(e) => onUpdateLayer({ fontWeight: parseInt(e.target.value, 10) })}
                className="px-2 py-1.5 rounded bg-zinc-950 border border-zinc-700 text-zinc-100"
              >
                {availableWeights.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="text-zinc-400">Size ({Math.round(activeLayer.fontSize * 100)}%)</span>
              <input type="range" min={0.05} max={0.45} step={0.01} value={activeLayer.fontSize} onChange={(e) => onUpdateLayer({ fontSize: parseFloat(e.target.value) })} className="accent-zinc-200" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-zinc-400">Scale ({activeLayer.scale.toFixed(2)}×)</span>
              <input type="range" min={0.3} max={2.5} step={0.05} value={activeLayer.scale} onChange={(e) => onUpdateLayer({ scale: parseFloat(e.target.value) })} className="accent-zinc-200" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-zinc-400">Rotation ({activeLayer.rotation}°)</span>
              <input type="range" min={-45} max={45} step={1} value={activeLayer.rotation} onChange={(e) => onUpdateLayer({ rotation: parseInt(e.target.value, 10) })} className="accent-zinc-200" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-zinc-400">Opacity ({Math.round(activeLayer.opacity * 100)}%)</span>
              <input type="range" min={0.1} max={1} step={0.05} value={activeLayer.opacity} onChange={(e) => onUpdateLayer({ opacity: parseFloat(e.target.value) })} className="accent-zinc-200" />
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="text-zinc-400">Tracking ({activeLayer.letterSpacing.toFixed(2)})</span>
              <input type="range" min={-0.1} max={0.4} step={0.01} value={activeLayer.letterSpacing} onChange={(e) => onUpdateLayer({ letterSpacing: parseFloat(e.target.value) })} className="accent-zinc-200" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-zinc-400">Line H ({activeLayer.lineHeight.toFixed(2)})</span>
              <input type="range" min={0.7} max={2.0} step={0.05} value={activeLayer.lineHeight} onChange={(e) => onUpdateLayer({ lineHeight: parseFloat(e.target.value) })} className="accent-zinc-200" />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-zinc-400">Align</span>
              <select value={activeLayer.alignment} onChange={(e) => onUpdateLayer({ alignment: e.target.value as TextAlignment })} className="px-2 py-1 rounded bg-zinc-950 border border-zinc-700 text-zinc-100">
                <option value="left">Left</option>
                <option value="center">Center</option>
                <option value="right">Right</option>
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-zinc-400">Case</span>
              <select value={activeLayer.textCase} onChange={(e) => onUpdateLayer({ textCase: e.target.value as TextCase })} className="px-2 py-1 rounded bg-zinc-950 border border-zinc-700 text-zinc-100">
                <option value="none">As Typed</option>
                <option value="uppercase">UPPERCASE</option>
                <option value="lowercase">lowercase</option>
              </select>
            </label>
            <div className="flex items-end gap-1">
              <button
                type="button"
                onClick={() => runAutoSize('fit-width')}
                className="flex-1 px-2 py-1 rounded border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-[11px]"
              >
                Auto Fit
              </button>
              <button
                type="button"
                onClick={() => runAutoSize('subject-relative')}
                className="flex-1 px-2 py-1 rounded border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-[11px]"
              >
                Subject
              </button>
            </div>
          </div>
          {sizingNote && (
            <div className="text-[11px] text-zinc-400">{sizingNote}</div>
          )}

          {/* Advanced Style Toggles: Outline / Shadow / Extrusion */}
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-800">
            <span className="text-zinc-500">Effects:</span>
            <button
              type="button"
              onClick={() =>
                onUpdateLayer({
                  outline: {
                    enabled: !activeLayer.outline?.enabled,
                    color: activeLayer.outline?.color ?? '#09090B',
                    widthRatio: activeLayer.outline?.widthRatio ?? 0.035,
                    opacity: 1,
                    outlineOnly: activeLayer.outline?.outlineOnly ?? false,
                  },
                })
              }
              className={`px-2 py-1 rounded border ${activeLayer.outline?.enabled ? 'border-sky-500 bg-sky-950/40 text-sky-200' : 'border-zinc-700 bg-zinc-900 text-zinc-400'}`}
            >
              Outline
            </button>
            {activeLayer.outline?.enabled && (
              <button
                type="button"
                onClick={() =>
                  onUpdateLayer({
                    outline: { ...activeLayer.outline!, outlineOnly: !activeLayer.outline!.outlineOnly },
                  })
                }
                className={`px-2 py-1 rounded border ${activeLayer.outline.outlineOnly ? 'border-sky-500 bg-sky-950/40 text-sky-200' : 'border-zinc-700 bg-zinc-900 text-zinc-400'}`}
              >
                Hollow Only
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                onUpdateLayer({
                  shadow: {
                    enabled: !activeLayer.shadow?.enabled,
                    color: 'rgba(0,0,0,0.7)',
                    blurRatio: 0.14,
                    offsetXRatio: 0,
                    offsetYRatio: 0.05,
                    opacity: 0.85,
                  },
                })
              }
              className={`px-2 py-1 rounded border ${activeLayer.shadow?.enabled ? 'border-sky-500 bg-sky-950/40 text-sky-200' : 'border-zinc-700 bg-zinc-900 text-zinc-400'}`}
            >
              Shadow
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateLayer({
                  extrusion: {
                    enabled: !activeLayer.extrusion?.enabled,
                    color: activeLayer.extrusion?.color ?? '#18181B',
                    depthSteps: 6,
                    stepOffsetXRatio: 0.008,
                    stepOffsetYRatio: 0.008,
                  },
                })
              }
              className={`px-2 py-1 rounded border ${activeLayer.extrusion?.enabled ? 'border-sky-500 bg-sky-950/40 text-sky-200' : 'border-zinc-700 bg-zinc-900 text-zinc-400'}`}
            >
              3D Depth
            </button>
          </div>

          {/* Searchable Font Browser */}
          <div className="flex flex-col gap-1.5 pt-2 border-t border-zinc-800">
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Search 56 fonts..."
                value={fontSearch}
                onChange={(e) => setFontSearch(e.target.value)}
                className="flex-1 px-2 py-1 rounded bg-zinc-950 border border-zinc-800 text-zinc-200"
              />
              <select
                value={fontCategory}
                onChange={(e) => setFontCategory(e.target.value as FontCategory | 'all')}
                className="px-2 py-1 rounded bg-zinc-950 border border-zinc-800 text-zinc-300"
              >
                <option value="all">All Categories</option>
                <option value="bold-editorial">Bold Editorial</option>
                <option value="modern-geometric">Geometric</option>
                <option value="minimal-professional">Minimal</option>
                <option value="luxury-serif">Luxury Serif</option>
                <option value="expressive-creative">Expressive</option>
                <option value="technical-futuristic">Technical</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto">
              {filteredFonts.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onUpdateLayer({ fontFamily: f.fontFamily, fontWeight: f.weights[0] })}
                  className={`px-2 py-0.5 rounded border text-[11px] ${
                    activeLayer.fontFamily === f.fontFamily
                      ? 'border-zinc-300 bg-zinc-800 text-white'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {f.displayName}{f.locallyBundled ? ' ★' : ''}
                </button>
              ))}
            </div>
            {pairings.length > 0 && (
              <div className="text-[11px] text-zinc-500">
                Pairing: <span className="text-zinc-300">{pairings[0].headlineFamily} + {pairings[0].supportingFamily}</span> ({pairings[0].contrastReason})
              </div>
            )}
          </div>
        </div>
      )}

      {/* ANIMATION TAB (Phase 4 — 30 deterministic presets) */}
      {tab === 'animation' && (() => {
        const anim = activeLayer.animation ?? createDefaultAnimationConfig('smooth-fade', 0);
        const updateAnim = (patch: Partial<typeof anim>) =>
          onUpdateLayer({ animation: { ...anim, ...patch } });
        return (
          <div className="flex flex-col gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="toggle-animation-btn"
                onClick={() => updateAnim({ enabled: !anim.enabled })}
                className={`px-2.5 py-1 rounded border font-medium ${
                  anim.enabled
                    ? 'border-emerald-600 bg-emerald-950/60 text-emerald-300'
                    : 'border-zinc-700 bg-zinc-900 text-zinc-300'
                }`}
              >
                {anim.enabled ? 'Animation: ON' : 'Animation: OFF'}
              </button>
              <button
                type="button"
                onClick={() => onUpdateLayer({ animation: createDefaultAnimationConfig('smooth-fade', 0) })}
                className="px-2 py-1 rounded border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-300"
              >
                Reset Anim
              </button>
              <span className="text-[11px] text-zinc-500 ml-auto">
                {ANIMATION_PRESETS.length} deterministic presets
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="text-zinc-400">Preset</span>
                <select
                  data-testid="animation-preset-select"
                  value={anim.presetId}
                  onChange={(e) => {
                    const presetId = e.target.value as AnimationPresetId;
                    const preset = ANIMATION_PRESETS.find((p) => p.id === presetId);
                    updateAnim({
                      enabled: true,
                      presetId,
                      durationSec: preset?.defaultDurationSec ?? anim.durationSec,
                      easing: preset?.defaultEasing ?? anim.easing,
                      scope: preset?.defaultScope ?? anim.scope,
                      direction: preset?.defaultDirection ?? anim.direction,
                      staggerSec: preset?.defaultStaggerSec ?? anim.staggerSec,
                    });
                  }}
                  className="px-2 py-1.5 rounded bg-zinc-950 border border-zinc-700 text-zinc-100"
                >
                  {ANIMATION_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.category})
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-zinc-400">Easing</span>
                <select
                  value={anim.easing}
                  onChange={(e) => updateAnim({ easing: e.target.value as EasingType })}
                  className="px-2 py-1.5 rounded bg-zinc-950 border border-zinc-700 text-zinc-100"
                >
                  {(['linear','ease-in','ease-out','ease-in-out','overshoot','elastic','bounce','spring','cubic-bezier'] as EasingType[]).map((es) => (
                    <option key={es} value={es}>{es}</option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-zinc-400">Direction / Scope</span>
                <div className="flex gap-1.5">
                  <select
                    value={anim.direction}
                    onChange={(e) => updateAnim({ direction: e.target.value as AnimationDirection })}
                    className="flex-1 px-2 py-1.5 rounded bg-zinc-950 border border-zinc-700 text-zinc-100"
                  >
                    {(['up','down','left','right','center'] as AnimationDirection[]).map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                  <select
                    value={anim.scope}
                    onChange={(e) => updateAnim({ scope: e.target.value as AnimationScope })}
                    className="flex-1 px-2 py-1.5 rounded bg-zinc-950 border border-zinc-700 text-zinc-100"
                  >
                    {(['block','line','word','char'] as AnimationScope[]).map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="text-zinc-400">Duration ({anim.durationSec.toFixed(2)}s)</span>
                <input type="range" min={0.1} max={3} step={0.05} value={anim.durationSec} onChange={(e) => updateAnim({ durationSec: parseFloat(e.target.value) })} className="accent-zinc-200" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-zinc-400">Start ({anim.startTimeSec.toFixed(1)}s)</span>
                <input type="range" min={0} max={Math.max(5, Math.round(videoDurationSec || 30))} step={0.1} value={Math.min(anim.startTimeSec, Math.max(5, videoDurationSec || 30))} onChange={(e) => updateAnim({ startTimeSec: parseFloat(e.target.value) })} className="accent-zinc-200" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-zinc-400">Delay ({anim.delaySec.toFixed(2)}s)</span>
                <input type="range" min={0} max={5} step={0.05} value={anim.delaySec} onChange={(e) => updateAnim({ delaySec: parseFloat(e.target.value) })} className="accent-zinc-200" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-zinc-400">Intensity ({anim.intensity.toFixed(2)}×)</span>
                <input type="range" min={0.2} max={2.0} step={0.05} value={anim.intensity} onChange={(e) => updateAnim({ intensity: parseFloat(e.target.value) })} className="accent-zinc-200" />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="text-zinc-400">End ({anim.endTimeSec !== undefined ? `${anim.endTimeSec.toFixed(1)}s` : 'None'})</span>
                <input
                  type="range"
                  min={0}
                  max={Math.max(5, Math.round(videoDurationSec || 30))}
                  step={0.1}
                  value={anim.endTimeSec ?? Math.max(5, videoDurationSec || 30)}
                  onChange={(e) => updateAnim({ endTimeSec: parseFloat(e.target.value) })}
                  className="accent-zinc-200"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-zinc-400">Exit Dur ({anim.exitDurationSec.toFixed(2)}s)</span>
                <input type="range" min={0} max={3} step={0.05} value={anim.exitDurationSec} onChange={(e) => updateAnim({ exitDurationSec: parseFloat(e.target.value) })} className="accent-zinc-200" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-zinc-400">Stagger ({anim.staggerSec.toFixed(2)}s)</span>
                <input type="range" min={0} max={0.35} step={0.01} value={anim.staggerSec} onChange={(e) => updateAnim({ staggerSec: parseFloat(e.target.value) })} className="accent-zinc-200" />
              </label>
            </div>

            {/* Keyframe Editor (wired live through BillboardPipeline -> BillboardCompositor) */}
            <div className="flex flex-col gap-1.5 pt-2 border-t border-zinc-800">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-zinc-400">Keyframes:</span>
                <select
                  aria-label="Keyframe property"
                  value={kfProperty}
                  onChange={(e) => setKfProperty(e.target.value as AnimationTrack['property'])}
                  className="px-2 py-0.5 rounded bg-zinc-950 border border-zinc-700 text-zinc-100"
                >
                  <option value="x">Position X</option>
                  <option value="y">Position Y</option>
                  <option value="scale">Scale</option>
                  <option value="rotation">Rotation</option>
                  <option value="opacity">Opacity</option>
                </select>
                <button
                  type="button"
                  data-testid="add-keyframe-btn"
                  onClick={() => {
                    const currentVal =
                      kfProperty === 'x'
                        ? activeLayer.position.x
                        : kfProperty === 'y'
                          ? activeLayer.position.y
                          : kfProperty === 'scale'
                            ? activeLayer.scale
                            : kfProperty === 'rotation'
                              ? activeLayer.rotation
                              : activeLayer.opacity;
                    const t = Math.round(currentTimeSec * 100) / 100;
                    const existing = animationTracks.find(
                      (tr) => tr.layerId === activeLayer.id && tr.property === kfProperty
                    );
                    const nextKf = { timeSec: t, value: currentVal, easing: anim.easing };
                    if (existing) {
                      onChangeAnimationTracks(
                        animationTracks.map((tr) =>
                          tr.id === existing.id
                            ? {
                                ...tr,
                                keyframes: [
                                  ...tr.keyframes.filter((k) => Math.abs(k.timeSec - t) > 0.01),
                                  nextKf,
                                ].sort((a, b) => a.timeSec - b.timeSec),
                              }
                            : tr
                        )
                      );
                    } else {
                      onChangeAnimationTracks([
                        ...animationTracks,
                        {
                          id: `trk-${activeLayer.id}-${kfProperty}`,
                          layerId: activeLayer.id,
                          property: kfProperty,
                          keyframes: [nextKf],
                        },
                      ]);
                    }
                  }}
                  className="px-2 py-0.5 rounded bg-zinc-100 text-zinc-950 font-medium hover:bg-white text-[11px]"
                >
                  + KF @ {currentTimeSec.toFixed(1)}s
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeAnimationTracks(
                      animationTracks.filter(
                        (tr) => !(tr.layerId === activeLayer.id && tr.property === kfProperty)
                      )
                    )
                  }
                  className="px-2 py-0.5 rounded border border-zinc-700 bg-zinc-900 text-zinc-300 text-[11px]"
                >
                  Clear {kfProperty}
                </button>
              </div>
              {(() => {
                const tr = animationTracks.find(
                  (t) => t.layerId === activeLayer.id && t.property === kfProperty
                );
                if (!tr || tr.keyframes.length === 0) return null;
                return (
                  <div className="flex flex-wrap gap-1">
                    {tr.keyframes.map((kf) => (
                      <span
                        key={kf.timeSec}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-800 font-mono text-[10px]"
                      >
                        <button type="button" onClick={() => onSeek(kf.timeSec)} className="text-sky-300 hover:underline">
                          {kf.timeSec.toFixed(1)}s: {kf.value.toFixed(2)}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onChangeAnimationTracks(
                              animationTracks.map((t) =>
                                t.id === tr.id
                                  ? { ...t, keyframes: t.keyframes.filter((k) => k.timeSec !== kf.timeSec) }
                                  : t
                              )
                            )
                          }
                          className="text-red-400"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>
        );
      })()}

      {/* GRAPHICS TAB (All 12 Motion Graphic Primitives integrated into live compositor) */}
      {tab === 'graphics' && (
        <div className="flex flex-col gap-2.5 text-xs">
          <div className="flex flex-wrap gap-1">
            {GRAPHIC_TYPES.map((gType) => (
              <button
                key={gType}
                type="button"
                data-testid={`add-graphic-${gType}`}
                onClick={() => {
                  const newG: MotionGraphicLayer = {
                    id: `gfx-${gType}-${Date.now()}`,
                    type: gType,
                    visible: true,
                    opacity: gType === 'grain' ? 0.65 : 0.9,
                    zIndex: 1,
                    x: 0.5,
                    y: gType === 'underline' ? 0.42 : gType === 'progress-bar' ? 0.85 : 0.5,
                    width: gType === 'gradient-bg' || gType === 'grain' || gType === 'particles' ? 1 : 0.42,
                    height: gType === 'gradient-bg' || gType === 'grain' || gType === 'particles' ? 1 : gType === 'line' || gType === 'underline' || gType === 'progress-bar' ? 0.04 : 0.16,
                    color: gType === 'gradient-bg' ? '#1E3A8A' : '#D4F94B',
                    secondaryColor: '#09090B',
                    label: gType === 'info-card' || gType === 'glass-panel' ? 'REELIC' : gType === 'counter' ? '%' : undefined,
                    value: 100,
                    maxValue: 100,
                    startTimeSec: 0,
                    durationSec: 1.0,
                  };
                  onChangeGraphicLayers([...graphicLayers, newG]);
                }}
                className="px-2 py-1 rounded border border-zinc-800 bg-zinc-950 hover:border-zinc-600 text-[11px] capitalize text-zinc-300"
              >
                + {gType}
              </button>
            ))}
          </div>

          {graphicLayers.length === 0 ? (
            <div className="text-[11px] text-zinc-500">
              No motion graphics added. Click any primitive above to composite it behind or in front of the speaker.
            </div>
          ) : (
            <div className="flex flex-col gap-2 max-h-48 overflow-y-auto">
              {graphicLayers.map((g) => {
                const patchGraphic = (patch: Partial<MotionGraphicLayer>) =>
                  onChangeGraphicLayers(
                    graphicLayers.map((item) =>
                      item.id === g.id ? { ...item, ...patch } : item
                    )
                  );
                return (
                  <div
                    key={g.id}
                    className="p-2 rounded border border-zinc-800 bg-zinc-950 flex flex-col gap-1.5"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="capitalize font-medium text-zinc-200 flex-1">{g.type}</span>
                      <input
                        type="color"
                        value={g.color}
                        onChange={(e) => patchGraphic({ color: e.target.value })}
                        className="w-6 h-5 rounded bg-zinc-900 border border-zinc-700"
                      />
                      <button
                        type="button"
                        onClick={() => patchGraphic({ zIndex: g.zIndex > 2 ? 1 : 3 })}
                        className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-[10px]"
                      >
                        {g.zIndex > 2 ? 'Front' : 'Behind'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onChangeGraphicLayers([
                            ...graphicLayers,
                            {
                              ...g,
                              id: `gfx-${g.type}-${Date.now()}`,
                              x: Math.min(0.95, g.x + 0.05),
                              y: Math.min(0.95, g.y + 0.05),
                            },
                          ])
                        }
                        className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-[10px]"
                      >
                        Dup
                      </button>
                      <button
                        type="button"
                        onClick={() => patchGraphic({ visible: !g.visible })}
                        className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-[10px]"
                      >
                        {g.visible ? 'Hide' : 'Show'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onChangeGraphicLayers(graphicLayers.filter((item) => item.id !== g.id))
                        }
                        className="px-1.5 py-0.5 rounded bg-red-950/60 border border-red-800 text-red-300 text-[10px]"
                      >
                        Del
                      </button>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5 text-[10px] text-zinc-400">
                      <label className="flex flex-col">
                        X {g.x.toFixed(2)}
                        <input type="range" min={0} max={1} step={0.01} value={g.x} onChange={(e) => patchGraphic({ x: parseFloat(e.target.value) })} className="accent-zinc-300" />
                      </label>
                      <label className="flex flex-col">
                        Y {g.y.toFixed(2)}
                        <input type="range" min={0} max={1} step={0.01} value={g.y} onChange={(e) => patchGraphic({ y: parseFloat(e.target.value) })} className="accent-zinc-300" />
                      </label>
                      <label className="flex flex-col">
                        W {g.width.toFixed(2)}
                        <input type="range" min={0.05} max={1} step={0.01} value={g.width} onChange={(e) => patchGraphic({ width: parseFloat(e.target.value) })} className="accent-zinc-300" />
                      </label>
                      <label className="flex flex-col">
                        H {g.height.toFixed(2)}
                        <input type="range" min={0.02} max={1} step={0.01} value={g.height} onChange={(e) => patchGraphic({ height: parseFloat(e.target.value) })} className="accent-zinc-300" />
                      </label>
                      <label className="flex flex-col">
                        Op {Math.round(g.opacity * 100)}%
                        <input type="range" min={0.05} max={1} step={0.05} value={g.opacity} onChange={(e) => patchGraphic({ opacity: parseFloat(e.target.value) })} className="accent-zinc-300" />
                      </label>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[10px] text-zinc-400">
                      <label className="flex items-center gap-1">
                        Start
                        <input type="number" step={0.1} min={0} value={g.startTimeSec} onChange={(e) => patchGraphic({ startTimeSec: Math.max(0, parseFloat(e.target.value) || 0) })} className="w-12 px-1 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-zinc-200" />
                      </label>
                      <label className="flex items-center gap-1">
                        Dur
                        <input type="number" step={0.1} min={0.1} value={g.durationSec} onChange={(e) => patchGraphic({ durationSec: Math.max(0.1, parseFloat(e.target.value) || 0.5) })} className="w-12 px-1 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-zinc-200" />
                      </label>
                      {g.type === 'gradient-bg' && (
                        <input type="color" value={g.secondaryColor ?? '#09090B'} onChange={(e) => patchGraphic({ secondaryColor: e.target.value })} className="w-6 h-4 rounded bg-zinc-900 border border-zinc-700" />
                      )}
                      {(g.type === 'info-card' || g.type === 'glass-panel' || g.type === 'counter') && (
                        <input type="text" placeholder="Label" value={g.label ?? ''} onChange={(e) => patchGraphic({ label: e.target.value })} className="w-20 px-1 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-zinc-200" />
                      )}
                      {(g.type === 'counter' || g.type === 'progress-bar') && (
                        <>
                          <input type="number" placeholder="Val" value={g.value ?? 100} onChange={(e) => patchGraphic({ value: parseFloat(e.target.value) || 0 })} className="w-12 px-1 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-zinc-200" />
                          <input type="number" placeholder="Max" value={g.maxValue ?? 100} onChange={(e) => patchGraphic({ maxValue: Math.max(1, parseFloat(e.target.value) || 100) })} className="w-12 px-1 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-zinc-200" />
                        </>
                      )}
                      {g.type === 'bar-chart' && (
                        <input type="text" placeholder="0.3,0.7,0.5,0.9" value={(g.values ?? [0.4, 0.7, 0.55, 0.9]).join(',')} onChange={(e) => patchGraphic({ values: e.target.value.split(',').map((s) => Math.max(0.05, Math.min(1, parseFloat(s.trim()) || 0.5))) })} className="w-28 px-1 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-zinc-200" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* COLOURS TAB */}
      {tab === 'colours' && (
        <div className="flex flex-col gap-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="flex flex-col gap-1">
              <span className="text-zinc-400">Text Colour</span>
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={activeLayer.color}
                  onChange={(e) => {
                    setHexDraft(e.target.value);
                    onUpdateLayer({ fillMode: 'solid', color: e.target.value });
                  }}
                  className="h-7 w-9 rounded bg-zinc-950 border border-zinc-700"
                />
                <input
                  type="text"
                  aria-label="Custom HEX colour"
                  value={hexDraft}
                  onChange={(e) => {
                    const v = e.target.value;
                    setHexDraft(v);
                    if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(v)) {
                      onUpdateLayer({ fillMode: 'solid', color: v });
                    }
                  }}
                  className="w-full px-2 py-1 rounded bg-zinc-950 border border-zinc-700 font-mono text-zinc-100"
                />
              </div>
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-zinc-400">Harmony (10,000+ palettes)</span>
              <select
                value={harmony}
                onChange={(e) => setHarmony(e.target.value as ColourHarmony)}
                className="px-2 py-1.5 rounded bg-zinc-950 border border-zinc-700 text-zinc-100"
              >
                {COLOUR_HARMONIES.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-zinc-400">Brand Base HEX (Optional)</span>
              <input
                type="text"
                placeholder="#FF5500"
                value={brandHex}
                onChange={(e) => setBrandHex(e.target.value)}
                className="px-2 py-1.5 rounded bg-zinc-950 border border-zinc-700 font-mono text-zinc-100"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="extract-colours-btn"
              onClick={() => {
                const res = onExtractColours();
                if (res) {
                  setExtracted(res);
                  setColourAnalysisStatus(`Analyzed current frame (${res.sampleCount} samples)`);
                }
              }}
              className="px-2.5 py-1 rounded bg-zinc-100 text-zinc-950 font-medium hover:bg-white"
            >
              Analyze Current Frame
            </button>
            <button
              type="button"
              disabled={isAnalyzingVideo}
              data-testid="analyze-video-colours-btn"
              onClick={() => {
                const reqId = ++analysisReqRef.current;
                setIsAnalyzingVideo(true);
                setColourAnalysisStatus('Sampling representative video frames...');
                void onAnalyzeVideoColours()
                  .then((res) => {
                    if (reqId !== analysisReqRef.current) return;
                    if (res) {
                      setExtracted(res);
                      setColourAnalysisStatus(`Representative video palette (${res.sampleCount} bg samples)`);
                    } else {
                      setColourAnalysisStatus('No suitable frames found');
                    }
                  })
                  .catch((err) => {
                    if (reqId !== analysisReqRef.current) return;
                    setColourAnalysisStatus(err instanceof Error ? err.message : 'Analysis failed');
                  })
                  .finally(() => {
                    if (reqId === analysisReqRef.current) setIsAnalyzingVideo(false);
                  });
              }}
              className="px-2.5 py-1 rounded border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-50 text-zinc-200"
            >
              {isAnalyzingVideo ? 'Analyzing...' : 'Analyze Entire Video'}
            </button>
            <button
              type="button"
              onClick={() => setPaletteSeed((s) => s + 137)}
              className="px-2.5 py-1 rounded border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200"
            >
              Regenerate
            </button>
            <span className="text-[11px] font-mono text-zinc-400 ml-auto">
              Contrast: {contrast.ratio}:1 ({contrast.passesLargeText ? 'AA OK' : 'Low'})
            </span>
          </div>
          {colourAnalysisStatus && (
            <div className="text-[11px] text-zinc-400">{colourAnalysisStatus}</div>
          )}

          {extracted && (
            <div className="flex items-center gap-2 pt-1 border-t border-zinc-800">
              <span className="text-zinc-500 text-[11px]">Background swatches:</span>
              {extracted.palette.map((hex) => (
                <span
                  key={hex}
                  title={hex}
                  className="w-5 h-5 rounded border border-zinc-700"
                  style={{ backgroundColor: hex }}
                />
              ))}
              <span className="text-[11px] text-zinc-500 ml-auto">
                Luma: {extracted.averageLuminance}
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {palettes.map((pal) => (
              <div
                key={pal.id}
                className="p-2 rounded border border-zinc-800 bg-zinc-950 flex flex-col gap-1.5"
              >
                <div className="flex h-5 rounded overflow-hidden">
                  <div className="flex-1" style={{ backgroundColor: pal.primary }} />
                  <div className="flex-1" style={{ backgroundColor: pal.secondary }} />
                  <div className="flex-1" style={{ backgroundColor: pal.accent }} />
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setHexDraft(pal.primary);
                      onUpdateLayer({ fillMode: 'solid', color: pal.primary });
                    }}
                    className="flex-1 px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-[10px]"
                  >
                    Solid
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateLayer({
                        fillMode: 'gradient',
                        color: pal.primary,
                        gradient: { type: 'linear', angleDeg: 135, stops: pal.gradientStops },
                      })
                    }
                    className="flex-1 px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-[10px]"
                  >
                    Gradient
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* STYLES TAB */}
      {tab === 'styles' && (
        <div className="flex flex-col gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-zinc-500 mr-1">Locks:</span>
            {LOCK_LABELS.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => toggleLock(item.key)}
                className={`px-2 py-0.5 rounded border text-[11px] ${
                  locks.has(item.key)
                    ? 'border-amber-600 bg-amber-950/50 text-amber-300'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                }`}
              >
                {locks.has(item.key) ? '🔒 ' : ''}{item.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={presetCategory}
              onChange={(e) => setPresetCategory(e.target.value as StylePresetCategory | 'all')}
              className="px-2 py-1 rounded bg-zinc-950 border border-zinc-700 text-zinc-200"
            >
              <option value="all">All Presets ({STYLE_PRESETS.length})</option>
              <option value="bold-editorial">Bold Editorial</option>
              <option value="minimal-premium">Minimal Premium</option>
              <option value="luxury-editorial">Luxury Editorial</option>
              <option value="modern-technology">Modern Tech</option>
              <option value="documentary">Documentary</option>
              <option value="high-impact-creator">High-Impact Creator</option>
              <option value="outline-billboard">Outline Billboard</option>
              <option value="gradient-billboard">Gradient Billboard</option>
              <option value="monochrome">Monochrome</option>
              <option value="experimental-editorial">Experimental</option>
            </select>

            <button
              type="button"
              data-testid="generate-variations-btn"
              onClick={() => {
                const nextSeed = variationSeed + 29;
                setVariationSeed(nextSeed);
                setVariations(
                  generateStyleVariations(
                    activeLayer,
                    nextSeed,
                    locks,
                    extracted?.dominantBackground,
                    6
                  )
                );
              }}
              className="px-2.5 py-1 rounded bg-zinc-100 text-zinc-950 font-medium hover:bg-white"
            >
              Generate Variations
            </button>
          </div>

          {variations.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1 border-t border-zinc-800">
              {variations.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onUpdateLayer(v.layerUpdates)}
                  className="px-2 py-1.5 rounded border border-zinc-700 bg-zinc-950 hover:border-zinc-500 flex items-center gap-2 text-left"
                >
                  <span
                    className="w-3.5 h-3.5 rounded-sm shrink-0"
                    style={{ backgroundColor: v.previewColor }}
                  />
                  <span className="truncate text-[11px]">{v.label}</span>
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 max-h-28 overflow-y-auto pt-1 border-t border-zinc-800">
            {filteredPresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  const updated = applyPresetToLayer(
                    activeLayer,
                    preset,
                    locks,
                    undefined,
                    extracted?.dominantBackground
                  );
                  setHexDraft(updated.color);
                  onUpdateLayer(updated);
                }}
                className="px-2 py-1.5 rounded border border-zinc-800 bg-zinc-950 hover:border-zinc-600 text-left text-[12px] truncate"
                style={{ fontFamily: `"${preset.fontFamily}", sans-serif`, color: preset.defaultColor ?? '#E4E4E7' }}
              >
                {preset.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* LAYERS TAB */}
      {tab === 'layers' && (
        <div className="flex flex-col gap-2.5 text-xs">
          <div className="flex items-center gap-2">
            <button type="button" onClick={onAddTextLayer} className="px-2.5 py-1 rounded bg-zinc-100 text-zinc-950 font-medium hover:bg-white">
              + Add Text Layer
            </button>
            <button type="button" onClick={onDuplicateLayer} className="px-2.5 py-1 rounded border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200">
              Duplicate Active
            </button>
          </div>
          <div className="flex flex-col gap-1.5">
            {textLayers.map((layer) => (
              <div
                key={layer.id}
                className={`px-2.5 py-1.5 rounded border flex items-center gap-2 ${
                  layer.id === activeLayer.id
                    ? 'border-zinc-400 bg-zinc-800/80'
                    : 'border-zinc-800 bg-zinc-950'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectLayer(layer.id)}
                  className="flex-1 text-left truncate"
                >
                  {layer.content || '(empty)'} — <span className="text-zinc-400">{layer.fontFamily}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleVisibility(layer.id)}
                  className="px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-700 text-[10px]"
                >
                  {layer.visible ? 'Hide' : 'Show'}
                </button>
                {textLayers.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteLayer(layer.id)}
                    className="px-1.5 py-0.5 rounded bg-red-950/60 border border-red-800 text-red-300 text-[10px]"
                  >
                    Del
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
