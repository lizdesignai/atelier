// src/components/home/HomeMasthead.tsx
'use client';

import React from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import type { HomeWeeklyScoreboard } from '@/lib/home/types';

interface HomeMastheadProps {
  viewerName: string;
  isManager: boolean;
  scoreboard: HomeWeeklyScoreboard;
  onOpenSlideEditor: () => void;
}

const EDITORIAL_LINKS: Array<{ label: string; href: string; managerOnly?: boolean }> = [
  { label: 'Tessera', href: '/tessera', managerOnly: true },
  { label: 'Focus', href: '/admin/jtbd' },
  { label: 'Agenda', href: '/admin/agenda' },
  { label: 'Projetos', href: '/admin/projetos' },
  { label: 'Gestão de Marca', href: '/admin/gerenciamento' },
  { label: 'CRM', href: '/admin/clientes', managerOnly: true },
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

  const visibleLinks = EDITORIAL_LINKS.filter(l => !l.managerOnly || isManager);

  return (
    <header className="shrink-0 flex flex-col md:flex-row md:items-end justify-between gap-2 md:pr-28 pt-1">
      <div className="min-w-0">
        <span className="tess-eyebrow block">{dateLabel}</span>
        <h1 className="font-elegant text-3xl sm:text-[2.1rem] leading-none text-[var(--color-atelier-grafite)] mt-1 truncate">
          {greeting}, {firstName}.
        </h1>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-roboto">
        <span className="text-[var(--color-atelier-grafite)]/60 tabular-nums">
          <strong className="text-[var(--color-atelier-grafite)] font-semibold">
            {scoreboard.approved_7d}
          </strong>{' '}
          entregas na semana
          <span className="mx-2 opacity-35">·</span>
          <strong className="text-[var(--color-atelier-grafite)] font-semibold">
            {scoreboard.active_projects}
          </strong>{' '}
          projetos ativos
        </span>

        <nav className="hidden xl:flex items-center gap-2.5 text-[var(--color-atelier-grafite)]/55">
          {visibleLinks.map((link, idx) => (
            <React.Fragment key={link.href}>
              {idx > 0 && <span className="opacity-30">·</span>}
              <Link
                href={link.href}
                className="hover:text-[var(--tess-accent-text)] transition-colors"
              >
                {link.label}
              </Link>
            </React.Fragment>
          ))}
        </nav>

        {isManager && (
          <button
            type="button"
            onClick={onOpenSlideEditor}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold bg-[var(--tess-accent)] text-[var(--tess-on-accent)] hover:bg-[var(--tess-accent-hover)] transition cursor-pointer"
          >
            <Plus size={12} />
            <span>Slide</span>
          </button>
        )}
      </div>
    </header>
  );
}
