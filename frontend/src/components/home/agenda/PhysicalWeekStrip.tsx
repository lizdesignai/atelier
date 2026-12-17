// src/components/home/agenda/PhysicalWeekStrip.tsx
'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { HomeCaptureRequestItem } from '@/lib/home/types';
import type { AgendaDayCell } from './captureAgendaHelpers';

interface PhysicalWeekStripProps {
  weekDays: AgendaDayCell[];
  byDate: Map<string, HomeCaptureRequestItem[]>;
  selectedDateKey: string;
  isDayMode: boolean;
  onShiftWeek: (deltaWeeks: number) => void;
  onSelectDate: (dateKey: string) => void;
}

export function PhysicalWeekStrip({
  weekDays,
  byDate,
  selectedDateKey,
  isDayMode,
  onShiftWeek,
  onSelectDate,
}: PhysicalWeekStripProps) {
  return (
    <div
      className="shrink-0 flex items-center gap-0.5 pb-1.5 border-b"
      style={{ borderColor: 'var(--diary-border)' }}
    >
      <button
        type="button"
        aria-label="Semana anterior"
        onClick={() => onShiftWeek(-1)}
        className="p-1 rounded-full opacity-55 hover:opacity-100 transition cursor-pointer shrink-0"
        style={{ color: 'var(--diary-ink-pencil)' }}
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
              className="relative py-1 flex flex-col items-center justify-center gap-0.5 cursor-pointer group"
            >
              <span
                className="text-[8px] lowercase tracking-[0.14em] font-medium"
                style={{
                  color: day.isToday ? 'var(--diary-ink-bordo)' : 'var(--diary-ink-pencil)',
                }}
              >
                {day.weekdayShort.toLowerCase()}
              </span>

              <span className="relative flex items-center justify-center w-6 h-6">
                {selected && (
                  <svg
                    viewBox="0 0 34 30"
                    fill="none"
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full pointer-events-none"
                  >
                    <motion.path
                      d="M17.4 2.8C9.8 2.2 3.2 7.5 3.1 14.9C3 22.3 9.7 27.3 17.7 27.1C25.8 26.9 31.3 21.4 30.8 14.2C30.4 7.7 24.4 3.6 15.9 3.6"
                      stroke="var(--diary-ink-bordo)"
                      strokeWidth="1.65"
                      strokeLinecap="round"
                      initial={{ pathLength: 0, opacity: 0.4 }}
                      animate={{ pathLength: 1, opacity: 0.92 }}
                      transition={{ duration: 0.38, ease: 'easeOut' }}
                    />
                  </svg>
                )}

                <span
                  className={`relative z-10 text-[11.5px] tabular-nums leading-none transition-transform group-hover:scale-105 ${
                    selected
                      ? 'font-bold'
                      : day.isToday
                        ? 'font-bold underline decoration-wavy underline-offset-2'
                        : 'font-medium'
                  }`}
                  style={{
                    color: selected
                      ? 'var(--diary-ink-bordo)'
                      : day.isToday
                        ? 'var(--diary-ink-bordo)'
                        : 'var(--diary-ink-pen)',
                  }}
                >
                  {day.dayNumber}
                </span>
              </span>

              <span className="h-1 flex items-center gap-0.5">
                {hasPending && (
                  <span
                    className="w-1 h-1 rounded-full"
                    style={{ background: 'var(--diary-ink-bordo)' }}
                  />
                )}
                {hasConfirmed && (
                  <span
                    className="w-1 h-1 rounded-full opacity-75"
                    style={{ background: 'var(--diary-ink-pen)' }}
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
        className="p-1 rounded-full opacity-55 hover:opacity-100 transition cursor-pointer shrink-0"
        style={{ color: 'var(--diary-ink-pencil)' }}
      >
        <ChevronRight size={13} />
      </button>
    </div>
  );
}
