// src/components/focus/FocusMobileView.tsx
'use client';

import React, { useState } from 'react';
import { CalendarDays, ChevronDown, Square } from 'lucide-react';
import { AssigneeAvatar } from '@/components/shared/AssigneeBadge';
import {
  formatTimer,
  type FocusColumnId,
  type FocusColumns,
  type FocusKanbanCardEntry,
  type FocusMonthCalendarModel,
  type UnifiedFocusPayload,
} from './focusTypes';
import { FocusMonthCalendar } from './FocusMonthCalendar';
import { FocusWorkItemCard } from './FocusWorkItemCard';

interface FocusMobileViewProps {
  board: UnifiedFocusPayload;
  columns: FocusColumns;
  liveSeconds: number;
  isViewingSelf: boolean;
  isManager: boolean;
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

const MOBILE_TABS: Array<{ id: FocusColumnId; label: string }> = [
  { id: 'todo', label: 'A Fazer' },
  { id: 'internal_review', label: 'Rev. Interna' },
  { id: 'client_approval', label: 'Cliente' },
  { id: 'done', label: 'Concluídas' },
];

export const FocusMobileView: React.FC<FocusMobileViewProps> = ({
  board,
  columns,
  liveSeconds,
  isViewingSelf,
  isManager,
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
  onForceToday,
  onClearForce,
}) => {
  const [activeTab, setActiveTab] = useState<FocusColumnId>('todo');
  const [calOpen, setCalOpen] = useState(false);

  const activeMember = board.members.find(m => m.id === board.target_owner_id);
  const list = columns[activeTab];

  return (
    <div className="flex lg:hidden flex-col flex-1 min-h-0 gap-2.5">
      {/* Cartão Compacto de Identidade no Mobile */}
      <div className="shrink-0 flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#0D1D30] text-[#FAF7F2]">
        <div className="flex items-center gap-2.5 min-w-0">
          <AssigneeAvatar
            name={activeMember?.name || board.viewer.name || 'Membro'}
            avatarUrl={activeMember?.avatar_url}
            size="sm"
          />
          <div className="min-w-0">
            <p className="text-xs font-semibold truncate">{activeMember?.name || board.viewer.name}</p>
            <p className="text-[10px] text-white/65 truncate">
              {board.active_session
                ? `Em foco · ${formatTimer(liveSeconds)}`
                : `${columns.todo.length} demandas na fila`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setCalOpen(o => !o)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/12 text-[10px] font-semibold"
          >
            <CalendarDays className="w-3 h-3" />
            <ChevronDown className={`w-3 h-3 transition-transform ${calOpen ? 'rotate-180' : ''}`} />
          </button>

          {board.active_session && isViewingSelf && (
            <button
              type="button"
              onClick={onStopSession}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-emerald-500 text-white text-[10px] font-bold"
            >
              <Square className="w-2.5 h-2.5 fill-current" /> Parar
            </button>
          )}
        </div>
      </div>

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

      <div className="shrink-0 grid grid-cols-4 gap-1 p-1 rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)]">
        {MOBILE_TABS.map(tab => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`py-1.5 px-1 rounded-xl text-[10.5px] font-semibold transition flex items-center justify-center gap-1 ${
                active
                  ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2]'
                  : 'text-[var(--color-atelier-grafite)]/70'
              }`}
            >
              <span className="truncate">{tab.label}</span>
              <span className="text-[9.5px] opacity-80 tabular-nums">{columns[tab.id].length}</span>
            </button>
          );
        })}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-2.5 pb-16">
        {list.length === 0 ? (
          <div className="py-12 text-center text-xs italic text-[var(--color-atelier-grafite)]/50">
            Nenhuma demanda nesta fila.
          </div>
        ) : (
          list.map(entry => {
            const isActive = board.active_session?.work_item_id === entry.item.id;
            return (
              <FocusWorkItemCard
                key={entry.item.id}
                entry={entry}
                draggable={false}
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
              />
            );
          })
        )}
      </div>
    </div>
  );
};
