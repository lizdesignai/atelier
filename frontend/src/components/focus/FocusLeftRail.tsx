// src/components/focus/FocusLeftRail.tsx
'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, ChevronDown, Search, X } from 'lucide-react';
import { ClientEdgePhoto } from '@/components/clientes/ClientAvatar';
import type { FocusAssignedClient } from '@/lib/tessera/workTypes';
import type { FocusMonthCalendarModel, UnifiedFocusPayload } from './focusTypes';
import { FocusMonthCalendar } from './FocusMonthCalendar';
import { FocusPortraitDesk } from './FocusPortraitDesk';

interface FocusLeftRailProps {
  board: UnifiedFocusPayload;
  isViewingSelf: boolean;
  liveSeconds: number;
  ownerFilter: string;
  selectedClient: FocusAssignedClient | null;
  selectedDate: string | null;
  searchQuery: string;
  todayOnly: boolean;
  monthModel: FocusMonthCalendarModel;
  onOwnerChange: (id: string) => void;
  onStopSession: () => void;
  onSelectClient: (client: FocusAssignedClient | null) => void;
  onSelectDate: (ymd: string | null) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onSearchChange: (q: string) => void;
  onToggleTodayOnly: (todayOnly: boolean) => void;
}

export const FocusLeftRail: React.FC<FocusLeftRailProps> = ({
  board,
  isViewingSelf,
  liveSeconds,
  ownerFilter,
  selectedClient,
  selectedDate,
  searchQuery,
  todayOnly,
  monthModel,
  onOwnerChange,
  onStopSession,
  onSelectClient,
  onSelectDate,
  onPrevMonth,
  onNextMonth,
  onSearchChange,
  onToggleTodayOnly,
}) => {
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const assignedClients = board.assigned_clients || [];
  const showSearchInput = searchOpen || Boolean(searchQuery);

  return (
    <aside className="hidden lg:flex flex-col gap-2.5 w-[310px] xl:w-[330px] shrink-0 h-full min-h-0 overflow-hidden">
      <FocusPortraitDesk
        board={board}
        isViewingSelf={isViewingSelf}
        liveSeconds={liveSeconds}
        ownerFilter={ownerFilter}
        onOwnerChange={onOwnerChange}
        onStopSession={onStopSession}
      />

      {/* Gatilho do Calendário (oculto por padrão, expansível) */}
      <div className="shrink-0 space-y-2">
        <button
          type="button"
          onClick={() => setCalendarOpen(prev => !prev)}
          className="w-full flex items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-[var(--panel-bg)] backdrop-blur-xl border border-[var(--panel-border)] hover:border-[var(--color-atelier-terracota)]/35 text-xs font-semibold text-[var(--color-atelier-grafite)] transition"
        >
          <span className="inline-flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-[var(--color-atelier-terracota)]" />
            <span>{calendarOpen ? 'Ocultar Calendário' : 'Exibir Calendário'}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            {selectedDate && (
              <span className="px-2 py-0.5 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-[10px] font-bold tabular-nums">
                {selectedDate.split('-').reverse().slice(0, 2).join('/')}
              </span>
            )}
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${calendarOpen ? 'rotate-180' : ''}`} />
          </span>
        </button>

        <AnimatePresence initial={false}>
          {calendarOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="overflow-hidden"
            >
              <FocusMonthCalendar
                model={monthModel}
                selectedDate={selectedDate}
                onPrevMonth={onPrevMonth}
                onNextMonth={onNextMonth}
                onSelectDate={onSelectDate}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Painel Inteiro de Filtros & Carteira do Colaborador */}
      <section className="flex-1 min-h-0 flex flex-col rounded-[1.5rem] bg-[var(--panel-bg)] backdrop-blur-2xl border border-[var(--panel-border)] p-3 gap-2.5 overflow-hidden">
        {/* Linha Única: Fila Completa + Só Hoje + Ícone/Campo de Pesquisa */}
        <div className="shrink-0 flex items-center gap-1.5">
          {showSearchInput ? (
            <div className="relative flex-1 flex items-center">
              <Search className="w-3.5 h-3.5 text-[var(--color-atelier-terracota)] absolute left-3 pointer-events-none" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={e => onSearchChange(e.target.value)}
                onBlur={() => {
                  if (!searchQuery.trim()) setSearchOpen(false);
                }}
                placeholder="Buscar demanda ou cliente..."
                className="w-full pl-8 pr-8 py-1.5 rounded-xl text-xs bg-white/80 dark:bg-white/[0.07] [.theme-veronna_&]:bg-white/[0.08] border border-[var(--color-atelier-terracota)]/35 text-[var(--color-atelier-grafite)] placeholder:text-[var(--color-atelier-grafite)]/45 outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  setSearchOpen(false);
                }}
                title="Fechar busca"
                className="absolute right-2.5 text-[var(--color-atelier-grafite)]/50 hover:text-[var(--color-atelier-grafite)]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <>
              <div className="flex-1 grid grid-cols-2 gap-1 p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-[var(--color-atelier-grafite)]/10">
                {([
                  { id: false, label: 'Fila Completa' },
                  { id: true, label: 'Só Hoje' },
                ] as const).map(opt => {
                  const active = todayOnly === opt.id;
                  return (
                    <button
                      key={String(opt.id)}
                      type="button"
                      onClick={() => onToggleTodayOnly(opt.id)}
                      className={`relative py-1.5 rounded-lg text-[11px] font-semibold transition-colors z-10 ${
                        active ? 'text-[#FAF7F2]' : 'text-[var(--color-atelier-grafite)]/70'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="focus-scope-pill"
                          className="absolute inset-0 rounded-lg bg-[var(--color-veronna-navy)] -z-10"
                          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        />
                      )}
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                title="Buscar demandas ou clientes"
                className="w-9 h-9 rounded-xl shrink-0 flex items-center justify-center bg-black/[0.04] dark:bg-white/[0.05] border border-[var(--color-atelier-grafite)]/10 text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-terracota)] hover:border-[var(--color-atelier-terracota)]/35 transition cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>

        {assignedClients.length > 0 && (
          <div className="flex-1 min-h-0 flex flex-col pt-1.5 border-t border-[var(--color-atelier-grafite)]/10 overflow-hidden">
            <span className="shrink-0 text-[9.5px] font-bold uppercase tracking-[0.18em] text-[var(--color-atelier-grafite)]/50 px-1 block mb-1.5">
              Contas Atribuídas ({assignedClients.length})
            </span>

            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-1.5 pr-0.5">
              <button
                type="button"
                onClick={() => onSelectClient(null)}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition ${
                  !selectedClient
                    ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2] font-semibold'
                    : 'text-[var(--color-atelier-grafite)]/75 hover:bg-white/60 dark:hover:bg-white/[0.06]'
                }`}
              >
                <span>Todas as contas</span>
              </button>

              {assignedClients.map(client => {
                const active = selectedClient?.id === client.id && selectedClient?.kind === client.kind;
                return (
                  <button
                    key={`${client.kind}:${client.id}`}
                    type="button"
                    onClick={() => onSelectClient(active ? null : client)}
                    className={`w-full flex items-stretch overflow-hidden rounded-xl p-0 min-h-[44px] border text-left transition ${
                      active
                        ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2] border-[var(--color-veronna-navy)] font-semibold'
                        : 'bg-white/60 dark:bg-white/[0.04] border-[var(--color-atelier-grafite)]/[0.08] text-[var(--color-atelier-grafite)]/85 hover:bg-white/85 dark:hover:bg-white/[0.07]'
                    }`}
                  >
                    <ClientEdgePhoto
                      name={client.name}
                      avatarUrl={client.avatar_url}
                      className="w-12 self-stretch"
                    />
                    <span className="flex-1 min-w-0 px-2.5 py-1.5 flex items-center justify-between gap-2">
                      <span className="text-xs truncate">{client.name}</span>
                      {client.open_count > 0 && (
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums shrink-0 ${
                            active ? 'bg-white/20 text-white' : 'bg-[var(--color-veronna-navy)]/10 text-[var(--color-veronna-navy)]'
                          }`}
                        >
                          {client.open_count}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </aside>
  );
};
