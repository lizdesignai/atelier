// src/components/home/agenda/PhysicalSpiralSpine.tsx
'use client';

import React from 'react';

const SPIRAL_RINGS = [0, 1, 2, 3, 4, 5, 6] as const;

export function PhysicalSpiralSpine() {
  return (
    <div
      aria-hidden="true"
      className="w-6 shrink-0 flex flex-col justify-between py-4 items-center select-none"
      style={{
        background: 'var(--diary-paper-2)',
        borderRight: '1px dashed var(--diary-border)',
      }}
    >
      {SPIRAL_RINGS.map((ring) => (
        <div key={ring} className="relative w-full h-5 flex items-center justify-end pr-1">
          <span
            className="w-2.5 h-2.5 rounded-full"
            style={{
              background: 'var(--diary-hole-fill)',
              boxShadow: 'inset 0 1px 2px var(--diary-hole-shadow)',
            }}
          />
          <svg
            viewBox="0 0 24 14"
            fill="none"
            className="absolute left-0 w-5 h-3.5 pointer-events-none"
          >
            <path
              d="M1 7C4 2 14 2 18 6.5"
              stroke="var(--diary-wire-stroke)"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
            <path
              d="M2 8.5C5 12 13 12 18 7.5"
              stroke="var(--diary-wire-stroke)"
              strokeOpacity="0.45"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </svg>
        </div>
      ))}
    </div>
  );
}
