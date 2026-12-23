// src/components/mobile/QuickResolvePanels.tsx
'use client';

import React from 'react';
import { Loader2, Lock, RotateCcw } from 'lucide-react';
import {
  BLOCK_REASON_CHIPS,
  QA_ADJUSTMENT_CHIPS,
} from '@/lib/mobile/mobileBehavior';

interface BlockReasonPanelProps {
  reason: string;
  busy: boolean;
  onChangeReason: (value: string) => void;
  onBack: () => void;
  onConfirm: () => void;
}

export function BlockReasonPanel({
  reason,
  busy,
  onChangeReason,
  onBack,
  onConfirm,
}: BlockReasonPanelProps) {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <span className="tess-eyebrow block">Motivo do bloqueio</span>
        <div className="flex flex-wrap gap-1.5">
          {BLOCK_REASON_CHIPS.map((chip) => {
            const selected = reason === chip.reason;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => onChangeReason(chip.reason)}
                className={`px-3 py-1.5 rounded-lg text-[11.5px] font-medium border transition touch-press cursor-pointer ${
                  selected
                    ? 'bg-[var(--color-veronna-bordo)] text-[#FAF7F2] border-[var(--color-veronna-bordo)]'
                    : 'bg-transparent border-[var(--color-atelier-grafite)]/18 text-[var(--color-atelier-grafite)]/80'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      <textarea
        rows={2}
        value={reason}
        onChange={(e) => onChangeReason(e.target.value)}
        placeholder="Complemento opcional para destravar mais rápido..."
        className="w-full rounded-none border-b border-[var(--color-atelier-grafite)]/20 bg-transparent px-0 py-2 text-[13.5px] text-[var(--color-atelier-grafite)] placeholder:text-[var(--color-atelier-grafite)]/40 outline-none focus:border-[var(--color-veronna-bordo)] resize-none"
      />

      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          onClick={onBack}
          className="text-[12px] font-medium text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-atelier-grafite)] px-1 py-2 cursor-pointer"
        >
          Voltar
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onConfirm}
          className="min-h-[44px] px-5 rounded-full bg-[var(--color-veronna-bordo)] text-[#FAF7F2] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 touch-press cursor-pointer disabled:opacity-50"
        >
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Lock size={13} />}
          Registrar bloqueio
        </button>
      </div>
    </div>
  );
}

interface QaAdjustPanelProps {
  category: 'info' | 'text' | 'visual' | 'offer' | 'other';
  comment: string;
  busy: boolean;
  onChangeCategory: (category: 'info' | 'text' | 'visual' | 'offer' | 'other') => void;
  onChangeComment: (value: string) => void;
  onBack: () => void;
  onConfirm: () => void;
}

export function QaAdjustPanel({
  category,
  comment,
  busy,
  onChangeCategory,
  onChangeComment,
  onBack,
  onConfirm,
}: QaAdjustPanelProps) {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <span className="tess-eyebrow block">Natureza do ajuste</span>
        <div className="flex flex-wrap gap-1.5">
          {QA_ADJUSTMENT_CHIPS.map((chip) => {
            const selected = category === chip.category;
            return (
              <button
                key={chip.category}
                type="button"
                onClick={() => {
                  onChangeCategory(chip.category);
                  if (!comment.trim()) onChangeComment(chip.defaultNote);
                }}
                className={`px-3 py-1.5 rounded-lg text-[11.5px] font-medium border transition touch-press cursor-pointer ${
                  selected
                    ? 'bg-[var(--color-veronna-navy)] dark:bg-[var(--tess-accent)] text-[#FAF7F2] dark:text-[var(--tess-on-accent)] border-transparent'
                    : 'bg-transparent border-[var(--color-atelier-grafite)]/18 text-[var(--color-atelier-grafite)]/80'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      <textarea
        rows={2}
        value={comment}
        onChange={(e) => onChangeComment(e.target.value)}
        placeholder="Orientação objetiva para o responsável..."
        className="w-full rounded-none border-b border-[var(--color-atelier-grafite)]/20 bg-transparent px-0 py-2 text-[13.5px] text-[var(--color-atelier-grafite)] placeholder:text-[var(--color-atelier-grafite)]/40 outline-none focus:border-[var(--color-veronna-navy)] resize-none"
      />

      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          type="button"
          onClick={onBack}
          className="text-[12px] font-medium text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-atelier-grafite)] px-1 py-2 cursor-pointer"
        >
          Voltar
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onConfirm}
          className="min-h-[44px] px-5 rounded-full bg-[var(--color-veronna-navy)] dark:bg-[var(--tess-accent)] text-[#FAF7F2] dark:text-[var(--tess-on-accent)] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 touch-press cursor-pointer disabled:opacity-50"
        >
          {busy ? <Loader2 size={14} className="animate-spin" /> : <RotateCcw size={13} />}
          Enviar ajuste
        </button>
      </div>
    </div>
  );
}
