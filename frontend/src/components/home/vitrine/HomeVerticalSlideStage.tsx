// src/components/home/vitrine/HomeVerticalSlideStage.tsx
'use client';

import React, { useRef, useState } from 'react';
import {
  AnimatePresence, motion, useMotionTemplate, useMotionValue, useSpring, useTransform,
} from 'framer-motion';
import { Maximize, Maximize2, Minimize, Pause, Play } from 'lucide-react';
import type { HomeSlideItem, SlideAccentTone } from '@/lib/home/types';
import { formatShortDateTime } from '../homeFormatters';
import { HomeMiniAvatar } from '../HomeMiniAvatar';
import { VitrineProgressRail } from './VitrineProgressRail';
import { VitrineReactionDock } from './VitrineReactionDock';

interface HomeVerticalSlideStageProps {
  groupSlides: HomeSlideItem[]; activeSlideIndex: number; activeSlide: HomeSlideItem | null;
  direction: number; isPlaying: boolean; isHovered: boolean; fullscreen: boolean;
  isManager: boolean; resetNonce: number; onSelectSlideIndex: (index: number) => void;
  onTogglePlay: () => void; onPrev: () => void; onNext: () => void;
  onAutoAdvance: () => void; onReact: (emoji: string) => void;
  onOpenEditor: () => void; onOpenFullscreen?: () => void; onCtaNavigate?: () => void;
}

const TONE_BACKGROUNDS: Record<SlideAccentTone, string> = {
  navy: 'bg-gradient-to-b from-[#071324] via-[#122B4A] to-[#060E1B] text-[#F7F4EF]',
  bordo: 'bg-gradient-to-b from-[#460404] via-[#6E070D] to-[#1B0306] text-[#FAF7F2]',
  pedra: 'bg-gradient-to-b from-[#F4EFE7] via-[#E8E0D5] to-[#D9CFC2] text-[#0D1D30]',
  midnight: 'bg-gradient-to-b from-[#050C16] via-[#0D2036] to-[#071322] text-[#EEF4FA]',
};

const SLIDE_VARIANTS = {
  enter: (dir: number) => ({ x: dir >= 0 ? 48 : -48, opacity: 0, scale: 0.97 }),
  center: { x: 0, opacity: 1, scale: 1 },
  exit: (dir: number) => ({ x: dir >= 0 ? -48 : 48, opacity: 0, scale: 0.985 }),
};

