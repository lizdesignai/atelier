// src/components/home/story/useStoryBoard.ts
'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  applyBoardPreset,
  createDefaultBoardConfig,
  parseStoredBoardConfig,
  placeWidgetInBoard,
  resizeWidgetInBoard,
  toggleWidgetInBoard,
  updateWidgetInBoard,
  updateWidgetOptionInBoard,
  type StoryBackgroundId,
  type StoryBoardConfig,
  type StoryCanvasStyle,
  type StoryPageFrame,
  type StoryPaperTone,
  type StoryWidgetInstance,
  type StoryWidgetOptions,
  type StoryWidgetType,
} from '@/lib/home/storyBoardConfig';

const STORAGE_PREFIX = 'atelier_story_board_v3:';

export function useStoryBoard(viewerId: string) {
  const storageKey = `${STORAGE_PREFIX}${viewerId?.trim() || 'default'}`;
  const [config, setConfig] = useState<StoryBoardConfig>(() => createDefaultBoardConfig());

  useEffect(() => {
    try {
      setConfig(parseStoredBoardConfig(window.localStorage.getItem(storageKey)));
    } catch {
      setConfig(createDefaultBoardConfig());
    }
  }, [storageKey]);

  const update = useCallback(
    (updater: (prev: StoryBoardConfig) => StoryBoardConfig) => {
      setConfig((prev) => {
        const next = updater(prev);
        try {
          window.localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          // ignora restrição de storage
        }
        return next;
      });
    },
    [storageKey],
  );

  const setPaperTone = useCallback(
    (paperTone: StoryPaperTone) => update((prev) => ({ ...prev, paperTone })),
    [update],
  );

  const setBackgroundStyle = useCallback(
    (backgroundStyle: StoryBackgroundId) => update((prev) => ({ ...prev, backgroundStyle })),
    [update],
  );

  const setPageFrame = useCallback(
    (pageFrame: StoryPageFrame) => update((prev) => ({ ...prev, pageFrame })),
    [update],
  );

  const setCanvasStyle = useCallback(
    (canvasStyle: StoryCanvasStyle) => update((prev) => ({ ...prev, canvasStyle })),
    [update],
  );

  const applyPreset = useCallback(
    (presetId: string) => update((prev) => applyBoardPreset(prev, presetId)),
    [update],
  );

  const toggleWidget = useCallback(
    (type: StoryWidgetType) => update((prev) => toggleWidgetInBoard(prev, type)),
    [update],
  );

  const placeWidget = useCallback(
    (id: string, col: number, row: number) =>
      update((prev) => placeWidgetInBoard(prev, id, col, row)),
    [update],
  );

  const resizeWidget = useCallback(
    (id: string, colSpan: number, rowSpan: number) =>
      update((prev) => resizeWidgetInBoard(prev, id, colSpan, rowSpan)),
    [update],
  );

  const updateWidget = useCallback(
    (id: string, patch: Partial<Pick<StoryWidgetInstance, 'variant' | 'align' | 'scale'>>) =>
      update((prev) => updateWidgetInBoard(prev, id, patch)),
    [update],
  );

  const updateWidgetOption = useCallback(
    (id: string, key: keyof StoryWidgetOptions, value: boolean) =>
      update((prev) => updateWidgetOptionInBoard(prev, id, key, value)),
    [update],
  );

  const setMoodText = useCallback(
    (moodText: string) =>
      update((prev) => ({ ...prev, moodText: moodText.trim().slice(0, 48) || prev.moodText })),
    [update],
  );

  const resetBoard = useCallback(() => update(() => createDefaultBoardConfig()), [update]);

  return {
    config,
    setPaperTone,
    setBackgroundStyle,
    setPageFrame,
    setCanvasStyle,
    applyPreset,
    toggleWidget,
    placeWidget,
    resizeWidget,
    updateWidget,
    updateWidgetOption,
    setMoodText,
    resetBoard,
  };
}
