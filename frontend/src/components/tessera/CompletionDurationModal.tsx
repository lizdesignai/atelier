// src/components/tessera/CompletionDurationModal.tsx
'use client';

import React, { useState } from 'react';
import { Clock, X } from 'lucide-react';

interface CompletionDurationModalProps {
  open: boolean;
  itemTitle: string;
  targetLabel: string;
  submitting?: boolean;
  onConfirm: (actualMinutes: number | null) => void;
  onCancel: () => void;
}

const PRESET_MINUTES = [
  { label: '15m', value: 15 },
  { label: '30m', value: 30 },
  { label: '45m', value: 45 },
  { label: '1h', value: 60 },
  { label: '2h', value: 120 },
];

export function CompletionDurationModal({
  open,
  itemTitle,
  targetLabel,
  submitting = false,
  onConfirm,
  onCancel,
}: CompletionDurationModalProps) {
  const [customMinutes, setCustomMinutes] = useState('');

  if (!open) return null;

  const parsedCustom = Number(customMinutes);
  const canSubmitCustom = Number.isInteger(parsedCustom) && parsedCustom >= 5 && parsedCustom <= 2400;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="completion-duration-title"
    >
      <div className="w-full max-w-md rounded-xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 text-amber-400">
            <Clock className="h-4 w-4 shrink-0" />
            <h3 id="completion-duration-title" className="text-sm font-semibold text-zinc-100">
              Quanto tempo levou esta entrega?
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="rounded p-1 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-xs text-zinc-400">
          Você está movendo <span className="font-medium text-zinc-200">"{itemTitle}"</span> para{' '}
          <span className="font-medium text-zinc-200">{targetLabel}</span> sem tempo cronometrado.
          Um toque aqui calibra a previsão de prazos do estúdio.
        </p>

        <div className="mt-4 grid grid-cols-5 gap-2">
          {PRESET_MINUTES.map(opt => (
            <button
              key={opt.value}
              type="button"
              disabled={submitting}
              onClick={() => onConfirm(opt.value)}
              className="rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-2 text-xs font-medium text-zinc-200 transition hover:border-amber-500/60 hover:bg-zinc-800 disabled:opacity-50"
            >
              {opt.label}
            </button>
          ))}
        </div>

        <form
          className="mt-3 flex items-center gap-2"
          onSubmit={e => {
            e.preventDefault();
            if (canSubmitCustom) onConfirm(parsedCustom);
          }}
        >
          <input
            type="number"
            min={5}
            max={2400}
            step={5}
            value={customMinutes}
            onChange={e => setCustomMinutes(e.target.value)}
            placeholder="Outro (min, ex: 90)"
            className="h-9 flex-1 rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={submitting || !canSubmitCustom}
            className="h-9 rounded-lg bg-amber-500 px-3 text-xs font-semibold text-zinc-950 transition hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Salvar
          </button>
        </form>

        <div className="mt-4 flex items-center justify-end gap-2 border-t border-zinc-900 pt-3">
          <button
            type="button"
            disabled={submitting}
            onClick={() => onConfirm(null)}
            className="rounded-lg px-3 py-1.5 text-xs text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 disabled:opacity-50"
          >
            Pular (sem tempo)
          </button>
        </div>
      </div>
    </div>
  );
}
