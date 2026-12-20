// src/components/home/story/widgets/StoryMoodWidget.tsx
'use client';

import React, { useEffect, useRef, useState } from 'react';

import type { StoryWidgetAlign, StoryWidgetScale } from '@/lib/home/storyBoardConfig';

interface StoryMoodWidgetProps {
  variant: string;
  moodText: string;
  onChangeMoodText: (next: string) => void;
  isEditMode: boolean;
  align?: StoryWidgetAlign;
  scale?: StoryWidgetScale;
}

const MOOD_PRESETS: readonly string[] = [
  'Em direção criativa',
  'Café & Branding',
  'Dia de gravação',
  'Modo foco',
  'Bastidores do Atelier',
] as const;

export function StoryMoodWidget({
  variant,
  moodText,
  onChangeMoodText,
  isEditMode,
  align = 'left',
  scale = 'md',
}: StoryMoodWidgetProps) {
  const justifyClass =
    align === 'center' ? 'justify-center' : align === 'right' ? 'justify-end' : 'justify-start';
  const moodSizeClass =
    scale === 'lg' ? 'text-2xl sm:text-3xl' : scale === 'sm' ? 'text-base sm:text-lg' : 'text-xl sm:text-2xl';
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(moodText);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(moodText);
  }, [moodText, editing]);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing]);

  const commit = (value: string) => {
    const cleaned = value.trim().slice(0, 48);
    if (cleaned) onChangeMoodText(cleaned);
    setEditing(false);
  };

  if (editing) {
    return (
      <div className="h-full w-full flex flex-col justify-center gap-2.5">
        <input
          ref={inputRef}
          type="text"
          value={draft}
          maxLength={48}
          aria-label="Mood do dia"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commit(draft);
            } else if (e.key === 'Escape') {
              e.preventDefault();
              e.stopPropagation();
              setEditing(false);
            }
          }}
          placeholder="Estado criativo do dia..."
          className="w-full bg-transparent border-0 border-b border-[var(--tess-accent)] pb-1 font-awesome italic text-lg text-[var(--color-atelier-grafite)] focus:outline-none"
        />
        <div className="flex flex-wrap gap-1">
          {MOOD_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => commit(preset)}
              className="px-2 py-0.5 rounded-full text-[9.5px] font-roboto bg-[var(--color-atelier-grafite)]/[0.06] hover:bg-[var(--color-atelier-grafite)]/[0.12] text-[var(--color-atelier-grafite)]/80 transition cursor-pointer"
            >
              {preset}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (variant === 'stamp') {
    return (
      <div className={`h-full w-full flex items-center ${justifyClass}`}>
        <button
          type="button"
          onClick={() => setEditing(true)}
          title={isEditMode ? 'Clique para editar o mood' : 'Clique para ajustar o estado do dia'}
          className="text-left border border-[var(--color-atelier-grafite)]/25 px-4 py-2.5 flex flex-col gap-1 hover:border-[var(--tess-accent)]/60 transition cursor-pointer max-w-full"
        >
          <span className="text-[8.5px] font-roboto uppercase tracking-[0.28em] text-[var(--color-atelier-grafite)]/50">
            Status do Dia
          </span>
          <span className={`font-awesome ${moodSizeClass} leading-none text-[var(--color-atelier-grafite)] truncate`}>
            {moodText}
          </span>
        </button>
      </div>
    );
  }

  return (
    <div className={`h-full w-full flex items-center ${justifyClass}`}>
      <button
        type="button"
        onClick={() => setEditing(true)}
        title="Clique para ajustar o mood do dia"
        className="group inline-flex items-center gap-3 text-left max-w-full cursor-pointer"
      >
        <span className="w-2 h-2 rounded-full bg-[var(--tess-accent)] shrink-0" aria-hidden="true" />
        <span className={`font-awesome italic ${moodSizeClass} leading-snug text-[var(--color-atelier-grafite)]/88 group-hover:text-[var(--color-atelier-grafite)] transition truncate`}>
          {moodText}
        </span>
      </button>
    </div>
  );
}
