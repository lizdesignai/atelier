// src/components/home/HomeSlideFormFields.tsx
'use client';

import React from 'react';
import { Loader2, Upload } from 'lucide-react';
import type { SlideAccentTone, SlideMediaFit } from '@/lib/home/types';

const EYEBROW_PRESETS = ['Direção', 'Case', 'Cultura', 'Meta do Ciclo', 'Comunicado'];
const TONE_OPTIONS: Array<{ id: SlideAccentTone; label: string }> = [
  { id: 'navy', label: 'Navy' },
  { id: 'bordo', label: 'Bordô' },
  { id: 'pedra', label: 'Pedra' },
  { id: 'midnight', label: 'Midnight' },
];

export interface SlideFormValues {
  title: string;
  subtitle: string;
  eyebrow: string;
  mediaUrl: string;
  mediaFit: SlideMediaFit;
  accentTone: SlideAccentTone;
  ctaLabel: string;
  ctaHref: string;
  isPinned: boolean;
  isActive: boolean;
}

interface HomeSlideFormFieldsProps {
  values: SlideFormValues;
  uploading: boolean;
  onChange: (patch: Partial<SlideFormValues>) => void;
  onUpload: (file: File) => void;
}

export function HomeSlideFormFields({
  values,
  uploading,
  onChange,
  onUpload,
}: HomeSlideFormFieldsProps) {
  return (
    <>
      <div className="flex flex-wrap gap-1.5">
        {EYEBROW_PRESETS.map(tag => (
          <button
            key={tag}
            type="button"
            onClick={() => onChange({ eyebrow: tag })}
            className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold border cursor-pointer ${
              values.eyebrow === tag
                ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] border-transparent'
                : 'border-[var(--color-atelier-grafite)]/15 opacity-75'
            }`}
          >
            {tag}
          </button>
        ))}
      </div>

      <div>
        <label className="text-[11px] font-semibold block mb-1">Manchete do Slide *</label>
        <input
          value={values.title}
          onChange={e => onChange({ title: e.target.value })}
          maxLength={120}
          placeholder="Ex.: Nova diretriz de direção de arte Q1"
          className="w-full rounded-xl px-3 py-2 text-xs bg-white/70 dark:bg-black/20 border border-[var(--color-atelier-grafite)]/15"
        />
      </div>

      <div>
        <label className="text-[11px] font-semibold block mb-1">Subtítulo</label>
        <textarea
          value={values.subtitle}
          onChange={e => onChange({ subtitle: e.target.value })}
          maxLength={320}
          rows={2}
          placeholder="Contexto breve para equipe e gestão..."
          className="w-full rounded-xl px-3 py-2 text-xs bg-white/70 dark:bg-black/20 border border-[var(--color-atelier-grafite)]/15"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-[11px] font-semibold block mb-1">Imagem (Upload ou URL)</label>
          <div className="flex items-center gap-1.5">
            <input
              value={values.mediaUrl}
              onChange={e => onChange({ mediaUrl: e.target.value })}
              placeholder="Opcional — sem imagem vira card tipográfico"
              className="flex-1 rounded-xl px-2.5 py-1.5 text-xs bg-white/70 dark:bg-black/20 border border-[var(--color-atelier-grafite)]/15"
            />
            <label className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-[var(--color-atelier-grafite)]/[0.08] hover:bg-[var(--color-atelier-grafite)]/[0.14] cursor-pointer">
              {uploading ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
              <span>Subir</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={e => {
                  const f = e.target.files?.[0];
                  if (f) onUpload(f);
                }}
              />
            </label>
          </div>
        </div>

        <div>
          <label className="text-[11px] font-semibold block mb-1">Tom Editorial &amp; Enquadramento</label>
          <div className="flex items-center gap-2">
            <select
              value={values.accentTone}
              onChange={e => onChange({ accentTone: e.target.value as SlideAccentTone })}
              className="flex-1 rounded-xl px-2.5 py-1.5 text-xs bg-white/70 dark:bg-black/20 border border-[var(--color-atelier-grafite)]/15"
            >
              {TONE_OPTIONS.map(t => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
            <select
              value={values.mediaFit}
              onChange={e => onChange({ mediaFit: e.target.value as SlideMediaFit })}
              className="rounded-xl px-2.5 py-1.5 text-xs bg-white/70 dark:bg-black/20 border border-[var(--color-atelier-grafite)]/15"
            >
              <option value="contain">Inteiro sem corte</option>
              <option value="cover">Preencher quadro</option>
            </select>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-[11px] font-semibold block mb-1">Texto do Botão (CTA)</label>
          <input
            value={values.ctaLabel}
            onChange={e => onChange({ ctaLabel: e.target.value })}
            maxLength={40}
            placeholder="Ex.: Abrir projeto"
            className="w-full rounded-xl px-3 py-1.5 text-xs bg-white/70 dark:bg-black/20 border border-[var(--color-atelier-grafite)]/15"
          />
        </div>
        <div>
          <label className="text-[11px] font-semibold block mb-1">Destino do Link</label>
          <input
            value={values.ctaHref}
            onChange={e => onChange({ ctaHref: e.target.value })}
            placeholder="/tessera/projects ou https://..."
            className="w-full rounded-xl px-3 py-1.5 text-xs bg-white/70 dark:bg-black/20 border border-[var(--color-atelier-grafite)]/15"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={values.isPinned} onChange={e => onChange({ isPinned: e.target.checked })} />
          <span>Fixar no início do deck</span>
        </label>
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={values.isActive} onChange={e => onChange({ isActive: e.target.checked })} />
          <span>Visível para a equipe</span>
        </label>
      </div>
    </>
  );
}
