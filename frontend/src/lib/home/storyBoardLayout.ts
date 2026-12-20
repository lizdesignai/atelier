// src/lib/home/storyBoardLayout.ts
// Motor espacial puro (12×8), tons de papel fine-art, presets e auto-preenchimento (96 células).

import type { StoryBackgroundId, StoryPaperTone } from './storyBackgrounds';
import type { StoryWidgetInstance, StoryWidgetType } from './storyBoardConfig';
export const GRID_COLS = 12;
export const GRID_ROWS = 8;

export type StoryPageFrame = 'classic_double' | 'hairline' | 'none';
export type StoryCanvasStyle = 'floating' | 'hairline' | 'glass';

export interface StoryRect { col: number; row: number; colSpan: number; rowSpan: number }

export interface StoryBoardPreset {
  id: string; name: string; subtitle: string;
  paperTone: StoryPaperTone; backgroundStyle: StoryBackgroundId; pageFrame: StoryPageFrame; canvasStyle: StoryCanvasStyle;
  widgets: ReadonlyArray<StoryWidgetInstance>;
}

export const STORY_BOARD_PRESETS: readonly StoryBoardPreset[] = [
  {
    id: 'maison_veronna', name: 'Maison Veronna', subtitle: 'Logo, horologia clássica, frase e galeria',
    paperTone: 'theme', backgroundStyle: 'texture_cotton', pageFrame: 'classic_double', canvasStyle: 'floating',
    widgets: [
      { id: 'brand', type: 'brand', variant: 'full', col: 1, row: 1, colSpan: 7, rowSpan: 2, align: 'left', scale: 'md', options: { subtleWatermark: false } },
      { id: 'clock', type: 'clock', variant: 'classic', col: 1, row: 3, colSpan: 7, rowSpan: 3, align: 'left', scale: 'lg', options: { showSolarArc: false, showGreeting: true, showDate: true } },
      { id: 'quote', type: 'quote', variant: 'plinth', col: 1, row: 6, colSpan: 7, rowSpan: 3, align: 'left', scale: 'md', options: { showQuoteMark: true, showAuthor: true } },
      { id: 'showcase', type: 'showcase', variant: 'passe_partout', col: 8, row: 1, colSpan: 5, rowSpan: 8, align: 'center', scale: 'md' },
    ],
  },
  {
    id: 'monografia_classica', name: 'Monografia', subtitle: 'Composição centralizada sobre algodão marfim',
    paperTone: 'ivory', backgroundStyle: 'texture_linen', pageFrame: 'classic_double', canvasStyle: 'floating',
    widgets: [
      { id: 'brand', type: 'brand', variant: 'full', col: 1, row: 1, colSpan: 12, rowSpan: 2, align: 'center', scale: 'md', options: { subtleWatermark: false } },
      { id: 'clock', type: 'clock', variant: 'classic', col: 1, row: 3, colSpan: 12, rowSpan: 3, align: 'center', scale: 'lg', options: { showSolarArc: false, showGreeting: true, showDate: true } },
      { id: 'quote', type: 'quote', variant: 'centered_poster', col: 1, row: 6, colSpan: 12, rowSpan: 3, align: 'center', scale: 'lg', options: { showQuoteMark: false, showAuthor: true } },
    ],
  },
  {
    id: 'relojoaria_suica', name: 'Relojoaria Suíça', subtitle: 'Mostrador analógico, calendário e mood',
    paperTone: 'theme', backgroundStyle: 'pattern_arch_grid', pageFrame: 'classic_double', canvasStyle: 'hairline',
    widgets: [
      { id: 'brand', type: 'brand', variant: 'emblem', col: 1, row: 1, colSpan: 7, rowSpan: 2, align: 'left', scale: 'md', options: { subtleWatermark: false } },
      { id: 'calendar', type: 'calendar', variant: 'leaf', col: 8, row: 1, colSpan: 5, rowSpan: 3, align: 'right', scale: 'md' },
      { id: 'clock', type: 'clock', variant: 'analog', col: 1, row: 3, colSpan: 7, rowSpan: 4, align: 'left', scale: 'lg', options: { showSolarArc: false, showGreeting: true, showDate: true } },
      { id: 'quote', type: 'quote', variant: 'centered_poster', col: 8, row: 4, colSpan: 5, rowSpan: 5, align: 'center', scale: 'md', options: { showQuoteMark: false, showAuthor: true } },
      { id: 'mood', type: 'mood', variant: 'pill_editorial', col: 1, row: 7, colSpan: 7, rowSpan: 2, align: 'left', scale: 'md' },
    ],
  },
  {
    id: 'galeria_atelier', name: 'Galeria & Atelier', subtitle: 'Galeria em destaque sobre papel obsidiana',
    paperTone: 'obsidian', backgroundStyle: 'dynamic_aurora', pageFrame: 'hairline', canvasStyle: 'floating',
    widgets: [
      { id: 'showcase', type: 'showcase', variant: 'full_bleed', col: 1, row: 1, colSpan: 6, rowSpan: 8, align: 'center', scale: 'md' },
      { id: 'brand', type: 'brand', variant: 'editorial_seal', col: 7, row: 1, colSpan: 6, rowSpan: 2, align: 'right', scale: 'md', options: { subtleWatermark: false } },
      { id: 'quote', type: 'quote', variant: 'minimal_note', col: 7, row: 3, colSpan: 6, rowSpan: 4, align: 'left', scale: 'md', options: { showQuoteMark: false, showAuthor: true } },
      { id: 'mood', type: 'mood', variant: 'stamp', col: 7, row: 7, colSpan: 6, rowSpan: 2, align: 'left', scale: 'md' },
    ],
  },
];

