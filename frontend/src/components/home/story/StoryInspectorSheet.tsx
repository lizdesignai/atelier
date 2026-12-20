// src/components/home/story/StoryInspectorSheet.tsx
'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { Check, RotateCcw, X } from 'lucide-react';
import type { ThemeMode } from '@/contexts/GlobalStore';
import {
  STORY_WIDGET_CATALOG,
  STORY_WIDGET_ORDER,
  type StoryBackgroundId,
  type StoryBoardConfig,
  type StoryCanvasStyle,
  type StoryPageFrame,
  type StoryPaperTone,
  type StoryWidgetInstance,
  type StoryWidgetOptions,
  type StoryWidgetType,
} from '@/lib/home/storyBoardConfig';
import type { StoryGalleryItem } from '@/lib/home/storyGalleryHelpers';
import { StoryInspectorAdjustTab } from './StoryInspectorAdjustTab';
import { StoryInspectorAtmosferaTab } from './StoryInspectorAtmosferaTab';

export type InspectorTab = 'atmosfera' | 'widgets' | 'ajustar';

interface StoryInspectorSheetProps {
  tab: InspectorTab;
  onTabChange: (tab: InspectorTab) => void;
  config: StoryBoardConfig;
  theme: ThemeMode;
  selectedWidget: StoryWidgetInstance | null;
  onSelectWidget: (id: string) => void;
  onSetPaperTone: (p: StoryPaperTone) => void;
  onSetBackgroundStyle: (b: StoryBackgroundId) => void;
  onSetPageFrame: (f: StoryPageFrame) => void;
  onSetCanvasStyle: (s: StoryCanvasStyle) => void;
  onApplyPreset: (id: string) => void;
  onToggleWidget: (type: StoryWidgetType) => void;
  onUpdateWidget: (id: string, patch: Partial<Pick<StoryWidgetInstance, 'variant' | 'align' | 'scale'>>) => void;
  onUpdateOption: (id: string, key: keyof StoryWidgetOptions, value: boolean) => void;
  onResizeWidget: (id: string, colSpan: number, rowSpan: number) => void;
  onOpenQuoteComposer: () => void;
  galleryItems: StoryGalleryItem[];
  activeGalleryId: string | null;
  isUploadingGallery: boolean;
  onGalleryUpload: (file: File) => void;
  onGalleryAddUrl: (url: string) => boolean;
  onGallerySelect: (id: string) => void;
  onGalleryRemove: (id: string) => void;
  fitMode: 'cover' | 'contain';
  onToggleFit: () => void;
  onResetBoard: () => void;
  onClose: () => void;
}

