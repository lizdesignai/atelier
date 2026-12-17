// src/components/home/HomeCaptureAgendaCard.tsx
'use client';

import React, { useEffect, useState } from 'react';
import type { HomeCaptureRequestItem } from '@/lib/home/types';
import { DigitalCaptureAgenda } from './agenda/DigitalCaptureAgenda';
import { PhysicalCaptureAgenda } from './agenda/PhysicalCaptureAgenda';

interface HomeCaptureAgendaCardProps {
  captures: HomeCaptureRequestItem[];
}

type AgendaStyle = 'physical' | 'digital';
const STORAGE_KEY = 'atelier_home_agenda_style';

export function HomeCaptureAgendaCard({ captures }: HomeCaptureAgendaCardProps) {
  const [style, setStyle] = useState<AgendaStyle>('physical');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'digital' || saved === 'physical') {
        setStyle(saved);
      }
    } catch {
      // Ignora restrição de storage em contexto privado
    }
  }, []);

  const switchStyle = (next: AgendaStyle) => {
    setStyle(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignora erro silenciosamente
    }
  };

  if (style === 'digital') {
    return (
      <DigitalCaptureAgenda
        captures={captures}
        onSwitchToPhysical={() => switchStyle('physical')}
      />
    );
  }

  return (
    <PhysicalCaptureAgenda
      captures={captures}
      onSwitchToDigital={() => switchStyle('digital')}
    />
  );
}
