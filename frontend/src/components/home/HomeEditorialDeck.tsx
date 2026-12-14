// src/components/home/HomeEditorialDeck.tsx
'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  SlidersHorizontal,
} from 'lucide-react';
import type { HomeSlideItem } from '@/lib/home/types';
import { HomeDeckStage } from './HomeDeckStage';

interface HomeEditorialDeckProps {
  slides: HomeSlideItem[];
  isManager: boolean;
  onOpenEditor: () => void;
}

type DeckFilter = 'all' | 'approved_delivery' | 'custom';

export function HomeEditorialDeck({
  slides,
  isManager,
  onOpenEditor,
}: HomeEditorialDeckProps) {
  const [filter, setFilter] = useState<DeckFilter>('all');
  const [index, setIndex] = useState(0);
  const [autoPlay, setAutoPlay] = useState(false);
  const [isPausedByHover, setIsPausedByHover] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const visibleSlides = useMemo(() => {
    if (filter === 'all') return slides;
    return slides.filter(s => s.source === filter);
  }, [slides, filter]);

  const safeIndex = visibleSlides.length > 0 ? index % visibleSlides.length : 0;
  const activeSlide = visibleSlides[safeIndex] || null;

  const goPrev = useCallback(() => {
    setAutoPlay(false);
    setIndex(i => (visibleSlides.length ? (i - 1 + visibleSlides.length) % visibleSlides.length : 0));
  }, [visibleSlides.length]);

  const goNext = useCallback(() => {
    setAutoPlay(false);
    setIndex(i => (visibleSlides.length ? (i + 1) % visibleSlides.length : 0));
  }, [visibleSlides.length]);

  useEffect(() => {
    if (!autoPlay || isPausedByHover || visibleSlides.length <= 1) return;
    const id = window.setInterval(() => {
      setIndex(i => (i + 1) % visibleSlides.length);
    }, 6500);
    return () => window.clearInterval(id);
  }, [autoPlay, isPausedByHover, visibleSlides.length]);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
      else if (e.key === 'ArrowRight') goNext();
      else if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === ' ') {
        e.preventDefault();
        setAutoPlay(p => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen, goNext, goPrev]);

  return (
    <>
      <section
        onMouseEnter={() => setIsPausedByHover(true)}
        onMouseLeave={() => setIsPausedByHover(false)}
        onFocusCapture={() => setIsPausedByHover(true)}
        onBlurCapture={() => setIsPausedByHover(false)}
        className="flex-1 h-full min-h-0 flex flex-col gap-2"
      >
        {/* Título, filtros e paginação fora da caixa, direto no canvas do Atelier */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-baseline gap-4 min-w-0">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--tess-accent)] shrink-0" />
              <h3 className="font-elegant text-lg leading-none text-[var(--color-atelier-grafite)]">
                Vitrine do Studio
              </h3>
            </div>

            <div className="flex items-center gap-3 text-[11px]">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'approved_delivery', label: 'Entregas' },
                  { id: 'custom', label: 'Comunicados' },
                ] as const
              ).map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setFilter(tab.id);
                    setIndex(0);
                  }}
                  className={`pb-0.5 transition cursor-pointer ${
                    filter === tab.id
                      ? 'text-[var(--tess-accent-text)] font-semibold border-b border-[var(--tess-accent)]'
                      : 'text-[var(--color-atelier-grafite)]/55 hover:text-[var(--color-atelier-grafite)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {visibleSlides.length > 1 && (
              <div className="flex items-center gap-1 text-[11px] font-roboto tabular-nums text-[var(--color-atelier-grafite)]/65">
                <button
                  type="button"
                  onClick={() => setAutoPlay(p => !p)}
                  title={autoPlay ? 'Pausar apresentação' : 'Reproduzir slides'}
                  className="p-1 rounded-full hover:bg-[var(--color-atelier-grafite)]/[0.08] transition cursor-pointer"
                >
                  {autoPlay ? <Pause size={12} /> : <Play size={12} />}
                </button>
                <button
                  type="button"
                  onClick={goPrev}
                  title="Slide anterior"
                  className="p-1 rounded-full tess-surface border border-[var(--color-atelier-grafite)]/12 hover:border-[var(--tess-accent)]/40 transition cursor-pointer"
                >
                  <ChevronLeft size={13} />
                </button>
                <span className="px-1 font-medium">
                  {safeIndex + 1}/{visibleSlides.length}
                </span>
                <button
                  type="button"
                  onClick={goNext}
                  title="Próximo slide"
                  className="p-1 rounded-full tess-surface border border-[var(--color-atelier-grafite)]/12 hover:border-[var(--tess-accent)]/40 transition cursor-pointer"
                >
                  <ChevronRight size={13} />
                </button>
              </div>
            )}

            {isManager && (
              <button
                type="button"
                onClick={onOpenEditor}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-medium tess-surface border border-[var(--color-atelier-grafite)]/12 hover:border-[var(--tess-accent)]/40 text-[var(--color-atelier-grafite)]/80 transition cursor-pointer"
              >
                <SlidersHorizontal size={11} />
                <span>Curadoria</span>
              </button>
            )}

            {visibleSlides.length > 0 && (
              <button
                type="button"
                onClick={() => setIsFullscreen(true)}
                title="Apresentar em tela cheia"
                className="p-1.5 rounded-full tess-surface border border-[var(--color-atelier-grafite)]/12 hover:border-[var(--tess-accent)]/40 text-[var(--color-atelier-grafite)]/80 transition cursor-pointer"
              >
                <Maximize2 size={12} />
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 h-full min-h-0 flex flex-col">
          <HomeDeckStage
            activeSlide={activeSlide}
            fullscreen={false}
            isManager={isManager}
            onOpenEditor={onOpenEditor}
          />
        </div>
      </section>

      {isFullscreen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[10000] bg-[#08121E]/95 backdrop-blur-2xl flex flex-col p-4 sm:p-8 gap-4">
            <div className="flex items-center justify-between text-[#FAF7F2]">
              <span className="text-[11px] font-bold uppercase tracking-[0.24em] opacity-70">
                Atelier · Apresentação ({safeIndex + 1} / {visibleSlides.length})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={goPrev}
                  className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition cursor-pointer"
                >
                  <ChevronLeft size={18} />
                </button>
                <button
                  type="button"
                  onClick={goNext}
                  className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition cursor-pointer"
                >
                  <ChevronRight size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsFullscreen(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold transition cursor-pointer"
                >
                  <Minimize2 size={14} />
                  <span>Sair (Esc)</span>
                </button>
              </div>
            </div>
            <div className="flex-1 min-h-0 flex flex-col">
              <HomeDeckStage
                activeSlide={activeSlide}
                fullscreen={true}
                isManager={isManager}
                onOpenEditor={onOpenEditor}
                onCtaNavigate={() => setIsFullscreen(false)}
              />
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
