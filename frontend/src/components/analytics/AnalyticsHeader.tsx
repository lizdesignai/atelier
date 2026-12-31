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
    <header className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-[var(--color-atelier-grafite)]/10">
      <div className="flex items-center gap-3 min-w-0 pr-12 sm:pr-0">
        <h1 className="font-elegant text-2xl sm:text-3xl leading-none text-[var(--color-atelier-grafite)] truncate">
          Estratégia &amp; <span className="italic">Analytics.</span>
        </h1>

        {liveSessionsCount > 0 && (
          <span className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/12 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[10.5px] font-semibold tabular-nums">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            {liveSessionsCount} ao vivo
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-nowrap max-w-full pb-0.5 sm:pb-0">
        <button
          type="button"
          onClick={() => onOpenComposer('demand')}
          className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-xs font-semibold hover:opacity-90 transition shadow-xs cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Nova Demanda</span>
          <span className="sm:hidden">Demanda</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenComposer('meeting')}
          className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[var(--panel-bg)] backdrop-blur-xl border border-[var(--panel-border)] text-[var(--color-atelier-grafite)] text-xs font-semibold hover:border-[var(--color-atelier-terracota)]/35 transition cursor-pointer"
        >
          <Video className="w-3.5 h-3.5 text-[var(--color-atelier-terracota)]" />
          <span>Reunião</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenComposer('shooting')}
          className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[var(--panel-bg)] backdrop-blur-xl border border-[var(--panel-border)] text-[var(--color-atelier-grafite)] text-xs font-semibold hover:border-[var(--color-veronna-bordo)]/40 transition cursor-pointer"
        >
          <Camera className="w-3.5 h-3.5 text-[var(--color-veronna-bordo)]" />
          <span>Captação</span>
        </button>

        {isManager && (
          <>
            <button
              type="button"
              onClick={onOpenRoutingModal}
              className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[var(--panel-bg)] backdrop-blur-xl border border-[var(--panel-border)] text-[var(--color-atelier-grafite)] text-xs font-semibold hover:border-[var(--color-atelier-terracota)]/35 transition cursor-pointer"
            >
              <GitMerge className="w-3.5 h-3.5 text-[var(--color-atelier-terracota)]" />
              <span className="hidden md:inline">Roteamento &amp; Skills</span>
              <span className="md:hidden">Roteamento</span>
            </button>

            <button
              type="button"
              onClick={onToggleBulk}
              className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-2 rounded-full border text-xs font-semibold transition cursor-pointer ${
                isBulkMode
                  ? 'bg-[var(--color-veronna-bordo)] text-[#FAF7F2] border-[var(--color-veronna-bordo)]'
                  : 'bg-[var(--panel-bg)] backdrop-blur-xl border-[var(--panel-border)] text-[var(--color-atelier-grafite)]'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>Lote</span>
            </button>
          </>
        )}

        <button
          type="button"
          onClick={onRefresh}
          title="Sincronizar agora"
          aria-label="Sincronizar agora"
          className="shrink-0 p-2 rounded-full bg-[var(--panel-bg)] backdrop-blur-xl border border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/75 hover:text-[var(--color-atelier-terracota)] transition cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
