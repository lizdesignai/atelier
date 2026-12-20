// src/lib/home/__tests__/storyBackgrounds.test.ts
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_STORY_BACKGROUND,
  getStoryBackgroundMeta,
  isValidStoryBackgroundId,
  PAPER_TONE_PRESETS,
  STORY_BACKGROUND_CATEGORIES,
  STORY_BACKGROUNDS,
} from '../storyBackgrounds';

describe('storyBackgrounds', () => {
  it('cobre todas as 5 categorias exigidas com IDs únicos e previews válidos', () => {
    const categoryIds = STORY_BACKGROUND_CATEGORIES.map((c) => c.id);
    expect(categoryIds).toEqual(['solid', 'texture', 'pattern', 'dynamic', 'logos']);

    const seen = new Set<string>();
    for (const bg of STORY_BACKGROUNDS) {
      expect(seen.has(bg.id)).toBe(false);
      seen.add(bg.id);
      expect(bg.label.length).toBeGreaterThan(0);
      expect(bg.hint.length).toBeGreaterThan(0);
      expect(categoryIds).toContain(bg.category);
    }

    for (const cat of categoryIds) {
      expect(STORY_BACKGROUNDS.filter((b) => b.category === cat).length).toBeGreaterThanOrEqual(2);
    }
  });

  it('inclui os dois modos de mosaico animado de logos e valida DEFAULT_STORY_BACKGROUND', () => {
    expect(isValidStoryBackgroundId(DEFAULT_STORY_BACKGROUND)).toBe(true);
    expect(isValidStoryBackgroundId('logos_mosaic')).toBe(true);
    expect(isValidStoryBackgroundId('logos_mosaic_vivid')).toBe(true);
    expect(isValidStoryBackgroundId('nao_existe')).toBe(false);
    expect(getStoryBackgroundMeta('logos_mosaic').category).toBe('logos');
    expect(getStoryBackgroundMeta('logos_mosaic_vivid').category).toBe('logos');
  });

  it('disponibiliza as 8 paletas fine-art com tokens CSS completos para paletas fixas', () => {
    expect(PAPER_TONE_PRESETS.map((p) => p.id)).toEqual([
      'theme',
      'ivory',
      'linen',
      'sage',
      'slate',
      'obsidian',
      'velvet',
      'espresso',
    ]);

    for (const preset of PAPER_TONE_PRESETS) {
      if (preset.id === 'theme') continue;
      expect(typeof preset.isDark).toBe('boolean');
      expect(preset.cssVars?.['--color-atelier-creme']).toBeTruthy();
      expect(preset.cssVars?.['--color-atelier-grafite']).toBeTruthy();
      expect(preset.cssVars?.['--tess-accent']).toBeTruthy();
      expect(preset.cssVars?.['--panel-bg']).toBeTruthy();
      expect(preset.cssVars?.['--panel-border']).toBeTruthy();
    }
  });
});
