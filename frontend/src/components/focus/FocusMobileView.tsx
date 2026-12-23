// src/components/focus/FocusMobileView.tsx
'use client';

import React, { useMemo, useState } from 'react';
import { QuickResolveSheet, type QuickResolveTarget } from '@/components/mobile/QuickResolveSheet';
import {
  type FocusColumnId,
  type FocusColumns,
  type FocusKanbanCardEntry,
  type FocusMonthCalendarModel,
  type UnifiedFocusPayload,
} from './focusTypes';
import { FocusMobileCard } from './FocusMobileCard';
import { FocusMobileHeader } from './FocusMobileHeader';
import { FocusMobileLiveTicket } from './FocusMobileLiveTicket';
import { FocusMonthCalendar } from './FocusMonthCalendar';

interface FocusMobileViewProps {
  board: UnifiedFocusPayload;
  columns: FocusColumns;
  liveSeconds: number;
  isViewingSelf: boolean;
  isManager: boolean;
  embeddedInTessera?: boolean;
  ownerFilter?: string;
  onOwnerChange?: (ownerId: string) => void;
  onRefresh?: () => void;
  selectedDate: string | null;
  monthModel: FocusMonthCalendarModel;
  onSelectDate: (ymd: string | null) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onOpenDetail: (itemId: string) => void;
  onStartSession: (itemId: string) => void;
  onStopSession: () => void;
  onSendToReview: (entry: FocusKanbanCardEntry) => void;
  onApproveToClient: (entry: FocusKanbanCardEntry) => void;
  onCompleteItem: (entry: FocusKanbanCardEntry) => void;
  onForceToday: (id: string, title: string) => void;
  onClearForce: (id: string) => void;
}

type QuickFilter = 'all' | 'today' | 'blocked';

const MOBILE_TABS: Array<{ id: FocusColumnId; label: string }> = [
  { id: 'todo', label: 'A Fazer' },
  { id: 'internal_review', label: 'Revisão' },
  { id: 'client_approval', label: 'Cliente' },
  { id: 'done', label: 'Feitas' },
];

