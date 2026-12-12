// src/components/focus/FocusMonthCalendar.tsx
'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { CalendarDotTone, FocusMonthCalendarModel } from './focusTypes';

interface FocusMonthCalendarProps {
  model: FocusMonthCalendarModel;
  selectedDate: string | null;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onSelectDate: (ymd: string | null) => void;
}

const WEEKDAYS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

function dotClass(tone: CalendarDotTone, isSelected: boolean): string {
  switch (tone) {
    case 'done':
      return isSelected ? 'bg-emerald-300' : 'bg-emerald-500';
    case 'review':
      return isSelected ? 'bg-amber-300' : 'bg-amber-500';
    case 'in_progress':
      return isSelected ? 'bg-sky-300' : 'bg-sky-500';
    default:
      return isSelected ? 'bg-white/60' : 'bg-[var(--color-atelier-grafite)]/30';
  }
}

export const FocusMonthCalendar: React.FC<FocusMonthCalendarProps> = ({
  model,
  selectedDate,
  onPrevMonth,
  onNextMonth,
  onSelectDate,
}) => {
  return (
    <div className="rounded-[1.5rem] bg-[var(--panel-bg)] backdrop-blur-2xl border border-[var(--panel-border)] p-3.5 shadow-[0_14px_32px_-12px_rgba(13,29,48,0.12)] space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-elegant text-sm text-[var(--color-atelier-grafite)] capitalize tracking-wide">
          {model.monthLabel}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onPrevMonth}
            aria-label="Mês anterior"
            className="p-1 rounded-lg hover:bg-[var(--color-atelier-grafite)]/8 text-[var(--color-atelier-grafite)]/65 transition"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onNextMonth}
            aria-label="Próximo mês"
            className="p-1 rounded-lg hover:bg-[var(--color-atelier-grafite)]/8 text-[var(--color-atelier-grafite)]/65 transition"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((wd, idx) => (
          <div
            key={idx}
            className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/45 py-0.5"
          >
            {wd}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: model.firstDayOfWeek }).map((_, i) => (
          <div key={`pad-${i}`} className="min-h-[34px]" />
        ))}

        {model.days.map(day => {
          const isSelected = selectedDate === day.ymd;
          return (
            <motion.button
              key={day.ymd}
              type="button"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => onSelectDate(isSelected ? null : day.ymd)}
              className={`min-h-[34px] flex flex-col items-center justify-between py-1 px-0.5 rounded-lg transition-all ${
                isSelected
                  ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2] shadow-xs'
                  : day.isToday
                  ? 'bg-white/85 dark:bg-white/10 text-[var(--color-atelier-grafite)] ring-1.5 ring-[var(--color-veronna-bordo)]'
                  : 'bg-white/55 dark:bg-white/[0.04] [.theme-veronna_&]:bg-white/[0.05] text-[var(--color-atelier-grafite)] hover:bg-white/90 dark:hover:bg-white/10'
              }`}
            >
              <span className="text-[11px] font-semibold tabular-nums leading-none">
                {day.dayNumber}
              </span>
              <div className="flex items-center justify-center gap-0.5 mt-0.5 min-h-[5px]">
                {day.dots.map(dot => (
                  <span
                    key={dot.id}
                    title={dot.title}
                    className={`w-1 h-1 rounded-full shrink-0 ${dotClass(dot.tone, isSelected)}`}
                  />
                ))}
                {day.overflowCount > 0 && (
                  <span className={`text-[8px] font-bold leading-none ${isSelected ? 'text-white/75' : 'text-[var(--color-atelier-grafite)]/45'}`}>
                    +
                  </span>
                )}
              </div>
            </motion.button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 pt-2 border-t border-[var(--color-atelier-grafite)]/10 text-[9px] text-[var(--color-atelier-grafite)]/70">
        <span className="inline-flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />Concluída</span>
        <span className="inline-flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-amber-500" />Revisão</span>
        <span className="inline-flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-sky-500" />Em Foco</span>
        <span className="inline-flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-[var(--color-atelier-grafite)]/35" />Pendente</span>
      </div>
    </div>
  );
};
