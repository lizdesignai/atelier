'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, CheckCircle2, ChevronLeft, ChevronRight, X } from 'lucide-react';
import type { ItemMlBadge } from '@/lib/tessera/mlInsightBridge';
import type { OperationalRecommendation } from '@/lib/tessera/operationalDesk';
import { matchesDateRange, type CentralFilterState } from './types';

interface SuggestionsCarouselWidgetProps {
  recommendations: OperationalRecommendation[];
  filters: CentralFilterState;
  mlByItemId: Map<string, ItemMlBadge>;
  onOpenItem: (itemId: string) => void;
  onChanged: (msg: string) => void;
  onError: (msg: string) => void;
}

const PAGE_SIZE = 3;

export const SuggestionsCarouselWidget: React.FC<SuggestionsCarouselWidgetProps> = ({
  recommendations,
  filters,
  mlByItemId,
  onOpenItem,
  onChanged,
  onError,
}) => {
  const [page, setPage] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = filters.query.trim().toLowerCase();
    return recommendations.filter(r => {
      if (filters.projectId && r.project_id !== filters.projectId) return false;
      if (
        filters.ownerId &&
        r.current_owner_id !== filters.ownerId &&
        r.suggested_owner_id !== filters.ownerId
      ) {
        return false;
      }
      if (!matchesDateRange(r.due_at, filters.dateFrom, filters.dateTo)) return false;
      if (q) {
        const hay = `${r.work_item_title} ${r.project_title} ${r.suggested_owner_name} ${r.current_owner_name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [recommendations, filters]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);

  useEffect(() => {
    setPage(0);
  }, [filtered.length]);

  const visible = filtered.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  const handleApprove = async (rec: OperationalRecommendation) => {
    setBusyId(rec.id);
    try {
      const res = await fetch('/api/tessera/operations/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          work_item_id: rec.work_item_id,
          suggested_owner_id: rec.suggested_owner_id,
          version: rec.work_item_version,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Não foi possível aplicar a realocação.');
      onChanged(`Aplicado para ${rec.suggested_owner_name}.`);
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Erro ao aprovar sugestão.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReject = async (rec: OperationalRecommendation) => {
    setBusyId(rec.id);
    try {
      const res = await fetch('/api/tessera/operations/reject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          work_item_id: rec.work_item_id,
          work_item_title: rec.work_item_title,
          suggested_owner_id: rec.suggested_owner_id,
          suggested_owner_name: rec.suggested_owner_name,
          reason: 'Recusado na Central',
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Não foi possível recusar.');
      onChanged('Sugestão ocultada por 7 dias.');
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Erro ao recusar sugestão.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="flex flex-col gap-2">
      {/* Título e paginação fora da caixa, direto na superfície do Tessera */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-[var(--tess-accent)] shrink-0" />
          <h3 className="font-elegant text-lg leading-none text-[var(--color-atelier-grafite)] truncate">
            Apoio &amp; Realocação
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
          <span>Carga equilibrada sem realocações sugeridas.</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {visible.map(rec => {
            const ml = mlByItemId.get(rec.work_item_id);
            const busy = busyId === rec.id;
            return (
              <div
                key={rec.id}
                onClick={() => onOpenItem(rec.work_item_id)}
                className="tess-card px-3.5 py-2.5 flex flex-col justify-between gap-2 cursor-pointer hover:border-[var(--tess-accent)]/45 transition"
              >
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-semibold text-[var(--color-atelier-grafite)] truncate">
                    {rec.work_item_title}
                  </p>
                  <p className="text-[10.5px] text-[var(--color-atelier-grafite)]/60 truncate">
                    {rec.project_title}
                    {ml ? ` · ~${ml.predictedMinutes}m` : ''}
                  </p>
                  <div className="flex items-center gap-1 text-[10.5px] text-[var(--tess-success)] font-medium truncate">
                    <span className="truncate">{rec.suggested_owner_name}</span>
                    <span className="tabular-nums opacity-75">{rec.suggested_utilization_pct}%</span>
                    <ArrowRight className="w-2.5 h-2.5 shrink-0" />
                    <strong className="tabular-nums">{rec.suggested_utilization_after_pct}%</strong>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-[var(--color-atelier-grafite)]/8">
                  <button
                    type="button"
                    disabled={busy}
                    title="Recusar por 7 dias"
                    onClick={e => {
                      e.stopPropagation();
                      handleReject(rec);
                    }}
                    className="p-1 rounded-full text-[var(--color-atelier-grafite)]/45 hover:text-[var(--tess-bordo)] hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-40 transition"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={e => {
                      e.stopPropagation();
                      handleApprove(rec);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--tess-accent)] hover:bg-[var(--tess-accent-hover)] text-[var(--tess-on-accent)] text-[10px] font-semibold disabled:opacity-40 transition"
                  >
                    <Check className="w-2.5 h-2.5" />
                    <span>{busy ? '...' : 'Aprovar'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
