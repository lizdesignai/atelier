'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import type { ItemMlBadge } from '@/lib/tessera/mlInsightBridge';
import type { CommandCenterSummary } from '@/lib/tessera/types';
import { matchesDateRange, type CentralFilterState } from './types';

interface PulseDecisionsWidgetProps {
  data: CommandCenterSummary | null;
  filters: CentralFilterState;
  selectedOwnerName: string | null;
  mlByItemId: Map<string, ItemMlBadge>;
  onOpenItem: (itemId: string) => void;
  onQuickQaApprove: (itemId: string) => void;
  onUnblockById: (itemId: string) => void;
  onSelectQueueFilter: (filter: 'all' | 'in_progress' | 'review' | 'blocked') => void;
}

export const PulseDecisionsWidget: React.FC<PulseDecisionsWidgetProps> = ({
  data,
  filters,
  selectedOwnerName,
  mlByItemId,
  onOpenItem,
  onQuickQaApprove,
  onUnblockById,
  onSelectQueueFilter,
}) => {
  const router = useRouter();
  const [subTab, setSubTab] = useState<'decisions' | 'radar'>('decisions');

  const alerts = useMemo(() => {
    const raw = data?.critical_alerts ?? [];
    const q = filters.query.trim().toLowerCase();
    return raw.filter(a => {
      if (selectedOwnerName && a.responsible_name !== selectedOwnerName) return false;
      if (!matchesDateRange(a.due_date, filters.dateFrom, filters.dateTo)) return false;
      if (q) {
        const hay = `${a.title} ${a.responsible_name} ${a.why_it_matters}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data?.critical_alerts, filters, selectedOwnerName]);

  const radar = useMemo(() => {
    const raw = data?.projects_at_risk ?? [];
    const q = filters.query.trim().toLowerCase();
    return raw.filter(p => {
      if (filters.projectId && p.id !== filters.projectId) return false;
      if (!matchesDateRange(p.baseline_due_date, filters.dateFrom, filters.dateTo)) return false;
      if (q) {
        const hay = `${p.title} ${p.client_name} ${p.risk_cause}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data?.projects_at_risk, filters]);

  const stats = data?.stats;
  const riskAndQa =
    stats != null
      ? (stats.work_items_at_risk ?? 0) + (stats.work_items_blocked ?? 0) + (stats.pending_internal_reviews ?? 0)
      : '—';

  const signals: Array<{ label: string; value: number | string; sub: string; tone: string; onClick: () => void }> = [
    {
      label: 'Projetos Ativos',
      value: stats?.active_projects ?? '—',
      sub: `${stats?.pending_client_approvals ?? 0} em cliente`,
      tone: 'text-[var(--color-atelier-grafite)]',
      onClick: () => setSubTab('radar'),
    },
    {
      label: 'Em Execução',
      value: stats?.work_items_in_progress ?? '—',
      sub: 'na esteira',
      tone: 'text-[var(--tess-accent-text)]',
      onClick: () => onSelectQueueFilter('in_progress'),
    },
    {
      label: 'Risco & QA',
      value: riskAndQa,
      sub: `${stats?.pending_internal_reviews ?? 0} QA · ${stats?.work_items_blocked ?? 0} bloq.`,
      tone: 'text-[var(--tess-bordo)]',
      onClick: () => setSubTab('decisions'),
    },
    {
      label: 'Concluídos Hoje',
      value: stats?.today_completed ?? '—',
      sub: 'entregues',
      tone: 'text-[var(--tess-success)]',
      onClick: () => onSelectQueueFilter('all'),
    },
  ];

  return (
    <section className="tess-card p-4 flex flex-col h-full min-h-0 overflow-hidden gap-3">
      {/* Cabeçalho Radar Operacional no DNA editorial Tessera */}
      <div className="shrink-0 flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--color-atelier-grafite)]/10">
        <div className="min-w-0">
          <h3 className="font-elegant text-lg leading-none text-[var(--color-atelier-grafite)] truncate">
            Radar Operacional
          </h3>
          <span className="tess-eyebrow mt-1 block">Decisões &amp; Contas Críticas</span>
        </div>

        <div className="inline-flex rounded-full tess-surface p-0.5 border border-[var(--color-atelier-grafite)]/12 text-[11px]">
          <button
            type="button"
            onClick={() => setSubTab('decisions')}
            className={`px-2.5 py-0.5 rounded-full font-semibold transition ${
              subTab === 'decisions'
                ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] shadow-xs'
                : 'text-[var(--color-atelier-grafite)]/60 hover:text-[var(--color-atelier-grafite)]'
            }`}
          >
            Pendências ({alerts.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('radar')}
            className={`px-2.5 py-0.5 rounded-full font-semibold transition ${
              subTab === 'radar'
                ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] shadow-xs'
                : 'text-[var(--color-atelier-grafite)]/60 hover:text-[var(--color-atelier-grafite)]'
            }`}
          >
            Contas ({radar.length})
          </button>
        </div>
      </div>

      {/* Tira executiva limpa em 4 sinais de alta leitura */}
      <div className="shrink-0 grid grid-cols-4 divide-x divide-[var(--color-atelier-grafite)]/10 pb-2.5 border-b border-[var(--color-atelier-grafite)]/8">
        {signals.map(sig => (
          <button
            key={sig.label}
            type="button"
            onClick={sig.onClick}
            className="px-2 text-left first:pl-0 hover:opacity-80 transition"
          >
            <p className={`font-elegant text-xl leading-none font-bold tabular-nums ${sig.tone}`}>
              {sig.value}
            </p>
            <p className="text-[10px] font-semibold text-[var(--color-atelier-grafite)]/80 mt-1 truncate">
              {sig.label}
            </p>
            <p className="text-[9.5px] text-[var(--color-atelier-grafite)]/50 truncate tabular-nums">
              {sig.sub}
            </p>
          </button>
        ))}
      </div>

      {/* Lista interna com scroll travado ao widget */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 divide-y divide-[var(--color-atelier-grafite)]/8">
        {subTab === 'decisions' ? (
          alerts.length === 0 ? (
            <div className="py-12 text-center text-xs text-[var(--color-atelier-grafite)]/55 flex items-center justify-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[var(--tess-success)]" />
              <span>Nenhuma pendência crítica no filtro.</span>
            </div>
          ) : (
            alerts.map(alert => {
              const ml = mlByItemId.get(alert.target_id);
              const tag =
                alert.type === 'blocked'
                  ? 'Bloqueado'
                  : alert.type === 'sla_breach'
                    ? 'QA'
                    : alert.type === 'unassigned'
                      ? 'Sem Dono'
                      : 'Prazo';
              const actionLabel =
                alert.action_type === 'qa_review'
                  ? 'Aprovar'
                  : alert.action_type === 'unblock'
                    ? 'Desbloquear'
                    : alert.action_type === 'reassign'
                      ? 'Atribuir'
                      : 'Abrir';

              return (
                <div
                  key={alert.id}
                  className="py-2.5 flex items-center justify-between gap-2.5 hover:bg-black/[0.02] dark:hover:bg-white/[0.03] px-1 rounded-lg transition"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenItem(alert.target_id)}
                        className="text-xs font-semibold text-[var(--color-atelier-grafite)] hover:text-[var(--tess-accent-text)] truncate text-left"
                      >
                        {alert.title}
                      </button>
                      <span className="shrink-0 text-[10px] font-semibold text-[var(--tess-bordo)]">
                        {tag}
                      </span>
                    </div>
                    <p className="text-[10.5px] text-[var(--color-atelier-grafite)]/55 truncate mt-0.5 tabular-nums">
                      {alert.responsible_name}
                      {ml ? ` · ${ml.label}` : ''}
                      {alert.due_date ? ` · ${new Date(alert.due_date).toLocaleDateString('pt-BR')}` : ''}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (alert.action_type === 'qa_review') onQuickQaApprove(alert.target_id);
                      else if (alert.action_type === 'unblock') onUnblockById(alert.target_id);
                      else onOpenItem(alert.target_id);
                    }}
                    className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full tess-surface border border-[var(--color-atelier-grafite)]/15 text-[10.5px] font-semibold text-[var(--color-atelier-grafite)]/85 hover:border-[var(--tess-accent)]/45 transition"
                  >
                    <span>{actionLabel}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              );
            })
          )
        ) : radar.length === 0 ? (
          <div className="py-12 text-center text-xs text-[var(--color-atelier-grafite)]/55">
            Nenhuma conta no radar para este filtro.
          </div>
        ) : (
          radar.map(project => (
            <button
              key={project.id}
              type="button"
              onClick={() => router.push(`/tessera/projects?project_id=${project.id}`)}
              className="w-full text-left py-2.5 px-1 hover:bg-black/[0.02] dark:hover:bg-white/[0.03] rounded-lg transition space-y-0.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${
                      project.health === 'green'
                        ? 'bg-[var(--tess-success)]'
                        : project.health === 'yellow'
                          ? 'bg-[var(--tess-warn)]'
                          : 'bg-[var(--tess-bordo)]'
                    }`}
                  />
                  <span className="text-xs font-semibold text-[var(--color-atelier-grafite)] truncate">
                    {project.title}
                  </span>
                </div>
                <span className="shrink-0 text-[10.5px] font-roboto tabular-nums text-[var(--color-atelier-grafite)]/60">
                  {project.baseline_due_date ? new Date(project.baseline_due_date).toLocaleDateString('pt-BR') : '—'}
                </span>
              </div>
              <p className="text-[10.5px] text-[var(--color-atelier-grafite)]/55 truncate pl-4">
                {project.service_type} · {project.stage_label}
                {project.risk_cause ? ` · ${project.risk_cause}` : ''}
              </p>
            </button>
          ))
        )}
      </div>
    </section>
  );
};
