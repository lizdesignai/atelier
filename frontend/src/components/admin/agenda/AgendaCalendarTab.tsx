'use client';

import { useState } from 'react';
import { CalendarCheck, Check, Clock3, MapPin, X } from 'lucide-react';
import { AgendaMonthGrid, type MonthDaySummary } from '@/components/agenda/AgendaMonthGrid';

export interface AdminBookingRow {
  id: string;
  booking_code: string;
  service_code: string;
  status: string;
  starts_at: string;
  ends_at: string;
  location_name: string | null;
  location_address: string | null;
  client_notes: string | null;
  decision_note: string | null;
  client_name: string;
  client_email: string | null;
  staff_name: string | null;
}

const SERVICE_NAMES: Record<string, string> = {
  content_capture: 'Captação de conteúdo',
  strategy_meeting: 'Reunião estratégica',
  discovery_call: 'Conversa de descoberta',
};

interface AgendaCalendarTabProps {
  yearMonth: string;
  selectedDate: string;
  monthDays: MonthDaySummary[];
  loadingMonth: boolean;
  bookings: AdminBookingRow[];
  filter: string;
  onChangeMonth: (m: string) => void;
  onSelectDate: (d: string) => void;
  onChangeFilter: (f: string) => void;
  onRefresh: () => Promise<void>;
}

export function AgendaCalendarTab({
  yearMonth,
  selectedDate,
  monthDays,
  loadingMonth,
  bookings,
  filter,
  onChangeMonth,
  onSelectDate,
  onChangeFilter,
  onRefresh,
}: AgendaCalendarTabProps) {
  const [actingId, setActingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const decide = async (booking: AdminBookingRow, action: 'confirm' | 'decline') => {
    const note =
      action === 'decline'
        ? window.prompt('Motivo da recusa para informar o cliente (opcional):')
        : '';
    if (note === null) return;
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
      await onRefresh();
    } catch (err: any) {
      setFeedback(err?.message || 'Erro ao processar decisão.');
    } finally {
      setActingId(null);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12 items-start">
      <div className="lg:col-span-5">
        <AgendaMonthGrid
          yearMonth={yearMonth}
          selectedDate={selectedDate}
          daysSummary={monthDays}
          loading={loadingMonth}
          onChangeMonth={onChangeMonth}
          onSelectDate={onSelectDate}
        />
      </div>

      <div className="lg:col-span-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-elegant text-2xl text-[var(--color-atelier-grafite)]">
            Fila de Reservas & Encontros
          </h2>
          <div className="flex items-center gap-1.5">
            {[
              ['pending', 'Pendentes'],
              ['confirmed', 'Confirmadas'],
              ['', 'Todas'],
            ].map(([val, label]) => (
              <button
                key={label}
                type="button"
                onClick={() => onChangeFilter(val)}
                className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold transition cursor-pointer ${
                  filter === val
                    ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2]'
                    : 'bg-[var(--panel-bg)] border border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/70'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {feedback && (
          <p className="rounded-2xl border border-[var(--color-veronna-bordo)]/25 bg-[var(--color-veronna-bordo)]/10 px-4 py-2.5 text-xs text-[var(--color-veronna-bordo)] font-semibold">
            {feedback}
          </p>
        )}

        {bookings.length === 0 ? (
          <div className="rounded-3xl border border-[var(--panel-border)] bg-[var(--panel-bg)] p-10 text-center text-xs text-[var(--color-atelier-grafite)]/55">
            <CalendarCheck size={28} className="mx-auto mb-2.5 opacity-40" />
            Nenhuma reserva neste filtro.
          </div>
        ) : (
          <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1 custom-scrollbar">
            {bookings.map((b) => {
              const isPending = b.status === 'pending';
              const dt = new Date(b.starts_at);
              return (
                <article
                  key={b.id}
                  className="rounded-3xl border border-[var(--panel-border)] bg-[var(--panel-bg)] p-5 shadow-2xs space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            isPending
                              ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                              : b.status === 'confirmed'
                                ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                                : 'bg-[var(--color-atelier-grafite)]/10 text-[var(--color-atelier-grafite)]/60'
                          }`}
                        >
                          {b.status === 'confirmed'
                            ? 'Confirmada'
                            : b.status === 'cancelled'
                              ? 'Cancelada'
                              : 'Pendente'}
                        </span>
                        <span className="text-[10px] font-mono text-[var(--color-atelier-grafite)]/45">
                          {b.booking_code}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-base font-bold text-[var(--color-atelier-grafite)]">
                        {SERVICE_NAMES[b.service_code] || b.service_code}
                      </h3>
                      <p className="text-xs text-[var(--color-atelier-grafite)]/65">
                        {b.client_name} {b.client_email ? `· ${b.client_email}` : ''}
                      </p>
                    </div>

                    <div className="text-xs text-[var(--color-atelier-grafite)]/70 sm:text-right shrink-0">
                      <p className="inline-flex items-center gap-1.5 font-semibold">
                        <Clock3 size={13} />
                        {dt.toLocaleDateString('pt-BR', {
                          timeZone: 'America/Sao_Paulo',
                          day: '2-digit',
                          month: 'short',
                        })}{' '}
                        ·{' '}
                        {dt.toLocaleTimeString('pt-BR', {
                          timeZone: 'America/Sao_Paulo',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  </div>

                  {(b.location_name || b.location_address) && (
                    <p className="text-xs text-[var(--color-atelier-grafite)]/65 flex items-center gap-1.5">
                      <MapPin size={13} />
                      {[b.location_name, b.location_address].filter(Boolean).join(' — ')}
                    </p>
                  )}

                  {b.client_notes && (
                    <p className="rounded-2xl bg-[var(--color-atelier-grafite)]/[0.04] px-3.5 py-2.5 text-xs text-[var(--color-atelier-grafite)]/75">
                      {b.client_notes}
                    </p>
                  )}

                  {isPending && (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={actingId === b.id}
                        onClick={() => decide(b, 'confirm')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                      >
                        <Check size={14} /> Confirmar
                      </button>
                      <button
                        type="button"
                        disabled={actingId === b.id}
                        onClick={() => decide(b, 'decline')}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--color-veronna-bordo)]/12 text-[var(--color-veronna-bordo)] hover:bg-[var(--color-veronna-bordo)]/20 px-4 py-2 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                      >
                        <X size={14} /> Recusar
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
