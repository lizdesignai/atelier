'use client';

import { useEffect, useMemo, useState } from 'react';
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

function createInitialDepths(): Record<string, DepthSpec> {
  const map: Record<string, DepthSpec> = {};
  ALL_ITEMS.forEach((item, idx) => {
    if (item.startsWith('empty')) return;
    const tier = idx % 3;
    if (tier === 0) {
      map[item] = { scale: 0.48, blur: 5, opacity: 0.12, duration: 1.1 };
    } else if (tier === 1) {
      map[item] = { scale: 0.74, blur: 2.5, opacity: 0.22, duration: 1.25 };
    } else {
      map[item] = { scale: 0.98, blur: 0.8, opacity: 0.36, duration: 1.4 };
    }
  });
  return map;
}

function shuffleWithSeed(items: string[]): string[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function LoginLogoMosaic({ isSuccess }: { isSuccess: boolean }) {
  const prefersReducedMotion = useReducedMotion();
  const depths = useMemo(() => createInitialDepths(), []);
  // Render determinístico no SSR para evitar hydration mismatch; embaralha após montagem.
  const [grid, setGrid] = useState<string[]>(ALL_ITEMS);

  useEffect(() => {
    setGrid(shuffleWithSeed(ALL_ITEMS));
    if (prefersReducedMotion) return;

    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setGrid((prev) => {
        const next = [...prev];
        const filled: number[] = [];
        const empty: number[] = [];
        next.forEach((val, idx) => {
          if (val.startsWith('empty')) empty.push(idx);
          else filled.push(idx);
        });

        for (let k = 0; k < 4; k++) {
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

    return () => clearInterval(interval);
  }, [prefersReducedMotion]);

  return (
    <div className="absolute inset-0 z-0 bg-[var(--color-atelier-creme)] overflow-hidden pointer-events-none select-none">
      {/* Grade arquitetônica 7x7 */}
      <div className="absolute inset-0 grid grid-cols-7 grid-rows-7 opacity-20">
        {Array.from({ length: 49 }).map((_, i) => (
          <div key={i} className="border-r border-b border-[var(--color-atelier-grafite)]/10" />
        ))}
      </div>

      {/* Matriz viva GPU-composited (sem layout thrashing) */}
      <div className="absolute inset-0 grid grid-cols-7 grid-rows-7 p-2 md:p-6 lg:p-12 items-center justify-items-center">
        {grid.map((item, index) => {
          const isLogo = Boolean(item && !item.startsWith('empty'));
          const spec = depths[item] || { scale: 0.75, blur: 2, opacity: 0.2, duration: 1.2 };
          const logoId = item.replace('_dup', '');

          return (
            <div key={index} className="flex items-center justify-center relative w-full h-full">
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
                      opacity: isSuccess ? 0.95 : spec.opacity,
                      scale: isSuccess ? spec.scale * 1.18 : spec.scale,
                      filter: isSuccess ? 'blur(0px) grayscale(0%)' : `blur(${spec.blur}px) grayscale(100%)`,
                      y: 0,
                    }}
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, scale: spec.scale * 0.72, y: -10 }
                    }
                    transition={{
                      duration: isSuccess ? 0.9 : spec.duration,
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

      {/* Vinheta radial central para legibilidade absoluta do card editorial */}
      <div
        className="absolute inset-0 transition-opacity duration-700"
        style={{
          opacity: isSuccess ? 0.15 : 0.85,
          background:
            'radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--color-atelier-creme) 86%, transparent) 0%, color-mix(in srgb, var(--color-atelier-creme) 35%, transparent) 46%, transparent 78%)',
        }}
      />
    </div>
  );
}
