// src/components/analytics/BulkActionDock.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Archive, CheckCircle2, Loader2, X } from 'lucide-react';
import type { AnalyticsTeamMember } from './analyticsTypes';

interface BulkActionDockProps {
  selectedCount: number;
  team: AnalyticsTeamMember[];
  isMutating: boolean;
  onBulkUpdate: (opts: { owner_id?: string; due_at?: string }) => Promise<void>;
  onBulkComplete: () => Promise<void>;
  onBulkArchive: () => Promise<void>;
  onClear: () => void;
}

export const BulkActionDock: React.FC<BulkActionDockProps> = ({
  selectedCount,
  team,
  isMutating,
  onBulkUpdate,
  onBulkComplete,
  onBulkArchive,
  onClear,
}) => {
  const [ownerId, setOwnerId] = useState('');
  const [dueAt, setDueAt] = useState('');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || typeof document === 'undefined' || selectedCount === 0) return null;

  return createPortal(
    <div className="fixed left-1/2 -translate-x-1/2 z-[95] bottom-[calc(5.75rem+env(safe-area-inset-bottom,0px))] md:bottom-[4.75rem] w-[94vw] max-w-3xl rounded-2xl bg-[var(--color-veronna-navy)] text-[#FAF7F2] px-4 py-3 shadow-2xl border border-white/15 flex flex-wrap items-center justify-between gap-2.5 text-xs">
      <div className="flex items-center gap-2">
        <span className="px-2.5 py-1 rounded-full bg-white/15 font-bold tabular-nums">
          {selectedCount} selecionada(s)
        </span>
        <button type="button" onClick={onClear} className="p-1 rounded-full hover:bg-white/15" title="Limpar seleção">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <select
          value={ownerId}
          onChange={e => setOwnerId(e.target.value)}
          className="px-2.5 py-1.5 rounded-full bg-white/10 border border-white/20 text-[#FAF7F2] text-[11px] outline-none"
        >
          <option value="" className="text-black">Reatribuir...</option>
          {team.map(m => (
            <option key={m.id} value={m.id} className="text-black">{m.nome}</option>
          ))}
        </select>

        <input
          type="date"
          value={dueAt}
          onChange={e => setDueAt(e.target.value)}
          className="px-2.5 py-1.5 rounded-full bg-white/10 border border-white/20 text-[#FAF7F2] text-[11px] outline-none"
        />

        {(ownerId || dueAt) && (
          <button
            type="button"
            disabled={isMutating}
            onClick={() => onBulkUpdate({ owner_id: ownerId || undefined, due_at: dueAt || undefined })}
            className="px-3 py-1.5 rounded-full bg-[#FAF7F2] text-[var(--color-veronna-navy)] font-bold text-[11px] disabled:opacity-50"
          >
            {isMutating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Aplicar'}
          </button>
        )}

        <button
          type="button"
          disabled={isMutating}
          onClick={onBulkComplete}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#1F513F] text-white font-semibold text-[11px] disabled:opacity-50"
        >
          <CheckCircle2 className="w-3.5 h-3.5" /> Concluir
        </button>

        <button
          type="button"
          disabled={isMutating}
          onClick={onBulkArchive}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--color-veronna-bordo)] text-white font-semibold text-[11px] disabled:opacity-50"
        >
          <Archive className="w-3.5 h-3.5" /> Arquivar
        </button>
      </div>
    </div>,
    document.body,
  );
};
