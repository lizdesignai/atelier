// src/components/agenda/AgendaBookingsList.tsx
'use client';

import React, { useState } from 'react';
import { CalendarDays, CalendarPlus, Clock3, Download, MapPin } from 'lucide-react';
import {
  buildGoogleCalendarTemplateUrl,
  downloadBookingIcs,
  type CalendarEventLinkInput,
} from '@/lib/calendar/clientCalendarLinks';

export interface ClientBookingItem {
  id: string;
  booking_code: string;
  service_code: string;
  capture_modality?: 'video' | 'photo' | null;
  status: string;
  starts_at: string;
  ends_at?: string;
  location_name?: string | null;
  location_address?: string | null;
  client_notes?: string | null;
  google_event_url?: string | null;
  staff_name?: string | null;
}

const STATUS_LABEL: Record<string, string> = {
  confirmed: 'Confirmado',
  pending: 'Em confirmação',
  cancelled: 'Cancelado',
  completed: 'Concluído',
};

function toCalendarInput(b: ClientBookingItem): CalendarEventLinkInput {
  const start = new Date(b.starts_at);
  const fallbackEnd = new Date(start.getTime() + (b.service_code === 'content_capture' ? 120 : 60) * 60000);
  return {
    bookingCode: b.booking_code,
    serviceCode: b.service_code,
    captureModality: b.capture_modality || null,
    startsAt: b.starts_at,
    endsAt: b.ends_at || fallbackEnd.toISOString(),
    staffName: b.staff_name || null,
    locationName: b.location_name || null,
    locationAddress: b.location_address || null,
    notes: b.client_notes || null,
  };
}

export function AgendaBookingsList({
  bookings,
  onCancel,
}: {
  bookings: ClientBookingItem[];
  onCancel: (booking: ClientBookingItem) => void;
}) {
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);

  return (
    <div className="tess-card p-3.5 sm:p-4 flex-1 h-full min-h-0 flex flex-col overflow-hidden gap-2.5">
      <div className="shrink-0 flex items-center justify-between border-b border-[var(--color-atelier-grafite)]/10 pb-2.5">
        <div className="flex items-center gap-2">
          <CalendarDays size={15} className="text-[var(--tess-accent-text)]" />
          <h2 className="font-elegant text-xl text-[var(--color-atelier-grafite)] leading-none">
            Suas Reservas
          </h2>
        </div>
        <span className="text-[10.5px] font-roboto tabular-nums text-[var(--color-atelier-grafite)]/55">
          {bookings.length}
        </span>
      </div>

      {bookings.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-center px-4">
          <p className="text-xs leading-relaxed text-[var(--color-atelier-grafite)]/60 max-w-xs">
            Você ainda não possui encontros agendados. Selecione a modalidade, data e horário na aba Agendar.
          </p>
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 divide-y divide-[var(--color-atelier-grafite)]/8">
          {bookings.map(b => {
            const calInput = toCalendarInput(b);
            const googleHref = b.google_event_url || buildGoogleCalendarTemplateUrl(calInput);
            const isCapture = b.service_code === 'content_capture';
            const title = isCapture
              ? b.capture_modality === 'video'
                ? 'Captação · Vídeo'
                : b.capture_modality === 'photo'
                  ? 'Captação · Fotografia'
                  : 'Captação'
              : b.service_code === 'discovery_call'
                ? 'Descoberta'
                : 'Reunião Estratégica';
            const isCancelable = b.status === 'pending' || b.status === 'confirmed';

            return (
              <article key={b.id} className="py-3 first:pt-1 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          b.status === 'confirmed'
                            ? 'bg-[var(--tess-success)]'
                            : b.status === 'pending'
                              ? 'bg-[var(--tess-warn)]'
                              : 'bg-[var(--color-atelier-grafite)]/30'
                        }`}
                      />
                      <strong className="text-xs font-semibold text-[var(--color-atelier-grafite)] truncate">
                        {title}
                      </strong>
                    </div>
                    <p className="text-[10.5px] text-[var(--color-atelier-grafite)]/55 mt-0.5">
                      {b.staff_name ? `Com ${b.staff_name.split(' ')[0]} · ` : ''}
                      <span className="font-mono">{b.booking_code}</span>
                    </p>
                  </div>

                  <span className="shrink-0 text-[10px] font-medium text-[var(--color-atelier-grafite)]/60">
                    {STATUS_LABEL[b.status] || b.status}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--color-atelier-grafite)]/70">
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock3 size={11} />
                    {new Date(b.starts_at).toLocaleString('pt-BR', {
                      timeZone: 'America/Sao_Paulo',
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </span>
                  {b.location_name && (
                    <span className="inline-flex items-center gap-1 truncate max-w-[200px]">
                      <MapPin size={11} />
                      {b.location_name}
                    </span>
                  )}
                </div>

                {b.status !== 'cancelled' && (
                  <div className="flex flex-wrap items-center gap-3 pt-1 text-[10.5px]">
                    <a
                      href={googleHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[var(--tess-accent-text)] hover:underline"
                    >
                      <CalendarPlus size={11} />
                      <span>Google Calendar</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => downloadBookingIcs(calInput)}
                      className="inline-flex items-center gap-1 text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-atelier-grafite)] cursor-pointer"
                    >
                      <Download size={11} />
                      <span>.ics</span>
                    </button>
                    {isCancelable && (
                      confirmCancelId === b.id ? (
                        <span className="inline-flex items-center gap-2 ml-auto">
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmCancelId(null);
                              onCancel(b);
                            }}
                            className="font-bold text-[var(--tess-bordo)] hover:underline cursor-pointer"
                          >
                            Confirmar cancelamento
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(null)}
                            className="text-[var(--color-atelier-grafite)]/55 cursor-pointer"
                          >
                            Manter
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelId(b.id)}
                          className="ml-auto font-medium text-[var(--tess-bordo)]/80 hover:text-[var(--tess-bordo)] cursor-pointer"
                        >
                          Cancelar
                        </button>
                      )
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
