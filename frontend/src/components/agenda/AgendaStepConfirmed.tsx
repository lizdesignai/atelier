// src/components/agenda/AgendaStepConfirmed.tsx
'use client';

import React from 'react';
import { CalendarPlus, CheckCircle2, Download, RotateCcw } from 'lucide-react';
import {
  buildGoogleCalendarTemplateUrl,
  downloadBookingIcs,
  type CalendarEventLinkInput,
} from '@/lib/calendar/clientCalendarLinks';

export interface ConfirmedBookingReceipt extends CalendarEventLinkInput {
  id: string;
  status: string;
  googleEventUrl?: string | null;
}

interface AgendaStepConfirmedProps {
  receipt: ConfirmedBookingReceipt;
  onNewBooking: () => void;
}

export function AgendaStepConfirmed({
  receipt,
  onNewBooking,
}: AgendaStepConfirmedProps) {
  const googleUrl = receipt.googleEventUrl || buildGoogleCalendarTemplateUrl(receipt);
  const dt = new Date(receipt.startsAt);
  const whenText = Number.isNaN(dt.getTime())
    ? ''
    : dt.toLocaleString('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });

  const isCapture = receipt.serviceCode === 'content_capture';
  const modalityLabel = isCapture
    ? receipt.captureModality === 'video'
      ? 'Captação de Vídeo'
      : 'Captação Fotográfica'
    : receipt.serviceCode === 'discovery_call'
      ? 'Descoberta'
      : 'Reunião Estratégica';

  return (
    <div className="tess-panel flex-1 min-h-0 p-5 sm:p-7 flex flex-col justify-between gap-4 overflow-hidden">
      <div className="space-y-3 overflow-y-auto custom-scrollbar pr-1">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.2em] text-[var(--tess-success)]">
            <CheckCircle2 size={14} />
            <span>{receipt.status === 'confirmed' ? 'Confirmado' : 'Solicitado'}</span>
          </span>
          <span className="text-[11px] font-mono text-[var(--color-atelier-grafite)]/50">
            {receipt.bookingCode}
          </span>
        </div>

        <div>
          <h2 className="font-elegant text-2xl sm:text-3xl text-[var(--color-atelier-grafite)] leading-tight">
            {modalityLabel}
          </h2>
          <p className="text-xs text-[var(--color-atelier-grafite)]/65 mt-1">
            {whenText}
            {receipt.staffName ? ` · com ${receipt.staffName.split(' ')[0]}` : ''}
          </p>
        </div>

        <div className="border-t border-[var(--color-atelier-grafite)]/10 pt-3 space-y-1.5 text-xs text-[var(--color-atelier-grafite)]/75">
          {receipt.locationName && (
            <p>
              <strong className="font-semibold">Local:</strong>{' '}
              {[receipt.locationName, receipt.locationAddress].filter(Boolean).join(' — ')}
            </p>
          )}
          {receipt.notes && (
            <p className="line-clamp-3">
              <strong className="font-semibold">Briefing:</strong> {receipt.notes}
            </p>
          )}
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/55 pt-1">
            {receipt.status === 'confirmed'
              ? 'O convite foi enviado para o seu Google Calendar. Você também pode salvar diretamente pelo botão abaixo.'
              : 'Seu horário já está pré-reservado. Assim que a equipe confirmar, o convite oficial chegará no seu Google Calendar — ou salve já abaixo.'}
          </p>
        </div>
      </div>

      <div className="shrink-0 space-y-2 pt-2 border-t border-[var(--color-atelier-grafite)]/10">
        <a
          href={googleUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="w-full h-11 rounded-2xl bg-[var(--tess-accent)] text-[var(--tess-on-accent)] hover:bg-[var(--tess-accent-hover)] text-xs font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition"
        >
          <CalendarPlus size={15} />
          <span>Salvar no Google Calendar</span>
        </a>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => downloadBookingIcs(receipt)}
            className="h-9 rounded-xl tess-surface border border-[var(--panel-border)] text-[11px] font-semibold text-[var(--color-atelier-grafite)]/80 flex items-center justify-center gap-1.5 hover:border-[var(--tess-accent)]/40 transition cursor-pointer"
          >
            <Download size={13} />
            <span>Arquivo .ics</span>
          </button>
          <button
            type="button"
            onClick={onNewBooking}
            className="h-9 rounded-xl tess-surface border border-[var(--panel-border)] text-[11px] font-semibold text-[var(--color-atelier-grafite)]/80 flex items-center justify-center gap-1.5 hover:border-[var(--tess-accent)]/40 transition cursor-pointer"
          >
            <RotateCcw size={13} />
            <span>Novo horário</span>
          </button>
        </div>
      </div>
    </div>
  );
}
