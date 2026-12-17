// src/components/home/demands/DemandHorizontalCarousel.tsx
'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { HomeDemandItem } from '@/lib/home/types';
import { DemandJobTicketHero } from './DemandJobTicketHero';

interface DemandHorizontalCarouselProps {
  items: HomeDemandItem[];
  scope: 'mine' | 'studio';
}

export function DemandHorizontalCarousel({ items, scope }: DemandHorizontalCarouselProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const activeIndexRef = useRef(0);
  const wheelLockUntilRef = useRef(0);
  const wheelDeltaAccumRef = useRef(0);
  const [activeIndex, setActiveIndex] = useState(0);

  const getChildTargetLeft = useCallback((el: HTMLDivElement, index: number): number => {
    const first = el.children[0] as HTMLElement | undefined;
    const target = el.children[index] as HTMLElement | undefined;
    if (!first || !target) return 0;
    return Math.max(0, target.offsetLeft - first.offsetLeft);
  }, []);

  useEffect(() => {
    activeIndexRef.current = 0;
    wheelDeltaAccumRef.current = 0;
    setActiveIndex(0);
    if (trackRef.current) {
      trackRef.current.scrollTo({ left: 0, behavior: 'auto' });
    }
  }, [scope, items.length]);

  const scrollToIndex = useCallback(
    (nextIdx: number, wrap = false) => {
      const el = trackRef.current;
      if (!el || items.length === 0) return;
      const bounded = wrap
        ? (nextIdx + items.length) % items.length
        : Math.max(0, Math.min(items.length - 1, nextIdx));
      const left = getChildTargetLeft(el, bounded);

      el.scrollTo({ left, behavior: 'smooth' });
      activeIndexRef.current = bounded;
      setActiveIndex(bounded);
    },
    [items.length, getChildTargetLeft],
  );

  useEffect(() => {
    const el = trackRef.current;
    if (!el || items.length <= 1) return;

    const handleWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();

      const now = Date.now();
      if (now < wheelLockUntilRef.current) return;

      wheelDeltaAccumRef.current += e.deltaY;
      if (Math.abs(wheelDeltaAccumRef.current) < 24) return;

      const direction = wheelDeltaAccumRef.current > 0 ? 1 : -1;
      wheelDeltaAccumRef.current = 0;
      const nextIdx = activeIndexRef.current + direction;
      if (nextIdx < 0 || nextIdx >= items.length) return;

      wheelLockUntilRef.current = now + 260;
      scrollToIndex(nextIdx, false);
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [items.length, scrollToIndex]);

  const handleScroll = () => {
    const el = trackRef.current;
    if (!el || items.length <= 1) return;
    if (Date.now() < wheelLockUntilRef.current) return;

    const scrollLeft = el.scrollLeft;
    let closest = 0;
    let bestDist = Number.MAX_SAFE_INTEGER;
    for (let i = 0; i < el.children.length; i += 1) {
      const dist = Math.abs(getChildTargetLeft(el, i) - scrollLeft);
      if (dist < bestDist) {
        bestDist = dist;
        closest = i;
      }
    }
    activeIndexRef.current = closest;
    setActiveIndex(closest);
  };

  const multi = items.length > 1;

  return (
    <div className="shrink-0 min-w-0 w-full flex flex-col gap-1.5">
      <div
        ref={trackRef}
        onScroll={handleScroll}
        aria-label="Carrossel horizontal de demandas"
        className="relative w-full min-w-0 flex gap-2.5 overflow-x-auto snap-x snap-proximity no-scrollbar [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item, idx) => (
          <div
            key={`${scope}-${item.id}`}
            className={`${multi ? 'w-[88%] sm:w-[89%]' : 'w-full'} shrink-0 snap-start`}
          >
            <DemandJobTicketHero
              item={item}
              index={idx}
              total={items.length}
              scope={scope}
              onPrev={() => scrollToIndex(idx - 1, true)}
              onNext={() => scrollToIndex(idx + 1, true)}
            />
          </div>
        ))}
      </div>

      {multi && (
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-center gap-1 overflow-hidden">
            {items.slice(0, 10).map((item, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`Ir para demanda ${idx + 1}`}
                  onClick={() => scrollToIndex(idx)}
                  className={`h-1 rounded-full transition-all cursor-pointer ${
                    active
                      ? 'w-5 bg-[#142C48] dark:bg-[#E8E3DD]'
                      : 'w-1.5 bg-[#142C48]/20 dark:bg-white/20 hover:bg-[#142C48]/40'
                  }`}
                />
              );
            })}
            {items.length > 10 && (
              <span className="text-[9px] text-[#142C48]/55 dark:text-[#E8E3DD]/55 tabular-nums ml-1">
                +{items.length - 10}
              </span>
            )}
          </div>
          <span className="text-[9.5px] text-[#142C48]/55 dark:text-[#E8E3DD]/55 tabular-nums">
            role o mouse · {activeIndex + 1}/{items.length}
          </span>
        </div>
      )}
    </div>
  );
}
