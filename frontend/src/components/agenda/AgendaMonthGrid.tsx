// src/components/agenda/AgendaMonthGrid.tsx
'use client';

import { ChevronLeft, ChevronRight, Lock } from 'lucide-react';

export interface MonthDaySummary {
  date: string;
  status: 'available' | 'capture_day' | 'closed' | 'full' | 'past';
  availableCount: number;
  label: string | null;
}

interface AgendaMonthGridProps {
  yearMonth: string;
  selectedDate: string;
  daysSummary: MonthDaySummary[];
  loading: boolean;
  compact?: boolean;
  onChangeMonth: (nextMonth: string) => void;
  onSelectDate: (date: string) => void;
}

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];
const WEEK_DAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

function shiftMonth(yearMonth: string, delta: number): string {
  const [y, m] = yearMonth.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function AgendaMonthGrid({
  yearMonth,
  selectedDate,
  daysSummary,
  loading,
  compact = false,
  onChangeMonth,
  onSelectDate,
}: AgendaMonthGridProps) {
  const [y, m] = yearMonth.split('-').map(Number);
  const firstWeekday = new Date(y, m - 1, 1).getDay();
  const daysInMonth = new Date(y, m, 0).getDate();
  const summaryMap = new Map(daysSummary.map(d => [d.date, d]));

  return (
    <div className={`tess-card ${compact ? 'p-3.5' : 'p-4 sm:p-5'} flex flex-col`}>
      <div className="flex items-center justify-between mb-2.5">
        <div>
          <h3 className="font-elegant text-xl leading-none text-[var(--color-atelier-grafite)]">
            {MONTH_NAMES[m - 1]}
          </h3>
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-atelier-grafite)]/45 mt-1 block">
            {y} · Seg–Sáb
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonth(yearMonth, -1))}
            className="w-7 h-7 rounded-full border border-[var(--color-atelier-grafite)]/12 flex items-center justify-center text-[var(--color-atelier-grafite)]/70 hover:border-[var(--tess-accent)]/40 transition cursor-pointer"
            title="Mês anterior"
          >
            <ChevronLeft size={14} />
          </button>
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonth(yearMonth, 1))}
            className="w-7 h-7 rounded-full border border-[var(--color-atelier-grafite)]/12 flex items-center justify-center text-[var(--color-atelier-grafite)]/70 hover:border-[var(--tess-accent)]/40 transition cursor-pointer"
            title="Próximo mês"
          >
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center mb-1">
        {WEEK_DAYS.map((wd, idx) => (
          <div
            key={`${wd}-${idx}`}
            className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/45 py-0.5"
          >
            {wd}
          </div>
        ))}
      </div>

      <div className={`grid grid-cols-7 gap-1 transition-opacity ${loading ? 'opacity-50' : 'opacity-100'}`}>
        {Array.from({ length: firstWeekday }).map((_, i) => (
          <div key={`empty-${i}`} />
        ))}
        {Array.from({ length: daysInMonth }).map((_, idx) => {
          const day = idx + 1;
          const dateStr = `${yearMonth}-${String(day).padStart(2, '0')}`;
          const info = summaryMap.get(dateStr);
          const isSelected = dateStr === selectedDate;
          const isPast = info?.status === 'past';
          const isCapture = info?.status === 'capture_day';
          const isClosed = info?.status === 'closed';
          const isAvailable = info?.status === 'available';

          return (
            <button
              key={dateStr}
              type="button"
              disabled={isPast}
              onClick={() => onSelectDate(dateStr)}
              title={info?.label || (isAvailable ? `${info.availableCount} horários livres` : undefined)}
              className={`relative ${compact ? 'h-8 rounded-xl text-[11px]' : 'h-9 rounded-xl text-xs'} font-semibold tabular-nums flex flex-col items-center justify-center transition-all cursor-pointer disabled:opacity-25 disabled:cursor-not-allowed ${
                isSelected
                  ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] shadow-sm scale-[1.03]'
                  : isCapture
                    ? 'bg-[var(--tess-warn)]/12 text-[var(--tess-warn)] border border-[var(--tess-warn)]/25'
                    : isClosed
                      ? 'text-[var(--color-atelier-grafite)]/30'
                      : isAvailable
                        ? 'bg-white/60 dark:bg-white/[0.05] text-[var(--color-atelier-grafite)] hover:border-[var(--tess-accent)]/40 border border-transparent'
                        : 'text-[var(--color-atelier-grafite)]/45 border border-transparent'
              }`}
            >
              <span>{day}</span>
              {!isSelected && isAvailable && (
                <span className="w-1 h-1 rounded-full bg-[var(--tess-success)] mt-0.5" />
              )}
              {!isSelected && isCapture && <Lock size={8} className="mt-0.5 opacity-75" />}
            </button>
          );
        })}
      </div>

      <div className="mt-2.5 pt-2 border-t border-[var(--color-atelier-grafite)]/8 flex items-center justify-between text-[9.5px] text-[var(--color-atelier-grafite)]/55">
        <span className="inline-flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--tess-success)]" /> Livre
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--tess-warn)]" /> Captação
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-atelier-grafite)]/25" /> Fechado
        </span>
      </div>
    </div>
  );
}
