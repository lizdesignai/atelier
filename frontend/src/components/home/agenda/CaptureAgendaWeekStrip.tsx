// src/components/home/agenda/CaptureAgendaWeekStrip.tsx
'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { HomeCaptureRequestItem } from '@/lib/home/types';
import type { AgendaDayCell } from './captureAgendaHelpers';

interface CaptureAgendaWeekStripProps {
  weekDays: AgendaDayCell[];
  byDate: Map<string, HomeCaptureRequestItem[]>;
  selectedDateKey: string;
  isDayMode: boolean;
  onShiftWeek: (deltaWeeks: number) => void;
  onSelectDate: (dateKey: string) => void;
}

export function CaptureAgendaWeekStrip({
  weekDays,
  byDate,
  selectedDateKey,
  isDayMode,
  onShiftWeek,
  onSelectDate,
}: CaptureAgendaWeekStripProps) {
  return (
    <div
      className="shrink-0 flex items-center gap-1 pb-2 mb-1.5 border-b"
      style={{ borderColor: 'var(--agenda-border)' }}
    >
      <button
        type="button"
        aria-label="Semana anterior"
        onClick={() => onShiftWeek(-1)}
        className="p-1 rounded-full opacity-60 hover:opacity-100 transition cursor-pointer shrink-0"
        style={{ color: 'var(--agenda-ink)' }}
      >
        <ChevronLeft size={13} />
      </button>

      <div className="flex-1 grid grid-cols-7 gap-0.5">
        {weekDays.map((day) => {
          const items = byDate.get(day.dateKey) || [];
          const hasPending = items.some((i) => i.status === 'pending');
          const hasConfirmed = items.some((i) => i.status !== 'pending');
          const selected = isDayMode && selectedDateKey === day.dateKey;

          return (
            <button
              key={day.dateKey}
              type="button"
              onClick={() => onSelectDate(day.dateKey)}
              className="relative py-1 rounded-xl flex flex-col items-center justify-center gap-0.5 transition cursor-pointer"
            >
              {selected && (
                <motion.span
                  layoutId="home-agenda-day-stamp"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-[var(--tess-accent)] shadow-sm"
                />
              )}
              <span
                className={`relative z-10 text-[8px] font-bold tracking-[0.12em] ${
                  selected
                    ? 'text-[var(--tess-on-accent)]/85'
                    : day.isToday
                      ? 'text-[#8E0B1A] dark:text-[#F28B95]'
                      : 'opacity-55'
                }`}
                style={!selected && !day.isToday ? { color: 'var(--agenda-ink)' } : undefined}
              >
                {day.weekdayShort}
              </span>
              <span
                className={`relative z-10 text-[11.5px] font-bold tabular-nums leading-none ${
                  selected
                    ? 'text-[var(--tess-on-accent)]'
                    : day.isToday
                      ? 'underline decoration-[#8E0B1A] decoration-2 underline-offset-2'
                      : ''
                }`}
                style={!selected ? { color: 'var(--agenda-ink)' } : undefined}
              >
                {day.dayNumber}
              </span>
              <span className="relative z-10 h-1 flex items-center gap-0.5">
                {hasPending && <span className="w-1 h-1 rounded-full bg-[#C83242]" />}
                {hasConfirmed && (
                  <span
                    className={`w-1 h-1 rounded-full ${
                      selected ? 'bg-white/80' : 'bg-[#234E80] dark:bg-[#70BFFF]'
                    }`}
                  />
                )}
              </span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        aria-label="Próxima semana"
        onClick={() => onShiftWeek(1)}
        className="p-1 rounded-full opacity-60 hover:opacity-100 transition cursor-pointer shrink-0"
        style={{ color: 'var(--agenda-ink)' }}
      >
        <ChevronRight size={13} />
      </button>
    </div>
  );
}
