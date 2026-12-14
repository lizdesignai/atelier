import { describe, expect, it } from 'vitest';
import {
  buildBookingIcsContent,
  buildGoogleCalendarTemplateUrl,
  formatBookingTitle,
} from '../clientCalendarLinks';

describe('calendar/clientCalendarLinks', () => {
  const baseInput = {
    bookingCode: 'AG-9F12ABCD',
    serviceCode: 'content_capture',
    captureModality: 'video' as const,
    startsAt: '2026-12-16T13:00:00.000Z',
    endsAt: '2026-12-16T15:00:00.000Z',
    staffName: 'Camila Duarte',
    locationName: 'Studio Veronna',
    locationAddress: 'Av. Paulista, 1000',
    notes: 'Reels institucionais Q1',
  };

  it('formata titulo editorial por modalidade de captacao e reuniao', () => {
    expect(formatBookingTitle(baseInput)).toBe('Captação de Vídeo · Studio Veronna');
    expect(formatBookingTitle({ ...baseInput, captureModality: 'photo' })).toBe(
      'Captação Fotográfica · Studio Veronna',
    );
    expect(formatBookingTitle({ ...baseInput, serviceCode: 'strategy_meeting', captureModality: null })).toBe(
      'Reunião Estratégica · Studio Veronna',
    );
  });

  it('gera URL valida do Google Calendar com datas UTC, especialista e local', () => {
    const rawUrl = buildGoogleCalendarTemplateUrl(baseInput);
    const parsed = new URL(rawUrl);

    expect(parsed.origin).toBe('https://calendar.google.com');
    expect(parsed.searchParams.get('action')).toBe('TEMPLATE');
    expect(parsed.searchParams.get('text')).toBe('Captação de Vídeo · Studio Veronna');
    expect(parsed.searchParams.get('dates')).toBe('20261216T130000Z/20261216T150000Z');
    expect(parsed.searchParams.get('location')).toBe('Studio Veronna — Av. Paulista, 1000');
    expect(parsed.searchParams.get('details')).toContain('Especialista: Camila Duarte');
    expect(parsed.searchParams.get('details')).toContain('Reels institucionais Q1');
  });

  it('gera arquivo .ics valido no padrao RFC 5545', () => {
    const ics = buildBookingIcsContent(baseInput);
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('UID:AG-9F12ABCD@studioveronna.com.br');
    expect(ics).toContain('DTSTART:20261216T130000Z');
    expect(ics).toContain('DTEND:20261216T150000Z');
    expect(ics).toContain('END:VCALENDAR');
  });
});
