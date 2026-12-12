'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Bell, CheckCircle2, ChevronLeft, ChevronRight } from 'lucide-react';
import type { ItemMlBadge } from '@/lib/tessera/mlInsightBridge';
import type { OperationalFlowAlert } from '@/lib/tessera/operationalDesk';
import type { CentralFilterState } from './types';

interface InterventionCarouselWidgetProps {
  alerts: OperationalFlowAlert[];
  filters: CentralFilterState;
  mlByItemId: Map<string, ItemMlBadge>;
  nudgedIds: Record<string, boolean>;
  onNudge: (alert: OperationalFlowAlert) => void;
  onOpenItem: (itemId: string) => void;
}

const PAGE_SIZE = 3;

export const InterventionCarouselWidget: React.FC<InterventionCarouselWidgetProps> = ({
  alerts,
  filters,
  mlByItemId,
  nudgedIds,
  onNudge,
  onOpenItem,
}) => {
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    return alerts.filter(a => {
      if (filters.projectId && a.project_id !== filters.projectId) return false;
      if (filters.ownerId && a.owner_id !== filters.ownerId) return false;
      if (q) {
        const hay = `${a.title} ${a.detail} ${a.project_title || ''} ${a.owner_name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [alerts, filters]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);

  useEffect(() => {
    setPage(0);
  }, [filtered.length]);

  const visible = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  return (
    <section className="flex flex-col gap-2">
      {/* Título e paginação fora da caixa, direto na superfície do Tessera */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-[var(--tess-bordo)] shrink-0" />
          <h3 className="font-elegant text-lg leading-none text-[var(--color-atelier-grafite)] truncate">
            Intervir Hoje
          </h3>
          <span className="text-[11px] font-roboto tabular-nums text-[var(--color-atelier-grafite)]/55">
            ({filtered.length})
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={safePage === 0}
            onClick={() => setPage(p => Math.max(0, p - 1))}
            aria-label="Slide anterior"
            className="p-1 rounded-full tess-surface border border-[var(--color-atelier-grafite)]/12 text-[var(--color-atelier-grafite)]/70 disabled:opacity-30 hover:border-[var(--tess-accent)]/40 transition"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="text-[10.5px] font-roboto tabular-nums text-[var(--color-atelier-grafite)]/60 px-1">
            {safePage + 1}/{totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages - 1}
            onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
            aria-label="Próximo slide"
            className="p-1 rounded-full tess-surface border border-[var(--color-atelier-grafite)]/12 text-[var(--color-atelier-grafite)]/70 disabled:opacity-30 hover:border-[var(--tess-accent)]/40 transition"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="tess-card px-4 py-5 flex items-center justify-center gap-2 text-xs text-[var(--color-atelier-grafite)]/60">
          <CheckCircle2 className="w-4 h-4 text-[var(--tess-success)]" />
          <span>Nenhum atraso ou gargalo crítico aberto agora.</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {visible.map(alert => {
            const ml = alert.work_item_id ? mlByItemId.get(alert.work_item_id) : undefined;
            const critical = alert.severity === 'critical';
            return (
              <div
                key={alert.id}
                onClick={() => {
                  if (alert.work_item_id) onOpenItem(alert.work_item_id);
                }}
                className={`tess-card px-3.5 py-2.5 flex flex-col justify-between gap-2 transition ${
                  alert.work_item_id ? 'cursor-pointer hover:border-[var(--tess-accent)]/45' : ''
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        critical ? 'bg-[var(--tess-bordo)]' : 'bg-[var(--tess-warn)]'
                      }`}
                    />
                    <p className="text-xs font-semibold text-[var(--color-atelier-grafite)] truncate">
                      {alert.title}
                    </p>
                  </div>
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/65 line-clamp-2 leading-snug">
                    {alert.detail}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--color-atelier-grafite)]/8">
                  <div className="min-w-0 flex items-center gap-1.5">
                    <span className="text-[10.5px] text-[var(--color-atelier-grafite)]/60 truncate">
                      {alert.owner_name || alert.project_title || 'Sem dono'}
                    </span>
                    {ml && ml.riskLevel === 'high' && (
                      <span
                        title={ml.reason}
                        className="shrink-0 text-[10px] font-bold tabular-nums text-[var(--tess-bordo)]"
                      >
                        · {ml.riskPct}%
                      </span>
                    )}
                  </div>

                  {alert.can_nudge && (
                    <button
                      type="button"
                      disabled={Boolean(nudgedIds[alert.id])}
                      title="Enviar lembrete ao responsável"
                      onClick={e => {
                        e.stopPropagation();
                        onNudge(alert);
                      }}
                      className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full tess-surface border border-[var(--color-atelier-grafite)]/15 text-[10px] font-semibold text-[var(--color-atelier-grafite)]/80 hover:border-[var(--tess-accent)]/45 disabled:opacity-40 transition"
                    >
                      <Bell className="w-2.5 h-2.5" />
                      <span>{nudgedIds[alert.id] ? 'Enviado' : 'Lembrar'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
