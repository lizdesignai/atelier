'use client';

import React from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Minimize2 } from 'lucide-react';
import type { HomeStoryGroup } from '@/lib/home/storyGroups';
import type { HomeSlideItem } from '@/lib/home/types';
import { HomeVerticalSlideStage } from './HomeVerticalSlideStage';
import { VitrineStoriesTray } from './VitrineStoriesTray';

interface VitrineFullscreenGalleryProps {
  groups: HomeStoryGroup[];
  activeGroupIndex: number;
  activeSlideIndex: number;
  activeSlide: HomeSlideItem | null;
  seenKeys: ReadonlySet<string>;
  viewerName: string;
  viewerAvatar: string | null;
  direction: number;
  isPlaying: boolean;
  isManager: boolean;
  resetNonce: number;
  onSelectGroup: (groupIdx: number) => void;
  onSelectSlideIndex: (slideIdx: number) => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: (manual: boolean) => void;
  onReact: (emoji: string) => void;
  onOpenEditor: () => void;
  onClose: () => void;
}

export function VitrineFullscreenGallery({
  groups,
  activeGroupIndex,
  activeSlideIndex,
  activeSlide,
  seenKeys,
  viewerName,
  viewerAvatar,
  direction,
  isPlaying,
  isManager,
  resetNonce,
  onSelectGroup,
  onSelectSlideIndex,
  onTogglePlay,
  onPrev,
  onNext,
  onReact,
  onOpenEditor,
  onClose,
}: VitrineFullscreenGalleryProps) {
  if (typeof document === 'undefined') return null;

  const currentGroupSlides = groups[activeGroupIndex]?.slides || [];

  return createPortal(
    <div className="fixed inset-0 z-[10000] bg-[#060D18]/96 backdrop-blur-2xl flex flex-col items-center p-4 sm:p-6 gap-3 overflow-hidden">
      {activeSlide?.media_url && (
        <img
          src={activeSlide.media_url}
          alt=""
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 w-full h-full object-cover blur-3xl opacity-25 scale-110"
        />
      )}

      <div className="relative z-10 w-full max-w-4xl flex items-center justify-between text-[#FAF7F2]">
        <span className="text-[11px] font-bold uppercase tracking-[0.24em] opacity-80">
          Atelier · Stories ({activeGroupIndex + 1} / {Math.max(1, groups.length)})
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onPrev}
            aria-label="Anterior"
            className="p-2 rounded-full bg-white/12 hover:bg-white/22 transition cursor-pointer"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            onClick={() => onNext(true)}
            aria-label="Próximo"
            className="p-2 rounded-full bg-white/12 hover:bg-white/22 transition cursor-pointer"
          >
            <ChevronRight size={18} />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/16 hover:bg-white/26 text-xs font-semibold transition cursor-pointer"
          >
            <Minimize2 size={14} />
            <span>Sair (Esc)</span>
          </button>
        </div>
      </div>

      <div className="relative z-10 w-full max-w-md">
        <VitrineStoriesTray
          groups={groups}
          activeGroupIndex={activeGroupIndex}
          seenKeys={seenKeys}
          isManager={isManager}
          viewerName={viewerName}
          viewerAvatar={viewerAvatar}
          darkSurface={true}
          onSelectGroup={onSelectGroup}
          onOpenEditor={() => {
            onClose();
            onOpenEditor();
          }}
        />
      </div>

      <div className="relative z-10 flex-1 min-h-0 w-full max-w-[420px] aspect-[9/16] flex flex-col">
        <HomeVerticalSlideStage
          groupSlides={currentGroupSlides}
          activeSlideIndex={activeSlideIndex}
          activeSlide={activeSlide}
          direction={direction}
          isPlaying={isPlaying}
          isHovered={false}
          fullscreen={true}
          isManager={isManager}
          resetNonce={resetNonce}
          onSelectSlideIndex={onSelectSlideIndex}
          onTogglePlay={onTogglePlay}
          onPrev={onPrev}
          onNext={() => onNext(true)}
          onAutoAdvance={() => onNext(false)}
          onReact={onReact}
          onOpenEditor={onOpenEditor}
          onCtaNavigate={onClose}
        />
      </div>
    </div>,
    document.body,
  );
}