export const FocusMobileView: React.FC<FocusMobileViewProps> = ({
  board,
  columns,
  liveSeconds,
  isViewingSelf,
  isManager,
  embeddedInTessera = false,
  ownerFilter,
  onOwnerChange,
  onRefresh,
  selectedDate,
  monthModel,
  onSelectDate,
  onPrevMonth,
  onNextMonth,
  onOpenDetail,
  onStartSession,
  onStopSession,
  onSendToReview,
  onApproveToClient,
  onCompleteItem,
}) => {
  const [activeTab, setActiveTab] = useState<FocusColumnId>('todo');
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');
  const [calOpen, setCalOpen] = useState(false);
  const [resolveTarget, setResolveTarget] = useState<QuickResolveTarget | null>(null);

  const activeEntry = useMemo(() => {
    const activeId = board.active_session?.work_item_id;
    if (!activeId) return null;
    for (const col of Object.values(columns)) {
      const found = col.find((e) => e.item.id === activeId);
      if (found) return found;
    }
    return null;
  }, [board.active_session?.work_item_id, columns]);

  const list = useMemo(() => {
    const raw = columns[activeTab];
    if (quickFilter === 'today') return raw.filter((e) => e.isToday || e.forced);
    if (quickFilter === 'blocked') return raw.filter((e) => Boolean(e.item.blocked_at));
    return raw;
  }, [columns, activeTab, quickFilter]);

  const blockedCount = useMemo(
    () => columns[activeTab].filter((e) => Boolean(e.item.blocked_at)).length,
    [columns, activeTab],
  );
  const todayCount = useMemo(
    () => columns.todo.filter((e) => e.isToday || e.forced).length,
    [columns.todo],
  );
  const totalBlockedTodo = useMemo(
    () => columns.todo.filter((e) => Boolean(e.item.blocked_at)).length,
    [columns.todo],
  );

  const openQuickActions = (entry: FocusKanbanCardEntry) => {
    const it = entry.item;
    setResolveTarget({
      id: it.id,
      title: it.title,
      status_id: it.status_id,
      client_name: it.subclient_name || it.project_title || it.client_name || 'Studio Veronna',
      owner_id: it.owner_id,
      owner_name: it.owner_name,
      is_mine: it.owner_id === board.viewer.id,
      is_live: board.active_session?.work_item_id === it.id,
      is_blocked: Boolean(it.blocked_at),
      blocked_at: it.blocked_at,
      blocked_reason: it.blocked_reason,
      updated_at: it.updated_at,
      priority: it.priority,
    });
  };

  return (
    <div className="flex lg:hidden flex-col flex-1 min-h-0 gap-3.5 pt-0.5">
      <FocusMobileHeader
        board={board}
        embeddedInTessera={embeddedInTessera}
        isManager={isManager}
        ownerFilter={ownerFilter}
        onOwnerChange={onOwnerChange}
        todoCount={columns.todo.length}
        todayCount={todayCount}
        doneCount={columns.done.length}
        totalBlockedTodo={totalBlockedTodo}
        selectedDate={selectedDate}
        onSelectDate={onSelectDate}
        calOpen={calOpen}
        onToggleCalendar={() => setCalOpen((o) => !o)}
      />

      {/* Ordem de Serviço ao vivo (quando houver sessão rodando) */}
      {board.active_session && (
        <FocusMobileLiveTicket
          activeEntry={activeEntry}
          liveSeconds={liveSeconds}
          isViewingSelf={isViewingSelf}
          onStopSession={onStopSession}
          onSendToReview={onSendToReview}
        />
      )}

      {calOpen && (
        <div className="shrink-0">
          <FocusMonthCalendar
            model={monthModel}
            selectedDate={selectedDate}
            onPrevMonth={onPrevMonth}
            onNextMonth={onNextMonth}
            onSelectDate={onSelectDate}
          />
        </div>
      )}

      {/* Abas editoriais sublinhadas */}
      <div className="shrink-0 flex items-center justify-between gap-2 border-b border-[var(--color-atelier-grafite)]/12">
        {MOBILE_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`pb-2 px-0.5 text-[12.5px] transition inline-flex items-baseline gap-1 cursor-pointer ${
                active
                  ? 'font-semibold text-[var(--color-veronna-bordo)] dark:text-[var(--tess-accent-text)] border-b-2 border-current -mb-px'
                  : 'text-[var(--color-atelier-grafite)]/55'
              }`}
            >
              <span>{tab.label}</span>
              <span className="text-[9.5px] font-analog opacity-75 tabular-nums">
                {columns[tab.id].length}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filtros textuais */}
      <div className="shrink-0 flex items-center gap-4 text-[11px]">
        {([
          { id: 'all', label: 'Tudo' },
          { id: 'today', label: `Hoje${todayCount ? ` · ${todayCount}` : ''}` },
          { id: 'blocked', label: `Bloqueados${blockedCount ? ` · ${blockedCount}` : ''}` },
        ] as const).map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setQuickFilter(f.id)}
            className={`transition cursor-pointer ${
              quickFilter === f.id
                ? 'font-semibold text-[var(--color-atelier-grafite)] underline underline-offset-4'
                : 'text-[var(--color-atelier-grafite)]/50'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-2.5 pb-dock-safe">
        {quickFilter === 'today' && activeTab === 'todo' && list.length === 0 && columns.done.length > 0 ? (
          <div className="atelier-diary-paper border border-[var(--diary-border)] rounded-2xl px-4 py-5 text-center">
            <p className="font-elegant italic text-[1.2rem] text-[var(--color-atelier-grafite)]">
              Dia concluído.
            </p>
            <p className="text-[11.5px] text-[var(--color-atelier-grafite)]/60 mt-1">
              Todas as demandas marcadas para hoje já avançaram.
            </p>
          </div>
        ) : list.length === 0 ? (
          <p className="py-10 text-center font-elegant italic text-[1.05rem] text-[var(--color-atelier-grafite)]/50">
            Nenhuma demanda nesta fila.
          </p>
        ) : (
          list.map((entry) => (
            <FocusMobileCard
              key={entry.item.id}
              entry={entry}
              isActiveSession={board.active_session?.work_item_id === entry.item.id}
              liveSeconds={board.active_session?.work_item_id === entry.item.id ? liveSeconds : 0}
              isViewingSelf={isViewingSelf}
              isManager={isManager}
              onOpenDetail={onOpenDetail}
              onStartSession={onStartSession}
              onStopSession={onStopSession}
              onSendToReview={onSendToReview}
              onApproveToClient={onApproveToClient}
              onCompleteItem={onCompleteItem}
              onQuickActions={openQuickActions}
            />
          ))
        )}
      </div>

      <QuickResolveSheet
        target={resolveTarget}
        viewerId={board.viewer.id}
        isManager={isManager}
        onClose={() => setResolveTarget(null)}
        onResolved={() => onRefresh?.()}
        onOpenFullDrawer={(id) => onOpenDetail(id)}
      />
    </div>
  );
};
