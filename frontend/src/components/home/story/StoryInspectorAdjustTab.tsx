// src/components/home/story/StoryInspectorAdjustTab.tsx
'use client';

import React, { useRef, useState } from 'react';
import { AlignCenter, AlignLeft, AlignRight, Check, ImagePlus, Link2, Minus, Plus, X } from 'lucide-react';
import {
  STORY_WIDGET_CATALOG,
  type StoryWidgetAlign,
  type StoryWidgetInstance,
  type StoryWidgetOptions,
  type StoryWidgetScale,
} from '@/lib/home/storyBoardConfig';
import type { StoryGalleryItem } from '@/lib/home/storyGalleryHelpers';

interface StoryInspectorAdjustTabProps {
  selectedWidget: StoryWidgetInstance;
  onUpdateWidget: (
    id: string,
    patch: Partial<Pick<StoryWidgetInstance, 'variant' | 'align' | 'scale'>>,
  ) => void;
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
}

function ToggleRow({ label, checked, onToggle }: { label: string; checked: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={checked}
      className="w-full flex items-center justify-between gap-2 py-1.5 text-left cursor-pointer group"
    >
      <span className="text-[11px] font-roboto opacity-85 group-hover:opacity-100">{label}</span>
      <span className={`w-8 h-4.5 rounded-full p-0.5 transition flex items-center ${checked ? 'bg-[var(--tess-accent)] justify-end' : 'bg-[var(--color-atelier-grafite)]/18 justify-start'}`}>
        <span className="w-3.5 h-3.5 rounded-full bg-[var(--color-atelier-creme)] shadow-xs" />
      </span>
    </button>
  );
}

