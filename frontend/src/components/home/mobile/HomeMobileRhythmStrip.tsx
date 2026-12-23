// src/components/home/mobile/HomeMobileRhythmStrip.tsx
'use client';

import React from 'react';
import { ArrowUpRight, Heart } from 'lucide-react';
import type { HomeDemandItem, HomeStudioPulse } from '@/lib/home/types';
import { computeStudioRhythm } from '@/lib/mobile/mobileBehavior';
import { HomeMiniAvatar } from '../HomeMiniAvatar';

const WEEKDAYS_PT = [
  'Domingo',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
] as const;

interface HomeMobileRhythmStripProps {
  viewerName: string;
  pulse: HomeStudioPulse;
  studioDemands: HomeDemandItem[];
  onOpenStory: () => void;
}

export function HomeMobileRhythmStrip({
  viewerName,
  pulse,
  studioDemands,
  onOpenStory,
}: HomeMobileRhythmStripProps) {
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const firstName = viewerName.trim().split(/\s+/)[0] || 'Atelier';
  const weekday = WEEKDAYS_PT[now.getDay()];
  const rhythm = computeStudioRhythm(pulse, studioDemands);

  const pulseLine =
    rhythm.liveCount > 0
      ? `${rhythm.liveCount} em foco · ${rhythm.completedToday} ${rhythm.completedToday === 1 ? 'entregue' : 'entregues'} hoje`
      : rhythm.completedToday > 0
        ? `Ritmo sereno · ${rhythm.completedToday} ${rhythm.completedToday === 1 ? 'entregue' : 'entregues'} hoje`
        : 'Estúdio em ritmo sereno';

  return (
    <header className="space-y-3.5">
      <div className="pr-12 space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-awesome text-[13.5px] tracking-[0.14em] text-[var(--color-atelier-grafite)]/80 inline-flex items-center gap-1.5 truncate">
            <span>Feliz {weekday}!</span>
            <Heart size={12} className="text-[#E86A92] fill-[#E86A92] shrink-0" aria-hidden="true" />
          </span>
          <button
            type="button"
            onClick={onOpenStory}
            className="shrink-0 inline-flex items-center gap-0.5 text-[10.5px] font-medium tracking-[0.06em] uppercase text-[var(--color-atelier-grafite)]/60 hover:text-[var(--tess-accent-text)] transition cursor-pointer"
          >
            <span>Story</span>
            <ArrowUpRight size={11} />
          </button>
        </div>

        <h1 className="font-elegant text-[2rem] leading-[0.98] tracking-[-0.02em] text-[var(--color-atelier-grafite)] truncate">
          {greeting},{' '}
          <span className="italic text-[var(--tess-accent-text)]">{firstName}.</span>
        </h1>
      </div>

      {/* Faixa editorial com filetes finos — pulso coletivo sem caixas KPI */}
      <div className="py-2.5 border-y border-[var(--color-atelier-grafite)]/12 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {pulse.live_sessions.length > 0 ? (
            <div className="flex -space-x-2 shrink-0">
              {pulse.live_sessions.slice(0, 3).map((sess) => (
                <div
                  key={sess.id}
                  className="relative rounded-full ring-2 ring-[var(--color-atelier-creme)]"
                >
                  <HomeMiniAvatar
                    name={sess.user_name}
                    src={sess.user_avatar}
                    sizeClass="w-6 h-6 text-[9px]"
                  />
                  <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500 ring-[1.5px] ring-[var(--color-atelier-creme)]" />
                </div>
              ))}
            </div>
          ) : (
            <span
              className="w-1.5 h-1.5 rounded-full bg-[var(--tess-accent)]/45 shrink-0"
              aria-hidden="true"
            />
          )}
          <span className="text-[12px] text-[var(--color-atelier-grafite)]/78 truncate tabular-nums">
            {pulseLine}
          </span>
        </div>

        {rhythm.openBlockers > 0 ? (
          <span className="shrink-0 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--tess-bordo)] tabular-nums">
            {rhythm.openBlockers} {rhythm.openBlockers === 1 ? 'gargalo' : 'gargalos'}
          </span>
        ) : rhythm.pendingQa > 0 ? (
          <span className="shrink-0 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[var(--tess-accent-text)] tabular-nums">
            {rhythm.pendingQa} QA
          </span>
        ) : null}
      </div>
    </header>
  );
}
