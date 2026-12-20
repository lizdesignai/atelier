// src/components/home/story/StoryWidgetFrame.tsx
'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { GripVertical, X } from 'lucide-react';
import {
  STORY_WIDGET_CATALOG,
  type StoryCanvasStyle,
  type StoryRect,
  type StoryWidgetInstance,
} from '@/lib/home/storyBoardConfig';

interface StoryWidgetFrameProps {
  widget: StoryWidgetInstance;
  rect: StoryRect;
  canvasStyle: StoryCanvasStyle;
  isEditMode: boolean;
  isSelected: boolean;
  isManipulating: boolean;
  canRemove: boolean;
  onSelect: () => void;
  onStartMove: (e: React.PointerEvent) => void;
  onStartResize: (e: React.PointerEvent) => void;
  onRemove: () => void;
  children: React.ReactNode;
}

export function StoryWidgetFrame({
  widget,
  rect,
  canvasStyle,
  isEditMode,
  isSelected,
  isManipulating,
  canRemove,
  onSelect,
  onStartMove,
  onStartResize,
  onRemove,
  children,
}: StoryWidgetFrameProps) {
  const meta = STORY_WIDGET_CATALOG[widget.type];
  const isShowcase = widget.type === 'showcase';

  const surfaceClass = isShowcase
    ? 'rounded-2xl'
    : canvasStyle === 'glass'
      ? 'rounded-2xl p-4 sm:p-5 bg-[var(--panel-bg)]/55 backdrop-blur-md border border-[var(--panel-border)]'
      : canvasStyle === 'hairline'
        ? 'rounded-xl p-4 sm:p-5 border border-[var(--color-atelier-grafite)]/12'
        : 'px-2 py-2 sm:px-3';

  const editChromeClass = isEditMode
    ? `cursor-grab active:cursor-grabbing rounded-xl ${
        isSelected
          ? 'ring-1 ring-[var(--tess-accent)] bg-[var(--tess-accent)]/[0.03]'
          : 'ring-1 ring-dashed ring-[var(--color-atelier-grafite)]/22 hover:ring-[var(--tess-accent)]/55'
      } ${isManipulating ? 'opacity-45' : 'opacity-100'}`
    : '';

  const cssVars = {
    '--scol': String(rect.col),
    '--srow': String(rect.row),
    '--scspan': String(rect.colSpan),
    '--srspan': String(rect.rowSpan),
  } as React.CSSProperties;

  return (
    <motion.div
      layout
      transition={{ type: 'spring', stiffness: 300, damping: 32 }}
      style={cssVars}
      onClick={
        isEditMode
          ? (e) => {
              e.stopPropagation();
              onSelect();
            }
          : undefined
      }
      onPointerDown={
        isEditMode
          ? (e) => {
              const target = e.target as HTMLElement | null;
              if (target?.closest('button, input, textarea, select, label, [data-resize-handle]')) {
                return;
              }
              onSelect();
              onStartMove(e);
            }
          : undefined
      }
      className={`relative min-h-[100px] lg:min-h-0 min-w-0 flex flex-col overflow-hidden transition-[box-shadow,opacity] duration-200 lg:[grid-column:var(--scol)_/_span_var(--scspan)] lg:[grid-row:var(--srow)_/_span_var(--srspan)] ${surfaceClass} ${editChromeClass}`}
    >
      {isEditMode && (
        <>
          <div className="absolute top-1.5 left-1.5 right-1.5 z-40 flex items-center justify-between gap-1 pointer-events-none">
            <span className="pointer-events-auto inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--color-atelier-creme)]/95 border border-[var(--color-atelier-grafite)]/18 text-[9px] font-roboto font-medium text-[var(--color-atelier-grafite)]/85 shadow-sm">
              <GripVertical size={9} className="opacity-55" />
              <span>{meta.label}</span>
              <span className="opacity-45 tabular-nums">
                {widget.colSpan}×{widget.rowSpan}
              </span>
            </span>

            {canRemove && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove();
                }}
                title={`Remover ${meta.label}`}
                aria-label={`Remover ${meta.label}`}
                className="pointer-events-auto w-5 h-5 rounded-full inline-flex items-center justify-center bg-[var(--color-atelier-creme)]/95 border border-[var(--color-atelier-grafite)]/18 text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-veronna-bordo)] transition cursor-pointer shadow-sm"
              >
                <X size={10} />
              </button>
            )}
          </div>

          <button
            type="button"
            data-resize-handle="true"
            onPointerDown={(e) => {
              e.stopPropagation();
              onSelect();
              onStartResize(e);
            }}
            title="Arraste para redimensionar"
            aria-label={`Redimensionar ${meta.label}`}
            className="hidden lg:flex absolute bottom-1.5 right-1.5 z-40 w-5 h-5 items-end justify-end p-0.5 cursor-nwse-resize text-[var(--tess-accent)] opacity-75 hover:opacity-100 transition"
          >
            <span className="w-2.5 h-2.5 border-r-2 border-b-2 border-current rounded-br-[2px]" />
          </button>
        </>
      )}

      <div className={`flex-1 min-h-0 flex flex-col justify-center overflow-hidden ${isEditMode ? 'pt-6' : ''}`}>
        {children}
      </div>
    </motion.div>
  );
}
