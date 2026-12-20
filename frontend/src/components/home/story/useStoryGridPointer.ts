// src/components/home/story/useStoryGridPointer.ts
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  GRID_COLS,
  GRID_ROWS,
  STORY_WIDGET_CATALOG,
  type StoryRect,
  type StoryWidgetInstance,
} from '@/lib/home/storyBoardConfig';
import { clampWidgetRect } from '@/lib/home/storyBoardLayout';

export interface ActiveGridGesture {
  mode: 'move' | 'resize';
  widgetId: string;
  ghost: StoryRect;
}

interface GestureState {
  mode: 'move' | 'resize';
  widget: StoryWidgetInstance;
  startX: number;
  startY: number;
  cellW: number;
  cellH: number;
  currentGhost: StoryRect;
}

export function useStoryGridPointer(
  gridRef: React.RefObject<HTMLDivElement | null>,
  isEditMode: boolean,
  onCommitMove: (id: string, col: number, row: number) => void,
  onCommitResize: (id: string, colSpan: number, rowSpan: number) => void,
) {
  const [gesture, setGesture] = useState<ActiveGridGesture | null>(null);
  const stateRef = useRef<GestureState | null>(null);

  const beginGesture = useCallback(
    (mode: 'move' | 'resize', widget: StoryWidgetInstance, e: React.PointerEvent) => {
      if (!isEditMode || !gridRef.current) return;
      const rect = gridRef.current.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const cellW = rect.width / GRID_COLS;
      const cellH = rect.height / GRID_ROWS;
      const initialGhost: StoryRect = {
        col: widget.col,
        row: widget.row,
        colSpan: widget.colSpan,
        rowSpan: widget.rowSpan,
      };
      stateRef.current = {
        mode,
        widget,
        startX: e.clientX,
        startY: e.clientY,
        cellW,
        cellH,
        currentGhost: initialGhost,
      };
      setGesture({ mode, widgetId: widget.id, ghost: initialGhost });
    },
    [gridRef, isEditMode],
  );

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const s = stateRef.current;
      if (!s) return;
      const dx = Math.round((e.clientX - s.startX) / s.cellW);
      const dy = Math.round((e.clientY - s.startY) / s.cellH);
      const meta = STORY_WIDGET_CATALOG[s.widget.type];

      const nextGhost =
        s.mode === 'move'
          ? clampWidgetRect(
              {
                col: s.widget.col + dx,
                row: s.widget.row + dy,
                colSpan: s.widget.colSpan,
                rowSpan: s.widget.rowSpan,
              },
              meta.minColSpan,
              meta.minRowSpan,
            )
          : clampWidgetRect(
              {
                col: s.widget.col,
                row: s.widget.row,
                colSpan: s.widget.colSpan + dx,
                rowSpan: s.widget.rowSpan + dy,
              },
              meta.minColSpan,
              meta.minRowSpan,
            );

      const prev = s.currentGhost;
      if (
        prev.col !== nextGhost.col ||
        prev.row !== nextGhost.row ||
        prev.colSpan !== nextGhost.colSpan ||
        prev.rowSpan !== nextGhost.rowSpan
      ) {
        s.currentGhost = nextGhost;
        setGesture({ mode: s.mode, widgetId: s.widget.id, ghost: nextGhost });
      }
    };

    const onUp = () => {
      const s = stateRef.current;
      if (!s) return;
      stateRef.current = null;
      const g = s.currentGhost;
      setGesture(null);
      if (s.mode === 'move' && (g.col !== s.widget.col || g.row !== s.widget.row)) {
        onCommitMove(s.widget.id, g.col, g.row);
      } else if (
        s.mode === 'resize' &&
        (g.colSpan !== s.widget.colSpan || g.rowSpan !== s.widget.rowSpan)
      ) {
        onCommitResize(s.widget.id, g.colSpan, g.rowSpan);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [onCommitMove, onCommitResize]);

  return { gesture, beginGesture };
}
