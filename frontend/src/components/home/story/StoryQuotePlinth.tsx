// src/components/home/story/StoryQuotePlinth.tsx
'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import type { StoryWidgetAlign, StoryWidgetScale } from '@/lib/home/storyBoardConfig';
import type { StoryQuote } from '@/lib/home/storyViewHelpers';

interface StoryQuotePlinthProps {
  variant?: string;
  align?: StoryWidgetAlign;
  scale?: StoryWidgetScale;
  showQuoteMark?: boolean;
  showAuthor?: boolean;
  quote: StoryQuote;
  customQuotes: StoryQuote[];
  isComposerOpen: boolean;
  onOpenComposer: () => void;
  onCloseComposer: () => void;
  onAddCustomQuote: (text: string, author: string) => void;
  onSelectQuote: (quote: StoryQuote) => void;
  onDeleteCustomQuote: (id: string) => void;
}

export function StoryQuotePlinth({
  variant = 'plinth',
  align = 'left',
  scale = 'md',
  showQuoteMark = true,
  showAuthor = true,
  quote,
  customQuotes,
  isComposerOpen,
  onOpenComposer,
  onCloseComposer,
  onAddCustomQuote,
  onSelectQuote,
  onDeleteCustomQuote,
}: StoryQuotePlinthProps) {
  const [textDraft, setTextDraft] = useState('');
  const [authorDraft, setAuthorDraft] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (isComposerOpen) {
      setTextDraft('');
      setAuthorDraft('');
      window.setTimeout(() => textareaRef.current?.focus(), 20);
    }
  }, [isComposerOpen]);

  const alignCol =
    align === 'center'
      ? 'items-center text-center'
      : align === 'right'
        ? 'items-end text-right'
        : 'items-start text-left';

  const alignRow =
    align === 'center'
      ? 'justify-center'
      : align === 'right'
        ? 'justify-end'
        : 'justify-start';

  const textSizeClass =
    scale === 'lg'
      ? 'text-[clamp(1.65rem,2.9vw,2.55rem)] max-w-3xl'
      : scale === 'sm'
        ? 'text-[clamp(1.1rem,1.65vw,1.45rem)] max-w-lg'
        : 'text-[clamp(1.35rem,2.15vw,1.95rem)] max-w-2xl';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textDraft.trim()) return;
    onAddCustomQuote(textDraft, authorDraft);
  };

  if (isComposerOpen) {
    return (
      <div className="w-full max-w-xl border-l border-[var(--tess-accent)] pl-5 sm:pl-6 py-1 flex flex-col gap-3">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <textarea
            ref={textareaRef}
            rows={2}
            value={textDraft}
            maxLength={160}
            aria-label="Nova frase do Atelier"
            onChange={(e) => setTextDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                onCloseComposer();
              } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                if (textDraft.trim()) onAddCustomQuote(textDraft, authorDraft);
              }
            }}
            placeholder="Escreva uma frase própria para o Atelier..."
            className="w-full bg-transparent border-0 border-b border-[var(--color-atelier-grafite)]/25 focus:border-[var(--tess-accent)] focus:outline-none pb-2 resize-none font-awesome text-xl leading-snug text-[var(--color-atelier-grafite)] placeholder:text-[var(--color-atelier-grafite)]/35"
          />

          <input
            type="text"
            value={authorDraft}
            maxLength={48}
            aria-label="Autoria da frase"
            onChange={(e) => setAuthorDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                onCloseComposer();
              }
            }}
            placeholder="Autoria opcional (ex: Studio Veronna, Liziane...)"
            className="w-full bg-transparent border-0 border-b border-[var(--color-atelier-grafite)]/15 focus:border-[var(--tess-accent)] focus:outline-none py-1.5 font-roboto text-[11px] uppercase tracking-[0.18em] text-[var(--color-atelier-grafite)]/85 placeholder:text-[var(--color-atelier-grafite)]/35"
          />

          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={!textDraft.trim()}
              className="px-4 py-1.5 rounded-full text-[11px] font-roboto font-semibold tracking-[0.08em] bg-[var(--tess-accent)] text-[var(--tess-on-accent)] hover:bg-[var(--tess-accent-hover)] disabled:opacity-40 transition cursor-pointer"
            >
              Adicionar frase
            </button>
            <button
              type="button"
              onClick={onCloseComposer}
              className="text-[11px] font-roboto tracking-[0.08em] text-[var(--color-atelier-grafite)]/60 hover:text-[var(--color-atelier-grafite)] transition cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        </form>

        {customQuotes.length > 0 && (
          <div className="pt-2 border-t border-[var(--color-atelier-grafite)]/12 flex flex-col gap-1.5">
            <span className="text-[9.5px] font-roboto uppercase tracking-[0.24em] text-[var(--color-atelier-grafite)]/50">
              Frases do Atelier
            </span>
            <div className="flex flex-col gap-1 max-h-28 overflow-y-auto custom-scrollbar pr-1">
              {customQuotes.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-2 py-1 px-2 rounded-lg transition ${
                    item.id === quote.id
                      ? 'bg-[var(--color-atelier-grafite)]/[0.08]'
                      : 'hover:bg-[var(--color-atelier-grafite)]/[0.04]'
                  }`}
                >
                  <button type="button" onClick={() => onSelectQuote(item)} className="min-w-0 flex-1 text-left cursor-pointer">
                    <p className="font-awesome text-[14px] leading-tight text-[var(--color-atelier-grafite)] truncate">
                      {item.text}
                    </p>
                    {item.author && (
                      <p className="text-[9.5px] font-roboto uppercase tracking-[0.18em] text-[var(--color-atelier-grafite)]/50 truncate">
                        {item.author}
                      </p>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteCustomQuote(item.id)}
                    aria-label="Remover frase personalizada"
                    className="w-5 h-5 rounded-full inline-flex items-center justify-center text-[var(--color-atelier-grafite)]/40 hover:text-[var(--color-veronna-bordo)] transition cursor-pointer shrink-0"
                  >
                    <X size={11} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  const authorNode = showAuthor && quote.author ? (
    <footer className={`mt-4 flex items-center gap-3 ${alignRow}`}>
      <span className="w-7 h-px bg-[var(--color-atelier-grafite)]/30" aria-hidden="true" />
      <cite className="not-italic text-[10px] font-roboto font-medium uppercase tracking-[0.3em] text-[var(--color-atelier-grafite)]/60">
        {quote.author}
      </cite>
    </footer>
  ) : null;

  if (variant === 'centered_poster') {
    return (
      <div className="h-full w-full flex flex-col items-center justify-center text-center px-2">
        <span className="w-10 h-px bg-[var(--color-atelier-grafite)]/25 mb-5" aria-hidden="true" />
        <AnimatePresence mode="wait">
          <motion.blockquote
            key={quote.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            onClick={onOpenComposer}
            title="Clique para adicionar ou escolher uma frase própria"
            className="cursor-pointer group flex flex-col items-center"
          >
            <p className={`font-awesome leading-[1.18] tracking-[-0.015em] text-[var(--color-atelier-grafite)]/92 group-hover:text-[var(--color-atelier-grafite)] transition-colors ${textSizeClass}`}>
              {quote.text}
            </p>
            {authorNode}
          </motion.blockquote>
        </AnimatePresence>
        <span className="w-10 h-px bg-[var(--color-atelier-grafite)]/25 mt-5" aria-hidden="true" />
      </div>
    );
  }

  if (variant === 'minimal_note') {
    return (
      <div className={`h-full w-full flex flex-col justify-center ${alignCol}`}>
        <span className="w-7 h-[1.5px] bg-[var(--tess-accent)] mb-3.5" aria-hidden="true" />
        <AnimatePresence mode="wait">
          <motion.blockquote
            key={quote.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -5 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            onClick={onOpenComposer}
            title="Clique para adicionar ou escolher uma frase própria"
            className="cursor-pointer group"
          >
            <p className={`font-awesome italic leading-[1.24] text-[var(--color-atelier-grafite)]/90 group-hover:text-[var(--color-atelier-grafite)] transition-colors ${textSizeClass}`}>
              {quote.text}
            </p>
            {authorNode}
          </motion.blockquote>
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className={`relative h-full w-full flex flex-col justify-center ${align === 'right' ? 'pr-5 sm:pr-7 border-r border-[var(--color-atelier-grafite)]/18' : align === 'center' ? 'px-4' : 'pl-5 sm:pl-7 border-l border-[var(--color-atelier-grafite)]/18'} ${alignCol}`}>
      {showQuoteMark && align === 'left' && (
        <span
          aria-hidden="true"
          className="font-analog text-[4.25rem] sm:text-[5.25rem] leading-none text-[var(--color-atelier-grafite)]/[0.11] select-none pointer-events-none absolute -top-2 -left-1.5"
        >
          “
        </span>
      )}

      <AnimatePresence mode="wait">
        <motion.blockquote
          key={quote.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          onClick={onOpenComposer}
          title="Clique para adicionar ou escolher uma frase própria"
          className="cursor-pointer group focus:outline-none"
        >
          <p className={`font-awesome leading-[1.2] tracking-[-0.015em] text-[var(--color-atelier-grafite)]/92 group-hover:text-[var(--color-atelier-grafite)] transition-colors ${textSizeClass}`}>
            {quote.text}
          </p>
          {authorNode}
        </motion.blockquote>
      </AnimatePresence>
    </div>
  );
}
