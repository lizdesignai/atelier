'use client';

import React from 'react';
import type { EditorialCountdown } from '@/lib/idv/clientIdvStages';

interface ClientIdvHeaderProps {
  greeting: string;
  clientFirstName: string;
  isPreview: boolean;
  brandName: string;
  countdown: EditorialCountdown | null;
  pendingCount: number;
}

export function ClientIdvHeader({
  greeting,
  clientFirstName,
  isPreview,
  brandName,
  countdown,
  pendingCount,
}: ClientIdvHeaderProps) {
  return (
    <header className="shrink-0 relative z-30 flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-2.5 border-b border-[var(--color-veronna-navy)]/10">
      <div className="space-y-1 min-w-0">
        <h1 className="font-elegant text-3xl sm:text-4xl text-[var(--color-veronna-grafite)] leading-none tracking-[-0.02em]">
          {greeting}, <span className="italic text-[var(--color-veronna-navy)]">{clientFirstName}.</span>
        </h1>

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--color-veronna-grafite)]/70">
          <span className="font-medium text-[var(--color-veronna-navy)]">{brandName}</span>
          {countdown && (
            <>
              <span className="text-[var(--color-veronna-navy)]/25">·</span>
              <span className="font-medium text-[var(--color-veronna-navy)]">{countdown.headline}</span>
            </>
          )}
          {isPreview && (
            <>
              <span className="text-[var(--color-veronna-navy)]/25">·</span>
              <span className="px-2 py-0.5 rounded-full bg-[var(--color-veronna-navy)]/10 text-[var(--color-veronna-navy)] text-[9.5px] font-bold uppercase tracking-[0.14em]">
                Prévia do Cliente
              </span>
            </>
          )}
        </div>
      </div>

      {pendingCount > 0 && (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--color-veronna-bordo)] text-white text-[10px] font-bold uppercase tracking-[0.14em] shrink-0 w-fit">
          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
          <span>Decisão Aguardando Você ({pendingCount})</span>
        </span>
      )}
    </header>
  );
}
