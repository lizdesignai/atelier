// src/components/home/HomeMasthead.tsx
'use client';

import React from 'react';
import Link from 'next/link';
import {
  Activity,
  Camera,
  CheckSquare,
  FileText,
  FolderKanban,
  Heart,
  Layers,
  MessageCircle,
  Plus,
} from 'lucide-react';
import type { HomeQuickCounts } from '@/lib/home/types';

const WEEKDAYS_PT = [
  'Domingo',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
] as const;

interface HomeMastheadProps {
  viewerName: string;
  isManager: boolean;
  counts: HomeQuickCounts;
  onOpenSlideEditor: () => void;
  onOpenStoryView: () => void;
}

export function HomeMasthead({
  viewerName,
  isManager,
  counts,
  onOpenSlideEditor,
  onOpenStoryView,
}: HomeMastheadProps) {
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const firstName = viewerName.trim().split(/\s+/)[0] || 'Atelier';
  const weekdayName = WEEKDAYS_PT[now.getDay()];

  const quickActions: Array<{
    label: string;
    href: string;
    icon: React.ReactNode;
    badge?: number;
    pulse?: boolean;
    tone?: 'accent' | 'bordo' | 'neutral';
    managerOnly?: boolean;
  }> = [
    {
      label: 'Focus',
      href: '/admin/jtbd',
      icon: <CheckSquare size={12} />,
      badge: counts.my_demands,
      pulse: counts.live_demands > 0,
      tone: counts.live_demands > 0 ? 'accent' : 'neutral',
    },
    {
      label: 'Analytics',
      href: '/admin/analytics',
      icon: <Activity size={12} />,
      badge: counts.studio_demands,
      tone: 'neutral',
    },
    {
      label: 'Sintonia',
      href: '/admin/fio',
      icon: <MessageCircle size={12} />,
    },
    {
      label: 'QG da Liziane',
      href: '/admin',
      icon: <FileText size={12} />,
    },
    {
      label: 'Tessera',
      href: '/tessera',
      icon: <Layers size={12} />,
      managerOnly: true,
    },
    {
      label: 'Projetos',
      href: '/admin/projetos',
      icon: <FolderKanban size={12} />,
    },
  ];

  const visibleActions = quickActions.filter((a) => !a.managerOnly || isManager);

  return (
    <header className="shrink-0 flex flex-col lg:flex-row lg:items-end justify-between gap-2.5 md:pr-52 pt-1">
      <div className="min-w-0">
        <span className="font-awesome text-[13px] sm:text-[14px] tracking-[0.14em] text-[var(--color-atelier-grafite)]/80 inline-flex items-center gap-1.5">
          <span>Feliz {weekdayName}!</span>
          <Heart size={13} className="text-[#E86A92] fill-[#E86A92] shrink-0" aria-hidden="true" />
        </span>
        <h1 className="font-awesome text-3xl sm:text-[2.05rem] leading-none text-[var(--color-atelier-grafite)] mt-1 truncate">
          {greeting}, {firstName}.
        </h1>
      </div>

      <nav
        aria-label="Ações rápidas do Atelier"
        className="flex flex-wrap items-center gap-1.5"
      >
        {visibleActions.map((action) => (
          <Link
            key={action.href}
            href={action.href}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-medium tess-surface border border-[var(--color-atelier-grafite)]/10 hover:border-[var(--tess-accent)]/40 hover:text-[var(--tess-accent-text)] text-[var(--color-atelier-grafite)]/85 transition"
          >
            {action.pulse && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            )}
            <span className="opacity-70">{action.icon}</span>
            <span>{action.label}</span>
            {typeof action.badge === 'number' && action.badge > 0 && (
              <span
                className={`px-1.5 py-0.2 rounded-full text-[9.5px] font-bold tabular-nums leading-tight ${
                  action.tone === 'accent'
                    ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)]'
                    : 'bg-[var(--color-atelier-grafite)]/10 text-[var(--color-atelier-grafite)]'
                }`}
              >
                {action.badge}
              </span>
            )}
          </Link>
        ))}

        <button
          type="button"
          onClick={onOpenStoryView}
          title="Abrir Modo Story — tela limpa sem dados sensíveis (Shift+S)"
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-medium tess-surface border border-[var(--color-atelier-grafite)]/10 hover:border-[var(--tess-accent)]/40 hover:text-[var(--tess-accent-text)] text-[var(--color-atelier-grafite)]/85 transition cursor-pointer"
        >
          <Camera size={12} className="opacity-70" />
          <span>Modo Story</span>
        </button>

        {isManager && (
          <button
            type="button"
            onClick={onOpenSlideEditor}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-semibold bg-[var(--tess-accent)] text-[var(--tess-on-accent)] hover:bg-[var(--tess-accent-hover)] transition cursor-pointer"
          >
            <Plus size={12} />
            <span>Novo Aviso</span>
          </button>
        )}
      </nav>
    </header>
  );
}
