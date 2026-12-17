// src/components/analytics/EntityStageGroupsList.tsx
'use client';

import React, { useState } from 'react';
import { Check, ChevronDown, ChevronRight } from 'lucide-react';
import { AssigneeBadge } from '@/components/shared/AssigneeBadge';
import { PriorityBadge } from '@/components/tessera/PriorityBadge';
import { StatusBadge } from '@/components/tessera/StatusBadge';
import { resolveWorkItemCover } from '@/lib/tessera/coverMedia';
import type { WorkItemStageGroup } from './analyticsTypes';

interface EntityStageGroupsListProps {
  groups: WorkItemStageGroup[];
  isBulkMode: boolean;
  selectedIds: string[];
  isManager: boolean;
  onToggleSelect: (id: string) => void;
  onInspectItem: (id: string) => void;
  onCompleteItem: (id: string) => void;
}

export const EntityStageGroupsList: React.FC<EntityStageGroupsListProps> = ({
  groups,
  isBulkMode,
  selectedIds,
  isManager,
  onToggleSelect,
  onInspectItem,
  onCompleteItem,
}) => {
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  if (groups.length === 0) {
    return (
      <div className="py-12 text-center space-y-2">
        <p className="text-xs italic text-[var(--color-atelier-grafite)]/55">
          Nenhuma demanda registrada para esta seleção.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {groups.map(group => {
        const collapsed = Boolean(collapsedGroups[group.id]);
        const pct = group.items.length > 0 ? Math.round((group.doneCount / group.items.length) * 100) : 0;

        return (
          <div
            key={group.id}
            className="rounded-2xl border border-[var(--color-atelier-grafite)]/10 bg-white/65 dark:bg-white/[0.04] [.theme-veronna_&]:bg-white/[0.05] overflow-hidden"
          >
            <button
              type="button"
              onClick={() => setCollapsedGroups(prev => ({ ...prev, [group.id]: !prev[group.id] }))}
              className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left border-b border-[var(--color-atelier-grafite)]/8 hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition"
            >
              <div className="flex items-center gap-2 min-w-0">
                {collapsed ? <ChevronRight className="w-3.5 h-3.5 shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 shrink-0" />}
                <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-[var(--color-atelier-terracota)] truncate">
                  {group.label}
                </span>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <div className="hidden sm:block w-16 h-1 rounded-full bg-[var(--color-atelier-grafite)]/10 overflow-hidden">
                  <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${pct}%` }} />
                </div>
                <span className="text-[11px] font-semibold tabular-nums text-[var(--color-atelier-grafite)]/65">
                  {group.doneCount}/{group.items.length}
                </span>
              </div>
            </button>

            {!collapsed && (
              <div className="divide-y divide-[var(--color-atelier-grafite)]/8">
                {group.items.map(item => {
                  const checked = selectedIds.includes(item.id);
                  const cover = resolveWorkItemCover(item);
                  const due = item.internal_due_at || item.due_at;
                  const dueStr = due ? String(due).slice(0, 10).split('-').reverse().slice(0, 2).join('/') : null;

                  return (
                    <div
                      key={item.id}
                      onClick={() => (isBulkMode ? onToggleSelect(item.id) : onInspectItem(item.id))}
                      className={`px-4 py-2.5 flex items-center justify-between gap-3 cursor-pointer transition ${
                        checked
                          ? 'bg-[var(--color-veronna-bordo)]/[0.08]'
                          : 'hover:bg-white/75 dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {isBulkMode && (
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => onToggleSelect(item.id)}
                            onClick={e => e.stopPropagation()}
                            className="rounded accent-[var(--color-veronna-bordo)]"
                          />
                        )}

                        {cover && !cover.isPdf && (
                          <img
                            src={cover.url}
                            alt={item.title}
                            className="w-10 h-10 rounded-lg object-cover border border-[var(--color-atelier-grafite)]/10 shrink-0"
                          />
                        )}

                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[var(--color-atelier-grafite)] truncate">
                            {item.title}
                          </p>
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            <StatusBadge status={item.status_id} size="sm" />
                            <PriorityBadge priority={item.priority} size="sm" />
                            {dueStr && (
                              <span className="text-[10px] text-[var(--color-atelier-grafite)]/55 tabular-nums">
                                Prazo {dueStr}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0" onClick={e => e.stopPropagation()}>
                        <AssigneeBadge
                          name={item.owner_name}
                          avatarUrl={item.owner_avatar}
                          size="xs"
                          firstNameOnly
                          nameClassName="text-[11px] font-medium max-w-[90px]"
                        />
                        {isManager && item.status_id !== 'done' && item.status_id !== 'canceled' && (
                          <button
                            type="button"
                            onClick={() => onCompleteItem(item.id)}
                            title="Concluir demanda"
                            className="p-1.5 rounded-full border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-600 hover:text-white transition"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
