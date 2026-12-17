// src/components/home/HomeSlideListPanel.tsx
'use client';

import React from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Pin, Plus, Trash2 } from 'lucide-react';
import type { HomeSlideItem, SlideAccentTone } from '@/lib/home/types';

interface HomeSlideListPanelProps {
  slides: HomeSlideItem[];
  editingId: string | null;
  onResetNew: () => void;
  onSelectEdit: (slide: HomeSlideItem) => void;
  onQuickPatch: (slide: HomeSlideItem, patch: Record<string, unknown>) => void;
  onDelete: (id: string) => void;
}

const THUMB_TONES: Record<SlideAccentTone, string> = {
  navy: 'bg-gradient-to-b from-[#071324] to-[#122B4A] text-white',
  bordo: 'bg-gradient-to-b from-[#460404] to-[#6E070D] text-white',
  pedra: 'bg-gradient-to-b from-[#F4EFE7] to-[#D9CFC2] text-[#0D1D30]',
  midnight: 'bg-gradient-to-b from-[#050C16] to-[#0D2036] text-white',
};

export function HomeSlideListPanel({
  slides,
  editingId,
  onResetNew,
  onSelectEdit,
  onQuickPatch,
  onDelete,
}: HomeSlideListPanelProps) {
  return (
    <div className="md:col-span-4 lg:col-span-3 border-b md:border-b-0 md:border-r border-[var(--color-atelier-grafite)]/10 p-4 overflow-y-auto custom-scrollbar space-y-2.5">
      <div className="flex items-center justify-between gap-2 pb-1">
        <span className="tess-eyebrow">Publicados ({slides.length})</span>
        <button
          type="button"
          onClick={onResetNew}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-semibold bg-[var(--tess-accent)]/12 text-[var(--tess-accent-text)] hover:bg-[var(--tess-accent)]/20 transition cursor-pointer"
        >
          <Plus size={11} />
          <span>Novo aviso</span>
        </button>
      </div>

      {slides.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--color-atelier-grafite)]/15 px-3 py-8 text-center">
          <p className="text-xs font-medium text-[var(--color-atelier-grafite)]/65">
            Nenhum aviso publicado ainda.
          </p>
          <p className="text-[10.5px] text-[var(--color-atelier-grafite)]/45 mt-1">
            Crie ao lado e acompanhe na prévia em tempo real.
          </p>
        </div>
      ) : (
        slides.map((s) => {
          const isEditing = editingId === s.id;
          return (
            <div
              key={s.id}
              onClick={() => onSelectEdit(s)}
              className={`p-2.5 rounded-2xl border transition cursor-pointer flex items-start gap-2.5 ${
                isEditing
                  ? 'border-[var(--tess-accent)] bg-[var(--tess-accent)]/[0.08] shadow-sm'
                  : 'border-[var(--color-atelier-grafite)]/12 bg-[var(--color-atelier-grafite)]/[0.02] hover:border-[var(--color-atelier-grafite)]/30'
              }`}
            >
              <div
                className={`w-9 h-12 rounded-lg overflow-hidden shrink-0 border border-black/10 flex items-center justify-center text-[8px] font-bold ${
                  s.media_url ? 'bg-[#091421]' : THUMB_TONES[s.accent_tone || 'navy']
                }`}
              >
                {s.media_url ? (
                  <img src={s.media_url} alt={s.title} className="w-full h-full object-cover" />
                ) : (
                  <span>Aa</span>
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex items-start justify-between gap-1.5">
                  <span className="text-xs font-semibold leading-snug line-clamp-2 text-[var(--color-atelier-grafite)]">
                    {s.title}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  {s.is_pinned && (
                    <span className="px-1.5 py-[1px] rounded-full text-[8.5px] font-bold bg-[var(--tess-bordo)]/15 text-[var(--tess-bordo)]">
                      Fixado
                    </span>
                  )}
                  {!s.is_active && (
                    <span className="px-1.5 py-[1px] rounded-full text-[8.5px] font-semibold bg-[var(--color-atelier-grafite)]/12 text-[var(--color-atelier-grafite)]/70">
                      Oculto
                    </span>
                  )}
                </div>

                <div
                  className="flex items-center gap-0.5 text-[var(--color-atelier-grafite)]/65 pt-0.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button type="button" title="Subir ordem" onClick={() => onQuickPatch(s, { display_order: s.display_order - 1 })} className="p-1 hover:bg-[var(--color-atelier-grafite)]/10 rounded-lg cursor-pointer">
                    <ArrowUp size={11} />
                  </button>
                  <button type="button" title="Descer ordem" onClick={() => onQuickPatch(s, { display_order: s.display_order + 1 })} className="p-1 hover:bg-[var(--color-atelier-grafite)]/10 rounded-lg cursor-pointer">
                    <ArrowDown size={11} />
                  </button>
                  <button
                    type="button"
                    title={s.is_pinned ? 'Desafixar' : 'Fixar no 1º story'}
                    onClick={() => onQuickPatch(s, { is_pinned: !s.is_pinned })}
                    className={`p-1 rounded-lg cursor-pointer ${s.is_pinned ? 'text-[var(--tess-bordo)] bg-[var(--tess-bordo)]/12' : 'hover:bg-[var(--color-atelier-grafite)]/10'}`}
                  >
                    <Pin size={11} />
                  </button>
                  <button type="button" title={s.is_active ? 'Ocultar' : 'Ativar'} onClick={() => onQuickPatch(s, { is_active: !s.is_active })} className="p-1 hover:bg-[var(--color-atelier-grafite)]/10 rounded-lg cursor-pointer">
                    {s.is_active ? <Eye size={11} /> : <EyeOff size={11} />}
                  </button>
                  <button type="button" title="Excluir aviso" onClick={() => onDelete(s.id)} className="p-1 hover:text-[var(--tess-danger)] hover:bg-[var(--tess-danger)]/10 rounded-lg ml-auto cursor-pointer">
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