const WIDGET_WEIGHT: Record<StoryWidgetType, number> = {
  clock: 3, quote: 3, calendar: 3, brand: 2, mood: 2, live: 2, showcase: 5,
};

export function rectsOverlap(a: StoryRect, b: StoryRect): boolean {
  return (
    a.col < b.col + b.colSpan && a.col + a.colSpan > b.col &&
    a.row < b.row + b.rowSpan && a.row + a.rowSpan > b.row
  );
}

export function clampWidgetRect(rect: StoryRect, minColSpan = 2, minRowSpan = 1): StoryRect {
  const colSpan = Math.max(minColSpan, Math.min(GRID_COLS, Math.round(rect.colSpan)));
  const rowSpan = Math.max(minRowSpan, Math.min(GRID_ROWS, Math.round(rect.rowSpan)));
  const col = Math.max(1, Math.min(GRID_COLS - colSpan + 1, Math.round(rect.col)));
  const row = Math.max(1, Math.min(GRID_ROWS - rowSpan + 1, Math.round(rect.row)));
  return { col, row, colSpan, rowSpan };
}

export function distributeSpan(weights: number[], total: number): number[] {
  const n = weights.length;
  if (n === 0) return [];
  if (n === 1) return [total];
  const safeWeights = weights.map((w) => Math.max(1, w));
  const sum = safeWeights.reduce((acc, w) => acc + w, 0);
  const raw = safeWeights.map((w) => (w / sum) * total);
  const spans = raw.map((v) => Math.max(1, Math.floor(v)));
  let diff = total - spans.reduce((acc, v) => acc + v, 0);

  if (diff > 0) {
    const order = safeWeights.map((w, i) => ({ i, frac: raw[i] - Math.floor(raw[i]), w }))
      .sort((a, b) => (b.frac - a.frac) || (b.w - a.w));
    for (let k = 0; k < diff; k += 1) spans[order[k % n].i] += 1;
  } else if (diff < 0) {
    const order = spans.map((v, i) => ({ i, v, frac: raw[i] - Math.floor(raw[i]) }))
      .sort((a, b) => (a.frac - b.frac) || (b.v - a.v));
    let idx = 0;
    while (diff < 0 && idx < n * 4) {
      const target = order[idx % n].i;
      if (spans[target] > 1) { spans[target] -= 1; diff += 1; }
      idx += 1;
    }
  }
  return spans;
}

function packBands(
  items: StoryWidgetInstance[],
  bands: StoryWidgetInstance[][],
  startCol: number,
  totalCols: number,
  out: Map<string, StoryRect>,
) {
  const bandWeights = bands.map((b) => Math.max(...b.map((w) => WIDGET_WEIGHT[w.type])));
  const bandHeights = distributeSpan(bandWeights, GRID_ROWS);
  let row = 1;
  bands.forEach((band, bIdx) => {
    const colSpans = distributeSpan(band.map(() => 1), totalCols);
    let col = startCol;
    band.forEach((w, wIdx) => {
      out.set(w.id, { col, row, colSpan: colSpans[wIdx], rowSpan: bandHeights[bIdx] });
      col += colSpans[wIdx];
    });
    row += bandHeights[bIdx];
  });
  return items;
}

/**
 * Reorganiza automaticamente qualquer conjunto de widgets (1..7, com ou sem Galeria)
 * para preencher exatamente 100% da grade 12×8 (96 células) sem sobreposições ou lacunas.
 */
