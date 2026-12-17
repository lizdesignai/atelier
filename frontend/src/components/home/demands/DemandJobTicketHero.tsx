// src/components/home/demands/DemandJobTicketHero.tsx
'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, Camera, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import type { HomeDemandItem } from '@/lib/home/types';
import { formatShortDateTime } from '../homeFormatters';
import { HomeMiniAvatar } from '../HomeMiniAvatar';
import {
  formatDemandSlot,
  formatEstimateLabel,
  formatSequenceIndex,
  resolveDemandStatusText,
} from './demandDeckHelpers';

interface DemandJobTicketHeroProps {
  item: HomeDemandItem;
  index: number;
  total: number;
  scope: 'mine' | 'studio';
  onPrev: () => void;
  onNext: () => void;
}

export function DemandJobTicketHero({
  item,
  index,
  total,
  scope,
  onPrev,
  onNext,
}: DemandJobTicketHeroProps) {
  const slot = formatDemandSlot(item);
  const estimateLabel = formatEstimateLabel(item.estimated_minutes);
  const statusText = resolveDemandStatusText(item);
  const isWarning = item.is_overdue || item.is_blocked || item.is_urgent || item.review_status === 'changes_requested';
  const ctaText = item.is_mine
    ? 'Abrir no Focus'
    : item.booking_id && !item.owner_id
      ? 'Abrir Agenda'
      : 'Ver Analytics';

  return (
    <div
      className={`relative rounded-[1.05rem] overflow-hidden border text-[#FAF7F2] ${
        item.is_live
          ? 'focus-active-card border-white/25'
          : 'bg-gradient-to-br from-[#0B192B] via-[#132B47] to-[#08121E] border-white/15 shadow-[0_14px_30px_-14px_rgba(8,18,30,0.45)]'
      }`}
    >
      <div className="relative z-10 flex items-stretch min-h-[120px]">
        {/* Canhoto esquerdo da Ordem de Serviço com picote vertical */}
        <div className="relative w-[80px] shrink-0 px-2 py-2.5 bg-black/30 flex flex-col justify-between items-center text-center border-r border-dashed border-white/20">
          <span
            aria-hidden="true"
            className="absolute -top-1.5 -right-1.5 w-3 h-3 rounded-full bg-[var(--color-atelier-creme)]"
          />
          <span
            aria-hidden="true"
            className="absolute -bottom-1.5 -right-1.5 w-3 h-3 rounded-full bg-[var(--color-atelier-creme)]"
          />

          <span className="font-awesome text-base leading-none text-white tabular-nums">
            #{formatSequenceIndex(index)}
          </span>

          <span
            className={`px-2 py-0.5 rounded text-[8.5px] font-bold tracking-[0.1em] tabular-nums ${
              slot.tone === 'live'
                ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-300/40'
                : slot.tone === 'danger'
                  ? 'bg-[#9B1622] text-rose-50'
                  : slot.tone === 'warn'
                    ? 'bg-amber-400/25 text-amber-100 border border-amber-200/35'
                    : 'bg-white/12 text-white/90'
            }`}
          >
            {slot.text}
          </span>

          {estimateLabel ? (
            <span className="text-[9.5px] text-white/75 tabular-nums">{estimateLabel}</span>
          ) : (
            <span className="text-[8.5px] uppercase tracking-widest text-white/50">ordem</span>
          )}

          {total > 1 && (
            <div className="flex items-center gap-1 text-[9.5px] text-white/85 tabular-nums">
              <button
                type="button"
                aria-label="Demanda anterior"
                onClick={onPrev}
                className="p-0.5 rounded-full bg-white/10 hover:bg-white/20 transition cursor-pointer"
              >
                <ChevronLeft size={11} />
              </button>
              <span>{index + 1}/{total}</span>
              <button
                type="button"
                aria-label="Próxima demanda"
                onClick={onNext}
                className="p-0.5 rounded-full bg-white/10 hover:bg-white/20 transition cursor-pointer"
              >
                <ChevronRight size={11} />
              </button>
            </div>
          )}
        </div>

        {/* Corpo principal da Ordem de Serviço */}
        <div className="flex-1 min-w-0 p-3.5 flex flex-col justify-between gap-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-[9.5px] uppercase tracking-[0.16em] text-[#B9D1E3]">
                {item.type === 'captacao' && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded bg-amber-400/20 text-amber-100 font-bold">
                    <Camera size={9} />
                    <span>Captação</span>
                  </span>
                )}
                <span className="truncate font-medium">{item.client_name}</span>
              </div>

              <Link href={item.href} className="group block mt-1">
                <h3 className="font-awesome text-[1.05rem] sm:text-[1.12rem] leading-snug text-white line-clamp-2 group-hover:text-[#E8E3DD] transition-colors">
                  {item.title}
                </h3>
              </Link>
            </div>

            <span
              className={`shrink-0 px-2 py-0.5 rounded border text-[8.5px] font-bold uppercase tracking-[0.14em] rotate-[-2deg] ${
                item.is_live
                  ? 'border-emerald-300/60 text-emerald-200 bg-emerald-400/15'
                  : isWarning
                    ? 'border-orange-300/60 text-orange-100 bg-orange-400/20'
                    : 'border-white/30 text-white bg-white/10'
              }`}
            >
              {item.is_live ? 'Em foco agora' : statusText}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-2 min-w-0">
              <HomeMiniAvatar
                src={scope === 'studio' ? item.owner_avatar : item.client_avatar}
                name={(scope === 'studio' ? item.owner_name : item.client_name) || 'Atelier'}
                sizeClass="w-5 h-5 text-[8.5px]"
                ringClass="border border-white/35"
              />
              <span className="text-[11px] text-white/90 truncate">
                {item.owner_name ? item.owner_name.split(/\s+/)[0] : 'Sem responsável'}
              </span>
              {item.due_at && (
                <span className="text-[10px] text-[#B9D1E3] inline-flex items-center gap-1 tabular-nums">
                  <Clock size={10} />
                  {formatShortDateTime(item.due_at)}
                </span>
              )}
            </div>

            <Link
              href={item.href}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#FAF7F2] text-[#0D1D30] hover:bg-white transition shrink-0"
            >
              <span>{ctaText}</span>
              <ArrowUpRight size={10} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
