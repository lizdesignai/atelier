// src/components/home/HomeSlideListPanel.tsx
'use client';

import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Pin,
  Plus,
  Trash2,
} from 'lucide-react';
import type { HomeSlideItem } from '@/lib/home/types';

interface HomeSlideListPanelProps {
  slides: HomeSlideItem[];
  editingId: string | null;
  onResetNew: () => void;
  onSelectEdit: (slide: HomeSlideItem) => void;
  onQuickPatch: (slide: HomeSlideItem, patch: Record<string, unknown>) => void;
  onDelete: (id: string) => void;
}

export function HomeSlideListPanel({
  slides,
  editingId,
  onResetNew,
  onSelectEdit,
  onQuickPatch,
  onDelete,
}: HomeSlideListPanelProps) {
  return (
    <div className="md:col-span-5 border-b md:border-b-0 md:border-r border-[var(--color-atelier-grafite)]/10 p-4 overflow-y-auto custom-scrollbar space-y-2">
      <div className="flex items-center justify-between pb-1">
        <span className="tess-eyebrow">Cards Cadastrados ({slides.length})</span>
        <button
          type="button"
          onClick={onResetNew}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--tess-accent-text)] hover:underline cursor-pointer"
        >
          <Plus size={12} /> Novo
        </button>
      </div>

      {slides.length === 0 ? (
        <p className="text-xs text-[var(--color-atelier-grafite)]/55 py-6 text-center">
          Nenhum card personalizado criado ainda.
        </p>
      ) : (
        slides.map(s => (
          <div
            key={s.id}
            onClick={() => onSelectEdit(s)}
            className={`p-2.5 rounded-xl border transition cursor-pointer space-y-1.5 ${
              editingId === s.id
                ? 'border-[var(--tess-accent)] bg-[var(--tess-accent)]/[0.06]'
                : 'border-[var(--color-atelier-grafite)]/12 hover:border-[var(--color-atelier-grafite)]/25'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold truncate">{s.title}</span>
              {!s.is_active && (
                <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-[var(--color-atelier-grafite)]/10">
                  Oculto
                </span>
              )}
            </div>
            <div
              className="flex items-center justify-between gap-1 text-[10px] opacity-70"
              onClick={e => e.stopPropagation()}
            >
              <span>{s.eyebrow || 'Atelier'}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  title="Subir ordem"
                  onClick={() => onQuickPatch(s, { display_order: s.display_order - 1 })}
                  className="p-1 hover:bg-black/5 rounded"
                >
                  <ArrowUp size={11} />
                </button>
                <button
                  type="button"
                  title="Descer ordem"
                  onClick={() => onQuickPatch(s, { display_order: s.display_order + 1 })}
                  className="p-1 hover:bg-black/5 rounded"
                >
                  <ArrowDown size={11} />
                </button>
                <button
                  type="button"
                  title={s.is_pinned ? 'Desafixar' : 'Fixar no 1º slide'}
                  onClick={() => onQuickPatch(s, { is_pinned: !s.is_pinned })}
                  className={`p-1 rounded ${
                    s.is_pinned ? 'text-[var(--tess-bordo)] bg-[var(--tess-bordo)]/10' : 'hover:bg-black/5'
                  }`}
                >
                  <Pin size={11} />
                </button>
                <button
                  type="button"
                  title={s.is_active ? 'Arquivar' : 'Ativar'}
                  onClick={() => onQuickPatch(s, { is_active: !s.is_active })}
                  className="p-1 hover:bg-black/5 rounded"
                >
                  {s.is_active ? <Eye size={11} /> : <EyeOff size={11} />}
                </button>
                <button
                  type="button"
                  title="Excluir"
                  onClick={() => onDelete(s.id)}
                  className="p-1 hover:text-[var(--tess-danger)] rounded"
                >
                  <Trash2 size={11} />
                </button>
              </div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
