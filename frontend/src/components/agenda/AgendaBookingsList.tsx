'use client';

import { CalendarDays, Clock3, MapPin } from 'lucide-react';

export interface ClientBookingItem {
  id: string;
  booking_code: string;
  service_code: string;
  status: string;
  starts_at: string;
  location_name?: string | null;
}

const STATUS_LABEL: Record<string, string> = {
  confirmed: 'Confirmado',
  pending: 'Aguardando confirmação',
  cancelled: 'Cancelado',
  completed: 'Concluído',
};

export function AgendaBookingsList({
  bookings,
  onCancel,
}: {
  bookings: ClientBookingItem[];
  onCancel: (booking: ClientBookingItem) => void;
}) {
  return (
    <aside className="rounded-3xl border border-[var(--panel-border)] bg-[var(--panel-bg)] backdrop-blur-xl p-5 shadow-2xs space-y-4">
      <div className="flex items-center gap-2.5 border-b border-[var(--panel-border)] pb-3">
        <CalendarDays size={17} className="text-[var(--color-atelier-terracota)]" />
        <h2 className="font-elegant text-2xl text-[var(--color-atelier-grafite)]">Suas reservas</h2>
      </div>

      {bookings.length === 0 ? (
        <p className="text-xs leading-relaxed text-[var(--color-atelier-grafite)]/60">
          Você ainda não possui encontros agendados. Selecione uma data e horário ao lado.
        </p>
      ) : (
        <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1 custom-scrollbar">
          {bookings.map((b) => (
            <article
              key={b.id}
              className="rounded-2xl border border-[var(--panel-border)] bg-white/75 dark:bg-white/[0.04] p-3.5 space-y-1.5"
            >
              <div className="flex items-start justify-between gap-2">
                <strong className="text-xs text-[var(--color-atelier-grafite)]">
                  {b.service_code === 'content_capture'
                    ? 'Captação'
                    : b.service_code === 'discovery_call'
                      ? 'Descoberta'
                      : 'Estratégica'}
                </strong>
                <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[var(--color-atelier-grafite)]/[0.07] text-[var(--color-atelier-grafite)]/70">
                  {STATUS_LABEL[b.status] || b.status}
                </span>
              </div>
              <p className="text-[11px] text-[var(--color-atelier-grafite)]/70 flex items-center gap-1.5">
                <Clock3 size={11} />
                {new Date(b.starts_at).toLocaleString('pt-BR', {
                  timeZone: 'America/Sao_Paulo',
                  dateStyle: 'short',
                  timeStyle: 'short',
                })}
              </p>
              {b.location_name && (
                <p className="text-[11px] text-[var(--color-atelier-grafite)]/55 flex items-center gap-1">
                  <MapPin size={11} />
                  {b.location_name}
                </p>
              )}
              {['pending', 'confirmed'].includes(b.status) && (
                <button
                  type="button"
                  onClick={() => onCancel(b)}
                  className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-bordo)] hover:underline pt-1 cursor-pointer"
                >
                  Cancelar
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </aside>
  );
}
