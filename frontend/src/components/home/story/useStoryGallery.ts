// src/components/home/story/useStoryGallery.ts
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  addGalleryItem,
  clearActiveGalleryItem,
  createEmptyGalleryState,
  parseStoredGallery,
  removeGalleryItem,
  sanitizeGalleryImageUrl,
  selectGalleryItem,
  type StoryGalleryItem,
  type StoryGalleryState,
} from '@/lib/home/storyGalleryHelpers';

const STORAGE_PREFIX = 'atelier_story_gallery_v1:';
const MAX_EDGE_PX = 1440;
const ENCODE_QUALITY = 0.86;

async function compressImageFileToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione um arquivo de imagem válido (JPG, PNG ou WebP).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Não foi possível ler essa imagem.'));
      el.src = objectUrl;
    });

    const natW = img.naturalWidth || img.width;
    const natH = img.naturalHeight || img.height;
    if (!natW || !natH) {
      throw new Error('Dimensões de imagem inválidas.');
    }

    const scale = Math.min(1, MAX_EDGE_PX / Math.max(natW, natH));
    const width = Math.max(1, Math.round(natW * scale));
    const height = Math.max(1, Math.round(natH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Falha ao processar a imagem no navegador.');
    ctx.drawImage(img, 0, 0, width, height);

    const webp = canvas.toDataURL('image/webp', ENCODE_QUALITY);
    if (webp.startsWith('data:image/webp')) return webp;
    return canvas.toDataURL('image/jpeg', ENCODE_QUALITY);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function persistWithEviction(storageKey: string, state: StoryGalleryState): StoryGalleryState {
  let candidate = state;
  while (candidate.items.length > 0) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(candidate));
      return candidate;
    } catch {
      const trimmed = candidate.items.slice(0, candidate.items.length - 1);
      candidate = {
        items: trimmed,
        activeId: trimmed.some((i) => i.id === candidate.activeId)
          ? candidate.activeId
          : trimmed[0]?.id ?? null,
      };
    }
  }
  try {
    window.localStorage.removeItem(storageKey);
  } catch {
    // ignora
  }
  return candidate;
}

export function useStoryGallery(viewerId: string) {
  const storageKey = `${STORAGE_PREFIX}${viewerId?.trim() || 'default'}`;
  const [state, setState] = useState<StoryGalleryState>(() => createEmptyGalleryState());
  const [fitMode, setFitMode] = useState<'cover' | 'contain'>('cover');
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      setState(parseStoredGallery(window.localStorage.getItem(storageKey)));
    } catch {
      setState(createEmptyGalleryState());
    }
  }, [storageKey]);

  const commit = useCallback(
    (updater: (prev: StoryGalleryState) => StoryGalleryState) => {
      setState((prev) => persistWithEviction(storageKey, updater(prev)));
    },
    [storageKey],
  );

  const addImageFromFile = useCallback(
    async (file: File) => {
      setError(null);
      setIsUploading(true);
      try {
        const dataUrl = await compressImageFileToDataUrl(file);
        const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 48) || 'Imagem';
        commit((prev) => addGalleryItem(prev, dataUrl, cleanName));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao carregar imagem.');
      } finally {
        setIsUploading(false);
      }
    },
    [commit],
  );

  const addImageFromUrl = useCallback(
    (rawUrl: string): boolean => {
      setError(null);
      const safe = sanitizeGalleryImageUrl(rawUrl);
      if (!safe) {
        setError('Informe um link válido (https:// ou http://) de imagem.');
        return false;
      }
      commit((prev) => addGalleryItem(prev, safe));
      return true;
    },
    [commit],
  );

  const selectImage = useCallback((id: string) => commit((prev) => selectGalleryItem(prev, id)), [commit]);
  const removeImage = useCallback((id: string) => commit((prev) => removeGalleryItem(prev, id)), [commit]);
  const clearActiveImage = useCallback(() => commit((prev) => clearActiveGalleryItem(prev)), [commit]);
  const toggleFit = useCallback(() => setFitMode((prev) => (prev === 'cover' ? 'contain' : 'cover')), []);
  const clearError = useCallback(() => setError(null), []);

  const activeItem: StoryGalleryItem | null = useMemo(
    () => state.items.find((i) => i.id === state.activeId) ?? null,
    [state.activeId, state.items],
  );

  return {
    items: state.items,
    activeItem,
    fitMode,
    error,
    isUploading,
    addImageFromFile,
    addImageFromUrl,
    selectImage,
    removeImage,
    clearActiveImage,
    toggleFit,
    clearError,
  };
}
