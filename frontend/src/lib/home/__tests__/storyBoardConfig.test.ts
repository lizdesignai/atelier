// src/lib/home/__tests__/storyBoardConfig.test.ts
import { describe, expect, it } from 'vitest';
import {
  applyBoardPreset,
  computeEffectiveDesktopRects,
  createDefaultBoardConfig,
  DEFAULT_STORY_BACKGROUND,
  GRID_COLS,
  GRID_ROWS,
  parseStoredBoardConfig,
  placeWidgetInBoard,
  rebalanceBoardWidgets,
  resizeWidgetInBoard,
  STORY_BOARD_PRESETS,
  STORY_WIDGET_CATALOG,
  STORY_WIDGET_ORDER,
  toggleWidgetInBoard,
  updateWidgetInBoard,
  updateWidgetOptionInBoard,
} from '../storyBoardConfig';
import { findOpenSlot, rectsOverlap } from '../storyBoardLayout';

describe('storyBoardConfig v3 (12×8 espacial)', () => {
  it('preset padrão Maison Veronna inclui logo, relógio sem arco solar, frase e galeria', () => {
    const def = createDefaultBoardConfig();
    expect(def.version).toBe(3);
    expect(def.backgroundStyle).toBe(DEFAULT_STORY_BACKGROUND);
    expect(def.pageFrame).toBe('classic_double');
    expect(def.canvasStyle).toBe('floating');
    expect(def.widgets.map((w) => w.type)).toEqual(['brand', 'clock', 'quote', 'showcase']);
    expect(def.widgets.find((w) => w.type === 'clock')?.options?.showSolarArc).toBe(false);
    expect(STORY_WIDGET_CATALOG.showcase.label).toBe('Galeria');
  });

  it('todos os presets têm coordenadas válidas sem sobreposição e arco solar oculto por padrão', () => {
    expect(STORY_BOARD_PRESETS.length).toBeGreaterThanOrEqual(4);
    for (const preset of STORY_BOARD_PRESETS) {
      expect(preset.widgets.some((w) => w.type === 'brand')).toBe(true);
      const clock = preset.widgets.find((w) => w.type === 'clock');
      if (clock) {
        expect(clock.options?.showSolarArc).toBe(false);
      }
      for (let i = 0; i < preset.widgets.length; i += 1) {
        const a = preset.widgets[i];
        expect(a.col).toBeGreaterThanOrEqual(1);
        expect(a.row).toBeGreaterThanOrEqual(1);
        expect(a.col + a.colSpan - 1).toBeLessThanOrEqual(GRID_COLS);
        expect(a.row + a.rowSpan - 1).toBeLessThanOrEqual(GRID_ROWS);
        expect(STORY_WIDGET_CATALOG[a.type].variants.some((v) => v.id === a.variant)).toBe(true);
        for (let j = i + 1; j < preset.widgets.length; j += 1) {
          expect(rectsOverlap(a, preset.widgets[j])).toBe(false);
        }
      }
    }
  });

  it('placeWidgetInBoard faz swap suave quando solto sobre outro widget e respeita limites', () => {
    const def = createDefaultBoardConfig();
    const moved = placeWidgetInBoard(def, 'quote', 1, 3);
    const clockAfter = moved.widgets.find((w) => w.id === 'clock')!;
    const quoteAfter = moved.widgets.find((w) => w.id === 'quote')!;
    expect(quoteAfter.row).toBe(3);
    expect(clockAfter.row).toBe(6);

    const clamped = placeWidgetInBoard(def, 'brand', 99, 99);
    const clampedBrand = clamped.widgets.find((w) => w.id === 'brand')!;
    expect(clampedBrand.col + clampedBrand.colSpan - 1).toBeLessThanOrEqual(GRID_COLS);
    expect(clampedBrand.row + clampedBrand.rowSpan - 1).toBeLessThanOrEqual(GRID_ROWS);
  });

  it('resizeWidgetInBoard aplica limites mínimos e máximos da grade 12×8', () => {
    const def = createDefaultBoardConfig();
    const shrunk = resizeWidgetInBoard(def, 'clock', 1, 1);
    const clockMin = shrunk.widgets.find((w) => w.id === 'clock')!;
    expect(clockMin.colSpan).toBe(STORY_WIDGET_CATALOG.clock.minColSpan);
    expect(clockMin.rowSpan).toBe(STORY_WIDGET_CATALOG.clock.minRowSpan);

    const grown = resizeWidgetInBoard(def, 'brand', 20, 20);
    const brandMax = grown.widgets.find((w) => w.id === 'brand')!;
    expect(brandMax.col + brandMax.colSpan - 1).toBeLessThanOrEqual(GRID_COLS);
    expect(brandMax.row + brandMax.rowSpan - 1).toBeLessThanOrEqual(GRID_ROWS);
  });

  it('computeEffectiveDesktopRects expande para 100% da grade quando um widget é ocultado no Modo Foto', () => {
    const def = createDefaultBoardConfig();
    const withoutShowcase = def.widgets.filter((w) => w.type !== 'showcase');
    const photoRects = computeEffectiveDesktopRects(withoutShowcase, false);
    const totalArea = Object.values(photoRects).reduce((sum, r) => sum + r.colSpan * r.rowSpan, 0);
    expect(totalArea).toBe(GRID_COLS * GRID_ROWS);
    expect(photoRects.clock.col).toBe(1);
    expect(photoRects.clock.colSpan).toBe(12);

    const editRects = computeEffectiveDesktopRects(withoutShowcase, true);
    expect(editRects.clock.colSpan).toBe(7);
  });

  it('rebalanceBoardWidgets preenche exatamente 96 células sem sobreposição para 1..7 widgets (com e sem Vitrine)', () => {
    const assertPerfectFill = (widgets: ReturnType<typeof createDefaultBoardConfig>['widgets']) => {
      const area = widgets.reduce((sum, w) => sum + w.colSpan * w.rowSpan, 0);
      expect(area).toBe(GRID_COLS * GRID_ROWS);
      for (let i = 0; i < widgets.length; i += 1) {
        const a = widgets[i];
        expect(a.col).toBeGreaterThanOrEqual(1);
        expect(a.row).toBeGreaterThanOrEqual(1);
        expect(a.col + a.colSpan - 1).toBeLessThanOrEqual(GRID_COLS);
        expect(a.row + a.rowSpan - 1).toBeLessThanOrEqual(GRID_ROWS);
        for (let j = i + 1; j < widgets.length; j += 1) {
          expect(rectsOverlap(a, widgets[j])).toBe(false);
        }
      }
    };

    // Com Vitrine: adicionando até 7 widgets
    let cfg = createDefaultBoardConfig();
    for (const type of STORY_WIDGET_ORDER) {
      if (!cfg.widgets.some((w) => w.type === type)) {
        cfg = toggleWidgetInBoard(cfg, type);
      }
      assertPerfectFill(cfg.widgets);
    }

    // Sem Vitrine: removendo um por um até sobrar 1
    let noShowcase = toggleWidgetInBoard(cfg, 'showcase');
    assertPerfectFill(noShowcase.widgets);
    while (noShowcase.widgets.length > 1) {
      noShowcase = toggleWidgetInBoard(noShowcase, noShowcase.widgets[noShowcase.widgets.length - 1].type);
      assertPerfectFill(rebalanceBoardWidgets(noShowcase.widgets));
    }
  });

  it('permite reativar a posição do sol, ajustar alinhamento/escala e adicionar widget em slot livre', () => {
    let cfg = createDefaultBoardConfig();
    cfg = updateWidgetOptionInBoard(cfg, 'clock', 'showSolarArc', true);
    expect(cfg.widgets.find((w) => w.id === 'clock')?.options?.showSolarArc).toBe(true);

    cfg = updateWidgetInBoard(cfg, 'brand', { align: 'center', scale: 'lg', variant: 'emblem' });
    expect(cfg.widgets.find((w) => w.id === 'brand')).toMatchObject({
      align: 'center',
      scale: 'lg',
      variant: 'emblem',
    });

    const slot = findOpenSlot(createDefaultBoardConfig().widgets.slice(0, 2), 3, 2);
    expect(slot.col).toBeGreaterThanOrEqual(1);
    expect(slot.row).toBeGreaterThanOrEqual(1);

    const preset = applyBoardPreset(cfg, 'monografia_classica');
    expect(preset.paperTone).toBe('ivory');
    expect(preset.backgroundStyle).toBe('texture_linen');
    expect(preset.widgets.find((w) => w.id === 'clock')?.options?.showSolarArc).toBe(false);
  });

  it('parseStoredBoardConfig descarta legado/inválido e preserva v3 com fallback de background e novos tons', () => {
    expect(parseStoredBoardConfig('{invalido')).toEqual(createDefaultBoardConfig());
    expect(parseStoredBoardConfig(JSON.stringify({ version: 2, widgets: [] }))).toEqual(createDefaultBoardConfig());

    const v3Legacy = {
      ...updateWidgetOptionInBoard(createDefaultBoardConfig(), 'clock', 'showSolarArc', true),
      paperTone: 'sage',
      backgroundStyle: 'invalido',
    };
    const parsedLegacy = parseStoredBoardConfig(JSON.stringify(v3Legacy));
    expect(parsedLegacy.paperTone).toBe('sage');
    expect(parsedLegacy.backgroundStyle).toBe(DEFAULT_STORY_BACKGROUND);

    const v3Logos = { ...createDefaultBoardConfig(), paperTone: 'slate', backgroundStyle: 'logos_mosaic' };
    const parsedLogos = parseStoredBoardConfig(JSON.stringify(v3Logos));
    expect(parsedLogos.paperTone).toBe('slate');
    expect(parsedLogos.backgroundStyle).toBe('logos_mosaic');

    const v3Espresso = { ...createDefaultBoardConfig(), paperTone: 'espresso', backgroundStyle: 'dynamic_aurora' };
    const parsedEspresso = parseStoredBoardConfig(JSON.stringify(v3Espresso));
    expect(parsedEspresso.paperTone).toBe('espresso');
    expect(parsedEspresso.backgroundStyle).toBe('dynamic_aurora');
  });
});
