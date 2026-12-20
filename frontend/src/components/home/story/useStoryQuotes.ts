// src/components/home/story/useStoryQuotes.ts
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  getCombinedQuotePool,
  getDailyQuote,
  getNextQuote,
  parseStoredCustomQuotes,
  sanitizeCustomQuote,
  type StoryQuote,
} from '@/lib/home/storyViewHelpers';

const CUSTOM_QUOTES_KEY = 'atelier_story_custom_quotes_v1';
const SELECTED_QUOTE_PREFIX = 'atelier_story_selected_quote_v1:';

export function useStoryQuotes(dateKey: string, nowMs: number) {
  const [customQuotes, setCustomQuotes] = useState<StoryQuote[]>([]);
  const [selectedQuoteId, setSelectedQuoteId] = useState<string | null>(null);
  const [isComposerOpen, setIsComposerOpen] = useState(false);

  const quotePool = useMemo(() => getCombinedQuotePool(customQuotes), [customQuotes]);
  const activeQuote = useMemo(() => {
    if (selectedQuoteId) {
      const found = quotePool.find((q) => q.id === selectedQuoteId);
      if (found) return found;
    }
    return getDailyQuote(new Date(nowMs));
  }, [selectedQuoteId, quotePool, nowMs]);

  useEffect(() => {
    try {
      setCustomQuotes(parseStoredCustomQuotes(window.localStorage.getItem(CUSTOM_QUOTES_KEY)));
      const savedId = window.localStorage.getItem(`${SELECTED_QUOTE_PREFIX}${dateKey}`);
      setSelectedQuoteId(savedId && savedId.trim() ? savedId.trim() : null);
    } catch {
      // ignora restrição de storage
    }
  }, [dateKey]);

  const selectQuoteId = useCallback(
    (id: string | null) => {
      setSelectedQuoteId(id);
      try {
        const key = `${SELECTED_QUOTE_PREFIX}${dateKey}`;
        if (id) window.localStorage.setItem(key, id);
        else window.localStorage.removeItem(key);
      } catch {
        // ignora erro de storage
      }
    },
    [dateKey],
  );

  const saveCustomQuotes = useCallback((next: StoryQuote[]) => {
    setCustomQuotes(next);
    try {
      window.localStorage.setItem(CUSTOM_QUOTES_KEY, JSON.stringify(next));
    } catch {
      // ignora erro de storage
    }
  }, []);

  const cycleQuote = useCallback(() => {
    const next = getNextQuote(activeQuote.id, quotePool);
    selectQuoteId(next.id);
  }, [activeQuote.id, quotePool, selectQuoteId]);

  const addCustomQuote = useCallback(
    (text: string, author: string) => {
      const created = sanitizeCustomQuote({ text, author });
      if (!created) return;
      saveCustomQuotes([created, ...customQuotes].slice(0, 30));
      selectQuoteId(created.id);
      setIsComposerOpen(false);
    },
    [customQuotes, saveCustomQuotes, selectQuoteId],
  );

  const deleteCustomQuote = useCallback(
    (id: string) => {
      saveCustomQuotes(customQuotes.filter((q) => q.id !== id));
      if (selectedQuoteId === id) selectQuoteId(null);
    },
    [customQuotes, selectedQuoteId, saveCustomQuotes, selectQuoteId],
  );

  return {
    customQuotes,
    activeQuote,
    isComposerOpen,
    setIsComposerOpen,
    selectQuoteId,
    cycleQuote,
    addCustomQuote,
    deleteCustomQuote,
  };
}
