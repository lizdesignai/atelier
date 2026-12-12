'use client';

import React, { useMemo } from 'react';
import { Lock, Unlock } from 'lucide-react';
import { AssigneeAvatar } from '@/components/shared/AssigneeBadge';
import type { ItemMlBadge } from '@/lib/tessera/mlInsightBridge';
import type { TesseraWorkItem } from '@/lib/tessera/types';
import { PriorityBadge } from '../PriorityBadge';
import { StatusBadge } from '../StatusBadge';
import { filterWorkItem, type CentralFilterState } from './types';

interface WorkItemsQueueWidgetProps {
  items: TesseraWorkItem[];
  filters: CentralFilterState;
  statusFilter: 'all' | 'in_progress' | 'review' | 'blocked';
  onChangeStatusFilter: (next: 'all' | 'in_progress' | 'review' | 'blocked') => void;
  mlByItemId: Map<string, ItemMlBadge>;
  onOpenItem: (itemId: string) => void;
  onQuickTransition: (itemId: string, toStatus: string) => void;
  onQuickQaApprove: (itemId: string) => void;
  onToggleBlock: (item: TesseraWorkItem) => void;
}

export const WorkItemsQueueWidget: React.FC<WorkItemsQueueWidgetProps> = ({
  items,
  filters,
  statusFilter,
  onChangeStatusFilter,
  mlByItemId,
  onOpenItem,
  onQuickTransition,
  onQuickQaApprove,
  onToggleBlock,
}) => {
  const baseFiltered = useMemo(
    () => items.filter(item => filterWorkItem(item, filters)),
    [items, filters],
  );

  const visibleItems = useMemo(() => {
    return baseFiltered.filter(item => {
      if (statusFilter === 'blocked') return Boolean(item.blocked_at);
      if (statusFilter === 'review') return item.status_id === 'internal_review';
      if (statusFilter === 'in_progress') return item.status_id === 'in_progress';
      return true;
    });
  }, [baseFiltered, statusFilter]);

  return (
    <section className="tess-card p-4 flex flex-col h-full min-h-0 overflow-hidden gap-2.5">
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--color-atelier-grafite)]/10">
        <div>
          <div className="flex items-baseline gap-2 min-w-0">
            <h3 className="font-elegant text-lg leading-none text-[var(--color-atelier-grafite)] truncate">
              Fila de Trabalho
            </h3>
            <span className="text-[11px] font-roboto tabular-nums text-[var(--color-atelier-grafite)]/55">
              {visibleItems.length}
            </span>
          </div>
          <span className="tess-eyebrow mt-1 block">Acompanhamento de Entregas</span>
        </div>

        <div className="inline-flex items-center gap-1 p-0.5 rounded-full tess-surface border border-[var(--color-atelier-grafite)]/12 text-[10.5px]">
          {([
            ['all', 'Todos'],
            ['in_progress', 'Execução'],
            ['review', 'QA'],
            ['blocked', 'Bloq.'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => onChangeStatusFilter(key)}
              className={`px-2 py-0.5 rounded-full font-semibold transition ${
                statusFilter === key
                  ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)]'
                  : 'text-[var(--color-atelier-grafite)]/60 hover:text-[var(--color-atelier-grafite)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Lista plana no DNA da LiveQueueSidebar */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 divide-y divide-[var(--color-atelier-grafite)]/8">
        {visibleItems.length === 0 ? (
          <div className="py-12 text-center text-xs text-[var(--color-atelier-grafite)]/55">
            Nenhuma demanda encontrada neste filtro.
          </div>
        ) : (
          visibleItems.map(item => {
            const isBlocked = Boolean(item.blocked_at);
            const ml = mlByItemId.get(item.id);
            const due = item.internal_due_at || item.due_at;
            return (
              <div
                key={item.id}
                className="py-2.5 px-1 flex items-center justify-between gap-2.5 hover:bg-black/[0.02] dark:hover:bg-white/[0.03] rounded-lg transition"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => onToggleBlock(item)}
                    title={isBlocked ? 'Desbloquear item' : 'Bloquear item'}
                    className={`p-1 rounded-full transition shrink-0 ${
                      isBlocked
                        ? 'text-[var(--color-veronna-bordo)] bg-[var(--color-veronna-bordo)]/10'
                        : 'text-[var(--color-atelier-grafite)]/35 hover:text-[var(--color-atelier-grafite)]'
                    }`}
                  >
                    {isBlocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                  </button>

                  <span className="shrink-0">
                    <AssigneeAvatar
                      name={item.owner_name}
                      avatarUrl={item.owner_avatar}
                      size="xs"
                    />
                  </span>

                  <div onClick={() => onOpenItem(item.id)} className="min-w-0 cursor-pointer">
                    <div className="flex items-center gap-1.5">
                      <PriorityBadge priority={item.priority} size="sm" showLabel={false} />
                      <span className="text-xs font-medium text-[var(--color-atelier-grafite)] hover:text-[var(--color-atelier-terracota)] truncate">
                        {item.title}
                      </span>
                    </div>
                    <p className="text-[10.5px] text-[var(--color-atelier-grafite)]/55 truncate mt-0.5 tabular-nums">
                      {item.project_title || 'Studio'} · {item.estimate_minutes}m
                      {due ? ` · ${new Date(due).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}` : ''}
                      {ml && ml.riskLevel === 'high' ? ` · ML ${ml.riskPct}%` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <StatusBadge status={item.status_id} size="sm" />
                  {item.status_id === 'inbox' && (
                    <button
                      type="button"
                      onClick={() => (item.owner_id ? onQuickTransition(item.id, 'ready') : onOpenItem(item.id))}
                      className="px-2 py-0.5 rounded-full border border-[var(--panel-border)] text-[10px] font-medium hover:border-[var(--color-atelier-terracota)]/45"
                    >
                      {item.owner_id ? 'Pronto' : 'Atribuir'}
                    </button>
                  )}
                  {item.status_id === 'ready' && (
                    <button
                      type="button"
                      onClick={() => onQuickTransition(item.id, 'in_progress')}
                      className="px-2 py-0.5 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-[10px] font-semibold"
                    >
                      Iniciar
                    </button>
                  )}
                  {item.status_id === 'internal_review' && (
                    <button
                      type="button"
                      onClick={() => onQuickQaApprove(item.id)}
                      className="px-2 py-0.5 rounded-full bg-emerald-700 text-white text-[10px] font-semibold"
                    >
                      Aprovar
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
};