export function HomeVerticalSlideStage({
  groupSlides, activeSlideIndex, activeSlide, direction, isPlaying, isHovered, fullscreen,
  isManager, resetNonce, onSelectSlideIndex, onTogglePlay, onPrev, onNext, onAutoAdvance,
  onReact, onOpenEditor, onOpenFullscreen, onCtaNavigate,
}: HomeVerticalSlideStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const pointerDownPosRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const [isHolding, setIsHolding] = useState(false);
  const [fitOverrides, setFitOverrides] = useState<Record<string, 'cover' | 'contain'>>({});

  const mouseX = useMotionValue(0.5);
  const mouseY = useMotionValue(0.5);
  const glareX = useMotionValue(160);
  const glareY = useMotionValue(220);

  const rotateX = useSpring(useTransform(mouseY, [0, 1], [3, -3]), { stiffness: 180, damping: 24 });
  const rotateY = useSpring(useTransform(mouseX, [0, 1], [-3, 3]), { stiffness: 180, damping: 24 });
  const specularBg = useMotionTemplate`radial-gradient(280px circle at ${glareX}px ${glareY}px, rgba(255,255,255,0.14), transparent 72%)`;

  if (!activeSlide) {
    return (
      <div className="tess-surface flex-1 h-full min-h-[340px] w-full rounded-[1.5rem] border border-[var(--color-atelier-grafite)]/15 flex flex-col items-center justify-center text-center px-6 py-10 gap-2.5">
        <span className="tess-eyebrow">Stories do Studio</span>
        <h3 className="font-elegant text-2xl text-[var(--color-atelier-grafite)]">
          Nenhum story neste filtro
        </h3>
        <p className="text-xs text-[var(--color-atelier-grafite)]/70 max-w-xs">
          Anexos recentes enviados pela equipe e avisos publicados pela direção aparecem aqui em formato de Stories.
        </p>
        {isManager && (
          <button
            type="button"
            onClick={onOpenEditor}
            className="mt-1 px-4 py-1.5 rounded-full text-xs font-semibold bg-[var(--tess-accent)] text-[var(--tess-on-accent)] hover:bg-[var(--tess-accent-hover)] transition cursor-pointer"
          >
            Publicar Aviso
          </button>
        )}
      </div>
    );
  }

  const hasMedia = Boolean(activeSlide.media_url);
  const isLightPedra = !hasMedia && activeSlide.accent_tone === 'pedra';
  const toneClass = TONE_BACKGROUNDS[activeSlide.accent_tone || 'navy'];
  const slideKey = activeSlide.slide_key || `${activeSlide.source}:${activeSlide.id}`;
  const effectiveFit = fitOverrides[slideKey] ?? activeSlide.media_fit ?? 'cover';
  const authorName = activeSlide.author_name || (activeSlide.source === 'custom' ? 'Direção' : 'Equipe Atelier');
  const dateTimeLabel = formatShortDateTime(activeSlide.approved_at);
  const isDirection = activeSlide.source === 'custom';

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (fullscreen || e.pointerType !== 'mouse' || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    mouseX.set(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)));
    mouseY.set(Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)));
    glareX.set(e.clientX - rect.left);
    glareY.set(e.clientY - rect.top);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, a')) return;
    pointerDownPosRef.current = { x: e.clientX, y: e.clientY, time: Date.now() };
    setIsHolding(true);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    setIsHolding(false);
    const start = pointerDownPosRef.current;
    pointerDownPosRef.current = null;
    if (!start || !stageRef.current || (e.target as HTMLElement).closest('button, a')) return;

    const dx = Math.abs(e.clientX - start.x);
    const dy = Math.abs(e.clientY - start.y);
    const elapsed = Date.now() - start.time;
    if (dx > 12 || dy > 12 || elapsed > 260) return;

    const rect = stageRef.current.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / Math.max(1, rect.width);
    if (relX < 0.3) onPrev();
    else onNext();
  };

  return (
    <div style={{ perspective: 1100 }} className="flex-1 min-h-[360px] h-full flex flex-col">
      <motion.div
        ref={stageRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => { mouseX.set(0.5); mouseY.set(0.5); setIsHolding(false); pointerDownPosRef.current = null; }}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        style={fullscreen ? undefined : { rotateX, rotateY, transformStyle: 'preserve-3d' }}
        className={`group/stage relative flex-1 h-full min-h-[360px] w-full rounded-[1.5rem] overflow-hidden flex flex-col select-none ${
          hasMedia ? 'bg-[#050B14] text-[#FAF7F2]' : toneClass
        } shadow-[0_24px_56px_-18px_rgba(6,13,24,0.55)] border border-white/18`}
      >
        {!fullscreen && (
          <motion.div
            aria-hidden="true"
            style={{ background: specularBg }}
            className="pointer-events-none absolute inset-0 z-20 opacity-0 group-hover/stage:opacity-100 transition-opacity duration-300"
          />
        )}

        {/* Scrim superior profundo garantindo contraste máximo no Story Header */}
        <div
          className={`relative z-30 transition-opacity duration-200 ${isHolding ? 'opacity-20' : 'opacity-100'} ${
            hasMedia ? 'bg-gradient-to-b from-[#04080F]/92 via-[#04080F]/62 to-transparent pb-6' : 'pb-2'
          }`}
        >
          <VitrineProgressRail
            slides={groupSlides}
            activeIndex={activeSlideIndex}
            isPlaying={isPlaying}
            isPaused={isHovered || isHolding}
            isLightSurface={isLightPedra}
            resetNonce={resetNonce}
            onSelectIndex={onSelectSlideIndex}
            onAutoAdvance={onAutoAdvance}
          />

          <div className="flex items-center justify-between gap-2 px-3.5 pt-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <HomeMiniAvatar
                src={activeSlide.author_avatar}
                name={authorName}
                sizeClass="w-8 h-8 text-[10px]"
                ringClass={isLightPedra ? 'border-2 border-[#0D1D30]/25' : 'border-2 border-white/85 shadow-sm'}
              />
              <div className="min-w-0 leading-tight">
                <div className="flex items-center gap-1.5">
                  <span className="text-[12.5px] font-bold tracking-tight truncate">{authorName}</span>
                  {isDirection && (
                    <img
                      src="/images/Ativo%205-1.svg"
                      alt="Direção"
                      title="Direção Studio Veronna"
                      className={`h-4 w-auto object-contain shrink-0 ${isLightPedra ? 'brightness-[0.18]' : ''}`}
                    />
                  )}
                </div>
                {dateTimeLabel && (
                  <p className={`text-[10.5px] font-medium tabular-nums mt-0.5 ${isLightPedra ? 'text-[#0D1D30]/75' : 'text-white/85'}`}>
                    {dateTimeLabel}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button type="button" onClick={onTogglePlay} title={isPlaying ? 'Pausar story' : 'Reproduzir story'} className={`p-1.5 rounded-full border backdrop-blur-md transition cursor-pointer ${isLightPedra ? 'bg-[#0D1D30]/10 hover:bg-[#0D1D30]/20 text-[#0D1D30] border-[#0D1D30]/20' : 'bg-black/55 hover:bg-black/75 text-white border-white/22'}`}>
                {isPlaying ? <Pause size={11} /> : <Play size={11} />}
              </button>
              {hasMedia && (
                <button type="button" onClick={() => setFitOverrides((prev) => ({ ...prev, [slideKey]: effectiveFit === 'cover' ? 'contain' : 'cover' }))} title={effectiveFit === 'cover' ? 'Ver arte inteira' : 'Preencher quadro'} className="p-1.5 rounded-full bg-black/55 hover:bg-black/75 text-white border border-white/22 backdrop-blur-md transition cursor-pointer">
                  {effectiveFit === 'cover' ? <Minimize size={11} /> : <Maximize size={11} />}
                </button>
              )}
              {!fullscreen && onOpenFullscreen && (
                <button type="button" onClick={onOpenFullscreen} title="Tela cheia" className={`p-1.5 rounded-full border backdrop-blur-md transition cursor-pointer ${isLightPedra ? 'bg-[#0D1D30]/10 hover:bg-[#0D1D30]/20 text-[#0D1D30] border-[#0D1D30]/20' : 'bg-black/55 hover:bg-black/75 text-white border-white/22'}`}>
                  <Maximize2 size={11} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Palco direcional com tap + drag-to-swipe */}
        <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
          <AnimatePresence initial={false} custom={direction} mode="popLayout">
            <motion.div
              key={slideKey}
              custom={direction}
              variants={SLIDE_VARIANTS}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.18}
              onDragEnd={(_, info) => {
                if (info.offset.x < -55) onNext();
                else if (info.offset.x > 55) onPrev();
              }}
              className="flex-1 min-h-0 flex flex-col justify-end cursor-pointer"
            >
              {hasMedia && activeSlide.media_url ? (
                <>
                  <img src={activeSlide.media_url} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-35 pointer-events-none select-none" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <motion.img
                      src={activeSlide.media_url}
                      alt={activeSlide.title}
                      initial={{ scale: effectiveFit === 'cover' ? 1 : 0.98 }}
                      animate={{ scale: effectiveFit === 'cover' ? 1.055 : 1 }}
                      transition={{ duration: 7, ease: 'linear' }}
                      className={
                        effectiveFit === 'cover'
                          ? 'w-full h-full object-cover pointer-events-none select-none'
                          : 'max-w-[92%] max-h-[86%] w-auto h-auto object-contain rounded-xl shadow-[0_24px_55px_rgba(0,0,0,0.5)] pointer-events-none select-none'
                      }
                    />
                  </div>
                  <div className="absolute inset-x-0 bottom-0 h-[48%] bg-gradient-to-t from-[#04080F] via-[#04080F]/72 to-transparent pointer-events-none" />
                </>
              ) : (
                <div className="relative z-10 px-6 my-auto py-4 space-y-3 pointer-events-none">
                  <div className="w-10 h-0.5 rounded-full bg-current opacity-35" />
                  <h2 className={`font-elegant leading-[1.06] tracking-tight ${fullscreen ? 'text-4xl' : 'text-[1.85rem] sm:text-[2.05rem]'}`}>
                    {activeSlide.title}
                  </h2>
                  {activeSlide.subtitle && (
                    <p className={`opacity-90 leading-relaxed ${fullscreen ? 'text-sm' : 'text-[12.5px]'}`}>{activeSlide.subtitle}</p>
                  )}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className={`transition-opacity duration-200 ${isHolding ? 'opacity-20' : 'opacity-100'}`}>
          <VitrineReactionDock
            title={activeSlide.title}
            subtitle={activeSlide.subtitle}
            ctaLabel={activeSlide.cta_label}
            ctaHref={activeSlide.cta_href}
            hasMedia={hasMedia}
            isLightSurface={isLightPedra}
            reactions={activeSlide.reactions || []}
            onReact={onReact}
            onCtaNavigate={onCtaNavigate}
          />
        </div>
      </motion.div>
    </div>
  );
}
