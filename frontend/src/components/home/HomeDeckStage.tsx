// src/components/home/HomeDeckStage.tsx
'use client';

import React from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';
import type { HomeSlideItem, SlideAccentTone } from '@/lib/home/types';

interface HomeDeckStageProps {
  activeSlide: HomeSlideItem | null;
  fullscreen: boolean;
  isManager: boolean;
  onOpenEditor: () => void;
  onCtaNavigate?: () => void;
}

const TONE_BACKGROUNDS: Record<SlideAccentTone, string> = {
  navy: 'bg-gradient-to-br from-[#0D1D30] via-[#142C48] to-[#234E80] text-[#F5F2EE]',
  bordo: 'bg-gradient-to-br from-[#3A0404] via-[#640606] to-[#1D080D] text-[#FAF7F2]',
  pedra: 'bg-gradient-to-br from-[#EFEAE3] via-[#E8E3DD] to-[#D6CEC4] text-[#142C48]',
  midnight: 'bg-gradient-to-br from-[#08121E] via-[#0D1D30] to-[#1A2F4A] text-[#E2ECF3]',
};

export function HomeDeckStage({
  activeSlide,
  fullscreen,
  isManager,
  onOpenEditor,
  onCtaNavigate,
}: HomeDeckStageProps) {
  if (!activeSlide) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center px-6 py-10 gap-2.5">
        <span className="tess-eyebrow">Deck Editorial</span>
        <h3 className="font-elegant text-2xl text-[var(--color-atelier-grafite)]">
          Nenhum slide ou entrega visual neste filtro
        </h3>
        <p className="text-xs text-[var(--color-atelier-grafite)]/60 max-w-md">
          Cards publicados pela direção e entregas de design aprovadas com imagem aparecem aqui em formato de apresentação.
        </p>
        {isManager && (
          <button
            type="button"
            onClick={onOpenEditor}
            className="mt-1 px-4 py-1.5 rounded-full text-xs font-semibold bg-[var(--tess-accent)] text-[var(--tess-on-accent)] hover:bg-[var(--tess-accent-hover)] transition cursor-pointer"
          >
            Criar card no Deck
          </button>
        )}
      </div>
    );
  }

  const hasMedia = Boolean(activeSlide.media_url);
  const toneClass = TONE_BACKGROUNDS[activeSlide.accent_tone || 'navy'];

  return (
    <div
      className={`relative flex-1 min-h-0 overflow-hidden rounded-[1.35rem] ${
        hasMedia ? 'bg-[#0D1D30] text-[#FAF7F2]' : toneClass
      }`}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={`${activeSlide.source}-${activeSlide.id}`}
          initial={{ opacity: 0, scale: 0.99 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.36, 1] }}
          className="absolute inset-0 flex flex-col justify-between"
        >
          {hasMedia && activeSlide.media_url && (
            <>
              <img
                src={activeSlide.media_url}
                alt={activeSlide.title}
                className={`absolute inset-0 w-full h-full ${
                  activeSlide.media_fit === 'contain' ? 'object-contain p-6' : 'object-cover'
                }`}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0D1D30]/92 via-[#0D1D30]/35 to-[#0D1D30]/20 pointer-events-none" />
            </>
          )}

          <div className="relative z-10 flex items-center justify-between gap-2 p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[9.5px] font-bold uppercase tracking-[0.2em] bg-white/16 backdrop-blur-md text-current border border-white/15">
                {activeSlide.eyebrow || (activeSlide.source === 'approved_delivery' ? 'Entrega Aprovada' : 'Atelier')}
              </span>
              {activeSlide.is_pinned && (
                <span className="px-2 py-0.5 rounded-full text-[9.5px] font-semibold bg-[#640606]/85 text-[#FAF7F2]">
                  Fixado
                </span>
              )}
            </div>

            {activeSlide.approved_at && (
              <span className="text-[10px] font-roboto opacity-75">
                {new Date(activeSlide.approved_at).toLocaleDateString('pt-BR', {
                  day: '2-digit',
                  month: 'short',
                })}
              </span>
            )}
          </div>

          <div className="relative z-10 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-1.5">
              <h2
                className={`font-elegant leading-[1.08] tracking-tight ${
                  fullscreen ? 'text-4xl sm:text-5xl' : 'text-2xl sm:text-3xl'
                }`}
              >
                {activeSlide.title}
              </h2>
              {activeSlide.subtitle && (
                <p
                  className={`opacity-85 leading-relaxed ${
                    fullscreen ? 'text-base' : 'text-xs sm:text-[13px] line-clamp-2'
                  }`}
                >
                  {activeSlide.subtitle}
                </p>
              )}
            </div>

            {activeSlide.cta_href && (
              <Link
                href={activeSlide.cta_href}
                onClick={onCtaNavigate}
                className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white/90 text-[#142C48] hover:bg-white transition shadow-sm"
              >
                <span>{activeSlide.cta_label || 'Ver detalhes'}</span>
                <ArrowUpRight size={13} />
              </Link>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
