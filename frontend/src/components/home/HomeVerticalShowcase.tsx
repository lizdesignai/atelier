// src/components/home/HomeVerticalShowcase.tsx
'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { applyOptimisticReactionToggle, buildSlideKey } from '@/lib/home/slideReactions';
import {
  buildStoryGroups,
  getNextStoryCursor,
  getPrevStoryCursor,
} from '@/lib/home/storyGroups';
import type { HomeSlideItem, HomeSlideReactionSummary } from '@/lib/home/types';
import { HomeVerticalSlideStage } from './vitrine/HomeVerticalSlideStage';
import { VitrineFullscreenGallery } from './vitrine/VitrineFullscreenGallery';
import { VitrineStoriesTray } from './vitrine/VitrineStoriesTray';

interface HomeVerticalShowcaseProps {
  slides: HomeSlideItem[];
  viewerName: string;
  viewerAvatar: string | null;
  isManager: boolean;
  onOpenEditor: () => void;
}

const SEEN_STORAGE_KEY = 'atelier_vitrine_seen_v1';

export function HomeVerticalShowcase({
  slides,
  viewerName,
  viewerAvatar,
  isManager,
  onOpenEditor,
}: HomeVerticalShowcaseProps) {
  const [cursor, setCursor] = useState<{ groupIndex: number; slideIndex: number }>({
    groupIndex: 0,
    slideIndex: 0,
  });
  const [direction, setDirection] = useState(1);
  const [resetNonce, setResetNonce] = useState(0);
  const [autoPlay, setAutoPlay] = useState(true);
  const [isPausedByHover, setIsPausedByHover] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [reactionOverrides, setReactionOverrides] = useState<Record<string, HomeSlideReactionSummary[]>>({});
  const [seenKeys, setSeenKeys] = useState<Set<string>>(() => {
    if (typeof window === 'undefined') return new Set();
    try {
      const raw = window.localStorage.getItem(SEEN_STORAGE_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? new Set(arr.filter((v): v is string => typeof v === 'string')) : new Set();
    } catch {
      return new Set();
    }
  });

  const groups = useMemo(() => {
    const enriched = slides.map((s) => {
      const key = s.slide_key || buildSlideKey(s.source, s.id);
      return reactionOverrides[key]
        ? { ...s, slide_key: key, reactions: reactionOverrides[key] }
        : { ...s, slide_key: key };
    });
    return buildStoryGroups(enriched);
  }, [slides, reactionOverrides]);

  const safeGroupIdx = groups.length > 0 ? cursor.groupIndex % groups.length : 0;
  const activeGroup = groups[safeGroupIdx] || null;
  const groupSlides = activeGroup?.slides || [];
  const safeSlideIdx = groupSlides.length > 0 ? cursor.slideIndex % groupSlides.length : 0;
  const activeSlide = groupSlides[safeSlideIdx] || null;

  useEffect(() => {
    if (!activeSlide) return;
    const key = activeSlide.slide_key || buildSlideKey(activeSlide.source, activeSlide.id);
    setSeenKeys((prev) => {
      if (prev.has(key)) return prev;
      const next = new Set(prev);
      next.add(key);
      try {
        window.localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify(Array.from(next).slice(-120)));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, [activeSlide]);

  const selectGroup = useCallback(
    (nextGroupIdx: number) => {
      if (!groups.length) return;
      setDirection(nextGroupIdx >= safeGroupIdx ? 1 : -1);
      setCursor({ groupIndex: nextGroupIdx, slideIndex: 0 });
      setResetNonce((n) => n + 1);
    },
    [groups.length, safeGroupIdx],
  );

  const selectSlideIndex = useCallback(
    (nextSlideIdx: number) => {
      setDirection(nextSlideIdx >= safeSlideIdx ? 1 : -1);
      setCursor({ groupIndex: safeGroupIdx, slideIndex: nextSlideIdx });
      setResetNonce((n) => n + 1);
    },
    [safeGroupIdx, safeSlideIdx],
  );

  const goPrev = useCallback(() => {
    if (!groups.length) return;
    setDirection(-1);
    setCursor(getPrevStoryCursor(groups, safeGroupIdx, safeSlideIdx));
    setResetNonce((n) => n + 1);
  }, [groups, safeGroupIdx, safeSlideIdx]);

  const goNext = useCallback(
    (_manual = true) => {
      if (!groups.length) return;
      setDirection(1);
      setCursor(getNextStoryCursor(groups, safeGroupIdx, safeSlideIdx));
      setResetNonce((n) => n + 1);
    },
    [groups, safeGroupIdx, safeSlideIdx],
  );

  const handleReact = useCallback(
    async (emoji: string) => {
      if (!activeSlide) return;
      const slideKey = activeSlide.slide_key || buildSlideKey(activeSlide.source, activeSlide.id);
      const prevList = activeSlide.reactions || [];
      setReactionOverrides((prev) => ({
        ...prev,
        [slideKey]: applyOptimisticReactionToggle(prevList, emoji, viewerName),
      }));
      try {
        const res = await fetch('/api/home/slides/react', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ slideKey, emoji }),
        });
        if (!res.ok) throw new Error('Falha ao salvar reação');
        const json = await res.json();
        if (Array.isArray(json.reactions)) {
          setReactionOverrides((prev) => ({ ...prev, [slideKey]: json.reactions }));
        }
      } catch {
        setReactionOverrides((prev) => ({ ...prev, [slideKey]: prevList }));
      }
    },
    [activeSlide, viewerName],
  );

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
      else if (e.key === 'ArrowRight') goNext(true);
      else if (e.key === 'ArrowLeft') goPrev();
      else if (e.key === ' ') {
        e.preventDefault();
        setAutoPlay((p) => !p);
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
        className="flex-1 h-full min-h-0 flex flex-col gap-2 overflow-hidden"
      >
        <div className="shrink-0 flex items-center gap-2">
          <div className="flex-1 min-w-0">
            <VitrineStoriesTray
              groups={groups}
              activeGroupIndex={safeGroupIdx}
              seenKeys={seenKeys}
              isManager={isManager}
              viewerName={viewerName}
              viewerAvatar={viewerAvatar}
              onSelectGroup={selectGroup}
              onOpenEditor={onOpenEditor}
            />
          </div>

          {isManager && (
            <button
              type="button"
              onClick={onOpenEditor}
              title="Gerenciar avisos da direção"
              className="shrink-0 self-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold tess-surface border border-[var(--color-atelier-grafite)]/15 hover:border-[var(--tess-accent)]/45 text-[var(--color-atelier-grafite)]/90 transition cursor-pointer"
            >
              <SlidersHorizontal size={12} />
              <span>Gerenciar avisos</span>
            </button>
          )}
        </div>

        <HomeVerticalSlideStage
          groupSlides={groupSlides}
          activeSlideIndex={safeSlideIdx}
          activeSlide={activeSlide}
          direction={direction}
          isPlaying={autoPlay}
          isHovered={isPausedByHover}
          fullscreen={false}
          isManager={isManager}
          resetNonce={resetNonce}
          onSelectSlideIndex={selectSlideIndex}
          onTogglePlay={() => setAutoPlay((p) => !p)}
          onPrev={goPrev}
          onNext={() => goNext(true)}
          onAutoAdvance={() => goNext(false)}
          onReact={(emoji) => void handleReact(emoji)}
          onOpenEditor={onOpenEditor}
          onOpenFullscreen={() => setIsFullscreen(true)}
        />
      </section>

      {isFullscreen && (
        <VitrineFullscreenGallery
          groups={groups}
          activeGroupIndex={safeGroupIdx}
          activeSlideIndex={safeSlideIdx}
          activeSlide={activeSlide}
          seenKeys={seenKeys}
          viewerName={viewerName}
          viewerAvatar={viewerAvatar}
          direction={direction}
          isPlaying={autoPlay}
          isManager={isManager}
          resetNonce={resetNonce}
          onSelectGroup={selectGroup}
          onSelectSlideIndex={selectSlideIndex}
          onTogglePlay={() => setAutoPlay((p) => !p)}
          onPrev={goPrev}
          onNext={goNext}
          onReact={(emoji) => void handleReact(emoji)}
          onOpenEditor={onOpenEditor}
          onClose={() => setIsFullscreen(false)}
        />
      )}
    </>
  );
}
