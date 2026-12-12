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
    <section className="tess-card p-4 flex flex-col min-h-0 overflow-hidden gap-2.5">
      <div className="shrink-0 flex items-baseline justify-between gap-2 pb-2 border-b border-[var(--color-atelier-grafite)]/10">
        <div>
          <h3 className="font-elegant text-base leading-none text-[var(--color-atelier-grafite)]">
            {isManager ? 'Radar da Direção' : 'Meu Radar'}
          </h3>
          <span className="tess-eyebrow mt-1 block">
            {isManager ? 'Aprovações & Pontos de Atenção' : 'Revisões & Ritmo'}
          </span>
        </div>
        <Link
          href={isManager ? '/tessera' : '/admin/jtbd'}
          className="text-[11px] font-medium text-[var(--tess-accent-text)] hover:underline inline-flex items-center gap-0.5"
        >
          <span>{isManager ? 'Tessera' : 'Focus'}</span>
          <ArrowUpRight size={11} />
        </Link>
      </div>

      <div className="shrink-0 grid grid-cols-3 divide-x divide-[var(--color-atelier-grafite)]/10 pb-2 border-b border-[var(--color-atelier-grafite)]/8 text-center">
        {radar.metrics.map(m => (
          <Link
            key={m.id}
            href={m.href}
            className="px-1 hover:opacity-80 transition block"
          >
            <p className={`text-base font-bold font-roboto tabular-nums ${TONE_TEXT[m.tone]}`}>
              {m.value}
            </p>
            <p className="text-[9.5px] uppercase tracking-wider text-[var(--color-atelier-grafite)]/55 truncate">
              {m.label}
            </p>
          </Link>
        ))}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 divide-y divide-[var(--color-atelier-grafite)]/8">
        {radar.alerts.length === 0 ? (
          <div className="py-4 text-center text-[11px] text-[var(--color-atelier-grafite)]/60">
            Nenhum ponto crítico pendente no momento.
          </div>
        ) : (
          radar.alerts.map(alert => (
            <Link
              key={alert.id}
              href={alert.href}
              className="flex items-center justify-between gap-2 py-2 px-1 rounded-lg hover:bg-[var(--color-atelier-grafite)]/[0.03] transition"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium text-[var(--color-atelier-grafite)] truncate">
                  {alert.title}
                </p>
                <p className="text-[10px] text-[var(--color-atelier-grafite)]/55 truncate">
                  {alert.subtitle}
                </p>
              </div>
              <span
                className={`shrink-0 text-[9.5px] font-semibold px-2 py-0.5 rounded-full ${
                  alert.tone === 'danger'
                    ? 'bg-[var(--tess-danger)]/12 text-[var(--tess-danger)]'
                    : 'bg-[var(--tess-warn)]/12 text-[var(--tess-warn)]'
                }`}
              >
                {alert.badge}
              </span>
            </Link>
          ))
        )}
      </div>
    </section>
  );
}
