'use client';

import React, { useMemo, useState } from 'react';
import { FONT_REGISTRY, listAvailableFonts } from '@/engine/typography/FontRegistry';
import { recommendFontPairings } from '@/engine/typography/FontPairingEngine';
import { COLOUR_HARMONIES, generatePaletteBatch } from '@/engine/colour/PaletteGenerator';
import { evaluateColourContrast } from '@/engine/colour/ContrastAnalyzer';
import { STYLE_PRESETS } from '@/engine/styling/StylePresetRegistry';
import {
  applyPresetToLayer,
  generateStyleVariations,
  type StyleVariation,
} from '@/engine/styling/StyleVariationEngine';
import {
  SUPPORTED_FONT_WEIGHTS,
  type BillboardConfig,
  type TextAlignment,
  type TextCase,
  type TextLayerConfig,
} from '@/types/billboard';
import type {
  ColourHarmony,
  ExtractedVideoColours,
  FontCategory,
  PropertyLockKey,
  StylePresetCategory,
} from '@/types/phase3';

type EditorTab = 'typography' | 'colours' | 'styles' | 'layers';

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
}: Phase3ControlsProps) {
  const [tab, setTab] = useState<EditorTab>('typography');
  const [fontSearch, setFontSearch] = useState('');
  const [fontCategory, setFontCategory] = useState<FontCategory | 'all'>('all');
  const [hexDraft, setHexDraft] = useState(activeLayer.color);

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
      }).slice(0, 24),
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

  const availableWeights = SUPPORTED_FONT_WEIGHTS[activeLayer.fontFamily] ?? [400];

  return (
    <div className="lg:col-span-2 rounded-lg border border-zinc-800 bg-zinc-900/40 p-4 flex flex-col gap-3">
      {/* Header + Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-2.5">
        <div className="flex items-center gap-1.5 text-xs">
          {(['typography', 'colours', 'styles', 'layers'] as EditorTab[]).map((t) => (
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
                  const ws = SUPPORTED_FONT_WEIGHTS[ff] ?? [400];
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
            <div className="flex items-end">
              <button
                type="button"
                onClick={() => onUpdateLayer({ scale: 1.05, rotation: 0, position: { x: 0.5, y: 0.3 }, fontSize: 0.14 })}
                className="w-full px-2 py-1 rounded border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200"
              >
                Fit Frame
              </button>
            </div>
          </div>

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
                if (res) setExtracted(res);
              }}
              className="px-2.5 py-1 rounded bg-zinc-100 text-zinc-950 font-medium hover:bg-white"
            >
              Analyze Video Background
            </button>
            <button
              type="button"
              onClick={() => setPaletteSeed((s) => s + 137)}
              className="px-2.5 py-1 rounded border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200"
            >
              Regenerate Palettes
            </button>
            <span className="text-[11px] font-mono text-zinc-400 ml-auto">
              Contrast: {contrast.ratio}:1 ({contrast.passesLargeText ? 'AA OK' : 'Low'})
            </span>
          </div>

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
                className="px-2 py-1.5 rounded border border-zinc-800 bg-zinc-950 hover:border-zinc-600 text-left text-[11px] truncate"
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
