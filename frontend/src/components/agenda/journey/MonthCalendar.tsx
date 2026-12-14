// src/components/agenda/journey/MonthCalendar.tsx
'use client';

import React from 'react';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import type { MonthDay } from './useCaptureJourney';

const WEEK = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** Calendário tipográfico: sem grade, sem caixas. Dias indisponíveis (feriado, domingo, lotado) ficam apagados. */
export function MonthCalendar({
  yearMonth, days, loading, selected, minMonth, onMonth, onPick,
}: {
  yearMonth: string; days: MonthDay[]; loading: boolean; selected: string; minMonth: string;
  onMonth: (ym: string) => void; onPick: (date: string) => void;
}) {
  const [y, m] = yearMonth.split('-').map(Number);
  const lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const total = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const byDate = new Map(days.map(d => [d.date, d]));
  const title = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

  return (
    <div className="w-full max-w-md">
      <div className="flex items-center justify-between mb-5">
        <h2 className="font-elegant text-2xl capitalize">{title}</h2>
        <div className="flex items-center gap-4">
          {loading && <Loader2 size={15} className="animate-spin opacity-50" />}
          <button type="button" aria-label="Mês anterior" disabled={yearMonth <= minMonth}
            onClick={() => onMonth(shiftMonth(yearMonth, -1))}
            className="disabled:opacity-25 cursor-pointer hover:text-[var(--color-veronna-bordo)]"><ChevronLeft size={20} /></button>
          <button type="button" aria-label="Próximo mês" onClick={() => onMonth(shiftMonth(yearMonth, 1))}
            className="cursor-pointer hover:text-[var(--color-veronna-bordo)]"><ChevronRight size={20} /></button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {WEEK.map((w, i) => (
          <span key={i} className="font-roboto text-sm text-[var(--color-atelier-grafite)]/45 pb-2">{w}</span>
        ))}
        {Array.from({ length: lead }).map((_, i) => <span key={`b${i}`} />)}
        {Array.from({ length: total }, (_, i) => {
          const date = `${yearMonth}-${String(i + 1).padStart(2, '0')}`;
          const info = byDate.get(date);
          const ok = info?.status === 'available';
          const active = selected === date;
          return (
            <button
              key={date}
              type="button"
              disabled={!ok}
              title={!ok && info?.label ? info.label : undefined}
              onClick={() => onPick(date)}
              className={`h-11 font-roboto text-lg tabular-nums transition-colors ${
                active
                  ? 'bg-[var(--color-veronna-bordo)] text-[#f4efe9]'
                  : ok
                    ? 'text-[var(--color-atelier-grafite)] hover:text-[var(--color-veronna-bordo)] cursor-pointer'
                    : 'text-[var(--color-atelier-grafite)]/25 cursor-not-allowed'
              }`}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <p className="font-roboto text-sm text-[var(--color-atelier-grafite)]/50 mt-4">
        Atendemos de segunda a sábado. Domingos e feriados ficam indisponíveis.
      </p>
    </div>
  );
}
