// src/components/home/story/StorySolarClock.tsx
'use client';

import React from 'react';
import type { StoryDateParts } from '@/lib/home/storyViewHelpers';

interface StorySolarArcProps {
  dateParts: StoryDateParts;
  expanded?: boolean;
}

const ARC_START = { x: 8, y: 36 };
const ARC_CTRL = { x: 180, y: -14 };
const ARC_END = { x: 352, y: 36 };

function pointOnQuadratic(t: number) {
  const mt = 1 - t;
  return {
    x: mt * mt * ARC_START.x + 2 * mt * t * ARC_CTRL.x + t * t * ARC_END.x,
    y: mt * mt * ARC_START.y + 2 * mt * t * ARC_CTRL.y + t * t * ARC_END.y,
  };
}

function buildPartialQuadraticPath(tEnd: number) {
  const t = Math.max(0, Math.min(1, tEnd));
  const c1x = ARC_START.x + (ARC_CTRL.x - ARC_START.x) * t;
  const c1y = ARC_START.y + (ARC_CTRL.y - ARC_START.y) * t;
  const end = pointOnQuadratic(t);
  return `M ${ARC_START.x} ${ARC_START.y} Q ${c1x.toFixed(2)} ${c1y.toFixed(2)} ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

const MERIDIAN_TICKS: ReadonlyArray<{ t: number; label: string }> = [
  { t: 0, label: '06' },
  { t: 0.375, label: '12' },
  { t: 0.75, label: '18' },
  { t: 1, label: '22' },
];

/**
 * Arco meridiano solar opcional (06h -> 22h BRT).
 * Oculto por padrão no Modo Story; reativável no inspetor do Relógio.
 */
export function StorySolarArc({ dateParts, expanded = false }: StorySolarArcProps) {
  const t = Math.max(0, Math.min(1, dateParts.dayProgress));
  const sun = pointOnQuadratic(t);
  const fullArcD = `M ${ARC_START.x} ${ARC_START.y} Q ${ARC_CTRL.x} ${ARC_CTRL.y} ${ARC_END.x} ${ARC_END.y}`;
  const elapsedArcD = t > 0.005 ? buildPartialQuadraticPath(t) : '';

  return (
    <svg
      viewBox="0 0 360 48"
      aria-label="Posição do sol no dia"
      className={`w-full overflow-visible text-[var(--color-atelier-grafite)] ${
        expanded ? 'max-w-[360px] h-10' : 'max-w-[290px] h-9'
      }`}
    >
      <line
        x1={ARC_START.x}
        y1={ARC_START.y}
        x2={ARC_END.x}
        y2={ARC_END.y}
        stroke="currentColor"
        strokeWidth="0.6"
        strokeOpacity="0.14"
      />

      {MERIDIAN_TICKS.map((tick) => {
        const p = pointOnQuadratic(tick.t);
        return (
          <g key={tick.label}>
            <line
              x1={p.x}
              y1={ARC_START.y - 2.5}
              x2={p.x}
              y2={ARC_START.y + 2.5}
              stroke="currentColor"
              strokeWidth="0.6"
              strokeOpacity="0.28"
            />
            <text
              x={p.x}
              y={46.5}
              textAnchor="middle"
              fill="currentColor"
              fillOpacity="0.34"
              fontSize="6.5"
              letterSpacing="0.12em"
              className="font-roboto tabular-nums"
            >
              {tick.label}
            </text>
          </g>
        );
      })}

      <path
        d={fullArcD}
        fill="none"
        stroke="currentColor"
        strokeWidth="0.75"
        strokeOpacity="0.2"
        strokeDasharray="2 3"
      />

      {elapsedArcD && (
        <path
          d={elapsedArcD}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.05"
          strokeOpacity="0.62"
        />
      )}

      <line
        x1={sun.x}
        y1={sun.y}
        x2={sun.x}
        y2={ARC_START.y}
        stroke="currentColor"
        strokeWidth="0.55"
        strokeOpacity="0.24"
        strokeDasharray="1.5 2"
      />

      <circle
        cx={sun.x}
        cy={sun.y}
        r="5.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="0.65"
        strokeOpacity="0.32"
      />
      <circle cx={sun.x} cy={sun.y} r="2.1" fill="var(--tess-accent)" />
    </svg>
  );
}
