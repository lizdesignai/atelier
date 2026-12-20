// src/components/layout/ThemeModeSwitcher.tsx
'use client';

import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { type ThemeMode, useGlobalStore } from '@/contexts/GlobalStore';
import VeronnaSymbol from '../brand/VeronnaSymbol';

interface ThemeModeSwitcherProps {
  variant?: 'compact' | 'segmented';
}

const THEME_OPTIONS: ReadonlyArray<{
  id: ThemeMode;
  label: string;
  title: string;
  renderIcon: (size: number) => React.ReactNode;
}> = [
  {
    id: 'light',
    label: 'Claro',
    title: 'Tema Claro (Pedra)',
    renderIcon: (size) => <Sun size={size} strokeWidth={1.9} />,
  },
  {
    id: 'dark',
    label: 'Escuro',
    title: 'Tema Escuro (Midnight)',
    renderIcon: (size) => <Moon size={size} strokeWidth={1.9} />,
  },
  {
    id: 'veronna',
    label: 'Veronna',
    title: 'Tema Veronna (Bordô & Navy)',
    renderIcon: (size) => <VeronnaSymbol size={size} fillColor="currentColor" />,
  },
];

export function ThemeModeSwitcher({ variant = 'compact' }: ThemeModeSwitcherProps) {
  const { theme, setTheme } = useGlobalStore();

  if (variant === 'segmented') {
    return (
      <div
        role="radiogroup"
        aria-label="Alternar tema do Atelier"
        className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--color-atelier-grafite)]/[0.06] border border-[var(--panel-border)]"
      >
        {THEME_OPTIONS.map((opt) => {
          const active = theme === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={active}
              title={opt.title}
              onClick={() => setTheme(opt.id)}
              className={`inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[10.5px] font-semibold transition cursor-pointer ${
                active
                  ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] shadow-xs'
                  : 'text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)] hover:bg-[var(--color-atelier-grafite)]/[0.06]'
              }`}
            >
              {opt.renderIcon(12)}
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label="Alternar tema do Atelier"
      className="inline-flex items-center gap-0.5 p-0.5 rounded-full bg-[var(--color-atelier-grafite)]/[0.05]"
    >
      {THEME_OPTIONS.map((opt) => {
        const active = theme === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={opt.title}
            title={opt.title}
            onClick={() => setTheme(opt.id)}
            className={`w-7 h-7 rounded-full inline-flex items-center justify-center transition cursor-pointer ${
              active
                ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] shadow-xs'
                : 'text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-atelier-grafite)] hover:bg-[var(--color-atelier-grafite)]/[0.08]'
            }`}
          >
            {opt.renderIcon(13)}
          </button>
        );
      })}
    </div>
  );
}
