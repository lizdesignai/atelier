// src/components/home/mobile/HomeMobileActionDeck.tsx
'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Play,
  Plus,
  Square,
} from 'lucide-react';
import type { HomeDemandItem, HomeNotificationItem } from '@/lib/home/types';
import {
  filterActionDeckSlides,
  type ActionDeckFilter,
  type ActionDeckSlide,
} from '@/lib/mobile/mobileActionDeck';
import { formatDemandSlot, formatEstimateLabel } from '../demands/demandDeckHelpers';

interface HomeMobileActionDeckProps {
  slides: ActionDeckSlide[];
  elapsedByDemandId: Record<string, string>;
  busyDemandId: string | null;
  onToggleFocus: (demand: HomeDemandItem) => void;
  onQuickResolve: (demand: HomeDemandItem) => void;
  onOpenNotification: (notification: HomeNotificationItem) => void;
  onQuickCapture: () => void;
}

const FILTER_LABELS: Array<{ id: ActionDeckFilter; label: string }> = [
  { id: 'all', label: 'Tudo' },
  { id: 'blocked', label: 'Gargalos' },
  { id: 'qa', label: 'QA' },
  { id: 'notif', label: 'Avisos' },
];

export function HomeMobileActionDeck({
  slides,
  elapsedByDemandId,
  busyDemandId,
  onToggleFocus,
  onQuickResolve,
  onOpenNotification,
  onQuickCapture,
}: HomeMobileActionDeckProps) {
  const [filter, setFilter] = useState<ActionDeckFilter>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const counts = useMemo(() => {
    let blocked = 0;
    let qa = 0;
    let notif = 0;
    for (const s of slides) {
      if (s.category === 'blocked') blocked++;
      else if (s.category === 'qa') qa++;
      else if (s.category === 'notif') notif++;
    }
    return { all: slides.length, blocked, qa, notif };
  }, [slides]);

  const tabs = useMemo(
    () => FILTER_LABELS.filter((t) => t.id === 'all' || counts[t.id] > 0),
    [counts],
  );

  useEffect(() => {
    if (filter !== 'all' && counts[filter] === 0) {
      setFilter('all');
    }
  }, [filter, counts]);

  const filtered = useMemo(() => filterActionDeckSlides(slides, filter), [slides, filter]);
  const safeIndex = filtered.length === 0 ? 0 : Math.min(activeIndex, filtered.length - 1);
  const activeSlide = filtered[safeIndex] ?? null;

  const goTo = (nextIdx: number) => {
    if (filtered.length <= 1) return;
    const bounded = Math.max(0, Math.min(filtered.length - 1, nextIdx));
    if (bounded === safeIndex) return;
    setDirection(bounded > safeIndex ? 1 : -1);
    setActiveIndex(bounded);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartRef.current;
    const end = e.changedTouches[0];
    touchStartRef.current = null;
    if (!start || !end || filtered.length <= 1) return;
    const dx = end.clientX - start.x;
    const dy = end.clientY - start.y;
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      goTo(dx < 0 ? safeIndex + 1 : safeIndex - 1);
    }
  };

  const handlePrimary = (slide: ActionDeckSlide) => {
    if (slide.primaryAction === 'toggle_focus' && slide.demand) {
      onToggleFocus(slide.demand);
    } else if (slide.primaryAction === 'quick_resolve' && slide.demand) {
      onQuickResolve(slide.demand);
    } else if (slide.primaryAction === 'open_notification' && slide.notification) {
      onOpenNotification(slide.notification);
    }
  };

  return (
    <section aria-label="Prioridades do dia" className="w-full space-y-2.5 min-w-0">
      <div className="flex items-baseline justify-between gap-2 min-w-0">
        <div className="flex items-baseline gap-2 min-w-0">
          <h2 className="font-elegant text-[1.35rem] leading-none text-[var(--color-atelier-grafite)]">
            Prioridades
          </h2>
          {slides.length > 0 && (
            <span className="text-[11px] font-analog tracking-[0.14em] text-[var(--tess-bordo)] tabular-nums">
              {String(slides.length).padStart(2, '0')}
            </span>
          )}
        </div>

        {tabs.length > 1 && (
          <div className="flex items-center gap-3 overflow-x-auto no-scrollbar shrink-0">
            {tabs.map((t) => {
              const active = filter === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setFilter(t.id);
                    setActiveIndex(0);
                  }}
                  className={`pb-0.5 text-[11px] whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'font-semibold text-[var(--color-veronna-bordo)] dark:text-[var(--tess-accent-text)] border-b border-current'
                      : 'text-[var(--color-atelier-grafite)]/55'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {!activeSlide ? (
        <div className="w-full rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-bg)] px-4 py-5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-elegant italic text-[1.28rem] leading-tight text-[var(--color-atelier-grafite)]">
              Mesa limpa por enquanto.
            </p>
            <p className="text-[11.5px] text-[var(--color-atelier-grafite)]/60 mt-0.5">
              Nenhuma pendência crítica agora.
            </p>
          </div>
          <button
            type="button"
            onClick={onQuickCapture}
            className="shrink-0 inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-[11px] font-semibold cursor-pointer touch-press"
          >
            <Plus size={12} />
            <span>Nova</span>
          </button>
        </div>
      ) : (
        <div
          className="w-full overflow-hidden rounded-[1.15rem]"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeSlide.id}
              initial={{ opacity: 0, x: direction * 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction * -24 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className={`w-full relative rounded-[1.15rem] overflow-hidden border text-[#FAF7F2] shadow-[0_14px_30px_-16px_rgba(8,18,30,0.45)] ${
                activeSlide.isLive
                  ? 'focus-active-card border-emerald-300/45'
                  : 'bg-[#142C48] border-white/12'
              }`}
            >
              <div className="relative z-10 flex items-stretch min-h-[152px]">
                {/* Canhoto esquerdo picotado — Ordem de Serviço Editorial */}
                <div className="relative w-[68px] shrink-0 px-2 py-3 bg-black/28 flex flex-col justify-between items-center text-center border-r border-dashed border-white/20">
                  <span
                    aria-hidden="true"
                    className="absolute -top-1.5 -right-1.5 w-3 h-3 rounded-full bg-[var(--color-atelier-creme)]"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-1.5 -right-1.5 w-3 h-3 rounded-full bg-[var(--color-atelier-creme)]"
                  />

                  <span className="font-awesome text-base leading-none text-white tabular-nums">
                    #{String(safeIndex + 1).padStart(2, '0')}
                  </span>

                  <span
                    className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold tracking-[0.08em] uppercase tabular-nums ${
                      activeSlide.isLive
                        ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-300/40'
                        : activeSlide.isWarning
                          ? 'bg-[#9B1622] text-rose-50'
                          : 'bg-white/14 text-white/90'
                    }`}
                  >
                    {activeSlide.isLive && activeSlide.demand && elapsedByDemandId[activeSlide.demand.id]
                      ? elapsedByDemandId[activeSlide.demand.id]
                      : activeSlide.wait?.label || (activeSlide.demand ? formatDemandSlot(activeSlide.demand).text : 'agora')}
                  </span>

                  <span className="text-[9px] text-white/65 tabular-nums">
                    {activeSlide.demand
                      ? formatEstimateLabel(activeSlide.demand.estimated_minutes) || 'ordem'
                      : 'aviso'}
                  </span>
                </div>

                {/* Corpo do card full-width */}
                <div className="flex-1 min-w-0 p-3.5 flex flex-col justify-between gap-3">
                  <div className="flex items-start justify-between gap-2 min-w-0">
                    <div className="min-w-0 flex-1">
                      <span className="block text-[9px] uppercase tracking-[0.18em] text-[#B9D1E3] truncate">
                        {activeSlide.eyebrow}
                      </span>
                      <h3 className="font-awesome text-[1.15rem] leading-[1.2] text-white mt-1 line-clamp-2">
                        {activeSlide.title}
                      </h3>
                      <p className="text-[11px] text-white/70 truncate mt-1">
                        {activeSlide.subtitle}
                      </p>
                    </div>

                    <span
                      className={`shrink-0 px-1.5 py-0.5 rounded border text-[8px] font-bold uppercase tracking-[0.12em] ${
                        activeSlide.isLive
                          ? 'border-emerald-300/60 text-emerald-200 bg-emerald-400/15'
                          : activeSlide.isWarning
                            ? 'border-rose-300/55 text-rose-100 bg-[#640606]/70'
                            : 'border-white/25 text-white/90 bg-white/10'
                      }`}
                    >
                      {activeSlide.badgeLabel}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <button
                      type="button"
                      disabled={Boolean(activeSlide.demand && busyDemandId === activeSlide.demand.id)}
                      onClick={() => handlePrimary(activeSlide)}
                      className="min-h-[38px] px-4 rounded-full bg-[#FAF7F2] text-[#0D1D30] text-[11.5px] font-bold inline-flex items-center justify-center gap-1.5 touch-press cursor-pointer disabled:opacity-60"
                    >
                      {activeSlide.demand && busyDemandId === activeSlide.demand.id ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : activeSlide.primaryAction === 'toggle_focus' ? (
                        activeSlide.isLive ? (
                          <Square size={11} className="fill-current" />
                        ) : (
                          <Play size={11} className="fill-current" />
                        )
                      ) : null}
                      <span>{activeSlide.ctaLabel}</span>
                    </button>

                    {activeSlide.demand && (
                      <button
                        type="button"
                        onClick={() => activeSlide.demand && onQuickResolve(activeSlide.demand)}
                        className="min-h-[38px] px-2 text-[11px] font-medium text-[#E2ECF3] hover:text-white inline-flex items-center gap-0.5 border-b border-white/25 touch-press cursor-pointer"
                      >
                        <span>Resolver</span>
                        <ArrowUpRight size={12} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>

          {filtered.length > 1 && (
            <div className="flex items-center justify-between pt-2 px-0.5">
              <span className="text-[10.5px] text-[var(--color-atelier-grafite)]/55 tabular-nums">
                {safeIndex + 1} / {filtered.length}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safeIndex === 0}
                  onClick={() => goTo(safeIndex - 1)}
                  aria-label="Prioridade anterior"
                  className="w-8 h-8 rounded-full border border-[var(--panel-border)] bg-[var(--panel-bg)] flex items-center justify-center text-[var(--color-atelier-grafite)] disabled:opacity-30 cursor-pointer touch-press"
                >
                  <ChevronLeft size={15} />
                </button>
                <button
                  type="button"
                  disabled={safeIndex >= filtered.length - 1}
                  onClick={() => goTo(safeIndex + 1)}
                  aria-label="Próxima prioridade"
                  className="w-8 h-8 rounded-full border border-[var(--panel-border)] bg-[var(--panel-bg)] flex items-center justify-center text-[var(--color-atelier-grafite)] disabled:opacity-30 cursor-pointer touch-press"
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
