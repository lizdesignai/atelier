// src/components/home/story/widgets/StoryClockWidget.tsx
'use client';

import React from 'react';
import type {
  StoryWidgetAlign,
  StoryWidgetOptions,
  StoryWidgetScale,
} from '@/lib/home/storyBoardConfig';
import type { StoryDateParts } from '@/lib/home/storyViewHelpers';
import { StorySolarArc } from '../StorySolarClock';

interface StoryClockWidgetProps {
  variant: string;
  dateParts: StoryDateParts;
  align: StoryWidgetAlign;
  scale: StoryWidgetScale;
  options?: StoryWidgetOptions;
}

const DIAL_TICKS = Array.from({ length: 60 }, (_, i) => {
  const isHour = i % 5 === 0;
  const angleRad = ((i * 6 - 90) * Math.PI) / 180;
  const outer = 90;
  const inner = isHour ? 79 : 85.5;
  return {
    i,
    isHour,
    isCardinal: i % 15 === 0,
    x1: 100 + Math.cos(angleRad) * inner,
    y1: 100 + Math.sin(angleRad) * inner,
    x2: 100 + Math.cos(angleRad) * outer,
    y2: 100 + Math.sin(angleRad) * outer,
  };
});

export function StoryClockWidget({
  variant,
  dateParts,
  align,
  scale,
  options,
}: StoryClockWidgetProps) {
  const showSolarArc = Boolean(options?.showSolarArc);
  const showGreeting = options?.showGreeting !== false;
  const showDate = options?.showDate !== false;

  const colAlignClass =
    align === 'center'
      ? 'items-center text-center'
      : align === 'right'
        ? 'items-end text-right'
        : 'items-start text-left';

  const rowJustifyClass =
    align === 'center'
      ? 'justify-center'
      : align === 'right'
        ? 'justify-end'
        : 'justify-start';

  const classicSize =
    scale === 'lg'
      ? 'text-[clamp(4.4rem,9.8vw,8.6rem)]'
      : scale === 'sm'
        ? 'text-[clamp(2.8rem,5.4vw,4.5rem)]'
        : 'text-[clamp(3.6rem,7.6vw,6.6rem)]';

  const dialSize =
    scale === 'lg'
      ? 'w-40 h-40 sm:w-48 sm:h-48'
      : scale === 'sm'
        ? 'w-24 h-24 sm:w-28 sm:h-28'
        : 'w-32 h-32 sm:w-36 sm:h-36';

  if (variant === 'analog') {
    const h = Number(dateParts.hours) || 0;
    const m = Number(dateParts.minutes) || 0;
    const s = Number(dateParts.seconds) || 0;
    const hourAngle = ((h % 12) + m / 60) * 30;
    const minAngle = (m + s / 60) * 6;
    const secAngle = s * 6;

    return (
      <div className={`h-full w-full flex flex-col justify-center gap-3 text-[var(--color-atelier-grafite)] select-none ${colAlignClass}`}>
        {showSolarArc && <StorySolarArc dateParts={dateParts} expanded={scale === 'lg'} />}

        <div className={`flex flex-wrap items-center gap-5 sm:gap-8 w-full ${rowJustifyClass}`}>
          <svg
            viewBox="0 0 200 200"
            role="img"
            aria-label={`Relógio analógico marcando ${dateParts.timeLabel}`}
            className={`shrink-0 ${dialSize}`}
          >
            <circle cx="100" cy="100" r="97" fill="none" stroke="currentColor" strokeWidth="0.65" strokeOpacity="0.2" />
            <circle cx="100" cy="100" r="93" fill="none" stroke="currentColor" strokeWidth="1" strokeOpacity="0.32" />
            <circle cx="100" cy="100" r="71" fill="none" stroke="currentColor" strokeWidth="0.4" strokeOpacity="0.1" />

            {DIAL_TICKS.map((t) => (
              <line
                key={t.i}
                x1={t.x1.toFixed(2)}
                y1={t.y1.toFixed(2)}
                x2={t.x2.toFixed(2)}
                y2={t.y2.toFixed(2)}
                stroke="currentColor"
                strokeWidth={t.isCardinal ? '2.2' : t.isHour ? '1.3' : '0.6'}
                strokeOpacity={t.isHour ? '0.85' : '0.26'}
                strokeLinecap="round"
              />
            ))}

            <g transform={`rotate(${hourAngle.toFixed(2)} 100 100)`}>
              <line x1="100" y1="112" x2="100" y2="52" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </g>
            <g transform={`rotate(${minAngle.toFixed(2)} 100 100)`}>
              <line x1="100" y1="116" x2="100" y2="28" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeOpacity="0.92" />
            </g>
            <g transform={`rotate(${secAngle.toFixed(2)} 100 100)`}>
              <line x1="100" y1="120" x2="100" y2="24" stroke="var(--tess-accent)" strokeWidth="0.95" strokeLinecap="round" />
              <circle cx="100" cy="31" r="2.7" fill="var(--tess-accent)" />
            </g>

            <circle cx="100" cy="100" r="3.2" fill="currentColor" />
            <circle cx="100" cy="100" r="1.2" fill="var(--color-atelier-creme)" />
          </svg>

          {(showGreeting || showDate) && (
            <div className={`flex flex-col gap-1.5 min-w-0 ${colAlignClass}`}>
              {showGreeting && (
                <span className="font-awesome italic text-lg sm:text-xl leading-none text-[var(--color-atelier-grafite)]/80">
                  Feliz {dateParts.weekdayLong}
                </span>
              )}
              <time
                dateTime={dateParts.timeLabel}
                className="font-awesome text-3xl sm:text-4xl leading-none tabular-nums tracking-[-0.03em]"
              >
                {dateParts.hours}
                <span className="opacity-35 mx-0.5">:</span>
                <span className="italic">{dateParts.minutes}</span>
              </time>
              {showDate && (
                <span className="mt-1 text-[9.5px] font-roboto uppercase tracking-[0.28em] text-[var(--color-atelier-grafite)]/55 tabular-nums">
                  {dateParts.dayNumber} de {dateParts.monthLong} · {dateParts.yearNumber}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (variant === 'monolith') {
    return (
      <div className={`h-full w-full flex flex-col justify-center gap-3 text-[var(--color-atelier-grafite)] select-none ${colAlignClass}`}>
        {showSolarArc && <StorySolarArc dateParts={dateParts} expanded={scale === 'lg'} />}
        <time
          dateTime={dateParts.timeLabel}
          className={`font-awesome font-light tabular-nums leading-[0.84] tracking-[-0.045em] ${classicSize}`}
        >
          {dateParts.hours}
          <span className="opacity-28 mx-1">:</span>
          {dateParts.minutes}
        </time>
        {showDate && (
          <div className={`flex items-center gap-3 ${rowJustifyClass}`}>
            <span className="w-8 h-px bg-[var(--color-atelier-grafite)]/25" aria-hidden="true" />
            <span className="text-[10px] font-roboto uppercase tracking-[0.3em] text-[var(--color-atelier-grafite)]/60 tabular-nums">
              {dateParts.weekdayLong} · {dateParts.dayNumber} {dateParts.monthLong} · {dateParts.yearNumber}
            </span>
          </div>
        )}
      </div>
    );
  }

  // Variante padrão: Clássico Editorial (sem posição do sol por padrão)
  return (
    <div className={`h-full w-full flex flex-col justify-center gap-3.5 text-[var(--color-atelier-grafite)] select-none ${colAlignClass}`}>
      {showSolarArc && <StorySolarArc dateParts={dateParts} expanded={scale === 'lg'} />}

      {showGreeting && (
        <span className="font-awesome italic text-lg sm:text-[1.35rem] leading-none text-[var(--color-atelier-grafite)]/75">
          Feliz {dateParts.weekdayLong}
        </span>
      )}

      <time
        dateTime={dateParts.timeLabel}
        className="inline-flex items-baseline tabular-nums"
      >
        <span className={`font-awesome font-light leading-[0.84] tracking-[-0.045em] ${classicSize}`}>
          {dateParts.hours}
        </span>
        <span
          aria-hidden="true"
          className="inline-flex flex-col justify-center gap-2.5 sm:gap-3 mx-2 sm:mx-3 self-center opacity-40"
        >
          <span className="w-[3px] h-[3px] rounded-full bg-current" />
          <span className="w-[3px] h-[3px] rounded-full bg-current" />
        </span>
        <span className={`font-awesome italic font-light leading-[0.84] tracking-[-0.04em] ${classicSize}`}>
          {dateParts.minutes}
        </span>
      </time>

      {showDate && (
        <div className={`flex items-center gap-3 pt-1 ${rowJustifyClass}`}>
          <span className="w-10 h-px bg-[var(--color-atelier-grafite)]/25" aria-hidden="true" />
          <span className="text-[10px] font-roboto uppercase tracking-[0.3em] text-[var(--color-atelier-grafite)]/58 tabular-nums">
            {dateParts.dayNumber} de {dateParts.monthLong} · {dateParts.yearNumber}
          </span>
        </div>
      )}
    </div>
  );
}