export function rebalanceBoardWidgets(widgets: StoryWidgetInstance[]): StoryWidgetInstance[] {
  if (widgets.length === 0) return [];
  if (widgets.length === 1) {
    return [{ ...widgets[0], col: 1, row: 1, colSpan: GRID_COLS, rowSpan: GRID_ROWS }];
  }

  const out = new Map<string, StoryRect>();
  const showcase = widgets.find((w) => w.type === 'showcase');

  if (showcase) {
    const showcaseSpan = Math.max(4, Math.min(6, showcase.colSpan || 5));
    const onLeft = showcase.col <= 4;
    out.set(showcase.id, {
      col: onLeft ? 1 : GRID_COLS - showcaseSpan + 1,
      row: 1, colSpan: showcaseSpan, rowSpan: GRID_ROWS,
    });
    const sideStart = onLeft ? showcaseSpan + 1 : 1;
    const sideCols = GRID_COLS - showcaseSpan;
    const others = widgets.filter((w) => w.type !== 'showcase');

    if (others.length <= 4) {
      const heights = distributeSpan(others.map((w) => WIDGET_WEIGHT[w.type]), GRID_ROWS);
      let row = 1;
      others.forEach((w, idx) => {
        out.set(w.id, { col: sideStart, row, colSpan: sideCols, rowSpan: heights[idx] });
        row += heights[idx];
      });
    } else {
      const bands: StoryWidgetInstance[][] = [];
      for (let i = 0; i < others.length; i += 2) bands.push(others.slice(i, i + 2));
      packBands(others, bands, sideStart, sideCols, out);
    }
  } else {
    const n = widgets.length;
    if (n <= 3) {
      const heights = distributeSpan(widgets.map((w) => WIDGET_WEIGHT[w.type]), GRID_ROWS);
      let row = 1;
      widgets.forEach((w, idx) => {
        out.set(w.id, { col: 1, row, colSpan: GRID_COLS, rowSpan: heights[idx] });
        row += heights[idx];
      });
    } else {
      const topCount = n === 5 ? 3 : Math.floor(n / 2);
      const bands = [widgets.slice(0, topCount), widgets.slice(topCount)];
      packBands(widgets, bands, 1, GRID_COLS, out);
    }
  }

  return widgets.map((w) => ({ ...w, ...(out.get(w.id) || { col: 1, row: 1, colSpan: 12, rowSpan: 8 }) }));
}

export function placeWidgetAt(
  widgets: StoryWidgetInstance[], id: string, targetCol: number, targetRow: number,
): StoryWidgetInstance[] {
  const current = widgets.find((w) => w.id === id);
  if (!current) return widgets;
  const placed = clampWidgetRect({ col: targetCol, row: targetRow, colSpan: current.colSpan, rowSpan: current.rowSpan });
  const others = widgets.filter((w) => w.id !== id);
  const overlapping = others.filter((o) => rectsOverlap(placed, o));

  if (overlapping.length === 1) {
    const partner = overlapping[0];
    const swappedPartner = clampWidgetRect({ col: current.col, row: current.row, colSpan: partner.colSpan, rowSpan: partner.rowSpan });
    const remaining = others.filter((o) => o.id !== partner.id);
    if (!remaining.some((o) => rectsOverlap(swappedPartner, o)) && !rectsOverlap(placed, swappedPartner)) {
      return widgets.map((w) => {
        if (w.id === id) return { ...w, col: placed.col, row: placed.row };
        if (w.id === partner.id) return { ...w, col: swappedPartner.col, row: swappedPartner.row };
        return w;
      });
    }
  }
  return widgets.map((w) => (w.id === id ? { ...w, col: placed.col, row: placed.row } : w));
}

export function resizeWidgetTo(
  widgets: StoryWidgetInstance[], id: string, nextColSpan: number, nextRowSpan: number,
  minColSpan: number, minRowSpan: number,
): StoryWidgetInstance[] {
  return widgets.map((w) => {
    if (w.id !== id) return w;
    return { ...w, ...clampWidgetRect({ col: w.col, row: w.row, colSpan: nextColSpan, rowSpan: nextRowSpan }, minColSpan, minRowSpan) };
  });
}

export function findOpenSlot(widgets: StoryWidgetInstance[], colSpan: number, rowSpan: number): { col: number; row: number } {
  const safeC = Math.max(1, Math.min(GRID_COLS, colSpan));
  const safeR = Math.max(1, Math.min(GRID_ROWS, rowSpan));
  for (let row = 1; row <= GRID_ROWS - safeR + 1; row += 1) {
    for (let col = 1; col <= GRID_COLS - safeC + 1; col += 1) {
      if (!widgets.some((w) => rectsOverlap({ col, row, colSpan: safeC, rowSpan: safeR }, w))) {
        return { col, row };
      }
    }
  }
  return { col: 1, row: 1 };
}

function fillsGridCleanly(widgets: StoryWidgetInstance[]): boolean {
  let area = 0;
  for (let i = 0; i < widgets.length; i += 1) {
    area += widgets[i].colSpan * widgets[i].rowSpan;
    for (let j = i + 1; j < widgets.length; j += 1) {
      if (rectsOverlap(widgets[i], widgets[j])) return false;
    }
  }
  return area === GRID_COLS * GRID_ROWS;
}

export function computeEffectiveDesktopRects(
  widgets: StoryWidgetInstance[],
  isEditMode: boolean,
): Record<string, StoryRect> {
  const list = isEditMode || fillsGridCleanly(widgets) ? widgets : rebalanceBoardWidgets(widgets);
  const map: Record<string, StoryRect> = {};
  for (const w of list) {
    map[w.id] = { col: w.col, row: w.row, colSpan: w.colSpan, rowSpan: w.rowSpan };
  }
  return map;
}
