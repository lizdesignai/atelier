// src/components/focus/FocusMobileHeader.tsx
'use client';

import React from 'react';
import { CalendarDays, Heart, Plus, X } from 'lucide-react';
import { AssigneeAvatar } from '@/components/shared/AssigneeBadge';
import type { UnifiedFocusPayload } from './focusTypes';

const WEEKDAYS_PT = [
  'Domingo',
  'Segunda',
  'Terça',
  'Quarta',
  'Quinta',
  'Sexta',
  'Sábado',
] as const;

interface FocusMobileHeaderProps {
  board: UnifiedFocusPayload;
  embeddedInTessera: boolean;
  isManager: boolean;
  ownerFilter?: string;
  onOwnerChange?: (ownerId: string) => void;
  todoCount: number;
  todayCount: number;
  doneCount: number;
  totalBlockedTodo: number;
  selectedDate: string | null;
  onSelectDate: (ymd: string | null) => void;
  calOpen: boolean;
  onToggleCalendar: () => void;
}

export const FocusMobileHeader: React.FC<FocusMobileHeaderProps> = ({
  board,
  embeddedInTessera,
  isManager,
  ownerFilter,
  onOwnerChange,
  todoCount,
  todayCount,
  doneCount,
  totalBlockedTodo,
  selectedDate,
  onSelectDate,
  calOpen,
  onToggleCalendar,
}) => {
  const weekday = WEEKDAYS_PT[new Date().getDay()];
  const activeMember = board.members.find((m) => m.id === board.target_owner_id);

  return (
    <>
      {/* Cabeçalho editorial irmão da Home Mobile */}
      <header className="shrink-0 pr-12 space-y-1.5">
        {embeddedInTessera ? (
          <span className="tess-eyebrow block truncate">Operação · Focus</span>
        ) : (
          <span className="font-awesome text-[13px] tracking-[0.14em] text-[var(--color-atelier-grafite)]/80 inline-flex items-center gap-1.5">
            <span>Feliz {weekday}!</span>
            <Heart size={11} className="text-[#E86A92] fill-[#E86A92] shrink-0" aria-hidden="true" />
          </span>
        )}

        <div className="flex items-baseline justify-between gap-2">
          <h1 className="font-elegant text-[2rem] leading-[0.98] tracking-[-0.02em] text-[var(--color-atelier-grafite)] truncate">
            Meu <span className="italic text-[var(--tess-accent-text)]">Focus.</span>
          </h1>

          {isManager && board.members.length > 1 && onOwnerChange && (
            <select
              value={ownerFilter || board.target_owner_id || ''}
              onChange={(e) => onOwnerChange(e.target.value)}
              aria-label="Selecionar integrante"
              className="bg-transparent text-[11.5px] font-medium text-[var(--color-atelier-grafite)]/75 outline-none border-b border-[var(--color-atelier-grafite)]/20 pb-0.5 max-w-[118px] truncate cursor-pointer"
            >
              {board.members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name.split(' ')[0]}
                </option>
              ))}
            </select>
          )}
        </div>
      </header>

      {/* Faixa editorial com filetes finos */}
      <div className="shrink-0 py-2.5 border-y border-[var(--color-atelier-grafite)]/12 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <AssigneeAvatar
            name={activeMember?.name || board.viewer.name || 'Membro'}
            avatarUrl={activeMember?.avatar_url}
            size="sm"
          />
          <div className="min-w-0">
            <p className="text-[12px] text-[var(--color-atelier-grafite)]/80 truncate tabular-nums">
              {todoCount} na fila · {todayCount} hoje · {doneCount} feitas
            </p>
            {totalBlockedTodo > 0 && (
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--tess-bordo)] tabular-nums">
                {totalBlockedTodo} {totalBlockedTodo === 1 ? 'bloqueio' : 'bloqueios'}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {selectedDate && (
            <button
              type="button"
              onClick={() => onSelectDate(null)}
              className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-[var(--tess-accent-text)] cursor-pointer"
            >
              {selectedDate.split('-').reverse().slice(0, 2).join('/')}
              <X className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            onClick={onToggleCalendar}
            aria-label="Abrir calendário"
            className={`p-1 transition cursor-pointer ${calOpen ? 'text-[var(--tess-bordo)]' : 'text-[var(--color-atelier-grafite)]/65'}`}
          >
            <CalendarDays className="w-4 h-4" strokeWidth={1.7} />
          </button>
          <button
            type="button"
            onClick={() =>
              window.dispatchEvent(new CustomEvent('atelier:openQuickCapture', { detail: { tab: 'demand' } }))
            }
            className="inline-flex items-center gap-0.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--color-veronna-bordo)] dark:text-[var(--tess-accent-text)] border-b border-current pb-0.5 touch-press cursor-pointer"
          >
            <Plus className="w-3 h-3" />
            Nova
          </button>
        </div>
      </div>
    </>
  );
};
