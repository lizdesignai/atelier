// src/components/home/mobile/HomeMobileHeroCard.tsx
'use client';

import React from 'react';
import { ArrowUpRight, Loader2, Play, Plus, Square } from 'lucide-react';
import type { HeroActionRecommendation } from '@/lib/mobile/mobileBehavior';
import {
  formatDemandSlot,
  formatEstimateLabel,
  resolveDemandStatusText,
} from '../demands/demandDeckHelpers';

interface HomeMobileHeroCardProps {
  hero: HeroActionRecommendation;
  elapsedLabel: string | null;
  busy: boolean;
  onPrimary: () => void;
  onOpenActions: () => void;
  onQuickCapture: () => void;
}

export function HomeMobileHeroCard({
  hero,
  elapsedLabel,
  busy,
  onPrimary,
  onOpenActions,
  onQuickCapture,
}: HomeMobileHeroCardProps) {
  const demand = hero.demand;

  if (!demand) {
    return (
      <section
        aria-label="Mesa limpa"
        className="atelier-diary-paper border border-[var(--diary-border)] rounded-2xl px-4 py-4 flex items-center justify-between gap-3"
      >
        <div className="min-w-0">
          <span className="tess-eyebrow block">Próxima Ação</span>
          <p className="font-elegant italic text-[1.28rem] leading-tight text-[var(--color-atelier-grafite)] mt-0.5">
            Mesa limpa por enquanto.
          </p>
          <p className="text-[11.5px] text-[var(--color-atelier-grafite)]/60 mt-0.5">
            Nenhuma pendência crítica na sua fila.
          </p>
        </div>
        <button
          type="button"
          onClick={onQuickCapture}
          className="shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-veronna-bordo)] dark:text-[var(--tess-accent-text)] border-b border-current pb-0.5 touch-press cursor-pointer"
        >
          <Plus size={12} />
          <span>Nova</span>
        </button>
      </section>
    );
  }

  const isHeroLive = hero.kind === 'live';
  const slot = formatDemandSlot(demand);
  const estimateLabel = formatEstimateLabel(demand.estimated_minutes);
  const statusText = isHeroLive ? 'Em foco' : resolveDemandStatusText(demand);
  const isWarning =
    demand.is_overdue ||
    demand.is_blocked ||
    demand.is_urgent ||
    demand.review_status === 'changes_requested';

  return (
    <section
      aria-label="Ordem de serviço prioritária"
      className={`relative rounded-[1.1rem] overflow-hidden border text-[#FAF7F2] shadow-[0_14px_30px_-16px_rgba(8,18,30,0.48)] ${
        isHeroLive
          ? 'focus-active-card border-emerald-300/45'
          : 'bg-[#142C48] border-white/12'
      }`}
    >
      <div className="relative z-10 flex items-stretch min-h-[144px]">
        {/* Canhoto esquerdo picotado — DNA da Ordem de Serviço do Atelier */}
        <div className="relative w-[68px] shrink-0 px-2 py-3 bg-black/30 flex flex-col justify-between items-center text-center border-r border-dashed border-white/20">
          <span
            aria-hidden="true"
            className="absolute -top-1.5 -right-1.5 w-3 h-3 rounded-full bg-[var(--color-atelier-creme)]"
          />
          <span
            aria-hidden="true"
            className="absolute -bottom-1.5 -right-1.5 w-3 h-3 rounded-full bg-[var(--color-atelier-creme)]"
          />

          <span className="font-awesome text-base leading-none text-white tabular-nums">
            #01
          </span>

          <span
            className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold tracking-[0.09em] uppercase tabular-nums ${
              isHeroLive
                ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-300/40'
                : slot.tone === 'danger'
                  ? 'bg-[#9B1622] text-rose-50'
                  : slot.tone === 'warn'
                    ? 'bg-amber-400/25 text-amber-100 border border-amber-200/35'
                    : 'bg-white/12 text-white/90'
            }`}
          >
            {isHeroLive && elapsedLabel ? elapsedLabel : slot.text}
          </span>

          <span className="text-[9px] text-white/65 tabular-nums">
            {estimateLabel || 'ordem'}
          </span>
        </div>

        {/* Corpo da Ordem */}
        <div className="flex-1 min-w-0 p-3.5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <span className="block text-[9px] uppercase tracking-[0.18em] text-[#B9D1E3] truncate">
                {hero.eyebrow} · {demand.client_name}
              </span>
              <h2 className="font-awesome text-[1.18rem] leading-[1.2] text-white mt-1.5 line-clamp-2">
                {demand.title}
              </h2>
            </div>

            <span
              className={`shrink-0 px-1.5 py-0.5 rounded border text-[8px] font-bold uppercase tracking-[0.14em] rotate-[-2deg] ${
                isHeroLive
                  ? 'border-emerald-300/60 text-emerald-200 bg-emerald-400/15'
                  : isWarning
                    ? 'border-rose-300/60 text-rose-100 bg-[#640606]/70'
                    : 'border-white/30 text-white/90 bg-white/10'
              }`}
            >
              {statusText}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              disabled={busy}
              onClick={onPrimary}
              className="min-h-[38px] px-4 rounded-full bg-[#FAF7F2] text-[#0D1D30] text-[11.5px] font-bold inline-flex items-center justify-center gap-1.5 touch-press cursor-pointer disabled:opacity-60"
            >
              {busy ? (
                <Loader2 size={13} className="animate-spin" />
              ) : isHeroLive ? (
                <Square size={11} className="fill-current" />
              ) : (
                <Play size={11} className="fill-current" />
              )}
              <span>{isHeroLive ? 'Pausar' : hero.ctaLabel}</span>
            </button>

            <button
              type="button"
              onClick={onOpenActions}
              className="min-h-[38px] px-2.5 text-[11px] font-medium text-[#E2ECF3] hover:text-white inline-flex items-center gap-0.5 border-b border-white/25 touch-press cursor-pointer"
            >
              <span>Resolver</span>
              <ArrowUpRight size={12} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
