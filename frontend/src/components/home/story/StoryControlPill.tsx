// src/components/home/story/StoryControlPill.tsx
'use client';

import React from 'react';
import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  ImagePlus,
  Maximize,
  Maximize2,
  Minimize,
  Minimize2,
  Plus,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react';
import type { ThemeMode } from '@/contexts/GlobalStore';

interface StoryControlPillProps {
  visible: boolean;
  theme: ThemeMode;
  onSelectTheme: (next: ThemeMode) => void;
  onExit: () => void;
  isEditMode: boolean;
  onToggleEditMode: () => void;
  onCycleQuote: () => void;
  isComposerOpen: boolean;
  onToggleComposer: () => void;
  hasGalleryImage: boolean;
  showGallery: boolean;
  onToggleGallery: () => void;
  onTriggerGalleryUpload: () => void;
  fitMode: 'cover' | 'contain';
  onToggleFit: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}

const THEME_SWATCHES: ReadonlyArray<{ id: ThemeMode; label: string; bg: string; ring: string }> = [
  { id: 'light', label: 'Tema Claro (Pedra)', bg: '#E8E3DD', ring: 'border-[#142C48]/35' },
  { id: 'dark', label: 'Tema Escuro (Midnight)', bg: '#0D1D30', ring: 'border-[#B9D1E3]/45' },
  { id: 'veronna', label: 'Tema Veronna (Bordô)', bg: '#640606', ring: 'border-[#E8E3DD]/45' },
];

export function StoryControlPill({
  visible,
  theme,
  onSelectTheme,
  onExit,
  isEditMode,
  onToggleEditMode,
  onCycleQuote,
  isComposerOpen,
  onToggleComposer,
  hasGalleryImage,
  showGallery,
  onToggleGallery,
  onTriggerGalleryUpload,
  fitMode,
  onToggleFit,
  isFullscreen,
  onToggleFullscreen,
  onMouseEnter,
  onMouseLeave,
}: StoryControlPillProps) {
  const iconBtnClass =
    'w-7 h-7 rounded-full inline-flex items-center justify-center text-[var(--color-atelier-grafite)]/75 hover:text-[var(--color-atelier-grafite)] hover:bg-[var(--color-atelier-grafite)]/[0.08] transition cursor-pointer';
  const labeledBtnClass =
    'inline-flex items-center gap-1.5 px-2.5 h-7 rounded-full text-[11px] font-medium text-[var(--color-atelier-grafite)]/85 hover:bg-[var(--color-atelier-grafite)]/[0.08] transition cursor-pointer whitespace-nowrap';

  return (
    <div
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      aria-label="Controles do Modo Story"
      className={`inline-flex items-center flex-wrap gap-1 px-2 py-1 rounded-full bg-[var(--panel-bg)] backdrop-blur-2xl border border-[var(--panel-border)] shadow-[0_10px_28px_-12px_rgba(13,29,48,0.22)] transition-opacity duration-500 ${
        visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      <button
        type="button"
        onClick={onExit}
        title="Voltar à Home operacional (Esc)"
        className={labeledBtnClass}
      >
        <ArrowLeft size={12} />
        <span>Voltar</span>
      </button>

      <span className="w-px h-4 bg-[var(--color-atelier-grafite)]/15 mx-0.5" aria-hidden="true" />

      <button
        type="button"
        onClick={onToggleEditMode}
        title={isEditMode ? 'Concluir personalização (E)' : 'Personalizar widgets e layout (E)'}
        aria-pressed={isEditMode}
        className={`inline-flex items-center gap-1.5 px-3 h-7 rounded-full text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
          isEditMode
            ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] hover:bg-[var(--tess-accent-hover)]'
            : 'text-[var(--color-atelier-grafite)]/90 hover:bg-[var(--color-atelier-grafite)]/[0.08]'
        }`}
      >
        {isEditMode ? <Check size={12} /> : <SlidersHorizontal size={12} />}
        <span>{isEditMode ? 'Concluir' : 'Personalizar'}</span>
      </button>

      <span className="w-px h-4 bg-[var(--color-atelier-grafite)]/15 mx-0.5" aria-hidden="true" />

      <div className="inline-flex items-center gap-1 px-1" role="group" aria-label="Alternar tema">
        {THEME_SWATCHES.map((swatch) => {
          const active = theme === swatch.id;
          return (
            <button
              key={swatch.id}
              type="button"
              onClick={() => onSelectTheme(swatch.id)}
              title={swatch.label}
              aria-label={swatch.label}
              aria-pressed={active}
              style={{ backgroundColor: swatch.bg }}
              className={`w-4 h-4 rounded-full border transition cursor-pointer ${swatch.ring} ${
                active
                  ? 'ring-2 ring-[var(--tess-accent)] ring-offset-1 ring-offset-transparent scale-110'
                  : 'opacity-75 hover:opacity-100'
              }`}
            />
          );
        })}
      </div>

      <span className="w-px h-4 bg-[var(--color-atelier-grafite)]/15 mx-0.5" aria-hidden="true" />

      <button
        type="button"
        onClick={onCycleQuote}
        title="Próxima frase"
        aria-label="Próxima frase"
        className={iconBtnClass}
      >
        <RefreshCw size={12} />
      </button>

      <button
        type="button"
        onClick={onToggleComposer}
        title="Adicionar ou escolher frase própria"
        aria-pressed={isComposerOpen}
        className={`${labeledBtnClass} ${
          isComposerOpen
            ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] hover:bg-[var(--tess-accent-hover)]'
            : ''
        }`}
      >
        <Plus size={12} />
        <span>Frase</span>
      </button>

      <span className="w-px h-4 bg-[var(--color-atelier-grafite)]/15 mx-0.5" aria-hidden="true" />

      {showGallery && (
        <button
          type="button"
          onClick={onTriggerGalleryUpload}
          title="Escolher imagem para Galeria"
          aria-label="Escolher imagem para Galeria"
          className={iconBtnClass}
        >
          <ImagePlus size={12} />
        </button>
      )}

      {showGallery && hasGalleryImage && (
        <button
          type="button"
          onClick={onToggleFit}
          title={fitMode === 'cover' ? 'Mostrar imagem inteira' : 'Preencher moldura'}
          aria-label={fitMode === 'cover' ? 'Mostrar imagem inteira' : 'Preencher moldura'}
          className={iconBtnClass}
        >
          {fitMode === 'cover' ? <Minimize size={12} /> : <Maximize size={12} />}
        </button>
      )}

      <button
        type="button"
        onClick={onToggleGallery}
        title={showGallery ? 'Ocultar Galeria (G)' : 'Mostrar Galeria (G)'}
        aria-pressed={!showGallery}
        className={labeledBtnClass}
      >
        {showGallery ? <EyeOff size={12} /> : <Eye size={12} />}
        <span>{showGallery ? 'Ocultar Galeria' : 'Mostrar Galeria'}</span>
      </button>

      <span className="w-px h-4 bg-[var(--color-atelier-grafite)]/15 mx-0.5" aria-hidden="true" />

      <button
        type="button"
        onClick={onToggleFullscreen}
        title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia do navegador'}
        aria-label={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia do navegador'}
        className={iconBtnClass}
      >
        {isFullscreen ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
      </button>
    </div>
  );
}
