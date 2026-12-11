'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  FileText,
  Loader2,
  Play,
} from 'lucide-react';
import type { CockpitCurationItem } from './cockpitTypes';

interface CurationMediaCardProps {
  item: CockpitCurationItem;
  isBusy: boolean;
  onInspect: () => void;
  onQuickApprove: () => void;
}

export function CurationMediaCard({
  item,
  isBusy,
  onInspect,
  onQuickApprove,
}: CurationMediaCardProps) {
  const visualAssets = item.assets.filter(a => a.type !== 'pdf');
  const [slideIdx, setSlideIdx] = useState(0);
  const currentAsset = visualAssets[slideIdx] || null;
  const dateStr = item.clientDate
    .toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
    .replace('.', '');

  return (
    <motion.article
      layoutId={`cockpit-card-${item.id}`}
      transition={{ type: 'spring', stiffness: 380, damping: 36 }}
      className="group bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 shadow-[0_12px_36px_rgba(20,44,72,0.045)] hover:shadow-[0_22px_48px_rgba(20,44,72,0.085)] hover:-translate-y-0.5 transition-all duration-300 overflow-hidden flex flex-col justify-between"
    >
      {/* Palco Fotográfico 4:5 (Airbnb Photo-Led Depth) */}
      <div
        onClick={onInspect}
        className={`relative w-full aspect-[4/5] overflow-hidden cursor-pointer ${
          item.aspectRatio === '9:16' ? 'bg-[#0D1D30]' : 'bg-[#F3EFE9]'
        }`}
      >
        {currentAsset ? (
          currentAsset.type === 'video' ? (
            <div className="w-full h-full relative flex items-center justify-center">
              <video
                src={currentAsset.url}
                muted
                playsInline
                preload="metadata"
                className={item.aspectRatio === '9:16' ? 'h-full w-auto object-contain' : 'w-full h-full object-cover'}
              />
              <span className="absolute inset-0 flex items-center justify-center bg-black/15 group-hover:bg-black/25 transition-colors">
                <span className="w-12 h-12 rounded-full bg-white/95 text-[var(--color-veronna-navy)] flex items-center justify-center shadow-lg">
                  <Play size={18} fill="currentColor" className="ml-0.5" />
                </span>
              </span>
            </div>
          ) : (
            <img
              src={currentAsset.url}
              alt={item.title}
              className={`transition-transform duration-500 group-hover:scale-[1.02] ${
                item.aspectRatio === '9:16' ? 'h-full w-auto mx-auto object-contain' : 'w-full h-full object-cover'
              }`}
            />
          )
        ) : (
          <div className="w-full h-full p-7 flex flex-col justify-between bg-gradient-to-b from-[#FAF7F2] to-[#EAE4DC] border-b border-[var(--color-veronna-navy)]/8">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]/65">
              <span>Studio Veronna</span>
              <FileText size={15} className="text-[var(--color-veronna-bordo)]" />
            </div>
            <div className="space-y-3 my-auto">
              <span className="inline-block text-[9.5px] font-bold uppercase tracking-[0.22em] text-[var(--color-veronna-bordo)]">
                {item.meta.typeLabel}
              </span>
              <h4 className="font-elegant text-3xl text-[var(--color-veronna-grafite)] leading-[1.12]">
                {item.title}
              </h4>
              {item.description && (
                <p className="text-xs text-[var(--color-veronna-grafite)]/65 line-clamp-3 leading-relaxed">
                  {item.description}
                </p>
              )}
            </div>
            <div className="pt-3 border-t border-[var(--color-veronna-navy)]/10 text-[10px] uppercase tracking-[0.18em] text-[var(--color-veronna-grafite)]/55">
              Caderno Estratégico · Abrir Leitura
            </div>
          </div>
        )}

        <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between pointer-events-none">
          <span className="px-3 py-1 rounded-full bg-white/92 backdrop-blur-md text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-veronna-navy)] shadow-xs">
            {item.formatLabel}
          </span>
          {item.isRevisionRequested && (
            <span className="px-2.5 py-1 rounded-full bg-[var(--color-veronna-bordo)] text-white text-[9.5px] font-bold uppercase tracking-wider">
              Em Ajuste
            </span>
          )}
        </div>

        {visualAssets.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Lâmina anterior"
              onClick={e => {
                e.stopPropagation();
                setSlideIdx(i => (i > 0 ? i - 1 : visualAssets.length - 1));
              }}
              className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-[var(--color-veronna-grafite)] shadow-md opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer"
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              aria-label="Próxima lâmina"
              onClick={e => {
                e.stopPropagation();
                setSlideIdx(i => (i < visualAssets.length - 1 ? i + 1 : 0));
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-[var(--color-veronna-grafite)] shadow-md opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer"
            >
              <ChevronRight size={15} />
            </button>
            <div className="absolute bottom-3 inset-x-0 flex justify-center gap-1.5 pointer-events-none">
              {visualAssets.map((_, idx) => (
                <span
                  key={idx}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === slideIdx ? 'w-4 bg-white shadow-xs' : 'w-1.5 bg-white/55'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div onClick={onInspect} className="space-y-1.5 cursor-pointer">
          <div className="flex items-center justify-between text-[11px] text-[var(--color-veronna-grafite)]/60 tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <Calendar size={12} className="text-[var(--color-veronna-navy)]" />
              <span>{dateStr}</span>
            </span>
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-veronna-bordo)]">
              {item.statusLabel}
            </span>
          </div>
          <h3 className="font-elegant text-2xl text-[var(--color-veronna-grafite)] leading-snug line-clamp-1 group-hover:text-[var(--color-veronna-navy)] transition-colors">
            {item.title}
          </h3>
          {(item.caption || item.description) && (
            <p className="text-xs text-[var(--color-veronna-grafite)]/65 line-clamp-2 leading-relaxed">
              {item.caption || item.description}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 pt-3 border-t border-[var(--color-veronna-navy)]/8">
          {!item.isRevisionRequested && item.requiresClientApproval && (
            <button
              type="button"
              disabled={isBusy}
              onClick={onQuickApprove}
              className="flex-1 py-2.5 px-4 rounded-full bg-[var(--color-veronna-navy)] hover:bg-[var(--color-veronna-royal)] text-white text-[10.5px] font-bold uppercase tracking-[0.14em] transition-all active:scale-[0.98] inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isBusy ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
              <span>Aprovar</span>
            </button>
          )}
          <button
            type="button"
            onClick={onInspect}
            className="flex-1 py-2.5 px-4 rounded-full bg-[#FAF7F2] hover:bg-[var(--color-veronna-pedra)] border border-[var(--color-veronna-navy)]/12 text-[var(--color-veronna-grafite)] text-[10.5px] font-bold uppercase tracking-[0.14em] transition-all active:scale-[0.98] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>{item.isRevisionRequested ? 'Ver Revisão' : 'Inspecionar'}</span>
            <ArrowRight size={12} />
          </button>
        </div>
      </div>
    </motion.article>
  );
}
