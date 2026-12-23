// src/components/focus/FocusMobileLiveTicket.tsx
'use client';

import React from 'react';
import { ArrowUpRight, Square } from 'lucide-react';
import { formatTimer, type FocusKanbanCardEntry } from './focusTypes';

interface FocusMobileLiveTicketProps {
  activeEntry: FocusKanbanCardEntry | null;
  liveSeconds: number;
  isViewingSelf: boolean;
  onStopSession: () => void;
  onSendToReview: (entry: FocusKanbanCardEntry) => void;
}

export const FocusMobileLiveTicket: React.FC<FocusMobileLiveTicketProps> = ({
  activeEntry,
  liveSeconds,
  isViewingSelf,
  onStopSession,
  onSendToReview,
}) => (
  <div className="shrink-0 relative rounded-[1.05rem] overflow-hidden border border-emerald-300/45 focus-active-card text-[#FAF7F2]">
    <div className="relative z-10 flex items-stretch min-h-[78px]">
      <div className="relative w-[78px] shrink-0 px-2 py-2.5 bg-black/30 flex flex-col justify-center items-center text-center border-r border-dashed border-white/20">
        <span aria-hidden="true" className="absolute -top-1.5 -right-1.5 w-3 h-3 rounded-full bg-[var(--color-atelier-creme)]" />
        <span aria-hidden="true" className="absolute -bottom-1.5 -right-1.5 w-3 h-3 rounded-full bg-[var(--color-atelier-creme)]" />
        <span className="text-[8.5px] font-bold uppercase tracking-[0.16em] text-emerald-200">ao vivo</span>
        <span className="text-[12px] font-bold tabular-nums mt-0.5">{formatTimer(liveSeconds)}</span>
      </div>
      <div className="flex-1 min-w-0 px-3 py-2.5 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[9.5px] uppercase tracking-[0.16em] text-[#B9D1E3] truncate">
            {activeEntry?.item.client_name || 'Em execução'}
          </p>
          <p className="font-awesome text-[14px] leading-snug text-white line-clamp-1 mt-0.5">
            {activeEntry?.item.title || 'Sessão ativa'}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isViewingSelf && (
            <button
              type="button"
              onClick={onStopSession}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FAF7F2] text-[#0D1D30] text-[10.5px] font-bold cursor-pointer"
            >
              <Square className="w-2.5 h-2.5 fill-current" /> Pausar
            </button>
          )}
          {activeEntry && (
            <button
              type="button"
              onClick={() => onSendToReview(activeEntry)}
              aria-label="Enviar para revisão"
              className="text-white/85 hover:text-white cursor-pointer"
            >
              <ArrowUpRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  </div>
);
