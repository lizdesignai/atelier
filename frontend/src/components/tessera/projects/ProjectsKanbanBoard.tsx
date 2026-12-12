'use client';

import React, { useMemo } from 'react';
import { AlertTriangle, CheckSquare, Flame, Lock } from 'lucide-react';
import { AssigneeBadge } from '@/components/shared/AssigneeBadge';
import { ClientTagsPills } from '@/components/shared/ClientTagsPills';
import type { ItemMlBadge } from '@/lib/tessera/mlInsightBridge';
import type { TesseraWorkItem } from '@/lib/tessera/types';
import { PriorityBadge } from '../PriorityBadge';
import {
  FIVE_KANBAN_COLUMNS,
  groupItemsByFiveColumns,
  type KanbanColumnId,
} from './kanbanMapping';

interface ProjectsKanbanBoardProps {
  items: TesseraWorkItem[];
  wipLimits: Record<string, number>;
  mlByItemId: Map<string, ItemMlBadge>;
  onDragStartItem: (itemId: string) => void;
  onDropColumn: (columnId: KanbanColumnId) => void;
  onSelectItem: (itemId: string) => void;
}

export const ProjectsKanbanBoard: React.FC<ProjectsKanbanBoardProps> = ({
  items,
  wipLimits,
  mlByItemId,
  onDragStartItem,
  onDropColumn,
  onSelectItem,
}) => {
  const grouped = useMemo(() => groupItemsByFiveColumns(items), [items]);

  return (
    <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-3 overflow-hidden">
      {FIVE_KANBAN_COLUMNS.map(col => {
        const colItems = grouped[col.id];
        const limit = wipLimits[col.wipStatusKey];
        const isOverWip = typeof limit === 'number' && limit > 0 && colItems.length > limit;
        const isAtWip = typeof limit === 'number' && limit > 0 && colItems.length === limit;

        return (
          <div
            key={col.id}
            onDragOver={e => e.preventDefault()}
            onDrop={() => onDropColumn(col.id)}
            className={`min-h-0 h-full rounded-[1.5rem] border flex flex-col overflow-hidden transition ${
              isOverWip
                ? 'bg-[var(--tess-danger)]/8 border-[var(--tess-danger)]/35'
                : 'tess-surface border-[var(--color-atelier-grafite)]/12'
            }`}
          >
            {/* Cabeçalho fixo da coluna */}
            <div className="shrink-0 px-3.5 py-2.5 border-b border-[var(--color-atelier-grafite)]/10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className={`w-2 h-2 rounded-full shrink-0 ${col.dotColorClass}`} />
                <h3 className="text-xs font-bold text-[var(--color-atelier-grafite)] truncate">
                  {col.label}
                </h3>
              </div>
              <span
                className={`text-[10px] font-roboto tabular-nums px-2 py-0.5 rounded-full border shrink-0 ${
                  isOverWip
                    ? 'bg-[var(--tess-danger)]/15 border-[var(--tess-danger)]/30 text-[var(--tess-danger)] font-bold'
                    : isAtWip
                      ? 'bg-[var(--tess-accent)]/15 border-[var(--tess-accent)]/30 text-[var(--tess-accent-text)]'
                      : 'bg-[var(--color-atelier-creme)] border-[var(--color-atelier-grafite)]/12 text-[var(--color-atelier-grafite)]/70'
                }`}
              >
                {colItems.length}
                {typeof limit === 'number' && limit > 0 ? `/${limit}` : ''}
              </span>
            </div>

            {isOverWip && (
              <div className="shrink-0 px-3 py-1 bg-[var(--tess-danger)]/12 border-b border-[var(--tess-danger)]/25 text-[10px] text-[var(--tess-danger)] flex items-center gap-1.5">
                <AlertTriangle className="w-3 h-3 shrink-0" />
                <span className="truncate">Acima do WIP ({limit})</span>
              </div>
            )}

            {/* Lista de cards com scroll exclusivamente interno */}
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-2.5 space-y-2">
              {colItems.length === 0 ? (
                <div className="py-10 text-center text-[11px] text-[var(--color-atelier-grafite)]/45">
                  Vazio
                </div>
              ) : (
                colItems.map(item => {
                  const ml = mlByItemId.get(item.id);
                  const due = item.internal_due_at || item.due_at;
                  const isOverdue =
                    due &&
                    !['done', 'canceled', 'scheduled'].includes(item.status_id) &&
                    new Date(due).getTime() < Date.now();

                  return (
                    <div
                      key={item.id}
                      draggable
                      onDragStart={() => onDragStartItem(item.id)}
                      onClick={() => onSelectItem(item.id)}
                      className={`p-3 rounded-2xl border cursor-pointer transition-all space-y-1.5 hover:-translate-y-0.5 hover:shadow-[0_8px_20px_-10px_rgba(20,44,72,0.22)] ${
                        item.blocked_at
                          ? 'bg-[var(--tess-danger)]/10 border-[var(--tess-danger)]/35'
                          : 'bg-[var(--color-atelier-creme)]/85 border-[var(--color-atelier-grafite)]/12 hover:border-[var(--tess-accent)]/35'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="text-[10px] font-roboto text-[var(--color-atelier-grafite)]/65 truncate">
                          {item.project_title || 'Studio'}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          {item.status_id === 'scheduled' && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-[var(--tess-info)]/15 text-[var(--tess-info)]">
                              Agendado
                            </span>
                          )}
                          {item.urgency_override && (
                            <span
                              title="Prioridade hoje"
                              className="p-0.5 rounded bg-[var(--tess-accent)]/20 text-[var(--tess-accent-text)]"
                            >
                              <Flame className="w-2.5 h-2.5" />
                            </span>
                          )}
                          <PriorityBadge priority={item.priority} size="sm" showLabel={false} />
                        </div>
                      </div>

                      <h4 className="text-xs font-medium text-[var(--color-atelier-grafite)] leading-snug line-clamp-2">
                        {item.title}
                      </h4>

                      <div className="flex flex-wrap items-center gap-1">
                        <ClientTagsPills tags={item.client_tags} mode="critical" size="xs" />
                        {ml && ml.riskLevel !== 'low' && (
                          <span
                            title={ml.reason}
                            className={`px-1.5 py-0.2 rounded text-[9px] font-bold tabular-nums ${
                              ml.riskLevel === 'high'
                                ? 'bg-rose-500/15 text-rose-700'
                                : 'bg-amber-500/15 text-amber-700'
                            }`}
                          >
                            ML {ml.riskPct}%
                          </span>
                        )}
                      </div>

                      {item.blocked_at && (
                        <div className="px-2 py-0.5 rounded bg-[var(--tess-danger)]/15 border border-[var(--tess-danger)]/30 text-[10px] text-[var(--tess-danger)] flex items-center gap-1 truncate">
                          <Lock className="w-2.5 h-2.5 shrink-0" />
                          <span className="truncate">{item.blocked_reason || 'Bloqueado'}</span>
                        </div>
                      )}

                      <div className="pt-1.5 border-t border-[var(--color-atelier-grafite)]/10 flex items-center justify-between gap-1.5 text-[10px] text-[var(--color-atelier-grafite)]/70">
                        <AssigneeBadge
                          name={item.owner_name}
                          avatarUrl={item.owner_avatar}
                          size="xs"
                          emptyLabel="Sem dono"
                          className="max-w-[110px]"
                        />
                        <div className="flex items-center gap-1.5 shrink-0 tabular-nums">
                          {(item.checklist_total || 0) > 0 && (
                            <span className="inline-flex items-center gap-0.5">
                              <CheckSquare className="w-2.5 h-2.5 opacity-60" />
                              {item.checklist_completed}/{item.checklist_total}
                            </span>
                          )}
                          {due && (
                            <span className={isOverdue ? 'text-[var(--tess-danger)] font-bold' : ''}>
                              {new Date(due).toLocaleDateString('pt-BR', {
                                day: '2-digit',
                                month: '2-digit',
                              })}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
