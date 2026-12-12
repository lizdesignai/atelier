'use client';

import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight, Flame, Lock } from 'lucide-react';
import { AssigneeBadge } from '@/components/shared/AssigneeBadge';
import { ClientTagsPills } from '@/components/shared/ClientTagsPills';
import type { ItemMlBadge } from '@/lib/tessera/mlInsightBridge';
import type { TesseraWorkItem } from '@/lib/tessera/types';
import { PriorityBadge } from '../PriorityBadge';
import { StatusBadge } from '../StatusBadge';

interface ProjectsListViewProps {
  items: TesseraWorkItem[];
  mlByItemId: Map<string, ItemMlBadge>;
  onSelectItem: (itemId: string) => void;
}

export const ProjectsListView: React.FC<ProjectsListViewProps> = ({
  items,
  mlByItemId,
  onSelectItem,
}) => {
  return (
    <div className="flex-1 min-h-0 tess-card overflow-hidden flex flex-col">
      <div className="flex-1 min-h-0 overflow-auto custom-scrollbar">
        <table className="w-full text-left border-collapse">
          <thead className="sticky top-0 z-10 bg-[var(--color-atelier-creme)] border-b border-[var(--color-atelier-grafite)]/12 text-[10px] uppercase tracking-[0.16em] text-[var(--color-atelier-grafite)]/70">
            <tr>
              <th className="py-2.5 px-4">Demanda</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3">Prioridade</th>
              <th className="py-2.5 px-3">Projeto / Cliente</th>
              <th className="py-2.5 px-3">Responsável</th>
              <th className="py-2.5 px-3">ML</th>
              <th className="py-2.5 px-3">Esforço</th>
              <th className="py-2.5 px-3">Prazo</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-atelier-grafite)]/10 text-xs">
            {items.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-[var(--color-atelier-grafite)]/55">
                  Nenhum item encontrado para os filtros selecionados.
                </td>
              </tr>
            ) : (
              items.map(item => {
                const ml = mlByItemId.get(item.id);
                const due = item.internal_due_at || item.due_at;
                const isOverdue =
                  due &&
                  !['done', 'canceled'].includes(item.status_id) &&
                  new Date(due).getTime() < Date.now();
                return (
                  <tr
                    key={item.id}
                    onClick={() => onSelectItem(item.id)}
                    className="hover:bg-[var(--color-atelier-grafite)]/[0.06] cursor-pointer transition"
                  >
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2">
                        {item.blocked_at && <Lock className="w-3.5 h-3.5 text-[var(--tess-danger)] shrink-0" />}
                        {item.urgency_override && <Flame className="w-3.5 h-3.5 text-[var(--tess-accent-text)] shrink-0" />}
                        <span className="font-medium text-[var(--color-atelier-grafite)]">{item.title}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <StatusBadge status={item.status_id} size="sm" />
                    </td>
                    <td className="py-2.5 px-3">
                      <PriorityBadge priority={item.priority} size="sm" showLabel={false} />
                    </td>
                    <td className="py-2.5 px-3 text-[var(--color-atelier-grafite)]/85">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span>{item.project_title || 'Studio'}</span>
                        <ClientTagsPills tags={item.client_tags} mode="critical" size="xs" />
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <AssigneeBadge
                        name={item.owner_name}
                        avatarUrl={item.owner_avatar}
                        size="xs"
                        emptyLabel="Sem dono"
                        className="max-w-[160px]"
                      />
                    </td>
                    <td className="py-2.5 px-3">
                      {ml ? (
                        <span
                          title={ml.reason}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums ${
                            ml.riskLevel === 'high'
                              ? 'bg-rose-500/15 text-rose-700'
                              : ml.riskLevel === 'medium'
                                ? 'bg-amber-500/15 text-amber-700'
                                : 'bg-emerald-500/10 text-emerald-700'
                          }`}
                        >
                          {ml.label}
                        </span>
                      ) : (
                        <span className="text-[var(--color-atelier-grafite)]/45">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-[var(--color-atelier-grafite)]/70 font-roboto tabular-nums text-[11px]">
                      {item.actual_minutes}m / {item.estimate_minutes}m
                    </td>
                    <td className="py-2.5 px-3 font-roboto tabular-nums">
                      {due ? (
                        <span className={isOverdue ? 'text-[var(--tess-danger)] font-semibold' : 'text-[var(--color-atelier-grafite)]/85'}>
                          {new Date(due).toLocaleDateString('pt-BR')}
                        </span>
                      ) : (
                        <span className="text-[var(--color-atelier-grafite)]/55">—</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

interface ProjectsCalendarViewProps {
  items: TesseraWorkItem[];
  calMonth: Date;
  onChangeMonth: (next: Date) => void;
  onSelectItem: (itemId: string) => void;
}

export const ProjectsCalendarView: React.FC<ProjectsCalendarViewProps> = ({
  items,
  calMonth,
  onChangeMonth,
  onSelectItem,
}) => {
  const calendarDays = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ dateStr: string | null; dayNumber: number | null; items: TesseraWorkItem[] }> = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ dateStr: null, dayNumber: null, items: [] });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayItems = items.filter(it => {
        const ref = it.internal_due_at || it.due_at;
        return ref && ref.slice(0, 10) === dateStr;
      });
      cells.push({ dateStr, dayNumber: d, items: dayItems });
    }
    return cells;
  }, [calMonth, items]);

  return (
    <div className="flex-1 min-h-0 tess-card p-4 flex flex-col gap-3 overflow-hidden">
      <div className="shrink-0 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[var(--color-atelier-grafite)] capitalize">
          {calMonth.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
        </h3>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))}
            className="p-1.5 rounded-lg tess-surface border border-[var(--color-atelier-grafite)]/12"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              onChangeMonth(new Date(now.getFullYear(), now.getMonth(), 1));
            }}
            className="px-3 py-1 rounded-lg tess-surface border border-[var(--color-atelier-grafite)]/12 text-xs"
          >
            Mês Atual
          </button>
          <button
            type="button"
            onClick={() => onChangeMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))}
            className="p-1.5 rounded-lg tess-surface border border-[var(--color-atelier-grafite)]/12"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="shrink-0 grid grid-cols-7 gap-2 text-center text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--color-atelier-grafite)]/65">
        <div>Dom</div><div>Seg</div><div>Ter</div><div>Qua</div><div>Qui</div><div>Sex</div><div>Sáb</div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 grid grid-cols-7 gap-2 auto-rows-fr">
        {calendarDays.map((cell, idx) => (
          <div
            key={idx}
            className={`min-h-[100px] rounded-xl p-2 border flex flex-col gap-1 ${
              cell.dayNumber
                ? 'bg-[var(--color-atelier-creme)]/70 border-[var(--color-atelier-grafite)]/12'
                : 'bg-[var(--color-atelier-creme)]/20 border-[var(--color-atelier-grafite)]/8'
            }`}
          >
            {cell.dayNumber && (
              <div className="text-[11px] font-roboto tabular-nums text-[var(--color-atelier-grafite)]/70 flex items-center justify-between">
                <span>{cell.dayNumber}</span>
                {cell.items.length > 0 && (
                  <span className="text-[10px] px-1.5 rounded tess-surface text-[var(--tess-accent-text)]">
                    {cell.items.length}
                  </span>
                )}
              </div>
            )}
            <div className="space-y-1 overflow-y-auto custom-scrollbar flex-1">
              {cell.items.map(it => (
                <button
                  key={it.id}
                  type="button"
                  onClick={() => onSelectItem(it.id)}
                  className="w-full text-left px-2 py-1 rounded tess-surface hover:bg-[var(--color-atelier-grafite)]/[0.08] border border-[var(--color-atelier-grafite)]/12 text-[10px] text-[var(--color-atelier-grafite)] truncate block"
                >
                  {it.title}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
