// src/components/home/HomeMasthead.tsx
'use client';

import React from 'react';
import Link from 'next/link';
import {
  CalendarDays,
  Compass,
  Crosshair,
  FolderKanban,
  MessageCircle,
  Plus,
  Users,
} from 'lucide-react';
import VeronnaSymbol from '@/components/brand/VeronnaSymbol';
import type { HomeWeeklyScoreboard } from '@/lib/home/types';

interface HomeMastheadProps {
  viewerName: string;
  isManager: boolean;
  scoreboard: HomeWeeklyScoreboard;
  onOpenSlideEditor: () => void;
}

interface QuickAppChip {
  id: string;
  label: string;
  href: string;
  managerOnly?: boolean;
  renderIcon: () => React.ReactNode;
}

const STUDIO_CHIPS: QuickAppChip[] = [
  {
    id: 'tessera',
    label: 'Tessera',
    href: '/tessera',
    managerOnly: true,
    renderIcon: () => <VeronnaSymbol size={12} fillColor="currentColor" />,
  },
  {
    id: 'focus',
    label: 'Focus',
    href: '/admin/jtbd',
    renderIcon: () => <Crosshair size={12} />,
  },
  {
    id: 'idv',
    label: 'Studio Veronna',
    href: '/admin/projetos',
    renderIcon: () => <FolderKanban size={12} />,
  },
  {
    id: 'marca',
    label: 'Gestão de Marca',
    href: '/admin/gerenciamento',
    renderIcon: () => <Compass size={12} />,
  },
  {
    id: 'clientes',
    label: 'CRM',
    href: '/admin/clientes',
    managerOnly: true,
    renderIcon: () => <Users size={12} />,
  },
  {
    id: 'sintonia',
    label: 'Sintonia',
    href: '/admin/fio',
    renderIcon: () => <MessageCircle size={12} />,
  },
  {
    id: 'agenda',
    label: 'Agenda',
    href: '/admin/agenda',
    managerOnly: true,
    renderIcon: () => <CalendarDays size={12} />,
  },
];

export function HomeMasthead({
  viewerName,
  isManager,
  scoreboard,
  onOpenSlideEditor,
}: HomeMastheadProps) {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const firstName = viewerName.trim().split(/\s+/)[0] || 'Atelier';
  const dateLabel = new Date().toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  });

  const visibleChips = STUDIO_CHIPS.filter(c => !c.managerOnly || isManager);

  return (
    <header className="shrink-0 flex flex-col lg:flex-row lg:items-end justify-between gap-2.5 pb-2 border-b border-[var(--color-atelier-grafite)]/10">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="tess-eyebrow">{dateLabel}</span>
          <span className="text-[11px] font-roboto text-[var(--color-atelier-grafite)]/55 tabular-nums flex items-center gap-1.5">
            <span className="opacity-40">·</span>
            <span>
              <strong className="text-[var(--color-atelier-grafite)] font-semibold">
                {scoreboard.approved_7d}
              </strong>{' '}
              entregas na semana
            </span>
            <span className="opacity-40">·</span>
            <span>
              <strong className="text-[var(--color-atelier-grafite)] font-semibold">
                {scoreboard.active_projects}
              </strong>{' '}
              projetos ativos
            </span>
            {scoreboard.on_time_pct !== null && (
              <>
                <span className="opacity-40">·</span>
                <span>
                  <strong className="text-[var(--tess-success)] font-semibold">
                    {scoreboard.on_time_pct}%
                  </strong>{' '}
                  no prazo
                </span>
              </>
            )}
          </span>
        </div>

        <h1 className="font-elegant text-2xl sm:text-3xl leading-tight text-[var(--color-atelier-grafite)] mt-0.5 truncate">
          {greeting}, {firstName}.
        </h1>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {visibleChips.map(chip => (
          <Link
            key={chip.id}
            href={chip.href}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium tess-surface border border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/80 hover:text-[var(--tess-accent-text)] hover:border-[var(--tess-accent)]/35 transition cursor-pointer"
          >
            {chip.renderIcon()}
            <span>{chip.label}</span>
          </Link>
        ))}

        {isManager && (
          <button
            type="button"
            onClick={onOpenSlideEditor}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-[var(--tess-accent)] text-[var(--tess-on-accent)] hover:bg-[var(--tess-accent-hover)] transition cursor-pointer shadow-2xs"
          >
            <Plus size={12} />
            <span>Novo Slide</span>
          </button>
        )}
      </div>
    </header>
  );
}
