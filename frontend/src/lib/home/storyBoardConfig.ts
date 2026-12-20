// src/lib/home/storyBoardConfig.ts
// Tipos, reexportações e transformações puras do Atelier Story Canvas v3 (12×8).

import {
  DEFAULT_STORY_BACKGROUND,
  isValidStoryBackgroundId,
  PAPER_TONE_PRESETS,
  STORY_BACKGROUND_CATEGORIES,
  STORY_BACKGROUNDS,
  VALID_PAPER_TONES,
  type StoryBackgroundCategory,
  type StoryBackgroundId,
  type StoryPaperTone,
} from './storyBackgrounds';
import {
  STORY_WIDGET_CATALOG,
  STORY_WIDGET_ORDER,
  type StoryWidgetAlign,
  type StoryWidgetMeta,
  type StoryWidgetOptions,
  type StoryWidgetScale,
  type StoryWidgetType,
} from './storyBoardCatalog';
import {
  clampWidgetRect,
  computeEffectiveDesktopRects,
  GRID_COLS,
  GRID_ROWS,
  placeWidgetAt,
  rebalanceBoardWidgets,
  resizeWidgetTo,
  STORY_BOARD_PRESETS,
  type StoryBoardPreset,
  type StoryCanvasStyle,
  type StoryPageFrame,
  type StoryRect,
} from './storyBoardLayout';

export {
  computeEffectiveDesktopRects,
  DEFAULT_STORY_BACKGROUND,
  GRID_COLS,
  GRID_ROWS,
  PAPER_TONE_PRESETS,
  rebalanceBoardWidgets,
  STORY_BACKGROUND_CATEGORIES,
  STORY_BACKGROUNDS,
  STORY_BOARD_PRESETS,
  STORY_WIDGET_CATALOG,
  STORY_WIDGET_ORDER,
  type StoryBackgroundCategory,
  type StoryBackgroundId,
  type StoryBoardPreset,
  type StoryCanvasStyle,
  type StoryPageFrame,
  type StoryPaperTone,
  type StoryRect,
  type StoryWidgetAlign,
  type StoryWidgetMeta,
  type StoryWidgetOptions,
  type StoryWidgetScale,
  type StoryWidgetType,
};

export interface StoryWidgetInstance extends StoryRect {
  id: string;
  type: StoryWidgetType;
  variant: string;
  align: StoryWidgetAlign;
  scale: StoryWidgetScale;
  options?: StoryWidgetOptions;
}

export interface StoryBoardConfig {
  version: 3;
  paperTone: StoryPaperTone;
  backgroundStyle: StoryBackgroundId;
  pageFrame: StoryPageFrame;
  canvasStyle: StoryCanvasStyle;
  widgets: StoryWidgetInstance[];
  moodText: string;
}

export const DEFAULT_MOOD_TEXT = 'Em direção criativa';

const VALID_FRAMES = new Set<StoryPageFrame>(['classic_double', 'hairline', 'none']);
const VALID_STYLES = new Set<StoryCanvasStyle>(['floating', 'hairline', 'glass']);
const VALID_ALIGNS = new Set<StoryWidgetAlign>(['left', 'center', 'right']);
const VALID_SCALES = new Set<StoryWidgetScale>(['sm', 'md', 'lg']);

function isValidWidgetType(value: unknown): value is StoryWidgetType {
  return typeof value === 'string' && value in STORY_WIDGET_CATALOG;
}

function cloneWidget(w: StoryWidgetInstance): StoryWidgetInstance {
  return { ...w, options: w.options ? { ...w.options } : undefined };
}

export function createDefaultBoardConfig(): StoryBoardConfig {
  const preset = STORY_BOARD_PRESETS[0];
  return {
    version: 3,
    paperTone: preset.paperTone,
    backgroundStyle: preset.backgroundStyle,
    pageFrame: preset.pageFrame,
    canvasStyle: preset.canvasStyle,
    widgets: preset.widgets.map(cloneWidget),
    moodText: DEFAULT_MOOD_TEXT,
  };
}

export function applyBoardPreset(current: StoryBoardConfig, presetId: string): StoryBoardConfig {
  const found = STORY_BOARD_PRESETS.find((p) => p.id === presetId);
  if (!found) return current;
  return {
    version: 3,
    paperTone: found.paperTone,
    backgroundStyle: found.backgroundStyle,
    pageFrame: found.pageFrame,
    canvasStyle: found.canvasStyle,
    widgets: found.widgets.map(cloneWidget),
    moodText: current.moodText || DEFAULT_MOOD_TEXT,
  };
}

export function toggleWidgetInBoard(config: StoryBoardConfig, type: StoryWidgetType): StoryBoardConfig {
  if (config.widgets.some((w) => w.type === type)) {
    if (config.widgets.length <= 1) return config;
    const remaining = config.widgets.filter((w) => w.type !== type);
    return { ...config, widgets: rebalanceBoardWidgets(remaining) };
  }
  const meta = STORY_WIDGET_CATALOG[type];
  const nextWidget: StoryWidgetInstance = {
    id: type,
    type,
    variant: meta.defaultVariant,
    col: 1,
    row: 1,
    colSpan: meta.defaultColSpan,
    rowSpan: meta.defaultRowSpan,
    align: meta.defaultAlign,
    scale: meta.defaultScale,
    options: meta.defaultOptions ? { ...meta.defaultOptions } : undefined,
  };
  return { ...config, widgets: rebalanceBoardWidgets([...config.widgets, nextWidget]) };
}

