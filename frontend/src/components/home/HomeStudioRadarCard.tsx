// src/components/home/HomeStudioRadarCard.tsx
'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import type { HomeStudioRadarData } from '@/lib/home/types';

interface HomeStudioRadarCardProps {
  radar: HomeStudioRadarData;
}

const TONE_TEXT: Record<'neutral' | 'warn' | 'danger' | 'success', string> = {
  neutral: 'text-[var(--color-atelier-grafite)]',
  warn: 'text-[var(--tess-warn)]',
  danger: 'text-[var(--tess-bordo)]',
  success: 'text-[var(--tess-success)]',
};

export function HomeStudioRadarCard({ radar }: HomeStudioRadarCardProps) {
  const isManager = radar.mode === 'manager';

  return (
    <section className="flex flex-col min-h-0 overflow-hidden gap-1.5">
      <div className="shrink-0 flex items-baseline justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--tess-bordo)] shrink-0" />
          <h3 className="font-elegant text-lg leading-none text-[var(--color-atelier-grafite)]">
            {isManager ? 'Radar da Direção' : 'Meu Radar'}
          </h3>
        </div>
        <Link
          href={isManager ? '/tessera' : '/admin/jtbd'}
          className="text-[11px] font-medium text-[var(--tess-accent-text)] hover:underline inline-flex items-center gap-0.5"
        >
          <span>{isManager ? 'Tessera' : 'Focus'}</span>
          <ArrowUpRight size={11} />
        </Link>
      </div>

      <div className="tess-card p-3.5 flex-1 min-h-0 flex flex-col overflow-hidden gap-2">
        <div className="shrink-0 grid grid-cols-3 divide-x divide-[var(--color-atelier-grafite)]/10 pb-2 border-b border-[var(--color-atelier-grafite)]/10 text-center">
          {radar.metrics.map(m => (
            <Link
              key={m.id}
              href={m.href}
              className="px-1 hover:opacity-75 transition block"
            >
              <p className={`font-elegant text-xl leading-none tabular-nums ${TONE_TEXT[m.tone]}`}>
                {m.value}
              </p>
              <p className="text-[9.5px] uppercase tracking-[0.14em] text-[var(--color-atelier-grafite)]/55 truncate mt-1">
                {m.label}
              </p>
            </Link>
          ))}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 divide-y divide-[var(--color-atelier-grafite)]/8">
          {radar.alerts.length === 0 ? (
            <div className="py-4 text-center text-[11.5px] text-[var(--color-atelier-grafite)]/55">
              Fluxo equilibrado, sem pendências críticas agora.
            </div>
          ) : (
            radar.alerts.map(alert => (
              <Link
                key={alert.id}
                href={alert.href}
                className="flex items-center justify-between gap-2.5 py-2 px-1 rounded-lg hover:bg-[var(--color-atelier-grafite)]/[0.04] transition"
              >
                <div className="min-w-0 flex items-center gap-2.5">
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      alert.tone === 'danger' ? 'bg-[var(--tess-bordo)]' : 'bg-[var(--tess-warn)]'
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[var(--color-atelier-grafite)] truncate">
                      {alert.title}
                    </p>
                    <p className="text-[10.5px] text-[var(--color-atelier-grafite)]/50 truncate">
                      {alert.subtitle}
                    </p>
                  </div>
                </div>
                <span
                  className={`shrink-0 text-[10px] font-medium ${
                    alert.tone === 'danger' ? 'text-[var(--tess-bordo)]' : 'text-[var(--color-atelier-grafite)]/55'
                  }`}
                >
                  {alert.badge}
                </span>
              </Link>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