export function StoryInspectorSheet(props: StoryInspectorSheetProps) {
  const { tab, onTabChange, config, selectedWidget } = props;
  const activeTypes = new Set(config.widgets.map((w) => w.type));

  return (
    <motion.aside
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 14, scale: 0.98 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      aria-label="Inspetor de personalização do Modo Story"
      className="fixed right-3 sm:right-5 bottom-16 z-50 w-[calc(100vw-1.5rem)] max-w-[336px] max-h-[72vh] rounded-[1.25rem] bg-[var(--color-atelier-creme)]/95 backdrop-blur-2xl border border-[var(--panel-border)] shadow-[0_26px_70px_-18px_rgba(8,18,30,0.42)] flex flex-col overflow-hidden text-[var(--color-atelier-grafite)]"
    >
      <header className="shrink-0 px-3.5 pt-3 pb-2 border-b border-[var(--color-atelier-grafite)]/12 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-awesome text-lg leading-none">Personalizar Tela</h2>
          <button
            type="button"
            onClick={props.onClose}
            aria-label="Fechar"
            className="w-6 h-6 rounded-full inline-flex items-center justify-center hover:bg-[var(--color-atelier-grafite)]/[0.08] cursor-pointer"
          >
            <X size={13} />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1 p-0.5 rounded-full bg-[var(--color-atelier-grafite)]/[0.06]">
          {(['atmosfera', 'widgets', 'ajustar'] as const).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => onTabChange(id)}
              className={`py-1 rounded-full text-[10px] font-roboto font-semibold capitalize transition cursor-pointer ${
                tab === id ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)]' : 'opacity-65 hover:opacity-100'
              }`}
            >
              {id}
            </button>
          ))}
        </div>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-3.5 py-3 flex flex-col gap-4">
        {tab === 'atmosfera' && (
          <StoryInspectorAtmosferaTab
            config={config}
            onSetPaperTone={props.onSetPaperTone}
            onSetBackgroundStyle={props.onSetBackgroundStyle}
            onSetPageFrame={props.onSetPageFrame}
            onSetCanvasStyle={props.onSetCanvasStyle}
            onApplyPreset={props.onApplyPreset}
          />
        )}

        {tab === 'widgets' && (
          <div className="flex flex-col gap-1.5">
            {STORY_WIDGET_ORDER.map((type) => {
              const meta = STORY_WIDGET_CATALOG[type];
              const isActive = activeTypes.has(type);
              const isOnlyOne = isActive && config.widgets.length <= 1;
              return (
                <div
                  key={type}
                  className={`px-2.5 py-2 rounded-xl border flex items-center justify-between gap-2 transition ${
                    isActive
                      ? 'border-[var(--tess-accent)]/45 bg-[var(--tess-accent)]/[0.06]'
                      : 'border-[var(--color-atelier-grafite)]/12'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (isActive) {
                        props.onSelectWidget(type);
                        onTabChange('ajustar');
                      } else {
                        props.onToggleWidget(type);
                      }
                    }}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <p className="text-[11px] font-roboto font-semibold truncate">{meta.label}</p>
                    <p className="text-[9.5px] font-roboto opacity-55 truncate">{meta.description}</p>
                  </button>
                  <button
                    type="button"
                    disabled={isOnlyOne}
                    onClick={() => props.onToggleWidget(type)}
                    aria-label={isActive ? `Remover ${meta.label}` : `Adicionar ${meta.label}`}
                    className={`w-5 h-5 rounded-full shrink-0 inline-flex items-center justify-center border cursor-pointer disabled:opacity-40 ${
                      isActive
                        ? 'bg-[var(--tess-accent)] border-[var(--tess-accent)] text-[var(--tess-on-accent)]'
                        : 'border-[var(--color-atelier-grafite)]/25'
                    }`}
                  >
                    {isActive && <Check size={10} />}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'ajustar' && selectedWidget && (
          <StoryInspectorAdjustTab
            selectedWidget={selectedWidget}
            onUpdateWidget={props.onUpdateWidget}
            onUpdateOption={props.onUpdateOption}
            onResizeWidget={props.onResizeWidget}
            onOpenQuoteComposer={props.onOpenQuoteComposer}
            galleryItems={props.galleryItems}
            activeGalleryId={props.activeGalleryId}
            isUploadingGallery={props.isUploadingGallery}
            onGalleryUpload={props.onGalleryUpload}
            onGalleryAddUrl={props.onGalleryAddUrl}
            onGallerySelect={props.onGallerySelect}
            onGalleryRemove={props.onGalleryRemove}
            fitMode={props.fitMode}
            onToggleFit={props.onToggleFit}
          />
        )}
      </div>

      <footer className="shrink-0 px-3.5 py-2.5 border-t border-[var(--color-atelier-grafite)]/12 flex items-center justify-between">
        <button
          type="button"
          onClick={props.onResetBoard}
          className="inline-flex items-center gap-1.5 text-[10.5px] font-roboto opacity-65 hover:opacity-100 cursor-pointer"
        >
          <RotateCcw size={11} />
          <span>Restaurar</span>
        </button>
        <button
          type="button"
          onClick={props.onClose}
          className="px-4 py-1.5 rounded-full text-[10.5px] font-roboto font-semibold bg-[var(--tess-accent)] text-[var(--tess-on-accent)] hover:bg-[var(--tess-accent-hover)] cursor-pointer"
        >
          Concluir
        </button>
      </footer>
    </motion.aside>
  );
}
