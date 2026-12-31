// src/components/home/mobile/HomeMobileRhythmStrip.tsx
'use client';

import React from 'react';
import { Heart } from 'lucide-react';

const WEEKDAYS_PT = [
  'Domingo',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
] as const;

interface HomeMobileRhythmStripProps {
  viewerName: string;
}

export function HomeMobileRhythmStrip({ viewerName }: HomeMobileRhythmStripProps) {
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const firstName = viewerName.trim().split(/\s+/)[0] || 'Atelier';
  const weekday = WEEKDAYS_PT[now.getDay()];

  return (
    <header className="pr-12 space-y-1">
      <span className="font-awesome text-[13px] tracking-[0.14em] text-[var(--color-atelier-grafite)]/78 inline-flex items-center gap-1.5 truncate">
        <span>Feliz {weekday}!</span>
        <Heart size={11.5} className="text-[#E86A92] fill-[#E86A92] shrink-0" aria-hidden="true" />
      </span>

      <h1 className="font-elegant text-[2.05rem] leading-[0.98] tracking-[-0.02em] text-[var(--color-atelier-grafite)] truncate">
        {greeting},{' '}
        <span className="italic text-[var(--tess-accent-text)]">{firstName}.</span>
      </h1>
    </header>
  );
}
