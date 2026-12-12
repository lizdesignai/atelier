'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { resolveClientCardVisual } from '@/lib/tessera/clientVisualMeta';
import type { OperationalDeskPayload } from '@/lib/tessera/operationalDesk';
import { SIMPLE_HEALTH_LABELS } from '@/lib/tessera/simpleLexicon';
import type { TesseraWorkItem } from '@/lib/tessera/types';
import { filterProjectHealth, filterWorkItem, type CentralFilterState } from './types';

interface QualityProjectsWidgetProps {
  ops: OperationalDeskPayload | null;
  workItems: TesseraWorkItem[];
  filters: CentralFilterState;
  onOpenItem: (itemId: string) => void;
}

function initialsOf(label: string): string {
  const parts = label.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const QualityProjectsWidget: React.FC<QualityProjectsWidgetProps> = ({
  ops,
  workItems,
  filters,
  onOpenItem,
}) => {
  const filteredItems = useMemo(
    () => workItems.filter(it => filterWorkItem(it, filters)),
    [workItems, filters],
  );

  const filteredProjects = useMemo(
    () => (ops?.projects_health ?? []).filter(p => filterProjectHealth(p, filters)),
    [ops?.projects_health, filters],
  );

  const hygiene = useMemo(() => {
    const noOwner = filteredItems.filter(i => !i.owner_id);
    const noDue = filteredItems.filter(i => !i.internal_due_at && !i.due_at);
    const noEstimate = filteredItems.filter(i => !i.estimate_minutes || i.estimate_minutes <= 0);
    const total = Math.max(1, filteredItems.length);
    const score = Math.max(
      0,
      Math.round(100 - ((noOwner.length + noDue.length + noEstimate.length) / (total * 3)) * 100),
    );
    return { noOwner, noDue, noEstimate, score };
  }, [filteredItems]);

  const hasFilter = Boolean(
    filters.query || filters.projectId || filters.ownerId || filters.dateFrom || filters.dateTo,
  );
  const readinessScore = hasFilter ? hygiene.score : (ops?.readiness.score ?? hygiene.score);

  return (
    <section className="tess-card p-4 flex flex-col h-full min-h-0 overflow-hidden gap-2.5">
      <div className="shrink-0 flex items-baseline justify-between gap-2 pb-2.5 border-b border-[var(--color-atelier-grafite)]/10">
        <div>
          <h3 className="font-elegant text-lg leading-none text-[var(--color-atelier-grafite)] truncate">
            Qualidade &amp; Projetos
          </h3>
          <span className="tess-eyebrow mt-1 block">Saúde das Contas &amp; Dados</span>
        </div>
        <span
          className={`font-elegant text-lg font-bold tabular-nums ${
            readinessScore >= 80
              ? 'text-[var(--tess-success)]'
              : readinessScore >= 55
                ? 'text-[var(--tess-warn)]'
                : 'text-[var(--tess-bordo)]'
          }`}
        >
          {readinessScore}/100
        </span>
      </div>

      {/* Indicadores planos separados por hairline */}
      <div className="shrink-0 grid grid-cols-3 divide-x divide-[var(--color-atelier-grafite)]/10 pb-2 border-b border-[var(--color-atelier-grafite)]/8 text-center">
        <div>
          <p className="text-sm font-bold tabular-nums text-[var(--color-atelier-grafite)]">{hygiene.noOwner.length}</p>
          <p className="text-[9.5px] uppercase tracking-wider text-[var(--color-atelier-grafite)]/50">Sem dono</p>
        </div>
        <div>
          <p className="text-sm font-bold tabular-nums text-[var(--tess-bordo)]">{hygiene.noDue.length}</p>
          <p className="text-[9.5px] uppercase tracking-wider text-[var(--color-atelier-grafite)]/50">Sem prazo</p>
        </div>
        <div>
          <p className="text-sm font-bold tabular-nums text-[var(--color-atelier-grafite)]/75">{hygiene.noEstimate.length}</p>
          <p className="text-[9.5px] uppercase tracking-wider text-[var(--color-atelier-grafite)]/50">Sem est.</p>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 divide-y divide-[var(--color-atelier-grafite)]/8">
        {filteredProjects.map(proj => {
          const visual = resolveClientCardVisual(proj.client_tags, proj.service_type);
          const ringColor =
            visual.situation?.ringColor
            || proj.client_tags?.[0]?.color
            || visual.product?.color
            || '#142C48';

          return (
            <Link
              key={proj.id}
              href={`/tessera/projects?project_id=${proj.id}`}
              className="flex items-center gap-3 py-2.5 px-1 hover:bg-black/[0.02] dark:hover:bg-white/[0.03] rounded-lg transition"
            >
              {/* Foto ou miniatura com iniciais + aro na cor da tag do cliente */}
              <div
                className={`relative w-8 h-8 rounded-full shrink-0 overflow-hidden flex items-center justify-center text-[10px] font-bold tracking-wide bg-[var(--color-atelier-creme)] text-[var(--color-atelier-grafite)] ${
                  visual.situation?.pulse ? 'animate-pulse' : ''
                }`}
                style={{ boxShadow: `0 0 0 2px ${ringColor}` }}
                title={visual.situation?.label || visual.product?.label || proj.client_name}
              >
                {proj.client_avatar ? (
                  <img
                    src={proj.client_avatar}
                    alt={proj.client_name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span style={{ color: ringColor }}>{initialsOf(proj.title || proj.client_name)}</span>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[var(--color-atelier-grafite)] truncate">
                    {proj.title}
                  </span>
                  <span className="shrink-0 text-[10.5px] font-roboto tabular-nums font-medium text-[var(--color-atelier-grafite)]/65">
                    {SIMPLE_HEALTH_LABELS[proj.health]} · {proj.health_score}
                  </span>
                </div>
                <p className="text-[10.5px] text-[var(--color-atelier-grafite)]/55 truncate mt-0.5 tabular-nums">
                  {proj.open_items} abertas · {proj.overdue_items} atraso(s) · {proj.unassigned_items} sem dono
                </p>
              </div>
            </Link>
          );
        })}

        {hygiene.noOwner.slice(0, 3).map(it => (
          <button
            key={it.id}
            type="button"
            onClick={() => onOpenItem(it.id)}
            className="w-full text-left py-2 px-1 hover:bg-black/[0.02] dark:hover:bg-white/[0.03] rounded-lg transition"
          >
            <p className="text-[11px] font-semibold text-[var(--tess-accent-text)] truncate">
              Completar: {it.title}
            </p>
            <p className="text-[10px] text-[var(--color-atelier-grafite)]/55 truncate">
              {it.project_title || 'Studio'} · definir responsável e prazo
            </p>
          </button>
        ))}
      </div>
    </section>
  );
};
