// src/components/agenda/journey/ui.tsx
'use client';

import React from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';

/** Cabeçalho de pergunta: Awesome (caixa alta) + detalhe em Analog Flow bordô via <em>. */
export function Question({ eyebrow, title, hint }: { eyebrow?: string; title: React.ReactNode; hint?: string }) {
  return (
    <header className="mb-9 sm:mb-12">
      {eyebrow && (
        <p className="font-elegant text-[11px] tracking-[0.32em] text-[var(--color-atelier-grafite)]/50 mb-4">{eyebrow}</p>
      )}
      <h1 className="font-elegant text-[2rem] sm:text-5xl leading-[1.08] text-[var(--color-atelier-grafite)]">{title}</h1>
      {hint && (
        <p className="font-roboto text-lg sm:text-xl text-[var(--color-atelier-grafite)]/65 mt-4 max-w-xl leading-snug">{hint}</p>
      )}
    </header>
  );
}

/** Opção em linha com filete: sem caixa, sem sombra. */
export function Choice({
  index, title, hint, onClick, active, disabled,
}: { index?: number; title: string; hint?: string; onClick: () => void; active?: boolean; disabled?: boolean }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="group w-full flex items-baseline gap-5 py-5 border-t border-[var(--color-atelier-grafite)]/15 last:border-b text-left cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
    >
      {index !== undefined && (
        <span className="font-roboto text-base tabular-nums text-[var(--color-atelier-grafite)]/40 w-6 shrink-0">
          {String(index).padStart(2, '0')}
        </span>
      )}
      <span className="flex-1 min-w-0 transition-transform duration-300 group-hover:translate-x-1.5">
        <span className={`block font-elegant text-2xl sm:text-3xl leading-tight ${active ? 'text-[var(--color-veronna-bordo)]' : 'text-[var(--color-atelier-grafite)]'}`}>
          {title}
        </span>
        {hint && <span className="block font-roboto text-base text-[var(--color-atelier-grafite)]/60 mt-1">{hint}</span>}
      </span>
      <ArrowRight size={18} className="shrink-0 opacity-0 -translate-x-2 transition group-hover:opacity-70 group-hover:translate-x-0 text-[var(--color-veronna-bordo)]" />
    </button>
  );
}

export function LineInput({
  value, onChange, placeholder, onEnter, multiline, inputMode, autoFocus = true,
}: {
  value: string; onChange: (v: string) => void; placeholder: string; onEnter?: () => void;
  multiline?: boolean; inputMode?: 'tel' | 'text'; autoFocus?: boolean;
}) {
  const cls =
    'w-full bg-transparent border-0 border-b border-[var(--color-atelier-grafite)]/25 focus:border-[var(--color-veronna-bordo)] focus:outline-none focus:ring-0 py-3 font-roboto text-2xl sm:text-3xl text-[var(--color-atelier-grafite)] placeholder:text-[var(--color-atelier-grafite)]/30 transition-colors rounded-none resize-none';
  return multiline ? (
    <textarea autoFocus={autoFocus} rows={3} value={value} placeholder={placeholder} className={cls} onChange={e => onChange(e.target.value)} />
  ) : (
    <input
      autoFocus={autoFocus}
      inputMode={inputMode}
      value={value}
      placeholder={placeholder}
      className={cls}
      onChange={e => onChange(e.target.value)}
      onKeyDown={e => { if (e.key === 'Enter' && onEnter) onEnter(); }}
    />
  );
}

export function Continue({
  onClick, disabled, busy, children,
}: { onClick: () => void; disabled?: boolean; busy?: boolean; children: React.ReactNode }) {
  return (
    <div className="mt-10 flex items-center gap-5">
      <button
        type="button"
        onClick={onClick}
        disabled={disabled || busy}
        className="h-12 px-8 bg-[var(--color-atelier-grafite)] text-[var(--color-atelier-off-white,#f4efe9)] font-elegant text-sm tracking-[0.22em] flex items-center gap-3 disabled:opacity-30 hover:bg-[var(--color-veronna-bordo)] transition-colors cursor-pointer"
      >
        {busy ? <Loader2 size={15} className="animate-spin" /> : null}
        <span>{children}</span>
        {!busy && <ArrowRight size={15} />}
      </button>
      <span className="hidden sm:inline font-roboto text-sm text-[var(--color-atelier-grafite)]/45">ou pressione Enter</span>
    </div>
  );
}

