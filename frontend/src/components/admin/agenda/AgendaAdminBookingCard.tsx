// src/components/admin/agenda/AgendaAdminBookingCard.tsx
'use client';

import React from 'react';
import { CalendarPlus, Check, Clock3, Download, MapPin, X } from 'lucide-react';
import {
  buildGoogleCalendarTemplateUrl,
  downloadBookingIcs,
  type CalendarEventLinkInput,
} from '@/lib/calendar/clientCalendarLinks';
import type { AdminBookingRow } from './AgendaCalendarTab';

function formatBookingTitle(b: AdminBookingRow): string {
  if (b.service_code === 'content_capture') {
    if (b.capture_modality === 'video') return 'Captação · Vídeo';
    if (b.capture_modality === 'photo') return 'Captação · Fotografia';
    return 'Captação de Conteúdo';
  }
  return b.service_code === 'discovery_call' ? 'Descoberta' : 'Reunião Estratégica';
}

function toCalendarInput(b: AdminBookingRow): CalendarEventLinkInput {
  return {
    bookingCode: b.booking_code,
    serviceCode: b.service_code,
    captureModality: b.capture_modality || null,
    startsAt: b.starts_at,
    endsAt: b.ends_at,
    clientName: b.client_name,
    staffName: b.staff_name,
    locationName: b.location_name,
    locationAddress: b.location_address,
    notes: b.client_notes,
  };
}

interface AgendaAdminBookingCardProps {
  booking: AdminBookingRow;
  isManager: boolean;
  actingId: string | null;
  decliningId: string | null;
  declineNote: string;
  onChangeDeclineNote: (v: string) => void;
  onStartDecline: (id: string) => void;
  onCancelDecline: () => void;
  onDecide: (booking: AdminBookingRow, action: 'confirm' | 'decline', note?: string) => void;
}

export function AgendaAdminBookingCard({
  booking: b,
  isManager,
  actingId,
  decliningId,
  declineNote,
  onChangeDeclineNote,
  onStartDecline,
  onCancelDecline,
  onDecide,
}: AgendaAdminBookingCardProps) {
  const isPending = b.status === 'pending';
  const dt = new Date(b.starts_at);
  const calInput = toCalendarInput(b);
  const googleHref = b.google_event_url || buildGoogleCalendarTemplateUrl(calInput);

  return (
    <article className="py-3.5 first:pt-1 space-y-2">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                isPending
                  ? 'bg-[var(--tess-warn)]'
                  : b.status === 'confirmed'
                    ? 'bg-[var(--tess-success)]'
                    : 'bg-[var(--color-atelier-grafite)]/30'
              }`}
            />
            <h3 className="font-elegant text-lg text-[var(--color-atelier-grafite)] truncate">
              {formatBookingTitle(b)}
            </h3>
            <span className="text-[10px] font-mono text-[var(--color-atelier-grafite)]/45">
              {b.booking_code}
            </span>
          </div>
          <p className="font-roboto text-base text-[var(--color-atelier-grafite)]/70 mt-0.5">
            {b.client_name}
            {b.staff_name ? ` · Especialista: ${b.staff_name.split(' ')[0]}` : ''}
          </p>
        </div>

        <div className="font-roboto text-base text-[var(--color-atelier-grafite)]/80 shrink-0 tabular-nums inline-flex items-center gap-1.5">
          <Clock3 size={12} />
          <span>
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
          </span>
        </div>
      </div>

      {(b.location_name || b.location_address || b.client_notes) && (
        <div className="font-roboto text-[15px] text-[var(--color-atelier-grafite)]/70 space-y-1">
          {(b.location_name || b.location_address) && (
            <p className="flex items-center gap-1.5">
              <MapPin size={12} className="shrink-0" />
              <span>{[b.location_name, b.location_address].filter(Boolean).join(' — ')}</span>
            </p>
          )}
          {b.client_notes && <p className="text-[var(--color-atelier-grafite)]/70">{b.client_notes}</p>}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-5 pt-1 font-roboto text-[15px]">
        {b.contact_phone && (
          <a
            href={`https://wa.me/${b.contact_phone.length <= 11 ? `55${b.contact_phone}` : b.contact_phone}?text=${encodeURIComponent(
              `Olá, ${b.client_name.split(' ')[0]}! Recebemos seu pedido de captação para ${dt.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: 'long' })} às ${dt.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' })}. Podemos confirmar?`,
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-[var(--tess-success)] hover:underline"
          >
            <span>WhatsApp {b.contact_phone}</span>
          </a>
        )}
        {b.booking_kind === 'collective' && (
          <span className="text-[10px] uppercase tracking-[0.14em] text-[var(--color-atelier-grafite)]/55">Coletiva</span>
        )}
        <a
          href={googleHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-[var(--tess-accent-text)] hover:underline"
        >
          <CalendarPlus size={12} />
          <span>Google Calendar</span>
        </a>
        <button
          type="button"
          onClick={() => downloadBookingIcs(calInput)}
          className="inline-flex items-center gap-1 text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-atelier-grafite)] cursor-pointer"
        >
          <Download size={12} />
          <span>.ics</span>
        </button>

        {isManager && isPending && (
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {decliningId === b.id ? (
              <div className="flex items-center gap-1.5">
                <input
                  value={declineNote}
                  onChange={e => onChangeDeclineNote(e.target.value)}
                  placeholder="Motivo opcional"
                  className="rounded-xl px-2.5 py-1 text-xs bg-white/80 dark:bg-black/20 border border-[var(--color-atelier-grafite)]/15"
                />
                <button
                  type="button"
                  disabled={actingId === b.id}
                  onClick={() => onDecide(b, 'decline', declineNote)}
                  className="px-3 py-1 rounded-full bg-[var(--tess-bordo)] text-white text-[11px] font-semibold cursor-pointer"
                >
                  Confirmar recusa
                </button>
                <button
                  type="button"
                  onClick={onCancelDecline}
                  className="text-[11px] opacity-60 cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  disabled={actingId === b.id}
                  onClick={() => onDecide(b, 'confirm')}
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--tess-success)] text-white px-3 py-1 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                >
                  <Check size={12} /> Confirmar
                </button>
                <button
                  type="button"
                  disabled={actingId === b.id}
                  onClick={() => onStartDecline(b.id)}
                  className="inline-flex items-center gap-1 rounded-full bg-[var(--tess-bordo)]/12 text-[var(--tess-bordo)] px-3 py-1 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                >
                  <X size={12} /> Recusar
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
