// src/components/analytics/LiveExecutionStrip.tsx
'use client';

import React from 'react';
import { AssigneeBadge } from '@/components/shared/AssigneeBadge';
import { formatTimer } from '@/components/focus/focusTypes';
import type { LiveSessionItem } from './analyticsTypes';

interface LiveExecutionStripProps {
  sessions: LiveSessionItem[];
  onInspectItem: (workItemId: string) => void;
}

export const LiveExecutionStrip: React.FC<LiveExecutionStripProps> = ({
  sessions,
  onInspectItem,
}) => {
  if (!sessions.length) return null;

  return (
    <section className="shrink-0 flex items-center gap-2 overflow-x-auto scrollbar-none py-0.5">
      <div className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold uppercase tracking-[0.16em] shadow-xs">
        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
        Ao Vivo
      </div>

      {sessions.map(session => (
        <button
          key={session.id}
          type="button"
          onClick={() => onInspectItem(session.work_item_id)}
          className="shrink-0 flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-[var(--panel-bg)] backdrop-blur-xl border border-emerald-500/35 hover:border-emerald-500 transition text-left"
        >
          <AssigneeBadge
            name={session.user_name || 'Colaborador'}
            avatarUrl={session.user_avatar}
            size="xs"
            firstNameOnly
            nameClassName="text-[11px] font-semibold text-[var(--color-atelier-grafite)]"
          />
          <span className="text-[11px] text-[var(--color-atelier-grafite)]/85 max-w-[180px] truncate">
            {session.work_item_title}
          </span>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-atelier-terracota)]/75 hidden sm:inline">
            · {session.entity_name}
          </span>
          <span className="text-[11px] font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatTimer(session.elapsed_seconds)}
          </span>
        </button>
      ))}
    </section>
  );
};
