// src/components/home/story/StoryLogoMosaicLayer.tsx
'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';

const BASE_LOGOS = Array.from({ length: 20 }, (_, i) => `${i + 1}`);
const DUP_LOGOS = BASE_LOGOS.map((l) => `${l}_dup`);
const EMPTY_SLOTS = Array.from({ length: 9 }, (_, i) => `empty_${i}`);
const ALL_ITEMS = [...BASE_LOGOS, ...DUP_LOGOS, ...EMPTY_SLOTS];

interface DepthSpec {
  scale: number;
  blur: number;
  opacity: number;
  duration: number;
}

function createInitialDepths(vivid: boolean): Record<string, DepthSpec> {
  const map: Record<string, DepthSpec> = {};
  ALL_ITEMS.forEach((item, idx) => {
    if (item.startsWith('empty')) return;
    const tier = idx % 3;
    if (tier === 0) {
      map[item] = vivid
        ? { scale: 0.54, blur: 2.2, opacity: 0.22, duration: 1.1 }
        : { scale: 0.48, blur: 4.5, opacity: 0.14, duration: 1.1 };
    } else if (tier === 1) {
      map[item] = vivid
        ? { scale: 0.78, blur: 1.1, opacity: 0.34, duration: 1.25 }
        : { scale: 0.74, blur: 2.2, opacity: 0.24, duration: 1.25 };
    } else {
      map[item] = vivid
        ? { scale: 1.0, blur: 0.3, opacity: 0.48, duration: 1.4 }
        : { scale: 0.98, blur: 0.7, opacity: 0.36, duration: 1.4 };
    }
  });
  return map;
}

function shuffleItems(items: string[]): string[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

interface StoryLogoMosaicLayerProps {
  isDarkSurface: boolean;
  vivid?: boolean;
}

/**
 * Adaptação fiel da matriz animada 7×7 de LoginLogoMosaic.tsx para o Modo Story.
 * Preserva SSR determinístico (embaralha apenas pós-montagem) e respeita reduced-motion.
 */
export function StoryLogoMosaicLayer({ isDarkSurface, vivid = false }: StoryLogoMosaicLayerProps) {
  const prefersReducedMotion = useReducedMotion();
  const depths = useMemo(() => createInitialDepths(vivid), [vivid]);
  const [grid, setGrid] = useState<string[]>(ALL_ITEMS);

  useEffect(() => {
    setGrid(shuffleItems(ALL_ITEMS));
    if (prefersReducedMotion) return;

    const interval = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setGrid((prev) => {
        const next = [...prev];
        const filled: number[] = [];
        const empty: number[] = [];
        next.forEach((val, idx) => {
          if (val.startsWith('empty')) empty.push(idx);
          else filled.push(idx);
        });

        for (let k = 0; k < 4; k += 1) {
          if (filled.length === 0 || empty.length === 0) break;
          const fPick = Math.floor(Math.random() * filled.length);
          const ePick = Math.floor(Math.random() * empty.length);
          const fIdx = filled[fPick];
          const eIdx = empty[ePick];
          const tmp = next[fIdx];
          next[fIdx] = next[eIdx];
          next[eIdx] = tmp;
          filled.splice(fPick, 1);
          empty.splice(ePick, 1);
        }
        return next;
      });
    }, 2600);

    return () => window.clearInterval(interval);
  }, [prefersReducedMotion]);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden select-none" aria-hidden="true">
      {/* Grade arquitetônica 7×7 */}
      <div className="absolute inset-0 grid grid-cols-7 grid-rows-7 opacity-20">
        {Array.from({ length: 49 }).map((_, i) => (
          <div key={i} className="border-r border-b border-[var(--color-atelier-grafite)]/12" />
        ))}
      </div>

      {/* Matriz viva GPU-composited */}
      <div className="absolute inset-0 grid grid-cols-7 grid-rows-7 p-2 md:p-6 lg:p-10 items-center justify-items-center">
        {grid.map((item, index) => {
          const isLogo = Boolean(item && !item.startsWith('empty'));
          const spec = depths[item] || { scale: 0.74, blur: 2, opacity: 0.22, duration: 1.2 };
          const logoId = item.replace('_dup', '');
          const filter = vivid
            ? `blur(${spec.blur}px) grayscale(15%) ${isDarkSurface ? 'brightness(1.18)' : 'contrast(1.04)'}`
            : `blur(${spec.blur}px) grayscale(100%) ${isDarkSurface ? 'brightness(1.4)' : 'contrast(1.1)'}`;

          return (
            <div key={index} className="relative flex items-center justify-center w-full h-full">
              <AnimatePresence mode="popLayout">
                {isLogo && (
                  <motion.img
                    key={item}
                    src={`/images/login/${logoId}.svg`}
                    alt=""
                    loading="eager"
                    initial={
                      prefersReducedMotion
                        ? { opacity: spec.opacity }
                        : { opacity: 0, scale: spec.scale * 0.65, y: 12 }
                    }
                    animate={{
                      opacity: spec.opacity,
                      scale: spec.scale,
                      filter,
                      y: 0,
                    }}
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, scale: spec.scale * 0.72, y: -10 }
                    }
                    transition={{
                      duration: spec.duration,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="absolute max-w-[58%] max-h-[58%] object-contain will-change-transform"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      {/* Vinheta central para preservar legibilidade dos widgets sobre o mosaico */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--color-atelier-creme) 74%, transparent) 0%, color-mix(in srgb, var(--color-atelier-creme) 28%, transparent) 48%, transparent 82%)',
        }}
      />
    </div>
  );
}
