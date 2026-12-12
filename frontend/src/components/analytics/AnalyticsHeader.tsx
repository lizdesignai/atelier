// src/components/analytics/AnalyticsHeader.tsx
'use client';

import React from 'react';
import {
  Camera,
  CheckSquare,
  GitMerge,
  Plus,
  RefreshCw,
  Video,
} from 'lucide-react';
import type { ComposerMode } from './analyticsTypes';

interface AnalyticsHeaderProps {
  liveSessionsCount: number;
  isBulkMode: boolean;
  isManager: boolean;
  onToggleBulk: () => void;
  onOpenComposer: (mode: ComposerMode) => void;
  onOpenRoutingModal: () => void;
  onRefresh: () => void;
}

export const AnalyticsHeader: React.FC<AnalyticsHeaderProps> = ({
  liveSessionsCount,
  isBulkMode,
  isManager,
  onToggleBulk,
  onOpenComposer,
  onOpenRoutingModal,
  onRefresh,
}) => {
  return (
    <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--color-atelier-grafite)]/10">
      <div className="flex flex-wrap items-center gap-3.5 min-w-0">
        <h1 className="font-elegant text-2xl sm:text-3xl leading-none text-[var(--color-atelier-grafite)]">
          Estratégia &amp; <span className="italic">Analytics.</span>
        </h1>

        {liveSessionsCount > 0 && (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[10.5px] font-semibold tabular-nums">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            {liveSessionsCount} ao vivo
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onOpenComposer('demand')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-xs font-semibold hover:opacity-90 transition shadow-xs"
        >
          <Plus className="w-3.5 h-3.5" /> Nova Demanda
        </button>

        <button
          type="button"
          onClick={() => onOpenComposer('meeting')}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[var(--panel-bg)] backdrop-blur-xl border border-[var(--panel-border)] text-[var(--color-atelier-grafite)] text-xs font-semibold hover:border-[var(--color-atelier-terracota)]/35 transition"
        >
          <Video className="w-3.5 h-3.5 text-[var(--color-atelier-terracota)]" />
          <span className="hidden sm:inline">Reunião</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenComposer('shooting')}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[var(--panel-bg)] backdrop-blur-xl border border-[var(--panel-border)] text-[var(--color-atelier-grafite)] text-xs font-semibold hover:border-[var(--color-veronna-bordo)]/40 transition"
        >
          <Camera className="w-3.5 h-3.5 text-[var(--color-veronna-bordo)]" />
          <span className="hidden sm:inline">Captação</span>
        </button>

        {isManager && (
          <>
            <button
              type="button"
              onClick={onOpenRoutingModal}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[var(--panel-bg)] backdrop-blur-xl border border-[var(--panel-border)] text-[var(--color-atelier-grafite)] text-xs font-semibold hover:border-[var(--color-atelier-terracota)]/35 transition"
            >
              <GitMerge className="w-3.5 h-3.5 text-[var(--color-atelier-terracota)]" />
              <span className="hidden md:inline">Roteamento &amp; Skills</span>
            </button>

            <button
              type="button"
              onClick={onToggleBulk}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full border text-xs font-semibold transition ${
                isBulkMode
                  ? 'bg-[var(--color-veronna-bordo)] text-[#FAF7F2] border-[var(--color-veronna-bordo)]'
                  : 'bg-[var(--panel-bg)] backdrop-blur-xl border-[var(--panel-border)] text-[var(--color-atelier-grafite)]'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Lote</span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={onRefresh}
          title="Sincronizar agora"
          className="p-2 rounded-full bg-[var(--panel-bg)] backdrop-blur-xl border border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/75 hover:text-[var(--color-atelier-terracota)] transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
