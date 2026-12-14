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
      <div className="tess-panel flex-1 h-full min-h-[260px] w-full flex flex-col items-center justify-center text-center px-6 py-10 gap-2.5">
        <span className="tess-eyebrow">Vitrine Editorial</span>
        <h3 className="font-elegant text-2xl text-[var(--color-atelier-grafite)]">
          Nenhum slide ou entrega visual neste filtro
        </h3>
        <p className="text-xs text-[var(--color-atelier-grafite)]/60 max-w-md">
          Cards publicados pela direção e entregas de design aprovadas com imagem aparecem aqui inteiros em formato de apresentação.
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
  const isContain = activeSlide.media_fit !== 'cover';

  return (
    <div
      className={`relative flex-1 h-full min-h-[260px] w-full rounded-[1.75rem] overflow-hidden flex flex-col ${
        hasMedia ? 'tess-panel' : `${toneClass} shadow-[0_20px_50px_-14px_rgba(13,29,48,0.28)]`
      }`}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={`${activeSlide.source}-${activeSlide.id}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.36, 1] }}
          className="flex-1 min-h-0 w-full flex flex-col"
        >
          {hasMedia && activeSlide.media_url ? (
            <>
              <div className="relative flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden p-3 sm:p-5">
                {isContain ? (
                  <>
                    <img
                      src={activeSlide.media_url}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 w-full h-full object-cover scale-110 blur-3xl opacity-20 dark:opacity-30 pointer-events-none select-none"
                    />
                    <div
                      className={`absolute inset-0 pointer-events-none ${
                        fullscreen
                          ? 'bg-[#08121E]/72'
                          : 'bg-[var(--color-atelier-creme)]/60 dark:bg-[#0D1D30]/70'
                      }`}
                    />
                    <img
                      src={activeSlide.media_url}
                      alt={activeSlide.title}
                      className="relative z-10 max-w-full max-h-full w-auto h-auto object-contain rounded-xl shadow-[0_18px_40px_-14px_rgba(13,29,48,0.28)]"
                    />
                  </>
                ) : (
                  <img
                    src={activeSlide.media_url}
                    alt={activeSlide.title}
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                )}
              </div>

              <div
                className={`shrink-0 relative z-10 px-5 py-3 border-t flex items-center justify-between gap-4 ${
                  fullscreen
                    ? 'bg-[#08121E]/88 text-[#FAF7F2] border-white/10'
                    : 'bg-[var(--panel-bg)] backdrop-blur-xl text-[var(--color-atelier-grafite)] border-[var(--color-atelier-grafite)]/10'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.2em] opacity-60">
                    <span>
                      {activeSlide.eyebrow ||
                        (activeSlide.source === 'approved_delivery' ? 'Entrega Aprovada' : 'Atelier')}
                    </span>
                    {activeSlide.is_pinned && (
                      <>
                        <span>·</span>
                        <span className="text-[var(--tess-bordo)] font-semibold opacity-100">Fixado</span>
                      </>
                    )}
                    {activeSlide.approved_at && (
                      <>
                        <span>·</span>
                        <span>
                          {new Date(activeSlide.approved_at).toLocaleDateString('pt-BR', {
                            day: '2-digit',
                            month: 'short',
                          })}
                        </span>
                      </>
                    )}
                  </div>
                  <h2
                    className={`font-elegant leading-tight truncate mt-0.5 ${
                      fullscreen ? 'text-2xl sm:text-3xl' : 'text-lg sm:text-xl'
                    }`}
                  >
                    {activeSlide.title}
                  </h2>
                  {activeSlide.subtitle && (
                    <p className="text-[11.5px] opacity-70 truncate mt-0.5">{activeSlide.subtitle}</p>
                  )}
                </div>

                {activeSlide.cta_href && (
                  <Link
                    href={activeSlide.cta_href}
                    onClick={onCtaNavigate}
                    className={`shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-semibold transition ${
                      fullscreen
                        ? 'bg-white text-[#142C48] hover:bg-white/90'
                        : 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] hover:bg-[var(--tess-accent-hover)]'
                    }`}
                  >
                    <span>{activeSlide.cta_label || 'Abrir'}</span>
                    <ArrowUpRight size={12} />
                  </Link>
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 min-h-0 flex flex-col justify-between p-6 sm:p-9">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-[0.24em] opacity-75">
                    {activeSlide.eyebrow || 'Atelier'}
                  </span>
                  {activeSlide.is_pinned && (
                    <span className="px-2 py-0.5 rounded-full text-[9.5px] font-semibold bg-white/15">
                      Fixado
                    </span>
                  )}
                </div>
                {activeSlide.approved_at && (
                  <span className="text-[10.5px] opacity-65">
                    {new Date(activeSlide.approved_at).toLocaleDateString('pt-BR', {
                      day: '2-digit',
                      month: 'short',
                    })}
                  </span>
                )}
              </div>

              <div className="max-w-2xl space-y-2.5 my-auto py-4">
                <div className="w-10 h-px bg-current opacity-35" />
                <h2
                  className={`font-elegant leading-[1.06] tracking-tight ${
                    fullscreen ? 'text-4xl sm:text-5xl' : 'text-2xl sm:text-4xl'
                  }`}
                >
                  {activeSlide.title}
                </h2>
                {activeSlide.subtitle && (
                  <p className={`opacity-80 leading-relaxed max-w-xl ${fullscreen ? 'text-base' : 'text-xs sm:text-sm'}`}>
                    {activeSlide.subtitle}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end">
                {activeSlide.cta_href && (
                  <Link
                    href={activeSlide.cta_href}
                    onClick={onCtaNavigate}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold bg-white text-[#142C48] hover:bg-white/90 transition"
                  >
                    <span>{activeSlide.cta_label || 'Ver detalhes'}</span>
                    <ArrowUpRight size={13} />
                  </Link>
                )}
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