export function StoryInspectorAdjustTab(props: StoryInspectorAdjustTabProps) {
  const { selectedWidget, onUpdateWidget, onUpdateOption, onResizeWidget } = props;
  const meta = STORY_WIDGET_CATALOG[selectedWidget.type];
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [urlOpen, setUrlOpen] = useState(false);
  const [urlValue, setUrlValue] = useState('');

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (props.onGalleryAddUrl(urlValue)) {
      setUrlValue('');
      setUrlOpen(false);
    }
  };

  return (
    <>
      <div className="flex items-center justify-between border-b border-[var(--color-atelier-grafite)]/10 pb-2">
        <span className="font-awesome text-base">{meta.label}</span>
        <span className="text-[9.5px] font-roboto tabular-nums opacity-50">
          Col {selectedWidget.col} · Lin {selectedWidget.row}
        </span>
      </div>

      {meta.variants.length > 1 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[9px] font-roboto font-semibold uppercase tracking-[0.22em] opacity-50">Forma</span>
          <div className="flex flex-wrap gap-1">
            {meta.variants.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onUpdateWidget(selectedWidget.id, { variant: v.id })}
                className={`px-2.5 py-1 rounded-full border text-[10px] font-roboto transition cursor-pointer ${
                  selectedWidget.variant === v.id
                    ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] border-[var(--tess-accent)]'
                    : 'border-[var(--color-atelier-grafite)]/15 opacity-75 hover:opacity-100'
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        <div className="flex flex-col gap-1">
          <span className="text-[9px] font-roboto font-semibold uppercase tracking-[0.22em] opacity-50">Alinhamento</span>
          <div className="grid grid-cols-3 gap-1">
            {([['left', AlignLeft], ['center', AlignCenter], ['right', AlignRight]] as const).map(([id, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => onUpdateWidget(selectedWidget.id, { align: id as StoryWidgetAlign })}
                className={`h-7 rounded-lg border inline-flex items-center justify-center transition cursor-pointer ${
                  selectedWidget.align === id
                    ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] border-[var(--tess-accent)]'
                    : 'border-[var(--color-atelier-grafite)]/15 opacity-70 hover:opacity-100'
                }`}
              >
                <Icon size={12} />
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <span className="text-[9px] font-roboto font-semibold uppercase tracking-[0.22em] opacity-50">Escala</span>
          <div className="grid grid-cols-3 gap-1">
            {([['sm', 'P'], ['md', 'M'], ['lg', 'G']] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => onUpdateWidget(selectedWidget.id, { scale: id as StoryWidgetScale })}
                className={`h-7 rounded-lg border text-[10px] font-roboto font-semibold transition cursor-pointer ${
                  selectedWidget.scale === id
                    ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] border-[var(--tess-accent)]'
                    : 'border-[var(--color-atelier-grafite)]/15 opacity-70 hover:opacity-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {([['Largura', selectedWidget.colSpan, 'col'], ['Altura', selectedWidget.rowSpan, 'row']] as const).map(([label, val, axis]) => (
          <div key={axis} className="flex items-center justify-between px-2 py-1 rounded-lg border border-[var(--color-atelier-grafite)]/12">
            <span className="text-[10px] font-roboto opacity-70">{label}</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onResizeWidget(selectedWidget.id, axis === 'col' ? val - 1 : selectedWidget.colSpan, axis === 'row' ? val - 1 : selectedWidget.rowSpan)}
                className="w-5 h-5 rounded inline-flex items-center justify-center hover:bg-[var(--color-atelier-grafite)]/[0.08] cursor-pointer"
              >
                <Minus size={10} />
              </button>
              <span className="text-[10.5px] font-roboto font-semibold tabular-nums w-4 text-center">{val}</span>
              <button
                type="button"
                onClick={() => onResizeWidget(selectedWidget.id, axis === 'col' ? val + 1 : selectedWidget.colSpan, axis === 'row' ? val + 1 : selectedWidget.rowSpan)}
                className="w-5 h-5 rounded inline-flex items-center justify-center hover:bg-[var(--color-atelier-grafite)]/[0.08] cursor-pointer"
              >
                <Plus size={10} />
              </button>
            </div>
          </div>
        ))}
      </div>

      {selectedWidget.type === 'clock' && (
        <div className="pt-1 border-t border-[var(--color-atelier-grafite)]/10 flex flex-col">
          <ToggleRow label="Posição do sol (Arco Solar)" checked={Boolean(selectedWidget.options?.showSolarArc)} onToggle={() => onUpdateOption(selectedWidget.id, 'showSolarArc', !selectedWidget.options?.showSolarArc)} />
          <ToggleRow label="Saudação do dia" checked={selectedWidget.options?.showGreeting !== false} onToggle={() => onUpdateOption(selectedWidget.id, 'showGreeting', selectedWidget.options?.showGreeting === false)} />
          <ToggleRow label="Data completa" checked={selectedWidget.options?.showDate !== false} onToggle={() => onUpdateOption(selectedWidget.id, 'showDate', selectedWidget.options?.showDate === false)} />
        </div>
      )}

      {selectedWidget.type === 'quote' && (
        <div className="pt-1 border-t border-[var(--color-atelier-grafite)]/10 flex flex-col gap-1">
          <ToggleRow label="Aspas ornamentais" checked={selectedWidget.options?.showQuoteMark !== false} onToggle={() => onUpdateOption(selectedWidget.id, 'showQuoteMark', selectedWidget.options?.showQuoteMark === false)} />
          <ToggleRow label="Exibir autoria" checked={selectedWidget.options?.showAuthor !== false} onToggle={() => onUpdateOption(selectedWidget.id, 'showAuthor', selectedWidget.options?.showAuthor === false)} />
          <button type="button" onClick={props.onOpenQuoteComposer} className="mt-1 py-1.5 rounded-lg border border-[var(--color-atelier-grafite)]/18 text-[10.5px] font-roboto hover:border-[var(--tess-accent)] transition cursor-pointer">
            Adicionar / gerenciar frases
          </button>
        </div>
      )}

      {selectedWidget.type === 'brand' && (
        <div className="pt-1 border-t border-[var(--color-atelier-grafite)]/10">
          <ToggleRow label="Marca d'água sutil" checked={Boolean(selectedWidget.options?.subtleWatermark)} onToggle={() => onUpdateOption(selectedWidget.id, 'subtleWatermark', !selectedWidget.options?.subtleWatermark)} />
        </div>
      )}

      {selectedWidget.type === 'showcase' && (
        <div className="pt-2 border-t border-[var(--color-atelier-grafite)]/10 flex flex-col gap-2">
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) props.onGalleryUpload(f); e.target.value = ''; }} />

          <div className="grid grid-cols-[1fr_auto] gap-1.5">
            <button
              type="button"
              disabled={props.isUploadingGallery}
              onClick={() => fileRef.current?.click()}
              className="py-1.5 px-2.5 rounded-lg bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-[10.5px] font-roboto font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[var(--tess-accent-hover)] transition cursor-pointer disabled:opacity-50"
            >
              <ImagePlus size={12} />
              <span>{props.isUploadingGallery ? 'Carregando...' : 'Escolher imagem do dispositivo'}</span>
            </button>
            <button
              type="button"
              onClick={() => setUrlOpen((p) => !p)}
              title="Adicionar por link (URL)"
              aria-label="Adicionar por link (URL)"
              className="px-2.5 rounded-lg border border-[var(--color-atelier-grafite)]/18 inline-flex items-center justify-center hover:border-[var(--tess-accent)] transition cursor-pointer"
            >
              <Link2 size={12} />
            </button>
          </div>

          {urlOpen && (
            <form onSubmit={handleUrlSubmit} className="flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--color-atelier-grafite)]/20">
              <input
                type="url"
                value={urlValue}
                onChange={(e) => setUrlValue(e.target.value)}
                placeholder="https://..."
                autoFocus
                className="flex-1 min-w-0 bg-transparent text-[10.5px] outline-none"
              />
              <button type="submit" aria-label="Adicionar link" className="w-5 h-5 rounded bg-[var(--tess-accent)] text-[var(--tess-on-accent)] inline-flex items-center justify-center cursor-pointer">
                <Check size={10} />
              </button>
            </form>
          )}

          {props.galleryItems.length > 0 && (
            <div className="grid grid-cols-4 gap-1.5">
              {props.galleryItems.map((item) => {
                const active = item.id === props.activeGalleryId;
                return (
                  <div key={item.id} className="relative group/gitem">
                    <button
                      type="button"
                      onClick={() => props.onGallerySelect(item.id)}
                      title={item.name}
                      className={`w-full aspect-square rounded-lg overflow-hidden border transition cursor-pointer block ${
                        active ? 'border-[var(--tess-accent)] ring-1 ring-[var(--tess-accent)]/40' : 'border-[var(--color-atelier-grafite)]/16 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img src={item.src} alt={item.name} className="w-full h-full object-cover" />
                    </button>
                    <button
                      type="button"
                      onClick={() => props.onGalleryRemove(item.id)}
                      aria-label={`Remover ${item.name}`}
                      className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[var(--color-atelier-grafite)] text-[var(--color-atelier-creme)] inline-flex items-center justify-center opacity-0 group-hover/gitem:opacity-100 transition cursor-pointer"
                    >
                      <X size={9} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <ToggleRow label="Preencher moldura (cover)" checked={props.fitMode === 'cover'} onToggle={props.onToggleFit} />
        </div>
      )}
    </>
  );
}
