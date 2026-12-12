// src/components/focus/FocusKanbanBoard.tsx
'use client';

import React, { useState } from 'react';
import { CheckCheck, Loader2 } from 'lucide-react';
import type { TesseraWorkItem } from '@/lib/tessera/types';
import {
  type FocusColumnId,
  type FocusColumns,
  type FocusKanbanCardEntry,
} from './focusTypes';
import { FocusWorkItemCard } from './FocusWorkItemCard';

interface FocusKanbanBoardProps {
  columns: FocusColumns;
  activeWorkItemId: string | null;
  liveSeconds: number;
  isViewingSelf: boolean;
  isManager: boolean;
  isBulkApproving: boolean;
  onOpenDetail: (itemId: string) => void;
  onStartSession: (itemId: string) => void;
  onStopSession: () => void;
  onSendToReview: (entry: FocusKanbanCardEntry) => void;
  onApproveToClient: (entry: FocusKanbanCardEntry) => void;
  onCompleteItem: (entry: FocusKanbanCardEntry) => void;
  onForceToday: (id: string, title: string) => void;
  onClearForce: (id: string) => void;
  onMoveColumn: (item: TesseraWorkItem, target: FocusColumnId) => void;
  onBulkApproveReview: () => void;
}

const COLUMN_DEFS: Array<{
  id: FocusColumnId;
  title: string;
  subtitle: string;
  dot: string;
}> = [
  { id: 'todo', title: 'A Fazer', subtitle: 'Execução ao vivo · Fila', dot: 'bg-[#142C48] dark:bg-[#70BFFF]' },
  { id: 'internal_review', title: 'Revisão Interna', subtitle: 'Aprovação do gestor', dot: 'bg-amber-500' },
  { id: 'client_approval', title: 'Aprovação do Cliente', subtitle: 'Cockpit & Portal', dot: 'bg-[var(--color-veronna-bordo)]' },
  { id: 'done', title: 'Concluídas', subtitle: 'Entregas do mês', dot: 'bg-emerald-500' },
];

export const FocusKanbanBoard: React.FC<FocusKanbanBoardProps> = ({
  columns,
  activeWorkItemId,
  liveSeconds,
  isViewingSelf,
  isManager,
  isBulkApproving,
  onOpenDetail,
  onStartSession,
  onStopSession,
  onSendToReview,
  onApproveToClient,
  onCompleteItem,
  onForceToday,
  onClearForce,
  onMoveColumn,
  onBulkApproveReview,
}) => {
  const [dragOverCol, setDragOverCol] = useState<FocusColumnId | null>(null);

  const allEntries = [
    ...columns.todo,
    ...columns.internal_review,
    ...columns.client_approval,
    ...columns.done,
  ];

  const handleDragStart = (e: React.DragEvent, itemId: string) => {
    e.dataTransfer.setData('text/plain', itemId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDrop = (e: React.DragEvent, colId: FocusColumnId) => {
    e.preventDefault();
    setDragOverCol(null);
    const itemId = e.dataTransfer.getData('text/plain');
    const found = allEntries.find(c => c.item.id === itemId);
    if (found) onMoveColumn(found.item, colId);
  };

  return (
    <div className="hidden lg:grid grid-cols-4 gap-3.5 flex-1 min-h-0 overflow-hidden">
      {COLUMN_DEFS.map(col => {
        const list = columns[col.id];
        const isDragOver = dragOverCol === col.id;

        return (
          <section
            key={col.id}
            onDragOver={e => {
              e.preventDefault();
              if (dragOverCol !== col.id) setDragOverCol(col.id);
            }}
            onDragLeave={() => setDragOverCol(curr => (curr === col.id ? null : curr))}
            onDrop={e => handleDrop(e, col.id)}
            className={`flex flex-col min-h-0 rounded-[1.75rem] border backdrop-blur-2xl overflow-hidden transition-colors ${
              isDragOver
                ? 'bg-[var(--color-veronna-navy)]/10 border-[var(--color-veronna-navy)]/45'
                : 'bg-[var(--panel-bg)] border-[var(--panel-border)] shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_14px_36px_-16px_rgba(13,29,48,0.12)]'
            }`}
          >
            <div className="shrink-0 px-4 py-3 border-b border-[var(--color-atelier-grafite)]/10 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${col.dot}`} />
                  <h3 className="font-elegant text-base tracking-wide text-[var(--color-atelier-grafite)] leading-none">
                    {col.title}
                  </h3>
                  <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-[var(--color-atelier-grafite)]/[0.07] text-[var(--color-atelier-grafite)]/80 tabular-nums">
                    {list.length}
                  </span>
                </div>
                <p className="text-[10px] text-[var(--color-atelier-grafite)]/50 mt-1 truncate">
                  {col.subtitle}
                </p>
              </div>

              {col.id === 'internal_review' && isManager && list.length > 0 && (
                <button
                  type="button"
                  disabled={isBulkApproving}
                  onClick={onBulkApproveReview}
                  title="Aprovar todas em Revisão Interna"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-semibold hover:opacity-90 disabled:opacity-50 shrink-0"
                >
                  {isBulkApproving ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCheck className="w-3 h-3" />}
                  Aprovar
                </button>
              )}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-2.5 space-y-2.5">
              {list.length === 0 ? (
                <div className="h-28 flex items-center justify-center text-center px-3">
                  <p className="text-xs italic text-[var(--color-atelier-grafite)]/45">
                    Nenhuma demanda nesta coluna.
                  </p>
                </div>
              ) : (
                list.map(entry => {
                  const isActive = activeWorkItemId === entry.item.id;
                  return (
                    <FocusWorkItemCard
                      key={entry.item.id}
                      entry={entry}
                      isActiveSession={isActive}
                      liveSeconds={isActive ? liveSeconds : 0}
                      isViewingSelf={isViewingSelf}
                      isManager={isManager}
                      onOpenDetail={onOpenDetail}
                      onStartSession={onStartSession}
                      onStopSession={onStopSession}
                      onSendToReview={onSendToReview}
                      onApproveToClient={onApproveToClient}
                      onCompleteItem={onCompleteItem}
                      onForceToday={onForceToday}
                      onClearForce={onClearForce}
                      onDragStart={handleDragStart}
                    />
                  );
                })
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
};
