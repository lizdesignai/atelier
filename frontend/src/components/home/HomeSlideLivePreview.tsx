'use client';

import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { SlideAccentTone } from '@/lib/home/types';
import { HomeMiniAvatar } from './HomeMiniAvatar';
import type { SlideFormValues } from './HomeSlideFormFields';

interface HomeSlideLivePreviewProps {
  values: SlideFormValues;
  viewerName: string;
  viewerAvatar: string | null;
}

const PREVIEW_TONES: Record<SlideAccentTone, string> = {
  navy: 'bg-gradient-to-b from-[#071324] via-[#122B4A] to-[#060E1B] text-[#F7F4EF]',
  bordo: 'bg-gradient-to-b from-[#460404] via-[#6E070D] to-[#1B0306] text-[#FAF7F2]',
  pedra: 'bg-gradient-to-b from-[#F4EFE7] via-[#E8E0D5] to-[#D9CFC2] text-[#0D1D30]',
  midnight: 'bg-gradient-to-b from-[#050C16] via-[#0D2036] to-[#071322] text-[#EEF4FA]',
};

export function HomeSlideLivePreview({
  values,
  viewerName,
  viewerAvatar,
}: HomeSlideLivePreviewProps) {
  const hasMedia = Boolean(values.mediaUrl.trim());
  const isLightPedra = !hasMedia && values.accentTone === 'pedra';
  const toneClass = PREVIEW_TONES[values.accentTone || 'navy'];
  const displayTitle = values.title.trim() || 'Manchete do seu aviso';
  const displaySub = values.subtitle.trim();

  return (
    <div className="hidden lg:flex lg:col-span-4 border-l border-[var(--color-atelier-grafite)]/10 bg-[var(--color-atelier-grafite)]/[0.025] p-4 flex-col items-center justify-center gap-2.5 overflow-hidden">
      <div className="w-full flex items-center justify-between px-1">
        <span className="tess-eyebrow">Prévia ao vivo</span>
        <span className="text-[10px] font-medium text-[var(--color-atelier-grafite)]/55">
          Formato 9:16
        </span>
      </div>

      <div
        className={`relative w-full max-w-[235px] aspect-[9/16] rounded-[1.5rem] overflow-hidden flex flex-col justify-between shadow-[0_22px_50px_-14px_rgba(6,13,24,0.45)] border border-white/15 ${
          hasMedia ? 'bg-[#050B14] text-[#FAF7F2]' : toneClass
        }`}
      >
        {/* Barra de progresso + Story Header */}
        <div
          className={`relative z-20 ${
            hasMedia ? 'bg-gradient-to-b from-[#04080F]/92 via-[#04080F]/55 to-transparent pb-5' : 'pb-2'
          }`}
        >
          <div className="px-3 pt-2.5">
            <div className={`h-1 rounded-full ${isLightPedra ? 'bg-[#0D1D30]/75' : 'bg-white/90'}`} />
          </div>
          <div className="flex items-center gap-2 px-3 pt-2">
            <HomeMiniAvatar
              src={viewerAvatar}
              name={viewerName}
              sizeClass="w-7 h-7 text-[9px]"
              ringClass={isLightPedra ? 'border border-[#0D1D30]/25' : 'border border-white/80'}
            />
            <div className="min-w-0 leading-tight">
              <div className="flex items-center gap-1">
                <span className="text-[11px] font-bold truncate">{viewerName}</span>
                <img
                  src="/images/Ativo%205-1.svg"
                  alt="Direção"
                  className={`h-3.5 w-auto object-contain shrink-0 ${isLightPedra ? 'brightness-[0.18]' : ''}`}
                />
              </div>
              <span className={`text-[9.5px] ${isLightPedra ? 'text-[#0D1D30]/70' : 'text-white/80'}`}>
                Agora
              </span>
            </div>
          </div>
        </div>

        {/* Mídia ou Poster Tipográfico */}
        {hasMedia ? (
          <>
            <img
              src={values.mediaUrl}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-35 pointer-events-none"
            />
            <div className="absolute inset-0 flex items-center justify-center">
              <img
                src={values.mediaUrl}
                alt={displayTitle}
                className={
                  values.mediaFit === 'cover'
                    ? 'w-full h-full object-cover'
                    : 'max-w-[90%] max-h-[82%] object-contain rounded-lg shadow-lg'
                }
              />
            </div>
            <div className="absolute inset-x-0 bottom-0 h-[48%] bg-gradient-to-t from-[#04080F] via-[#04080F]/72 to-transparent pointer-events-none" />
          </>
        ) : (
          <div className="relative z-10 px-4 my-auto py-2 space-y-2">
            <div className="w-8 h-0.5 rounded-full bg-current opacity-35" />
            <h4 className="font-elegant text-xl leading-[1.08] line-clamp-4">{displayTitle}</h4>
            {displaySub && <p className="text-[11px] opacity-85 line-clamp-4 leading-relaxed">{displaySub}</p>}
          </div>
        )}

        {/* Dock inferior */}
        <div
          className={`relative z-20 mx-2.5 mb-2.5 rounded-2xl px-3 py-2.5 backdrop-blur-xl border ${
            isLightPedra
              ? 'bg-white/90 border-[#0D1D30]/15 text-[#0D1D30]'
              : 'bg-[#060D18]/88 border-white/20 text-[#FAF7F2]'
          }`}
        >
          {hasMedia && (
            <div className="mb-1.5">
              <p className="font-elegant text-sm leading-tight text-white line-clamp-2">{displayTitle}</p>
              {displaySub && <p className="text-[10px] text-white/80 truncate mt-0.5">{displaySub}</p>}
            </div>
          )}
          <div className="flex items-center justify-between gap-2 text-[10px]">
            <span className="opacity-80">👏 🔥 ❤️ 🎯</span>
            {values.ctaHref.trim() && (
              <span
                className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full font-bold text-[9.5px] ${
                  isLightPedra ? 'bg-[#0D1D30] text-white' : 'bg-white text-[#0D1D30]'
                }`}
              >
                {values.ctaLabel.trim() || 'Abrir'}
                <ArrowUpRight size={9} />
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
