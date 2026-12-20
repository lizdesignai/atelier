// src/components/home/story/HomeStoryView.tsx
'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup } from 'framer-motion';
import { useGlobalStore } from '@/contexts/GlobalStore';
import { computeEffectiveDesktopRects, PAPER_TONE_PRESETS } from '@/lib/home/storyBoardConfig';
import { buildSafeStoryPulse, formatStoryDateParts } from '@/lib/home/storyViewHelpers';
import type { HomeOverviewPayload } from '@/lib/home/types';
import { StoryBackgroundLayer } from './StoryBackgroundLayer';
import { StoryControlPill } from './StoryControlPill';
import { StoryInspectorSheet, type InspectorTab } from './StoryInspectorSheet';
import { StoryWidgetFrame } from './StoryWidgetFrame';
import { StoryWidgetRenderer } from './StoryWidgetRenderer';
import { useStoryBoard } from './useStoryBoard';
import { useStoryGallery } from './useStoryGallery';
import { useStoryGridPointer } from './useStoryGridPointer';
import { useStoryQuotes } from './useStoryQuotes';

interface HomeStoryViewProps {
  overview: HomeOverviewPayload;
  onExit: () => void;
}

const CONTROLS_HIDE_MS = 3000;

export function HomeStoryView({ overview, onExit }: HomeStoryViewProps) {
  const { theme, setTheme } = useGlobalStore();
  const board = useStoryBoard(overview.viewer.id);
  const gallery = useStoryGallery(overview.viewer.id);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const quickUploadRef = useRef<HTMLInputElement | null>(null);

  const safePulse = useMemo(() => buildSafeStoryPulse(overview.studio_pulse), [overview.studio_pulse]);

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const dateParts = useMemo(() => formatStoryDateParts(new Date(nowMs)), [nowMs]);
  const quotes = useStoryQuotes(dateParts.dateKey, nowMs);

  const [isEditMode, setIsEditMode] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('atmosfera');
  const [selectedWidgetId, setSelectedWidgetId] = useState<string | null>(null);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [pillHovered, setPillHovered] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const hideTimerRef = useRef<number | null>(null);

  const hasGalleryWidget = board.config.widgets.some((w) => w.type === 'showcase');
  const hasAnalogClock = board.config.widgets.some((w) => w.type === 'clock' && w.variant === 'analog');
  const hasLiveData = safePulse.liveCreators.length > 0;

  const pointer = useStoryGridPointer(gridRef, isEditMode, board.placeWidget, board.resizeWidget);

  useEffect(() => {
    const tickMs = hasAnalogClock || hasLiveData ? 1000 : 15_000;
    const id = window.setInterval(() => setNowMs(Date.now()), tickMs);
    return () => window.clearInterval(id);
  }, [hasAnalogClock, hasLiveData]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      // fullscreen bloqueado
    }
  }, []);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const revealControls = useCallback(() => {
    setControlsVisible(true);
    clearHideTimer();
    if (pillHovered || quotes.isComposerOpen || isEditMode) return;
    hideTimerRef.current = window.setTimeout(() => setControlsVisible(false), CONTROLS_HIDE_MS);
  }, [clearHideTimer, pillHovered, quotes.isComposerOpen, isEditMode]);

  useEffect(() => {
    revealControls();
    return clearHideTimer;
  }, [revealControls, clearHideTimer]);

  const selectedWidget = useMemo(() => {
    if (selectedWidgetId) {
      const found = board.config.widgets.find((w) => w.id === selectedWidgetId);
      if (found) return found;
    }
    return board.config.widgets[0] || null;
  }, [selectedWidgetId, board.config.widgets]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      revealControls();
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if (e.key === 'Escape') {
        if (quotes.isComposerOpen) quotes.setIsComposerOpen(false);
        else if (isEditMode) setIsEditMode(false);
        else onExit();
        return;
      }
      if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'e') setIsEditMode((prev) => !prev);
      else if (key === 'g' || key === 'v') board.toggleWidget('showcase');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [revealControls, quotes, isEditMode, board, onExit]);

  const visibleWidgets = useMemo(
    () =>
      board.config.widgets.filter((w) => {
        if (isEditMode) return true;
        if (w.type === 'live' && !hasLiveData && safePulse.completedToday === null && safePulse.workedLabel === null) {
          return false;
        }
        return true;
      }),
    [board.config.widgets, isEditMode, hasLiveData, safePulse.completedToday, safePulse.workedLabel],
  );

  const effectiveRects = useMemo(
    () => computeEffectiveDesktopRects(visibleWidgets, isEditMode),
    [visibleWidgets, isEditMode],
  );

  const paperPreset = PAPER_TONE_PRESETS.find((p) => p.id === board.config.paperTone);
  const isDarkSurface = paperPreset?.isDark ?? (theme === 'dark' || theme === 'veronna');
  const paperVars = (paperPreset?.cssVars || undefined) as React.CSSProperties | undefined;

  const pageFrameClass =
    board.config.pageFrame === 'classic_double'
      ? 'p-2 sm:p-3 border border-[var(--color-atelier-grafite)]/16 rounded-[0.35rem]'
      : board.config.pageFrame === 'hairline'
        ? 'border border-[var(--color-atelier-grafite)]/15 rounded-[0.35rem]'
        : '';

  const effectiveControlsVisible = controlsVisible || pillHovered || quotes.isComposerOpen || isEditMode;

  return (
    <div
      style={paperVars}
      data-theme-lock={paperPreset?.cssVars ? 'true' : undefined}
      onPointerMove={revealControls}
      onPointerDown={revealControls}
      onTouchStart={revealControls}
      className="fixed inset-0 z-30 w-screen h-[100dvh] flex flex-col gap-2.5 overflow-hidden bg-[var(--color-atelier-creme)] px-3.5 sm:px-6 lg:px-8 pt-3.5 pb-16 transition-colors duration-500"
    >
      <input
        ref={quickUploadRef} type="file" accept="image/*" tabIndex={-1} aria-hidden="true" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; if (f) void gallery.addImageFromFile(f); e.target.value = ''; }}
      />

      {/* Engine de backgrounds (sólidos, texturas, padrões, dinâmicos e mosaico de logos) */}
      <StoryBackgroundLayer backgroundStyle={board.config.backgroundStyle} isDarkSurface={isDarkSurface} />

      <div className="relative z-20 shrink-0 flex items-center md:pr-52 min-h-[38px]">
        <StoryControlPill
          visible={effectiveControlsVisible} theme={theme} onSelectTheme={setTheme} onExit={onExit}
          isEditMode={isEditMode} onToggleEditMode={() => setIsEditMode((p) => !p)}
          onCycleQuote={quotes.cycleQuote} isComposerOpen={quotes.isComposerOpen}
          onToggleComposer={() => quotes.setIsComposerOpen((p) => !p)}
          hasGalleryImage={Boolean(gallery.activeItem)} showGallery={hasGalleryWidget}
          onToggleGallery={() => board.toggleWidget('showcase')}
          onTriggerGalleryUpload={() => quickUploadRef.current?.click()}
          fitMode={gallery.fitMode} onToggleFit={gallery.toggleFit}
          isFullscreen={isFullscreen} onToggleFullscreen={() => void toggleFullscreen()}
          onMouseEnter={() => { setPillHovered(true); setControlsVisible(true); clearHideTimer(); }}
          onMouseLeave={() => setPillHovered(false)}
        />
      </div>

      {/* Moldura clássica dupla de monografia */}
      <div
        className={`relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden transition-transform duration-300 ${pageFrameClass} ${
          isEditMode ? 'scale-[0.985]' : 'scale-100'
        }`}
      >
        <div
          ref={gridRef}
          onClick={() => isEditMode && setSelectedWidgetId(null)}
          className={`relative flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-8 gap-3 sm:gap-4 overflow-y-auto lg:overflow-hidden custom-scrollbar ${
            board.config.pageFrame === 'classic_double'
              ? 'border border-[var(--color-atelier-grafite)]/10 p-4 sm:p-6 lg:p-8'
              : board.config.pageFrame === 'hairline'
                ? 'p-4 sm:p-6 lg:p-8'
                : 'p-1 sm:p-2'
          }`}
        >
          {pointer.gesture && (
            <div
              aria-hidden="true"
              style={
                {
                  '--scol': String(pointer.gesture.ghost.col),
                  '--srow': String(pointer.gesture.ghost.row),
                  '--scspan': String(pointer.gesture.ghost.colSpan),
                  '--srspan': String(pointer.gesture.ghost.rowSpan),
                } as React.CSSProperties
              }
              className="hidden lg:flex items-center justify-center pointer-events-none z-30 rounded-xl border border-dashed border-[var(--tess-accent)] bg-[var(--tess-accent)]/[0.08] lg:[grid-column:var(--scol)_/_span_var(--scspan)] lg:[grid-row:var(--srow)_/_span_var(--srspan)]"
            >
              <span className="px-2 py-0.5 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-[10px] font-roboto font-semibold tabular-nums">
                {pointer.gesture.ghost.colSpan}×{pointer.gesture.ghost.rowSpan}
              </span>
            </div>
          )}

          <LayoutGroup>
            {visibleWidgets.map((widget) => {
              const rect = effectiveRects[widget.id] || widget;
              return (
                <StoryWidgetFrame
                  key={widget.id}
                  widget={widget}
                  rect={rect}
                  canvasStyle={board.config.canvasStyle}
                  isEditMode={isEditMode}
                  isSelected={isEditMode && selectedWidget?.id === widget.id}
                  isManipulating={pointer.gesture?.widgetId === widget.id}
                  canRemove={board.config.widgets.length > 1}
                  onSelect={() => {
                    setSelectedWidgetId(widget.id);
                    setInspectorTab('ajustar');
                  }}
                  onStartMove={(e) => pointer.beginGesture('move', widget, e)}
                  onStartResize={(e) => pointer.beginGesture('resize', widget, e)}
                  onRemove={() => board.toggleWidget(widget.type)}
                >
                  <StoryWidgetRenderer
                    widget={widget} isDarkSurface={isDarkSurface} dateParts={dateParts} nowMs={nowMs}
                    isEditMode={isEditMode} safePulse={safePulse}
                    galleryItems={gallery.items} activeGalleryItem={gallery.activeItem}
                    galleryFitMode={gallery.fitMode} galleryError={gallery.error} galleryUploading={gallery.isUploading}
                    onGalleryUpload={(file) => void gallery.addImageFromFile(file)}
                    onGalleryAddUrl={gallery.addImageFromUrl} onGallerySelect={gallery.selectImage}
                    onGalleryRemove={gallery.removeImage} onGalleryToggleFit={gallery.toggleFit}
                    onGalleryClearError={gallery.clearError}
                    activeQuote={quotes.activeQuote} customQuotes={quotes.customQuotes}
                    isComposerOpen={quotes.isComposerOpen} onOpenComposer={() => quotes.setIsComposerOpen(true)}
                    onCloseComposer={() => quotes.setIsComposerOpen(false)} onAddCustomQuote={quotes.addCustomQuote}
                    onSelectQuote={(q) => { quotes.selectQuoteId(q.id); quotes.setIsComposerOpen(false); }}
                    onDeleteCustomQuote={quotes.deleteCustomQuote}
                    moodText={board.config.moodText} onChangeMoodText={board.setMoodText}
                  />
                </StoryWidgetFrame>
              );
            })}
          </LayoutGroup>
        </div>
      </div>

      <AnimatePresence>
        {isEditMode && (
          <StoryInspectorSheet
            tab={inspectorTab} onTabChange={setInspectorTab} config={board.config} theme={theme}
            selectedWidget={selectedWidget} onSelectWidget={setSelectedWidgetId}
            onSetPaperTone={board.setPaperTone} onSetBackgroundStyle={board.setBackgroundStyle}
            onSetPageFrame={board.setPageFrame} onSetCanvasStyle={board.setCanvasStyle}
            onApplyPreset={board.applyPreset} onToggleWidget={board.toggleWidget}
            onUpdateWidget={board.updateWidget} onUpdateOption={board.updateWidgetOption}
            onResizeWidget={board.resizeWidget}
            onOpenQuoteComposer={() => { setIsEditMode(false); quotes.setIsComposerOpen(true); }}
            galleryItems={gallery.items} activeGalleryId={gallery.activeItem?.id ?? null}
            isUploadingGallery={gallery.isUploading}
            onGalleryUpload={(file) => void gallery.addImageFromFile(file)}
            onGalleryAddUrl={gallery.addImageFromUrl} onGallerySelect={gallery.selectImage}
            onGalleryRemove={gallery.removeImage}
            fitMode={gallery.fitMode} onToggleFit={gallery.toggleFit}
            onResetBoard={board.resetBoard} onClose={() => setIsEditMode(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
