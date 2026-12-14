// src/components/agenda/AgendaStepSchedule.tsx
'use client';

import React from 'react';
import { ArrowRight, BellRing, CalendarX2, Loader2 } from 'lucide-react';
import { AgendaMonthGrid, type MonthDaySummary } from './AgendaMonthGrid';

export interface AgendaSlot {
  startsAt: string;
  endsAt: string;
  label: string;
}

interface AgendaStepScheduleProps {
  yearMonth: string;
  selectedDate: string;
  daysSummary: MonthDaySummary[];
  loadingMonth: boolean;
  slots: AgendaSlot[];
  loadingSlots: boolean;
  blockedReason: string | null;
  blockedLabel: string | null;
  selectedSlot: AgendaSlot | null;
  joiningWaitlist: boolean;
  compact?: boolean;
  onChangeMonth: (next: string) => void;
  onSelectDate: (date: string) => void;
  onSelectSlot: (slot: AgendaSlot) => void;
  onJoinWaitlist: () => void;
  onContinue?: () => void;
}

export function AgendaStepSchedule({
  yearMonth,
  selectedDate,
  daysSummary,
  loadingMonth,
  slots,
  loadingSlots,
  blockedReason,
  blockedLabel,
  selectedSlot,
  joiningWaitlist,
  compact = false,
  onChangeMonth,
  onSelectDate,
  onSelectSlot,
  onJoinWaitlist,
  onContinue,
}: AgendaStepScheduleProps) {
  const formattedDate = new Date(`${selectedDate}T12:00:00-03:00`).toLocaleDateString('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  });

  return (
    <div className="flex-1 min-h-0 flex flex-col justify-between gap-3 overflow-hidden">
      <div className="flex-1 min-h-0 flex flex-col gap-2.5 overflow-hidden">
        <div className="shrink-0">
          <AgendaMonthGrid
            yearMonth={yearMonth}
            selectedDate={selectedDate}
            daysSummary={daysSummary}
            loading={loadingMonth}
            compact={compact}
            onChangeMonth={onChangeMonth}
            onSelectDate={onSelectDate}
          />
        </div>

        <div className="tess-card p-3.5 flex-1 min-h-0 flex flex-col overflow-hidden gap-2">
          <div className="shrink-0 flex items-center justify-between">
            <span className="tess-eyebrow">Horários · {formattedDate}</span>
            {slots.length > 0 && (
              <span className="text-[10px] font-roboto tabular-nums text-[var(--color-atelier-grafite)]/55">
                {slots.length} janelas
              </span>
            )}
          </div>

          {loadingSlots ? (
            <div className="flex-1 flex items-center justify-center py-4">
              <Loader2 size={18} className="animate-spin text-[var(--tess-accent-text)]" />
            </div>
          ) : slots.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-2 py-2">
              <CalendarX2 size={18} className="text-[var(--tess-warn)]" />
              <p className="text-[11px] text-[var(--color-atelier-grafite)]/70 max-w-xs">
                {blockedLabel || 'Sem horários livres nesta data.'}
              </p>
              {blockedReason !== 'closed_sunday' && blockedReason !== 'past_or_out_of_range' && (
                <button
                  type="button"
                  disabled={joiningWaitlist}
                  onClick={onJoinWaitlist}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-semibold bg-[var(--tess-accent)]/12 text-[var(--tess-accent-text)] cursor-pointer"
                >
                  <BellRing size={11} />
                  <span>{joiningWaitlist ? 'Registrando...' : 'Entrar na lista de espera'}</span>
                </button>
              )}
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-0.5">
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                {slots.map(slot => {
                  const active = selectedSlot?.startsAt === slot.startsAt;
                  return (
                    <button
                      key={slot.startsAt}
                      type="button"
                      onClick={() => onSelectSlot(slot)}
                      className={`py-2 px-2 rounded-xl text-xs font-roboto font-semibold tabular-nums border transition cursor-pointer ${
                        active
                          ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] border-transparent shadow-sm'
                          : 'bg-white/65 dark:bg-white/[0.05] border-[var(--panel-border)] text-[var(--color-atelier-grafite)] hover:border-[var(--tess-accent)]/40'
                      }`}
                    >
                      {slot.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {onContinue && (
        <button
          type="button"
          disabled={!selectedSlot}
          onClick={onContinue}
          className="shrink-0 w-full h-11 rounded-2xl bg-[var(--tess-accent)] text-[var(--tess-on-accent)] hover:bg-[var(--tess-accent-hover)] disabled:opacity-40 text-xs font-bold uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <span>Local e Descrição</span>
          <ArrowRight size={14} />
        </button>
      )}
    </div>
  );
}
