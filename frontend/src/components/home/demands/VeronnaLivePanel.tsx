// src/components/home/demands/VeronnaLivePanel.tsx
'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import type { HomeStudioPulse } from '@/lib/home/types';
import { formatLiveElapsed, formatWorkedHours } from '@/lib/home/studioPulseBuilder';
import { HomeMiniAvatar } from '../HomeMiniAvatar';

interface VeronnaLivePanelProps {
  pulse: HomeStudioPulse;
  viewerId: string;
}

export function VeronnaLivePanel({ pulse, viewerId }: VeronnaLivePanelProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const hasLive = pulse.live_sessions.length > 0;

  useEffect(() => {
    if (!hasLive) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hasLive]);

  return (
    <div className="flex-1 min-h-0 pt-2.5 border-t border-[#142C48]/10 dark:border-white/10 flex flex-col gap-2 overflow-hidden">
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              hasLive ? 'bg-emerald-500 animate-pulse' : 'bg-[#142C48]/25 dark:bg-white/25'
            }`}
            aria-hidden="true"
          />
          <h3 className="font-awesome text-[15px] leading-none text-[#142C48] dark:text-[#F2ECE3] truncate">
            Veronna ao vivo
          </h3>
          {hasLive && (
            <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold tabular-nums bg-emerald-500/15 text-emerald-800 dark:text-emerald-300">
              {pulse.live_sessions.length}
            </span>
          )}
        </div>

        <p className="text-[10.5px] font-medium text-[#142C48]/65 dark:text-[#B9D1E3]/80 tabular-nums truncate">
          {pulse.completed_today} concluídas hoje · {formatWorkedHours(pulse.minutes_today)} trabalhadas
        </p>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar flex flex-col gap-1.5 pr-1">
        {hasLive ? (
          pulse.live_sessions.map((session) => {
            const isViewer = session.user_id === viewerId;
            return (
              <Link
                key={session.id}
                href={isViewer ? '/admin/jtbd' : '/admin/analytics'}
                className="rounded-xl px-3 py-2 bg-white/85 hover:bg-white dark:bg-white/[0.07] dark:hover:bg-white/[0.12] border border-emerald-600/20 dark:border-emerald-400/25 shadow-[0_2px_10px_-5px_rgba(13,29,48,0.14)] flex items-center gap-2.5 transition"
              >
                <div className="relative shrink-0">
                  <HomeMiniAvatar
                    src={session.user_avatar}
                    name={session.user_name}
                    sizeClass="w-7 h-7 text-[9.5px]"
                    ringClass="ring-2 ring-emerald-500/75"
                  />
                  <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500 border border-white dark:border-[#0D1D30]" />
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-[#142C48] dark:text-white truncate">
                    {session.user_name.split(/\s+/)[0]}
                    <span className="font-normal text-[#142C48]/60 dark:text-white/65">
                      {' '}· {session.client_name}
                    </span>
                  </p>
                  <p className="text-[10.5px] text-[#142C48]/70 dark:text-[#B9D1E3] truncate">
                    {session.work_item_title}
                  </p>
                </div>

                <span className="shrink-0 px-2 py-0.5 rounded-md bg-emerald-500/15 dark:bg-emerald-500/20 border border-emerald-600/25 dark:border-emerald-400/30 text-[10px] font-bold text-emerald-800 dark:text-emerald-200 tabular-nums">
                  {formatLiveElapsed(session.started_at, nowMs)}
                </span>
              </Link>
            );
          })
        ) : (
          <div className="flex-1 min-h-[68px] rounded-xl border border-dashed border-[#142C48]/16 dark:border-white/15 bg-white/45 dark:bg-white/[0.03] px-3 py-2.5 flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium text-[#142C48]/70 dark:text-[#E8E3DD]/75">
              Nenhum colaborador em execução agora
            </p>
            <Link
              href="/admin/jtbd"
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#142C48] text-[#FAF7F2] dark:bg-[#E8E3DD] dark:text-[#0D1D30] hover:opacity-90 transition"
            >
              <span>Iniciar no Focus</span>
              <ArrowUpRight size={10} />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
