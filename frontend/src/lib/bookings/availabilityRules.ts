import { holidayName } from './holidays';

export const STUDIO_TIMEZONE = 'America/Sao_Paulo';
export const STUDIO_UTC_OFFSET = '-03:00';
export const DEFAULT_OPEN_TIME = '08:00';
export const DEFAULT_CLOSE_TIME = '18:00';
export const SLOT_STEP_MINUTES = 30;

export interface BusyInterval {
  startsAt: string;
  endsAt: string;
  label?: string;
  scope?: 'studio' | 'staff';
  staffId?: string | null;
}

/**
 * Filtra intervalos ocupados conforme o especialista selecionado:
 * - 'studio' (ou sem scope, retrocompatível) sempre bloqueia.
 * - Com staffId: 'staff' bloqueia apenas quando interval.staffId === staffId.
 * - Sem staffId: todos os intervalos 'staff' bloqueiam normalmente.
 */
export function filterBusyIntervalsForStaff(
  intervals: BusyInterval[],
  staffId?: string | null,
): BusyInterval[] {
  const cleanStaffId = typeof staffId === 'string' && staffId.trim() ? staffId.trim() : null;
  if (!cleanStaffId) return intervals;
  return intervals.filter((interval) => {
    if (!interval.scope || interval.scope === 'studio') return true;
    return Boolean(interval.staffId && interval.staffId === cleanStaffId);
  });
}

export interface DateOverrideRule {
  is_closed: boolean;
  starts_at: string | null;
  ends_at: string | null;
  reason: string | null;
}

export interface DayAvailabilityInput {
  date: string;
  durationMinutes: number;
  minNoticeHours: number;
  now?: Date;
  override?: DateOverrideRule | null;
  captureDayLabel?: string | null;
  busyIntervals: BusyInterval[];
}

export interface DayAvailabilityResult {
  date: string;
  slots: Array<{ startsAt: string; endsAt: string }>;
  blockedReason: 'closed_sunday' | 'manual_closed' | 'holiday' | 'capture_day' | 'past_or_out_of_range' | null;
  blockedLabel: string | null;
  window: { startsAt: string; endsAt: string } | null;
}

export function localDateFor(instant: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: STUDIO_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);
}

export function weekdayFor(date: string): number {
  return new Date(`${date}T12:00:00${STUDIO_UTC_OFFSET}`).getDay();
}

export function atSaoPaulo(date: string, time: string): Date {
  return new Date(`${date}T${time.slice(0, 5)}:00${STUDIO_UTC_OFFSET}`);
}

export function addMinutes(instant: Date, minutes: number): Date {
  return new Date(instant.getTime() + minutes * 60_000);
}

/**
 * Motor puro e determinístico para disponibilidade diária da Agenda Central:
 * - Padrão: Segunda (1) a Sábado (6), 08:00–18:00; Domingo (0) fechado.
 * - Override por data pode fechar um dia ou abrir/alterar janela horária (inclusive Domingo).
 * - Captação no dia bloqueia o dia inteiro.
 * - Reuniões, blackouts e eventos Google Calendar bloqueiam apenas os horários sobrepostos.
 */
export function computeDaySlots(input: DayAvailabilityInput): DayAvailabilityResult {
  const now = input.now || new Date();
  const weekday = weekdayFor(input.date);

  if (input.override?.is_closed) {
    return {
      date: input.date,
      slots: [],
      blockedReason: 'manual_closed',
      blockedLabel: input.override.reason || 'Agenda fechada nesta data',
      window: null,
    };
  }

  // Feriado nacional fecha o dia, a menos que o admin abra a data explicitamente (override com janela).
  const holiday = holidayName(input.date);
  if (holiday && !(input.override && input.override.starts_at && input.override.ends_at)) {
    return {
      date: input.date,
      slots: [],
      blockedReason: 'holiday',
      blockedLabel: holiday,
      window: null,
    };
  }

  let openTime = DEFAULT_OPEN_TIME;
  let closeTime = DEFAULT_CLOSE_TIME;

  if (input.override && !input.override.is_closed && input.override.starts_at && input.override.ends_at) {
    openTime = input.override.starts_at.slice(0, 5);
    closeTime = input.override.ends_at.slice(0, 5);
  } else if (weekday === 0) {
    return {
      date: input.date,
      slots: [],
      blockedReason: 'closed_sunday',
      blockedLabel: 'Domingos sem atendimento padrão',
      window: null,
    };
  }

  if (input.captureDayLabel) {
    return {
      date: input.date,
      slots: [],
      blockedReason: 'capture_day',
      blockedLabel: input.captureDayLabel,
      window: { startsAt: openTime, endsAt: closeTime },
    };
  }

  const parsedBusy = input.busyIntervals
    .map((b) => ({
      startMs: new Date(b.startsAt).getTime(),
      endMs: new Date(b.endsAt).getTime(),
    }))
    .filter((b) => Number.isFinite(b.startMs) && Number.isFinite(b.endMs) && b.endMs > b.startMs);

  let cursor = atSaoPaulo(input.date, openTime);
  const limit = atSaoPaulo(input.date, closeTime);
  const minStartMs = now.getTime() + input.minNoticeHours * 3_600_000;
  const slots: Array<{ startsAt: string; endsAt: string }> = [];

  while (addMinutes(cursor, input.durationMinutes) <= limit) {
    const endsAt = addMinutes(cursor, input.durationMinutes);
    const startMs = cursor.getTime();
    const endMs = endsAt.getTime();

    const hasNotice = startMs >= minStartMs;
    const isBusy = parsedBusy.some((b) => b.startMs < endMs && b.endMs > startMs);

    if (hasNotice && !isBusy) {
      slots.push({ startsAt: cursor.toISOString(), endsAt: endsAt.toISOString() });
    }
    cursor = addMinutes(cursor, SLOT_STEP_MINUTES);
  }

  return {
    date: input.date,
    slots,
    blockedReason: null,
    blockedLabel: null,
    window: { startsAt: openTime, endsAt: closeTime },
  };
}
