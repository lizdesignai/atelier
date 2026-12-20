// src/components/home/story/widgets/StoryCalendarWidget.tsx
'use client';

import React, { useMemo } from 'react';
import type { StoryWidgetAlign, StoryWidgetScale } from '@/lib/home/storyBoardConfig';
import type { StoryDateParts } from '@/lib/home/storyViewHelpers';

interface StoryCalendarWidgetProps {
  variant: string;
  dateParts: StoryDateParts;
  align?: StoryWidgetAlign;
  scale?: StoryWidgetScale;
}

const WEEKDAY_INITIALS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'] as const;
const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

export function StoryCalendarWidget({
  variant,
  dateParts,
  align = 'left',
  scale = 'md',
}: StoryCalendarWidgetProps) {
  const maxW = scale === 'lg' ? 'max-w-md' : scale === 'sm' ? 'max-w-[230px]' : 'max-w-[300px]';
  const alignSelf = align === 'center' ? 'mx-auto' : align === 'right' ? 'ml-auto' : 'mr-auto';
  const [year, month, todayDay] = useMemo(() => {
    const parts = dateParts.dateKey.split('-').map(Number);
    return [parts[0] || 2026, parts[1] || 1, parts[2] || 1];
  }, [dateParts.dateKey]);

  const weekDays = useMemo(() => {
    const base = new Date(Date.UTC(year, month - 1, todayDay));
    const dow = base.getUTCDay();
    const sunday = new Date(Date.UTC(year, month - 1, todayDay - dow));
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(sunday.getTime() + i * 86_400_000);
      return {
        label: WEEKDAY_SHORT[i],
        num: d.getUTCDate(),
        isToday: d.getUTCDate() === todayDay && d.getUTCMonth() === month - 1,
      };
    });
  }, [year, month, todayDay]);

  const monthCells = useMemo(() => {
    const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstDow; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);
    return cells;
  }, [year, month]);

  if (variant === 'strip') {
    return (
      <div className={`h-full w-full ${maxW} ${alignSelf} flex flex-col justify-center gap-2.5 text-[var(--color-atelier-grafite)] select-none`}>
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-awesome text-lg leading-none">{dateParts.monthLong}</span>
          <span className="text-[10px] font-roboto uppercase tracking-[0.24em] opacity-50 tabular-nums">
            {dateParts.yearNumber}
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1 pt-2 border-t border-[var(--color-atelier-grafite)]/14">
          {weekDays.map((day) => (
            <div key={day.label} className="flex flex-col items-center gap-1 py-1">
              <span className="text-[9px] font-roboto uppercase tracking-[0.14em] opacity-45">
                {day.label}
              </span>
              <span
                className={`tabular-nums leading-none ${
                  day.isToday
                    ? 'font-awesome text-xl text-[var(--color-atelier-grafite)] border-b-2 border-[var(--tess-accent)] pb-0.5'
                    : 'text-[11.5px] font-roboto opacity-60'
                }`}
              >
                {day.num}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`h-full w-full ${maxW} ${alignSelf} flex flex-col justify-center gap-2 text-[var(--color-atelier-grafite)] select-none`}>
      <div className="flex items-baseline justify-between gap-2 pb-1.5 border-b border-[var(--color-atelier-grafite)]/14">
        <span className="font-awesome text-base sm:text-lg leading-none">{dateParts.monthLong}</span>
        <span className="text-[9.5px] font-roboto uppercase tracking-[0.24em] opacity-50 tabular-nums">
          {dateParts.yearNumber}
        </span>
      </div>

      <div className="grid grid-cols-7 gap-y-0.5 text-center">
        {WEEKDAY_INITIALS.map((label, idx) => (
          <span
            key={`${label}-${idx}`}
            className="text-[8.5px] font-roboto font-medium opacity-40 pb-0.5"
          >
            {label}
          </span>
        ))}

        {monthCells.map((day, idx) =>
          day === null ? (
            <span key={`empty-${idx}`} />
          ) : (
            <span
              key={day}
              className={`mx-auto w-5 h-5 rounded-full inline-flex items-center justify-center text-[10px] font-roboto tabular-nums leading-none ${
                day === todayDay
                  ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] font-semibold'
                  : 'opacity-65'
              }`}
            >
              {day}
            </span>
          ),
        )}
      </div>
    </div>
  );
}
