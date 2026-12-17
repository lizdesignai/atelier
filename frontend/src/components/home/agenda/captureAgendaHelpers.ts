// src/components/home/agenda/captureAgendaHelpers.ts
// Helpers puros de calendário e cronograma para a Agenda Física de Captações (fuso America/Sao_Paulo).

import type { HomeCaptureRequestItem } from '@/lib/home/types';

export const STUDIO_TIMEZONE = 'America/Sao_Paulo';

export interface AgendaDayCell {
  dateKey: string;
  weekdayShort: string;
  dayNumber: string;
  isToday: boolean;
  isWeekend: boolean;
}

const WEEKDAY_SHORT_MON_FIRST = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'] as const;
const WEEKDAY_LONG_MON_FIRST = [
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
  'Domingo',
] as const;

const MONTH_LONG = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

const MONTH_SHORT = [
  'JAN',
  'FEV',
  'MAR',
  'ABR',
  'MAI',
  'JUN',
  'JUL',
  'AGO',
  'SET',
  'OUT',
  'NOV',
  'DEZ',
] as const;

/** Converte Date ou ISO em YYYY-MM-DD no fuso oficial do Studio (America/Sao_Paulo). */
export function toSaoPauloDateKey(input: string | Date): string {
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return '1970-01-01';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: STUDIO_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const y = parts.find((p) => p.type === 'year')?.value || '1970';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

function parseDateKeyUtcNoon(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(y || 1970, (m || 1) - 1, d || 1, 12, 0, 0));
}

export function addDaysToDateKey(dateKey: string, delta: number): string {
  const d = parseDateKeyUtcNoon(dateKey);
  d.setUTCDate(d.getUTCDate() + delta);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Retorna índice 0=SEG .. 6=DOM para um dateKey YYYY-MM-DD. */
function getMonFirstWeekdayIndex(dateKey: string): number {
  const utcDay = parseDateKeyUtcNoon(dateKey).getUTCDay();
  return (utcDay + 6) % 7;
}

export function getWeekStartKey(dateKey: string): string {
  return addDaysToDateKey(dateKey, -getMonFirstWeekdayIndex(dateKey));
}

export function buildWeekDays(weekStartKey: string, todayKey: string): AgendaDayCell[] {
  return WEEKDAY_SHORT_MON_FIRST.map((weekdayShort, index) => {
    const dateKey = addDaysToDateKey(weekStartKey, index);
    return {
      dateKey,
      weekdayShort,
      dayNumber: dateKey.slice(8, 10),
      isToday: dateKey === todayKey,
      isWeekend: index >= 5,
    };
  });
}

export function groupCapturesByDateKey(
  captures: HomeCaptureRequestItem[],
): Map<string, HomeCaptureRequestItem[]> {
  const map = new Map<string, HomeCaptureRequestItem[]>();
  const sorted = [...captures].sort(
    (a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime(),
  );

  for (const item of sorted) {
    const key = toSaoPauloDateKey(item.starts_at);
    const list = map.get(key) || [];
    list.push(item);
    map.set(key, list);
  }
  return map;
}

function formatSaoPauloTime(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: STUDIO_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

export function formatTimeSpan(
  startsAt: string,
  endsAt?: string | null,
): { start: string; end: string | null } {
  return {
    start: formatSaoPauloTime(startsAt) || '--:--',
    end: formatSaoPauloTime(endsAt),
  };
}

export function formatAgendaDayHeader(dateKey: string): {
  dayNumber: string;
  weekdayLong: string;
  monthLong: string;
  shortBanner: string;
} {
  const [year, monthStr, dayStr] = dateKey.split('-');
  const monthIdx = Math.max(0, Math.min(11, Number(monthStr || 1) - 1));
  const weekdayIdx = getMonFirstWeekdayIndex(dateKey);

  return {
    dayNumber: dayStr || '01',
    weekdayLong: WEEKDAY_LONG_MON_FIRST[weekdayIdx],
    monthLong: `${MONTH_LONG[monthIdx]} · ${year}`,
    shortBanner: `${WEEKDAY_SHORT_MON_FIRST[weekdayIdx]} · ${dayStr} ${MONTH_SHORT[monthIdx]}`,
  };
}

export function getMonthYearLabel(weekStartKey: string): string {
  const midWeekKey = addDaysToDateKey(weekStartKey, 3);
  const [year, monthStr] = midWeekKey.split('-');
  const monthIdx = Math.max(0, Math.min(11, Number(monthStr || 1) - 1));
  return `${MONTH_LONG[monthIdx]} · ${year}`;
}

export function findNextCaptureDateKey(
  captures: HomeCaptureRequestItem[],
  fromDateKey: string,
): string | null {
  const keys = Array.from(new Set(captures.map((c) => toSaoPauloDateKey(c.starts_at)))).sort();
  return keys.find((k) => k >= fromDateKey) || keys[0] || null;
}

export function getSaoPauloNowLabel(now = new Date()): string {
  return formatSaoPauloTime(now.toISOString()) || '00:00';
}
