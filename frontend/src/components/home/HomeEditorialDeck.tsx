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
        className="tess-panel p-3.5 flex flex-col min-h-0 overflow-hidden gap-2.5"
      >
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-1 bg-[var(--color-atelier-grafite)]/[0.06] p-0.5 rounded-full">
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
                className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold transition cursor-pointer ${
                  filter === tab.id
                    ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)]'
                    : 'text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {visibleSlides.length > 1 && (
              <div className="flex items-center gap-1 text-[11px] font-roboto tabular-nums text-[var(--color-atelier-grafite)]/70">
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
                  className="p-1 rounded-full hover:bg-[var(--color-atelier-grafite)]/[0.08] transition cursor-pointer"
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="px-1 font-medium">
                  {safeIndex + 1} / {visibleSlides.length}
                </span>
                <button
                  type="button"
                  onClick={goNext}
                  title="Próximo slide"
                  className="p-1 rounded-full hover:bg-[var(--color-atelier-grafite)]/[0.08] transition cursor-pointer"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            )}

            {isManager && (
              <button
                type="button"
                onClick={onOpenEditor}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-medium bg-[var(--color-atelier-grafite)]/[0.06] hover:bg-[var(--color-atelier-grafite)]/[0.12] text-[var(--color-atelier-grafite)] transition cursor-pointer"
              >
                <SlidersHorizontal size={11} />
                <span>Gerenciar</span>
              </button>
            )}

            {visibleSlides.length > 0 && (
              <button
                type="button"
                onClick={() => setIsFullscreen(true)}
                title="Modo Apresentação"
                className="p-1.5 rounded-full bg-[var(--color-atelier-grafite)]/[0.06] hover:bg-[var(--color-atelier-grafite)]/[0.12] text-[var(--color-atelier-grafite)] transition cursor-pointer"
              >
                <Maximize2 size={12} />
              </button>
            )}
          </div>
        </div>

        <HomeDeckStage
          activeSlide={activeSlide}
          fullscreen={false}
          isManager={isManager}
          onOpenEditor={onOpenEditor}
        />
      </section>

      {isFullscreen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-[10000] bg-[#08121E]/92 backdrop-blur-xl flex flex-col p-4 sm:p-8 gap-4">
            <div className="flex items-center justify-between text-[#FAF7F2]">
              <span className="text-[11px] font-bold uppercase tracking-[0.24em] opacity-70">
                Atelier · Modo Apresentação ({safeIndex + 1} / {visibleSlides.length})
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
            <HomeDeckStage
              activeSlide={activeSlide}
              fullscreen={true}
              isManager={isManager}
              onOpenEditor={onOpenEditor}
              onCtaNavigate={() => setIsFullscreen(false)}
            />
          </div>,
          document.body,
        )}
    </>
  );
}
