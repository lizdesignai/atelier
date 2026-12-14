// src/lib/calendar/clientCalendarLinks.ts
// Utilitários puros para gerar links diretos do Google Calendar do cliente e arquivos .ics (RFC 5545).

export interface CalendarEventLinkInput {
  bookingCode: string;
  serviceCode: string;
  captureModality?: 'video' | 'photo' | null;
  startsAt: string;
  endsAt: string;
  clientName?: string | null;
  staffName?: string | null;
  locationName?: string | null;
  locationAddress?: string | null;
  notes?: string | null;
}

function toUtcCompact(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function formatBookingTitle(input: CalendarEventLinkInput): string {
  if (input.serviceCode === 'content_capture') {
    if (input.captureModality === 'video') return 'Captação de Vídeo · Studio Veronna';
    if (input.captureModality === 'photo') return 'Captação Fotográfica · Studio Veronna';
    return 'Captação · Studio Veronna';
  }
  if (input.serviceCode === 'discovery_call') {
    return 'Descoberta · Studio Veronna';
  }
  return 'Reunião Estratégica · Studio Veronna';
}

export function formatBookingDetails(input: CalendarEventLinkInput): string {
  const modalityLabel =
    input.serviceCode === 'content_capture'
      ? input.captureModality === 'video'
        ? 'Captação em Vídeo'
        : input.captureModality === 'photo'
          ? 'Captação Fotográfica'
          : 'Captação de Conteúdo'
      : input.serviceCode === 'discovery_call'
        ? 'Conversa de Descoberta'
        : 'Reunião Estratégica';

  const lines: string[] = [
    `Reserva Atelier: ${input.bookingCode}`,
    `Modalidade: ${modalityLabel}`,
  ];
  if (input.staffName) lines.push(`Especialista: ${input.staffName}`);
  if (input.locationName || input.locationAddress) {
    lines.push(`Local: ${[input.locationName, input.locationAddress].filter(Boolean).join(' — ')}`);
  }
  if (input.notes) lines.push(`Briefing: ${input.notes}`);
  return lines.join('\n');
}

export function buildGoogleCalendarTemplateUrl(input: CalendarEventLinkInput): string {
  const startUtc = toUtcCompact(input.startsAt);
  const endUtc = toUtcCompact(input.endsAt);
  const url = new URL('https://calendar.google.com/calendar/render');
  url.searchParams.set('action', 'TEMPLATE');
  url.searchParams.set('text', formatBookingTitle(input));
  if (startUtc && endUtc) {
    url.searchParams.set('dates', `${startUtc}/${endUtc}`);
  }
  url.searchParams.set('details', formatBookingDetails(input));
  const loc = [input.locationName, input.locationAddress].filter(Boolean).join(' — ');
  if (loc) url.searchParams.set('location', loc);
  url.searchParams.set('ctz', 'America/Sao_Paulo');
  return url.toString();
}

export function buildBookingIcsContent(input: CalendarEventLinkInput): string {
  const startUtc = toUtcCompact(input.startsAt);
  const endUtc = toUtcCompact(input.endsAt);
  const nowUtc = toUtcCompact(new Date().toISOString());
  const loc = [input.locationName, input.locationAddress].filter(Boolean).join(' — ');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Studio Veronna//Atelier Agenda//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${input.bookingCode}@studioveronna.com.br`,
    `DTSTAMP:${nowUtc}`,
    `DTSTART:${startUtc}`,
    `DTEND:${endUtc}`,
    `SUMMARY:${escapeIcsText(formatBookingTitle(input))}`,
    `DESCRIPTION:${escapeIcsText(formatBookingDetails(input))}`,
  ];
  if (loc) lines.push(`LOCATION:${escapeIcsText(loc)}`);
  lines.push('STATUS:CONFIRMED', 'END:VEVENT', 'END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}

export function downloadBookingIcs(input: CalendarEventLinkInput): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const content = buildBookingIcsContent(input);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `atelier-${input.bookingCode.toLowerCase()}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
