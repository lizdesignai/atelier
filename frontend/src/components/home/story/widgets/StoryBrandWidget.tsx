// src/components/home/story/widgets/StoryBrandWidget.tsx
'use client';

import React from 'react';
import VeronnaFullLogo from '@/components/brand/VeronnaFullLogo';
import type { StoryWidgetAlign, StoryWidgetScale } from '@/lib/home/storyBoardConfig';

interface StoryBrandWidgetProps {
  variant: string;
  isDarkSurface: boolean;
  align: StoryWidgetAlign;
  scale: StoryWidgetScale;
  subtleWatermark?: boolean;
}

export function StoryBrandWidget({
  variant,
  isDarkSurface,
  align,
  scale,
  subtleWatermark = false,
}: StoryBrandWidgetProps) {
  const crestSrc = isDarkSurface ? '/images/Ativo%202.svg' : '/images/Ativo%205.svg';
  const justifyClass =
    align === 'center'
      ? 'justify-center text-center'
      : align === 'right'
        ? 'justify-end text-right'
        : 'justify-start text-left';
  const opacityClass = subtleWatermark ? 'opacity-35' : 'opacity-95';

  if (variant === 'emblem') {
    const iconH = scale === 'lg' ? 'h-12 sm:h-14' : scale === 'sm' ? 'h-8 sm:h-9' : 'h-10 sm:h-11';
    const wordSize = scale === 'lg' ? 'text-2xl sm:text-3xl' : scale === 'sm' ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl';
    return (
      <div className={`h-full w-full flex items-center gap-4 select-none text-[var(--color-atelier-grafite)] ${justifyClass} ${opacityClass}`}>
        <img
          src={crestSrc}
          alt="Studio Veronna"
          className={`${iconH} w-auto object-contain shrink-0`}
        />
        <span className="w-px h-9 bg-[var(--color-atelier-grafite)]/20 shrink-0" aria-hidden="true" />
        <div className="min-w-0 leading-tight text-left">
          <p className={`font-awesome ${wordSize} tracking-[0.18em] uppercase leading-none truncate`}>
            Veronna
          </p>
          <p className="mt-1.5 text-[9px] font-roboto uppercase tracking-[0.3em] opacity-55 truncate">
            Branding Design
          </p>
        </div>
      </div>
    );
  }

  if (variant === 'editorial_seal') {
    const ringSize = scale === 'lg' ? 'w-14 h-14' : scale === 'sm' ? 'w-10 h-10' : 'w-12 h-12';
    return (
      <div className={`h-full w-full flex items-center gap-3.5 select-none text-[var(--color-atelier-grafite)] ${justifyClass} ${opacityClass}`}>
        <div className={`${ringSize} rounded-full border border-[var(--color-atelier-grafite)]/25 flex items-center justify-center shrink-0`}>
          <img
            src={crestSrc}
            alt="Studio Veronna"
            className="h-5 w-auto object-contain"
          />
        </div>
        <div className="min-w-0 flex flex-col gap-1 text-left">
          <span className="text-[10px] font-roboto font-medium uppercase tracking-[0.28em] text-[var(--color-atelier-grafite)]/85 truncate">
            @studioveronna
          </span>
          <span className="w-10 h-px bg-[var(--color-atelier-grafite)]/25" aria-hidden="true" />
        </div>
      </div>
    );
  }

  const logoHeight =
    scale === 'lg'
      ? 'h-[78px] sm:h-[96px]'
      : scale === 'sm'
        ? 'h-[48px] sm:h-[58px]'
        : 'h-[62px] sm:h-[76px]';

  return (
    <div className={`h-full w-full flex items-center select-none text-[var(--color-atelier-grafite)] ${justifyClass} ${opacityClass}`}>
      <VeronnaFullLogo
        fillColor="currentColor"
        className={`w-auto max-w-full ${logoHeight}`}
      />
    </div>
  );
}
