// src/components/admin/agenda/AgendaCalendarTab.tsx
'use client';

import { useMemo, useState } from 'react';
import { CalendarCheck } from 'lucide-react';
import { AgendaMonthGrid, type MonthDaySummary } from '@/components/agenda/AgendaMonthGrid';
import { AgendaAdminBookingCard } from './AgendaAdminBookingCard';

export interface AdminBookingRow {
  id: string;
  booking_code: string;
  service_code: string;
  capture_modality?: 'video' | 'photo' | null;
  status: string;
  starts_at: string;
  ends_at: string;
  location_name: string | null;
  location_address: string | null;
  client_notes: string | null;
  contact_phone?: string | null;
  booking_kind?: string | null;
  decision_note: string | null;
  google_event_url?: string | null;
  assigned_staff_id?: string | null;
  client_name: string;
  client_email: string | null;
  staff_name: string | null;
}

interface AgendaCalendarTabProps {
  yearMonth: string;
  selectedDate: string;
  monthDays: MonthDaySummary[];
  loadingMonth: boolean;
  bookings: AdminBookingRow[];
  filter: string;
  scope: 'all' | 'mine';
  isManager: boolean;
  onChangeMonth: (m: string) => void;
  onSelectDate: (d: string) => void;
  onChangeFilter: (f: string) => void;
  onChangeScope: (s: 'all' | 'mine') => void;
  onRefresh: () => Promise<void>;
}

export function AgendaCalendarTab({
  yearMonth,
  selectedDate,
  monthDays,
  loadingMonth,
  bookings,
  filter,
  scope,
  isManager,
  onChangeMonth,
  onSelectDate,
  onChangeFilter,
  onChangeScope,
  onRefresh,
}: AgendaCalendarTabProps) {
  const [actingId, setActingId] = useState<string | null>(null);
  const [onlySelectedDate, setOnlySelectedDate] = useState(false);
  const [decliningId, setDecliningId] = useState<string | null>(null);
  const [declineNote, setDeclineNote] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const visibleBookings = useMemo(() => {
    if (!onlySelectedDate) return bookings;
    return bookings.filter(b => {
      const localDay = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Sao_Paulo',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date(b.starts_at));
      return localDay === selectedDate;
    });
  }, [bookings, onlySelectedDate, selectedDate]);

  const decide = async (booking: AdminBookingRow, action: 'confirm' | 'decline', note = '') => {
    setActingId(booking.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/bookings/admin/${booking.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, note }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Não foi possível atualizar a reserva.');
      setDecliningId(null);
      setDeclineNote('');
      await onRefresh();
    } catch (err: unknown) {
      setFeedback(err instanceof Error ? err.message : 'Erro ao processar decisão.');
    } finally {
      setActingId(null);
    }
  };

  return (
    <div className="flex-1 lg:min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 overflow-visible lg:overflow-hidden">
      <div className="lg:col-span-4 flex flex-col min-h-0 gap-3 overflow-hidden">
        <AgendaMonthGrid
          yearMonth={yearMonth}
          selectedDate={selectedDate}
          daysSummary={monthDays}
          loading={loadingMonth}
          compact={true}
          onChangeMonth={onChangeMonth}
          onSelectDate={d => {
            onSelectDate(d);
            setOnlySelectedDate(true);
          }}
        />

        <div className="flex items-center justify-between gap-2 font-roboto text-base border-t border-[var(--color-atelier-grafite)]/15 pt-3">
          <div className="min-w-0">
            <span className="font-elegant text-[11px] tracking-[0.28em] text-[var(--color-atelier-grafite)]/50 block">FILTRO DE DATA</span>
            <p className="text-[var(--color-atelier-grafite)] mt-1 truncate capitalize">
              {onlySelectedDate
                ? new Date(`${selectedDate}T12:00:00-03:00`).toLocaleDateString('pt-BR', {
                    weekday: 'short',
                    day: '2-digit',
                    month: 'short',
                  })
                : 'Mostrando todas as datas'}
            </p>
          </div>
          {onlySelectedDate && (
            <button
              type="button"
              onClick={() => setOnlySelectedDate(false)}
              className="text-sm text-[var(--color-veronna-bordo)] underline underline-offset-4 cursor-pointer shrink-0"
            >
              Ver todas
            </button>
          )}
        </div>
      </div>

      <div className="lg:col-span-8 flex flex-col min-h-0 gap-2 overflow-hidden">
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-5 text-base font-roboto">
            {[
              ['all', 'Todo o Estúdio'],
              ['mine', 'Minha Agenda'],
            ].map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => onChangeScope(val as 'all' | 'mine')}
                className={`pb-0.5 transition cursor-pointer ${
                  scope === val
                    ? 'text-[var(--tess-accent-text)] font-semibold border-b border-[var(--tess-accent)]'
                    : 'text-[var(--color-atelier-grafite)]/55 hover:text-[var(--color-atelier-grafite)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-5 text-base font-roboto">
            {[
              ['pending', 'Pendentes'],
              ['confirmed', 'Confirmadas'],
              ['', 'Todas'],
            ].map(([val, label]) => (
              <button
                key={label}
                type="button"
                onClick={() => onChangeFilter(val)}
                className={`pb-0.5 transition cursor-pointer ${
                  filter === val
                    ? 'text-[var(--color-atelier-grafite)] font-semibold border-b border-[var(--color-atelier-grafite)]'
                    : 'text-[var(--color-atelier-grafite)]/50 hover:text-[var(--color-atelier-grafite)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {feedback && (
          <p className="shrink-0 border-l-2 border-[var(--color-veronna-bordo)] pl-4 py-1 font-roboto text-base text-[var(--color-veronna-bordo)]">
            {feedback}
          </p>
        )}

        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar divide-y divide-[var(--color-atelier-grafite)]/12 border-t border-[var(--color-atelier-grafite)]/15">
          {visibleBookings.length === 0 ? (
            <div className="py-12 text-center font-roboto text-base text-[var(--color-atelier-grafite)]/60">
              Nenhuma reserva encontrada neste recorte.
            </div>
          ) : (
            visibleBookings.map(b => (
              <AgendaAdminBookingCard
                key={b.id}
                booking={b}
                isManager={isManager}
                actingId={actingId}
                decliningId={decliningId}
                declineNote={declineNote}
                onChangeDeclineNote={setDeclineNote}
                onStartDecline={id => {
                  setDecliningId(id);
                  setDeclineNote('');
                }}
                onCancelDecline={() => setDecliningId(null)}
                onDecide={decide}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
