'use client';

import React from 'react';
import type { HomeSlideItem } from '@/lib/home/types';

interface VitrineProgressRailProps {
  slides: HomeSlideItem[];
  activeIndex: number;
  isPlaying: boolean;
  isPaused: boolean;
  isLightSurface: boolean;
  durationMs?: number;
  resetNonce: number;
  onSelectIndex: (idx: number) => void;
  onAutoAdvance: () => void;
}

export function VitrineProgressRail({
  slides,
  activeIndex,
  isPlaying,
  isPaused,
  isLightSurface,
  durationMs = 7000,
  resetNonce,
  onSelectIndex,
  onAutoAdvance,
}: VitrineProgressRailProps) {
  if (slides.length <= 1) return null;

  const trackBg = isLightSurface ? 'bg-[#142C48]/15 hover:bg-[#142C48]/25' : 'bg-white/22 hover:bg-white/35';
  const fillBg = isLightSurface ? 'bg-[#142C48]' : 'bg-white';
  const activeSlide = slides[activeIndex];
  const activeKey = activeSlide ? `${activeSlide.source}-${activeSlide.id}` : String(activeIndex);

  return (
    <div className="relative z-30 flex items-center gap-1.5 px-3.5 pt-3">
      {slides.map((slide, idx) => {
        const isPast = idx < activeIndex;
        const isCurrent = idx === activeIndex;

        return (
          <button
            key={`${slide.source}-${slide.id}`}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectIndex(idx);
            }}
            aria-label={`Ir para slide ${idx + 1} de ${slides.length}`}
            className={`group flex-1 h-1.5 py-[1px] rounded-full overflow-hidden transition-all cursor-pointer ${trackBg}`}
          >
            {isPast && <div className={`h-full w-full rounded-full ${fillBg} opacity-70`} />}
            {isCurrent && (
              isPlaying ? (
                <div
                  key={`${activeKey}-${resetNonce}`}
                  onAnimationEnd={onAutoAdvance}
                  style={{
                    animation: `vitrineProgressFill ${durationMs}ms linear forwards`,
                    animationPlayState: isPaused ? 'paused' : 'running',
                    transformOrigin: 'left center',
                  }}
                  className={`h-full w-full rounded-full ${fillBg}`}
                />
              ) : (
                <div className={`h-full w-full rounded-full ${fillBg}`} />
              )
            )}
          </button>
        );
      })}
    </div>
  );
}
