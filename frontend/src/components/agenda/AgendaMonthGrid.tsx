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
  onChangeMonth: (nextMonth: string) => void;
  onSelectDate: (date: string) => void;
}

const MONTH_NAMES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];
const WEEK_DAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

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
  onChangeMonth,
  onSelectDate,
}: AgendaMonthGridProps) {
  const [y, m] = yearMonth.split('-').map(Number);
  const firstWeekday = new Date(y, m - 1, 1).getDay();
  const daysInMonth = new Date(y, m, 0).getDate();
  const summaryMap = new Map(daysSummary.map((d) => [d.date, d]));

  return (
    <div className="rounded-3xl border border-[var(--panel-border)] bg-[var(--panel-bg)] backdrop-blur-xl p-5 shadow-2xs">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-elegant text-2xl text-[var(--color-atelier-grafite)] leading-none">
            {MONTH_NAMES[m - 1]}
          </h3>
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--color-atelier-grafite)]/45">
            {y} · Seg–Sáb 08h–18h
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonth(yearMonth, -1))}
            className="w-8 h-8 rounded-full border border-[var(--panel-border)] flex items-center justify-center text-[var(--color-atelier-grafite)]/70 hover:bg-[var(--color-atelier-grafite)]/[0.06] transition cursor-pointer"
            title="Mês anterior"
          >
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonth(yearMonth, 1))}
            className="w-8 h-8 rounded-full border border-[var(--panel-border)] flex items-center justify-center text-[var(--color-atelier-grafite)]/70 hover:bg-[var(--color-atelier-grafite)]/[0.06] transition cursor-pointer"
            title="Próximo mês"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center mb-2">
        {WEEK_DAYS.map((wd) => (
          <div key={wd} className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/45 py-1">
            {wd}
          </div>
        ))}
      </div>

      <div className={`grid grid-cols-7 gap-1.5 transition-opacity ${loading ? 'opacity-50' : 'opacity-100'}`}>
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
              className={`relative h-10 rounded-2xl text-xs font-bold flex flex-col items-center justify-center transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                isSelected
                  ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2] shadow-md scale-[1.03]'
                  : isCapture
                    ? 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border border-amber-500/25'
                    : isClosed
                      ? 'bg-[var(--color-atelier-grafite)]/[0.04] text-[var(--color-atelier-grafite)]/35'
                      : isAvailable
                        ? 'bg-white/70 dark:bg-white/[0.05] text-[var(--color-atelier-grafite)] hover:border-[var(--color-atelier-terracota)]/50 border border-transparent'
                        : 'text-[var(--color-atelier-grafite)]/45 border border-transparent'
              }`}
            >
              <span>{day}</span>
              {!isSelected && isAvailable && (
                <span className="w-1 h-1 rounded-full bg-emerald-500 mt-0.5" />
              )}
              {!isSelected && isCapture && (
                <Lock size={9} className="mt-0.5 opacity-75" />
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-4 pt-3 border-t border-[var(--panel-border)] flex flex-wrap items-center gap-4 text-[10px] font-semibold text-[var(--color-atelier-grafite)]/60">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500" /> Disponível
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-amber-500" /> Dia de Captação
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[var(--color-atelier-grafite)]/25" /> Fechado
        </span>
      </div>
    </div>
  );
}