export function updateWidgetInBoard(
  config: StoryBoardConfig,
  id: string,
  patch: Partial<Pick<StoryWidgetInstance, 'variant' | 'align' | 'scale'>>,
): StoryBoardConfig {
  return { ...config, widgets: config.widgets.map((w) => (w.id === id ? { ...w, ...patch } : w)) };
}

export function updateWidgetOptionInBoard(
  config: StoryBoardConfig,
  id: string,
  key: keyof StoryWidgetOptions,
  value: boolean,
): StoryBoardConfig {
  return {
    ...config,
    widgets: config.widgets.map((w) =>
      w.id === id ? { ...w, options: { ...(w.options || {}), [key]: value } } : w,
    ),
  };
}

export function placeWidgetInBoard(
  config: StoryBoardConfig,
  id: string,
  targetCol: number,
  targetRow: number,
): StoryBoardConfig {
  return { ...config, widgets: placeWidgetAt(config.widgets, id, targetCol, targetRow) };
}

export function resizeWidgetInBoard(
  config: StoryBoardConfig,
  id: string,
  nextColSpan: number,
  nextRowSpan: number,
): StoryBoardConfig {
  const target = config.widgets.find((w) => w.id === id);
  if (!target) return config;
  const meta = STORY_WIDGET_CATALOG[target.type];
  return {
    ...config,
    widgets: resizeWidgetTo(config.widgets, id, nextColSpan, nextRowSpan, meta.minColSpan, meta.minRowSpan),
  };
}

export function getVariantLabel(type: StoryWidgetType, variantId: string): string {
  const found = STORY_WIDGET_CATALOG[type].variants.find((v) => v.id === variantId);
  return found?.label || STORY_WIDGET_CATALOG[type].variants[0].label;
}

export function parseStoredBoardConfig(raw: string | null): StoryBoardConfig {
  if (!raw) return createDefaultBoardConfig();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return createDefaultBoardConfig();
    const rec = parsed as Record<string, unknown>;
    if (rec.version !== 3) return createDefaultBoardConfig();

    const paperTone = VALID_PAPER_TONES.has(rec.paperTone as StoryPaperTone) ? (rec.paperTone as StoryPaperTone) : 'theme';
    const backgroundStyle = isValidStoryBackgroundId(rec.backgroundStyle) ? rec.backgroundStyle : DEFAULT_STORY_BACKGROUND;
    const pageFrame = VALID_FRAMES.has(rec.pageFrame as StoryPageFrame) ? (rec.pageFrame as StoryPageFrame) : 'classic_double';
    const canvasStyle = VALID_STYLES.has(rec.canvasStyle as StoryCanvasStyle) ? (rec.canvasStyle as StoryCanvasStyle) : 'floating';
    const rawWidgets = Array.isArray(rec.widgets) ? rec.widgets : [];
    const seen = new Set<StoryWidgetType>();
    const widgets: StoryWidgetInstance[] = [];

    for (const item of rawWidgets) {
      if (!item || typeof item !== 'object') continue;
      const w = item as Record<string, unknown>;
      if (!isValidWidgetType(w.type) || seen.has(w.type)) continue;
      seen.add(w.type);
      const meta = STORY_WIDGET_CATALOG[w.type];
      const variant = meta.variants.some((v) => v.id === w.variant) ? String(w.variant) : meta.defaultVariant;
      const rect = clampWidgetRect(
        {
          col: typeof w.col === 'number' ? w.col : 1,
          row: typeof w.row === 'number' ? w.row : 1,
          colSpan: typeof w.colSpan === 'number' ? w.colSpan : meta.defaultColSpan,
          rowSpan: typeof w.rowSpan === 'number' ? w.rowSpan : meta.defaultRowSpan,
        },
        meta.minColSpan,
        meta.minRowSpan,
      );
      const align = VALID_ALIGNS.has(w.align as StoryWidgetAlign) ? (w.align as StoryWidgetAlign) : meta.defaultAlign;
      const scale = VALID_SCALES.has(w.scale as StoryWidgetScale) ? (w.scale as StoryWidgetScale) : meta.defaultScale;
      const rawOpts = w.options && typeof w.options === 'object' ? (w.options as Record<string, unknown>) : {};
      const options: StoryWidgetOptions = { ...(meta.defaultOptions || {}) };
      for (const k of ['showSolarArc', 'showGreeting', 'showDate', 'showQuoteMark', 'showAuthor', 'subtleWatermark'] as const) {
        if (typeof rawOpts[k] === 'boolean') options[k] = rawOpts[k];
      }
      widgets.push({ id: w.type, type: w.type, variant, ...rect, align, scale, options });
    }
    if (widgets.length === 0) return createDefaultBoardConfig();
    const moodText = typeof rec.moodText === 'string' && rec.moodText.trim() ? rec.moodText.trim().slice(0, 48) : DEFAULT_MOOD_TEXT;
    return { version: 3, paperTone, backgroundStyle, pageFrame, canvasStyle, widgets, moodText };
  } catch {
    return createDefaultBoardConfig();
  }
}
