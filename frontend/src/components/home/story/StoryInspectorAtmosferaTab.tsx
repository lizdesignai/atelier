// src/components/home/story/StoryInspectorAtmosferaTab.tsx
'use client';

import React, { useEffect, useState } from 'react';
import {
  PAPER_TONE_PRESETS,
  STORY_BACKGROUND_CATEGORIES,
  STORY_BACKGROUNDS,
  STORY_BOARD_PRESETS,
  type StoryBackgroundCategory,
  type StoryBackgroundId,
  type StoryBoardConfig,
  type StoryCanvasStyle,
  type StoryPageFrame,
  type StoryPaperTone,
} from '@/lib/home/storyBoardConfig';
import { getStoryBackgroundMeta } from '@/lib/home/storyBackgrounds';

interface StoryInspectorAtmosferaTabProps {
  config: StoryBoardConfig;
  onSetPaperTone: (p: StoryPaperTone) => void;
  onSetBackgroundStyle: (b: StoryBackgroundId) => void;
  onSetPageFrame: (f: StoryPageFrame) => void;
  onSetCanvasStyle: (s: StoryCanvasStyle) => void;
  onApplyPreset: (id: string) => void;
}

export function StoryInspectorAtmosferaTab({
  config,
  onSetPaperTone,
  onSetBackgroundStyle,
  onSetPageFrame,
  onSetCanvasStyle,
  onApplyPreset,
}: StoryInspectorAtmosferaTabProps) {
  const [category, setCategory] = useState<StoryBackgroundCategory>(
    () => getStoryBackgroundMeta(config.backgroundStyle).category,
  );

  useEffect(() => {
    setCategory(getStoryBackgroundMeta(config.backgroundStyle).category);
  }, [config.backgroundStyle]);

  const itemsInCategory = STORY_BACKGROUNDS.filter((b) => b.category === category);

  return (
    <>
      {/* 8 Paletas sólidas fine-art */}
      <div className="flex flex-col gap-1.5">
        <span className="text-[9px] font-roboto font-semibold uppercase tracking-[0.22em] opacity-50">
          Paleta / Sólidos
        </span>
        <div className="grid grid-cols-4 gap-1.5">
          {PAPER_TONE_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSetPaperTone(p.id)}
              className={`flex flex-col items-center gap-1 py-1.5 px-1 rounded-lg border transition cursor-pointer ${
                config.paperTone === p.id
                  ? 'border-[var(--tess-accent)] bg-[var(--tess-accent)]/10'
                  : 'border-[var(--color-atelier-grafite)]/10 hover:border-[var(--color-atelier-grafite)]/30'
              }`}
            >
              <span
                className="w-5 h-5 rounded-full border border-[var(--color-atelier-grafite)]/25"
                style={{ background: p.swatch }}
              />
              <span className="text-[8.5px] font-roboto truncate max-w-full">{p.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Categorias de background */}
      <div className="flex flex-col gap-2">
        <span className="text-[9px] font-roboto font-semibold uppercase tracking-[0.22em] opacity-50">
          Background
        </span>

        <div className="flex flex-wrap gap-1">
          {STORY_BACKGROUND_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-2 py-1 rounded-full text-[9.5px] font-roboto font-medium border transition cursor-pointer ${
                category === cat.id
                  ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] border-[var(--tess-accent)]'
                  : 'border-[var(--color-atelier-grafite)]/14 opacity-72 hover:opacity-100'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {itemsInCategory.map((bg) => {
            const active = config.backgroundStyle === bg.id;
            return (
              <button
                key={bg.id}
                type="button"
                onClick={() => onSetBackgroundStyle(bg.id)}
                className={`text-left rounded-xl border overflow-hidden transition cursor-pointer ${
                  active
                    ? 'border-[var(--tess-accent)] ring-1 ring-[var(--tess-accent)]/40'
                    : 'border-[var(--color-atelier-grafite)]/12 hover:border-[var(--color-atelier-grafite)]/32'
                }`}
              >
                <div
                  className="h-9 w-full border-b border-[var(--color-atelier-grafite)]/10"
                  style={bg.previewStyle}
                />
                <div className="px-2 py-1.5">
                  <p className="text-[10px] font-roboto font-semibold leading-tight truncate">{bg.label}</p>
                  <p className="text-[8.5px] font-roboto opacity-55 leading-tight truncate">{bg.hint}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Moldura */}
      <div className="flex flex-col gap-1.5">
        <span className="text-[9px] font-roboto font-semibold uppercase tracking-[0.22em] opacity-50">
          Moldura da Página
        </span>
        <div className="grid grid-cols-3 gap-1">
          {([['classic_double', 'Dupla'], ['hairline', 'Fio Fino'], ['none', 'Sem']] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => onSetPageFrame(id)}
              className={`py-1.5 rounded-lg border text-[10px] font-roboto transition cursor-pointer ${
                config.pageFrame === id
                  ? 'border-[var(--tess-accent)] bg-[var(--tess-accent)]/10 font-semibold'
                  : 'border-[var(--color-atelier-grafite)]/12 opacity-75 hover:opacity-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Superfície */}
      <div className="flex flex-col gap-1.5">
        <span className="text-[9px] font-roboto font-semibold uppercase tracking-[0.22em] opacity-50">
          Superfície dos Blocos
        </span>
        <div className="grid grid-cols-3 gap-1">
          {([['floating', 'Flutuante'], ['hairline', 'Divisórias'], ['glass', 'Vidro']] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => onSetCanvasStyle(id)}
              className={`py-1.5 rounded-lg border text-[10px] font-roboto transition cursor-pointer ${
                config.canvasStyle === id
                  ? 'border-[var(--tess-accent)] bg-[var(--tess-accent)]/10 font-semibold'
                  : 'border-[var(--color-atelier-grafite)]/12 opacity-75 hover:opacity-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Presets */}
      <div className="flex flex-col gap-1.5">
        <span className="text-[9px] font-roboto font-semibold uppercase tracking-[0.22em] opacity-50">
          Composições Clássicas
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {STORY_BOARD_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onApplyPreset(preset.id)}
              className="text-left p-2 rounded-xl border border-[var(--color-atelier-grafite)]/12 hover:border-[var(--tess-accent)]/60 transition cursor-pointer"
            >
              <p className="font-awesome text-[14px] leading-tight">{preset.name}</p>
              <p className="mt-0.5 text-[9px] font-roboto opacity-55 leading-snug">{preset.subtitle}</p>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
