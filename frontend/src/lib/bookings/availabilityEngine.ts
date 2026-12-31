import 'server-only';

import { getDb } from '@/lib/db';
import { fetchStudioGoogleEvents } from '@/lib/calendar/googleStudioCalendar';
import { externalBusy } from '@/lib/calendar/service';
import {
  addMinutes,
  atSaoPaulo,
  filterBusyIntervalsForStaff,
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

export interface RangeSnapshotOptions {
  staffId?: string | null;
  excludeBookingId?: string | null;
}

export async function loadRangeSnapshot(
  rangeStartDate: string,
  rangeEndDate: string,
  options?: RangeSnapshotOptions,
): Promise<RangeSnapshot> {
  const sql = getDb();
  const rangeStartIso = atSaoPaulo(rangeStartDate, '00:00').toISOString();
  const rangeEndIso = addMinutes(atSaoPaulo(rangeEndDate, '00:00'), 24 * 60).toISOString();
  const cleanStaffId =
    typeof options?.staffId === 'string' && options.staffId.trim() ? options.staffId.trim() : null;
  const excludeBookingId =
    typeof options?.excludeBookingId === 'string' && options.excludeBookingId.trim()
      ? options.excludeBookingId.trim()
      : null;

  const [
    overrides,
    activeBookings,
    collectiveSessions,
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
      SELECT id, service_code, starts_at, ends_at, assigned_staff_id, booking_kind, collective_session_id
      FROM public.bookings
      WHERE status IN ('pending', 'confirmed')
        AND starts_at < ${rangeEndIso} AND ends_at > ${rangeStartIso}
    `,
    sql`
      SELECT id, session_date::text AS session_date, starts_time::text AS starts_time,
             slot_minutes, capacity, status, title
      FROM public.capture_collective_sessions
      WHERE status IN ('open', 'closed')
        AND session_date BETWEEN ${rangeStartDate}::date AND ${rangeEndDate}::date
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
  for (const row of overrides as Array<Record<string, unknown>>) {
    overridesByDate.set(String(row.date_str).slice(0, 10), {
      is_closed: Boolean(row.is_closed),
      starts_at: row.starts_at ? String(row.starts_at) : null,
      ends_at: row.ends_at ? String(row.ends_at) : null,
      reason: row.reason ? String(row.reason) : null,
    });
  }

  const captureDates = new Map<string, string>();
  const rawBusyIntervals: BusyInterval[] = [];
  const activeCollectiveIds = new Set<string>();

  for (const b of activeBookings as Array<Record<string, unknown>>) {
    if (excludeBookingId && b.id && String(b.id) === excludeBookingId) continue;
    const startIso = new Date(String(b.starts_at)).toISOString();
    const endIso = new Date(String(b.ends_at)).toISOString();
    const isCollective =
      b.booking_kind === 'collective' || b.service_code === 'collective_capture';
    if (isCollective) {
      if (b.collective_session_id) activeCollectiveIds.add(String(b.collective_session_id));
      rawBusyIntervals.push({
        startsAt: startIso,
        endsAt: endIso,
        label: 'Captação Coletiva',
        scope: 'studio',
      });
    } else {
      rawBusyIntervals.push({
        startsAt: startIso,
        endsAt: endIso,
        scope: 'staff',
        staffId: b.assigned_staff_id ? String(b.assigned_staff_id) : null,
      });
    }
  }

  for (const cs of collectiveSessions as Array<Record<string, unknown>>) {
    const csId = String(cs.id || '');
    const isOpen = String(cs.status || '') === 'open';
    if (!isOpen && !activeCollectiveIds.has(csId)) continue;
    const dateStr = String(cs.session_date || '').slice(0, 10);
    const timeStr = String(cs.starts_time || '').slice(0, 5);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !/^\d{2}:\d{2}$/.test(timeStr)) continue;
    const capacity = Number(cs.capacity || 10);
    const slotMinutes = Number(cs.slot_minutes || 40);
    const winStart = atSaoPaulo(dateStr, timeStr);
    const winEnd = addMinutes(winStart, capacity * slotMinutes);
    rawBusyIntervals.push({
      startsAt: winStart.toISOString(),
      endsAt: winEnd.toISOString(),
      label: cs.title ? String(cs.title) : 'Captação Coletiva',
      scope: 'studio',
    });
  }

  for (const blk of blackouts as Array<Record<string, unknown>>) {
    rawBusyIntervals.push({
      startsAt: new Date(String(blk.starts_at)).toISOString(),
      endsAt: new Date(String(blk.ends_at)).toISOString(),
      label: blk.reason ? String(blk.reason) : undefined,
      scope: 'studio',
    });
  }

  for (const item of tesseraCaptures as Array<Record<string, unknown>>) {
    const dayKey = localDateFor(new Date(String(item.due_at)));
    if (!captureDates.has(dayKey)) captureDates.set(dayKey, `Captação: ${item.title || 'Studio'}`);
  }

  for (const t of taskCaptures as Array<Record<string, unknown>>) {
    const dayKey = localDateFor(new Date(String(t.deadline)));
    if (!captureDates.has(dayKey)) captureDates.set(dayKey, `Captação: ${t.title || 'Studio'}`);
  }

  for (const pm of prospectMeetings as Array<Record<string, unknown>>) {
    const start = new Date(String(pm.meeting_date));
    const title = String(pm.title || '');
    if (/capta[cç][aã]o/i.test(title)) {
      captureDates.set(localDateFor(start), title);
    } else {
      rawBusyIntervals.push({
        startsAt: start.toISOString(),
        endsAt: addMinutes(start, 60).toISOString(),
        label: title,
        scope: 'studio',
      });
    }
  }

  for (const ev of googleRes.events) {
    rawBusyIntervals.push({
      startsAt: ev.startsAt,
      endsAt: ev.endsAt,
      label: ev.summary,
      scope: 'studio',
    });
    if (ev.isCapture) {
      captureDates.set(localDateFor(new Date(ev.startsAt)), `Captação (Google Calendar): ${ev.summary}`);
    }
  }

  if (cleanStaffId) {
    try {
      const extMap = await externalBusy([cleanStaffId], rangeStartIso, rangeEndIso);
      const staffBusy = extMap.get(cleanStaffId) || [];
      for (const slot of staffBusy) {
        rawBusyIntervals.push({
          startsAt: slot.starts_at,
          endsAt: slot.ends_at,
          label: 'Agenda externa do especialista',
          scope: 'staff',
          staffId: cleanStaffId,
        });
      }
    } catch (err) {
      console.warn('[availabilityEngine] Falha ao consultar agenda externa do especialista:', err);
    }
  }

  const busyIntervals = filterBusyIntervalsForStaff(rawBusyIntervals, cleanStaffId);
  return { overridesByDate, captureDates, busyIntervals };
}
