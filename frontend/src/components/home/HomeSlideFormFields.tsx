// src/components/home/HomeSlideFormFields.tsx
'use client';

import React, { useState } from 'react';
import { ImagePlus, Link2, Loader2, Trash2 } from 'lucide-react';
import type { SlideAccentTone, SlideMediaFit } from '@/lib/home/types';

const EYEBROW_PRESETS = ['Direção', 'Cultura', 'Meta do Ciclo', 'Comunicado', 'Agenda'];
const TONE_OPTIONS: Array<{ id: SlideAccentTone; label: string; swatch: string }> = [
  { id: 'navy', label: 'Navy', swatch: 'bg-[#142C48]' },
  { id: 'bordo', label: 'Bordô', swatch: 'bg-[#640606]' },
  { id: 'pedra', label: 'Pedra', swatch: 'bg-[#E8E0D5]' },
  { id: 'midnight', label: 'Noite', swatch: 'bg-[#07111C]' },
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
  const [dragging, setDragging] = useState(false);

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center gap-1.5">
        {EYEBROW_PRESETS.map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => onChange({ eyebrow: tag })}
            className={`px-2.5 py-1 rounded-full text-[10px] font-semibold border transition cursor-pointer ${
              values.eyebrow === tag
                ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] border-transparent shadow-2xs'
                : 'border-[var(--color-atelier-grafite)]/15 text-[var(--color-atelier-grafite)]/75 hover:border-[var(--tess-accent)]/40'
            }`}
          >
            {tag}
          </button>
        ))}
      </div>

      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-[11px] font-semibold">Manchete do aviso *</label>
          <span className="text-[10px] tabular-nums text-[var(--color-atelier-grafite)]/45">
            {values.title.length}/120
          </span>
        </div>
        <input
          value={values.title}
          onChange={(e) => onChange({ title: e.target.value })}
          maxLength={120}
          placeholder="Ex.: Nova diretriz de direção de arte"
          className="w-full rounded-2xl px-3.5 py-2.5 text-xs bg-white/75 dark:bg-black/25 border border-[var(--color-atelier-grafite)]/15 focus:border-[var(--tess-accent)] outline-none transition"
        />
      </div>

      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-[11px] font-semibold">Texto de apoio</label>
          <span className="text-[10px] tabular-nums text-[var(--color-atelier-grafite)]/45">
            {values.subtitle.length}/320
          </span>
        </div>
        <textarea
          value={values.subtitle}
          onChange={(e) => onChange({ subtitle: e.target.value })}
          maxLength={320}
          rows={2}
          placeholder="Mensagem rápida para a equipe..."
          className="w-full rounded-2xl px-3.5 py-2 text-xs bg-white/75 dark:bg-black/25 border border-[var(--color-atelier-grafite)]/15 focus:border-[var(--tess-accent)] outline-none transition resize-none"
        />
      </div>

      {/* Dropzone de imagem + link opcional */}
      <div className="space-y-2">
        <label className="text-[11px] font-semibold block">Mídia do story (opcional)</label>
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file && file.type.startsWith('image/')) onUpload(file);
          }}
          className={`rounded-2xl border border-dashed p-3 transition flex items-center justify-between gap-3 ${
            dragging
              ? 'border-[var(--tess-accent)] bg-[var(--tess-accent)]/[0.08]'
              : 'border-[var(--color-atelier-grafite)]/20 bg-[var(--color-atelier-grafite)]/[0.02]'
          }`}
        >
          <label className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1">
            <span className="w-8 h-8 rounded-xl bg-[var(--tess-accent)]/12 text-[var(--tess-accent-text)] flex items-center justify-center shrink-0">
              {uploading ? <Loader2 size={15} className="animate-spin" /> : <ImagePlus size={15} />}
            </span>
            <div className="min-w-0">
              <p className="text-[11.5px] font-semibold text-[var(--color-atelier-grafite)] truncate">
                {uploading ? 'Enviando imagem...' : values.mediaUrl ? 'Trocar imagem enviada' : 'Clique ou arraste uma imagem'}
              </p>
              <p className="text-[10px] text-[var(--color-atelier-grafite)]/55 truncate">
                Sem imagem, o aviso vira um pôster editorial com sua tipografia.
              </p>
            </div>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUpload(f);
              }}
            />
          </label>

          {values.mediaUrl && (
            <button
              type="button"
              onClick={() => onChange({ mediaUrl: '' })}
              title="Remover imagem"
              className="p-1.5 rounded-xl text-[var(--color-atelier-grafite)]/60 hover:text-[var(--tess-danger)] hover:bg-[var(--tess-danger)]/10 transition cursor-pointer shrink-0"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>

        <div className="relative">
          <Link2 size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-atelier-grafite)]/40" />
          <input
            value={values.mediaUrl}
            onChange={(e) => onChange({ mediaUrl: e.target.value })}
            placeholder="Ou cole a URL da imagem (/api/storage/file/... ou https://...)"
            className="w-full rounded-xl pl-8 pr-3 py-1.5 text-[11px] bg-white/60 dark:bg-black/20 border border-[var(--color-atelier-grafite)]/12 focus:border-[var(--tess-accent)] outline-none"
          />
        </div>
      </div>

      {/* Swatches de tom ou Enquadramento */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-[11px] font-semibold block mb-1.5">Paleta do pôster</label>
          <div className="flex items-center gap-1.5">
            {TONE_OPTIONS.map((t) => {
              const active = values.accentTone === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onChange({ accentTone: t.id })}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl text-[10.5px] font-semibold border transition cursor-pointer ${
                    active
                      ? 'border-[var(--tess-accent)] bg-[var(--tess-accent)]/10 text-[var(--color-atelier-grafite)]'
                      : 'border-[var(--color-atelier-grafite)]/12 text-[var(--color-atelier-grafite)]/70 hover:border-[var(--color-atelier-grafite)]/30'
                  }`}
                >
                  <span className={`w-3 h-3 rounded-full ${t.swatch} border border-black/15 shrink-0`} />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="text-[11px] font-semibold block mb-1.5">Enquadramento</label>
          <div className="grid grid-cols-2 p-0.5 rounded-xl bg-[var(--color-atelier-grafite)]/[0.06] border border-[var(--color-atelier-grafite)]/10 text-[10.5px]">
            {(
              [
                { id: 'cover', label: 'Preencher' },
                { id: 'contain', label: 'Arte inteira' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChange({ mediaFit: opt.id })}
                className={`py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                  values.mediaFit === opt.id
                    ? 'bg-white dark:bg-white/15 text-[var(--color-atelier-grafite)] shadow-2xs'
                    : 'text-[var(--color-atelier-grafite)]/60 hover:text-[var(--color-atelier-grafite)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* CTA */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-[11px] font-semibold block mb-1">Texto do botão</label>
          <input
            value={values.ctaLabel}
            onChange={(e) => onChange({ ctaLabel: e.target.value })}
            maxLength={40}
            placeholder="Ex.: Abrir projeto"
            className="w-full rounded-xl px-3 py-2 text-xs bg-white/70 dark:bg-black/20 border border-[var(--color-atelier-grafite)]/15 outline-none"
          />
        </div>
        <div>
          <label className="text-[11px] font-semibold block mb-1">Destino do link</label>
          <input
            value={values.ctaHref}
            onChange={(e) => onChange({ ctaHref: e.target.value })}
            placeholder="/tessera/projects ou https://..."
            className="w-full rounded-xl px-3 py-2 text-xs bg-white/70 dark:bg-black/20 border border-[var(--color-atelier-grafite)]/15 outline-none"
          />
        </div>
      </div>

      {/* Switches */}
      <div className="flex flex-wrap items-center gap-5 pt-1">
        {(
          [
            { key: 'isPinned', label: 'Fixar no 1º story', checked: values.isPinned },
            { key: 'isActive', label: 'Visível para a equipe', checked: values.isActive },
          ] as const
        ).map((sw) => (
          <button
            key={sw.key}
            type="button"
            role="switch"
            aria-checked={sw.checked}
            onClick={() => onChange({ [sw.key]: !sw.checked })}
            className="inline-flex items-center gap-2 text-xs font-medium text-[var(--color-atelier-grafite)] cursor-pointer"
          >
            <span
              className={`w-8 h-4.5 rounded-full p-0.5 transition-colors flex items-center ${
                sw.checked ? 'bg-[var(--tess-accent)] justify-end' : 'bg-[var(--color-atelier-grafite)]/20 justify-start'
              }`}
            >
              <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs" />
            </span>
            <span>{sw.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
