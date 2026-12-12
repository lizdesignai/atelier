'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { Sliders } from 'lucide-react';
import { AssigneeAvatar } from '@/components/shared/AssigneeBadge';
import type { OperationalMemberLoad } from '@/lib/tessera/operationalDesk';
import { filterMemberLoad, type CentralFilterState } from './types';

interface TeamLoadWidgetProps {
  team: OperationalMemberLoad[];
  warningPct: number;
  filters: CentralFilterState;
  onEditMember: (memberId: string) => void;
}

export const TeamLoadWidget: React.FC<TeamLoadWidgetProps> = ({
  team,
  warningPct,
  filters,
  onEditMember,
}) => {
  const visible = useMemo(() => team.filter(m => filterMemberLoad(m, filters)), [team, filters]);

  return (
    <section className="tess-card p-4 flex flex-col h-full min-h-0 overflow-hidden gap-2.5">
      <div className="shrink-0 flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--color-atelier-grafite)]/10">
        <div>
          <div className="flex items-baseline gap-2 min-w-0">
            <h3 className="font-elegant text-lg leading-none text-[var(--color-atelier-grafite)] truncate">
              Carga da Equipe
            </h3>
            <span className="text-[11px] font-roboto tabular-nums text-[var(--color-atelier-grafite)]/55">
              {visible.length}
            </span>
          </div>
          <span className="tess-eyebrow mt-1 block">Capacidade &amp; Limite WIP</span>
        </div>
        <Link href="/tessera/workload" className="text-[11px] font-semibold text-[var(--tess-accent-text)] hover:underline shrink-0">
          Equipe completa
        </Link>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 divide-y divide-[var(--color-atelier-grafite)]/8">
        {visible.length === 0 ? (
          <div className="py-12 text-center text-xs text-[var(--color-atelier-grafite)]/55">
            Nenhum colaborador encontrado.
          </div>
        ) : (
          visible.map(member => {
            const high = member.utilization_pct >= warningPct;
            return (
              <div key={member.id} className="py-2.5 px-1 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AssigneeAvatar name={member.name} avatarUrl={member.avatar_url} size="xs" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-[var(--color-atelier-grafite)] truncate">
                          {member.name}
                        </span>
                        {member.is_absent_today && (
                          <span className="text-[10px] font-semibold text-amber-700">
                            · Ausente
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-[var(--color-atelier-grafite)]/55 tabular-nums">
                        {Math.round(member.planned_minutes / 60)}h/{member.weekly_capacity_hours}h · WIP {member.active_wip}/{member.max_wip}
                        {member.overdue_items_count > 0 ? ` · ${member.overdue_items_count} atraso(s)` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-xs font-roboto tabular-nums font-bold ${
                        high ? 'text-[var(--tess-bordo)]' : 'text-[var(--color-atelier-grafite)]/80'
                      }`}
                    >
                      {member.utilization_pct}%
                    </span>
                    <button
                      type="button"
                      onClick={() => onEditMember(member.id)}
                      title="Editar perfil de trabalho"
                      className="p-1 rounded-full text-[var(--color-atelier-grafite)]/45 hover:text-[var(--tess-accent-text)] hover:bg-black/5 dark:hover:bg-white/10 transition"
                    >
                      <Sliders className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <div className="h-[3px] rounded-full bg-[var(--color-atelier-grafite)]/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      high ? 'bg-[var(--tess-bordo)]' : 'bg-[var(--tess-accent)]'
                    }`}
                    style={{ width: `${Math.min(member.utilization_pct, 100)}%` }}
                  />
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
};
