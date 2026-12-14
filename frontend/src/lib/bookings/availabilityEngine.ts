import 'server-only';

import { getDb } from '@/lib/db';
import { fetchStudioGoogleEvents } from '@/lib/calendar/googleStudioCalendar';
import {
  addMinutes,
  atSaoPaulo,
  localDateFor,
  type BusyInterval,
  type DateOverrideRule,
} from './availabilityRules';

export * from './availabilityRules';

export interface RangeSnapshot {
  overridesByDate: Map<string, DateOverrideRule>;
  captureDates: Map<string, string>;
  busyIntervals: BusyInterval[];
}

export async function loadRangeSnapshot(rangeStartDate: string, rangeEndDate: string): Promise<RangeSnapshot> {
  const sql = getDb();
  const rangeStartIso = atSaoPaulo(rangeStartDate, '00:00').toISOString();
  const rangeEndIso = addMinutes(atSaoPaulo(rangeEndDate, '00:00'), 24 * 60).toISOString();

  const [
    overrides,
    activeBookings,
    blackouts,
    tesseraCaptures,
    taskCaptures,
    prospectMeetings,
    googleRes,
  ] = await Promise.all([
    sql`
      SELECT override_date::text AS date_str, is_closed, starts_at::text, ends_at::text, reason
      FROM public.booking_date_overrides
      WHERE override_date BETWEEN ${rangeStartDate}::date AND ${rangeEndDate}::date
    `,
    sql`
      SELECT service_code, starts_at, ends_at
      FROM public.bookings
      WHERE status IN ('pending', 'confirmed')
        AND starts_at < ${rangeEndIso} AND ends_at > ${rangeStartIso}
    `,
    sql`
      SELECT starts_at, ends_at, reason
      FROM public.booking_blackouts
      WHERE starts_at < ${rangeEndIso} AND ends_at > ${rangeStartIso}
    `,
    sql`
      SELECT title, due_at
      FROM public.tessera_work_items
      WHERE type = 'captacao'
        AND archived_at IS NULL
        AND id::text NOT IN (SELECT task_id::text FROM public.bookings WHERE task_id IS NOT NULL)
        AND status_id NOT IN ('done', 'canceled')
        AND due_at IS NOT NULL
        AND due_at >= ${rangeStartIso} AND due_at < ${rangeEndIso}
    `,
    sql`
      SELECT title, deadline
      FROM public.tasks
      WHERE task_type = 'captacao'
        AND id::text NOT IN (SELECT task_id::text FROM public.bookings WHERE task_id IS NOT NULL)
        AND status NOT IN ('completed', 'done', 'canceled', 'cancelled', 'archived')
        AND deadline IS NOT NULL
        AND deadline >= ${rangeStartIso} AND deadline < ${rangeEndIso}
    `,
    sql`
      SELECT title, meeting_date
      FROM public.prospect_meetings
      WHERE COALESCE(status, 'confirmed') NOT IN ('cancelled', 'canceled')
        AND id::text NOT IN (SELECT prospect_meeting_id::text FROM public.bookings WHERE prospect_meeting_id IS NOT NULL)
        AND meeting_date >= ${rangeStartIso} AND meeting_date < ${rangeEndIso}
    `,
    fetchStudioGoogleEvents(rangeStartIso, rangeEndIso),
  ]);

  const overridesByDate = new Map<string, DateOverrideRule>();
  for (const row of overrides as any[]) {
    overridesByDate.set(String(row.date_str).slice(0, 10), {
      is_closed: Boolean(row.is_closed),
      starts_at: row.starts_at ? String(row.starts_at) : null,
      ends_at: row.ends_at ? String(row.ends_at) : null,
      reason: row.reason || null,
    });
  }

  const captureDates = new Map<string, string>();
  const busyIntervals: BusyInterval[] = [];

  for (const b of activeBookings as any[]) {
    const startIso = new Date(b.starts_at).toISOString();
    const endIso = new Date(b.ends_at).toISOString();
    busyIntervals.push({ startsAt: startIso, endsAt: endIso });
    // Reserva de captação ocupa só o próprio horário: várias captações cabem no mesmo dia.
  }

  for (const blk of blackouts as any[]) {
    busyIntervals.push({
      startsAt: new Date(blk.starts_at).toISOString(),
      endsAt: new Date(blk.ends_at).toISOString(),
      label: blk.reason || undefined,
    });
  }

  for (const item of tesseraCaptures as any[]) {
    const dayKey = localDateFor(new Date(item.due_at));
    if (!captureDates.has(dayKey)) captureDates.set(dayKey, `Captação: ${item.title || 'Studio'}`);
  }

  for (const t of taskCaptures as any[]) {
    const dayKey = localDateFor(new Date(t.deadline));
    if (!captureDates.has(dayKey)) captureDates.set(dayKey, `Captação: ${t.title || 'Studio'}`);
  }

  for (const pm of prospectMeetings as any[]) {
    const start = new Date(pm.meeting_date);
    const title = String(pm.title || '');
    if (/capta[cç][aã]o/i.test(title)) {
      captureDates.set(localDateFor(start), title);
    } else {
      busyIntervals.push({
        startsAt: start.toISOString(),
        endsAt: addMinutes(start, 60).toISOString(),
        label: title,
      });
    }
  }

  for (const ev of googleRes.events) {
    busyIntervals.push({ startsAt: ev.startsAt, endsAt: ev.endsAt, label: ev.summary });
    if (ev.isCapture) {
      captureDates.set(localDateFor(new Date(ev.startsAt)), `Captação (Google Calendar): ${ev.summary}`);
    }
  }

  return { overridesByDate, captureDates, busyIntervals };
}
