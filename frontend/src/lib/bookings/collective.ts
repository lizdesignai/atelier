import 'server-only';

import crypto from 'node:crypto';
import { getDb } from '@/lib/db';
import type { AuthPayload } from '@/lib/auth';
import { ensureBookingCaptureSchema } from './captureSchema';
import { ensureLeadFromCapture } from './leadFromCapture';
import { addMinutes, atSaoPaulo } from './availabilityRules';

export interface CollectiveSlot {
  index: number;
  startsAt: string;
  endsAt: string;
  taken: boolean;
  mine: boolean;
}

export interface CollectiveSession {
  id: string;
  date: string;
  startsTime: string;
  staffId: string;
  staffName: string | null;
  captureModality: 'video' | 'photo' | null;
  locationName: string | null;
  locationAddress: string | null;
  title: string | null;
  description: string | null;
  coverUrl: string | null;
  slotMinutes: number;
  capacity: number;
  slots: CollectiveSlot[];
  freeCount: number;
  status: string;
}

const STUDIO_OFFSET = '-03:00';

export function slotRange(date: string, startsTime: string, index: number, slotMinutes: number) {
  const base = new Date(`${date}T${startsTime.slice(0, 5)}:00${STUDIO_OFFSET}`);
  const start = new Date(base.getTime() + index * slotMinutes * 60_000);
  const end = new Date(start.getTime() + slotMinutes * 60_000);
  return { startsAt: start.toISOString(), endsAt: end.toISOString() };
}

export async function listOpenCollectiveSessions(userId: string, includeAll = false): Promise<CollectiveSession[]> {
  const sql = getDb();
  await ensureBookingCaptureSchema(sql);
  const sessions = (await sql`
    SELECT s.id, s.session_date::text AS session_date, s.starts_time::text AS starts_time,
           s.staff_profile_id, p.nome AS staff_name, s.capture_modality, s.location_name,
           s.slot_minutes, s.capacity, s.status, s.title, s.description, s.cover_url, s.location_address
      FROM capture_collective_sessions s
      LEFT JOIN profiles p ON p.id = s.staff_profile_id
     WHERE (s.status = 'open' OR ${includeAll}::boolean)
       AND s.session_date >= (NOW() AT TIME ZONE 'America/Sao_Paulo')::date
     ORDER BY s.session_date, s.starts_time
  `) as Array<Record<string, any>>;
  if (sessions.length === 0) return [];

  const ids = sessions.map((s) => s.id as string);
  const taken = (await sql`
    SELECT collective_session_id, slot_index, profile_id
      FROM bookings
     WHERE collective_session_id = ANY(${ids}::uuid[]) AND status IN ('pending', 'confirmed')
  `) as Array<{ collective_session_id: string; slot_index: number; profile_id: string }>;

  return sessions.map((s) => {
    const rows = taken.filter((t) => t.collective_session_id === s.id);
    const slots: CollectiveSlot[] = Array.from({ length: Number(s.capacity) }, (_, index) => {
      const hit = rows.find((r) => Number(r.slot_index) === index);
      return {
        index,
        ...slotRange(s.session_date, s.starts_time, index, Number(s.slot_minutes)),
        taken: Boolean(hit),
        mine: hit?.profile_id === userId,
      };
    });
    return {
      id: s.id,
      date: s.session_date,
      startsTime: String(s.starts_time).slice(0, 5),
      staffId: s.staff_profile_id,
      staffName: s.staff_name || null,
      captureModality: s.capture_modality || null,
      locationName: s.location_name || null,
      locationAddress: s.location_address || null,
      title: s.title || null,
      description: s.description || null,
      coverUrl: s.cover_url || null,
      slotMinutes: Number(s.slot_minutes),
      capacity: Number(s.capacity),
      slots,
      freeCount: slots.filter((x) => !x.taken).length,
      status: s.status,
    };
  });
}

export async function createCollectiveSession(input: {
  createdBy: string;
  date: string;
  startsTime: string;
  staffId: string;
  captureModality: 'video' | 'photo' | null;
  locationName: string | null;
  locationAddress?: string | null;
  title?: string | null;
  description?: string | null;
  coverUrl?: string | null;
  slotMinutes?: number;
  capacity?: number;
}): Promise<string> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) throw new Error('Data inválida.');
  if (!/^\d{2}:\d{2}$/.test(input.startsTime)) throw new Error('Horário inválido.');
  const slotMinutes = Number(input.slotMinutes ?? 40);
  const capacity = Number(input.capacity ?? 10);
  const sql = getDb();
  await ensureBookingCaptureSchema(sql);
  const staff = (await sql`
    SELECT id FROM profiles
     WHERE id = ${input.staffId}::uuid AND role IN ('admin', 'gestor', 'colaborador')
       AND COALESCE(contract_status, 'active') <> 'dismissed' LIMIT 1
  `) as Array<{ id: string }>;
  if (!staff[0]) throw new Error('Colaborador responsável inválido.');

  const winStart = atSaoPaulo(input.date, input.startsTime);
  const winEnd = addMinutes(winStart, capacity * slotMinutes);
  const [bookingConflicts, blackoutConflicts, openSessions] = await Promise.all([
    sql`
      SELECT id FROM public.bookings
       WHERE status IN ('pending', 'confirmed')
         AND starts_at < ${winEnd.toISOString()} AND ends_at > ${winStart.toISOString()}
       LIMIT 1
    `,
    sql`
      SELECT id FROM public.booking_blackouts
       WHERE starts_at < ${winEnd.toISOString()} AND ends_at > ${winStart.toISOString()}
       LIMIT 1
    `,
    sql`
      SELECT session_date::text AS session_date, starts_time::text AS starts_time,
             slot_minutes, capacity
        FROM public.capture_collective_sessions
       WHERE status = 'open' AND session_date = ${input.date}::date
    `,
  ]);
  const hasBookingConflict = (bookingConflicts as unknown[]).length > 0;
  const hasBlackoutConflict = (blackoutConflicts as unknown[]).length > 0;
  const hasSessionConflict = (openSessions as Array<Record<string, unknown>>).some((s) => {
    const sStart = atSaoPaulo(
      String(s.session_date || input.date).slice(0, 10),
      String(s.starts_time || '').slice(0, 5),
    );
    const sEnd = addMinutes(sStart, Number(s.capacity || 10) * Number(s.slot_minutes || 40));
    return sStart.getTime() < winEnd.getTime() && sEnd.getTime() > winStart.getTime();
  });
  if (hasBookingConflict || hasBlackoutConflict || hasSessionConflict) {
    throw new Error(
      'Conflito de agenda: já existe reserva ativa, bloqueio ou sessão coletiva neste intervalo.',
    );
  }

  const rows = (await sql`
    INSERT INTO capture_collective_sessions
      (session_date, starts_time, staff_profile_id, capture_modality, location_name, slot_minutes, capacity, created_by,
       title, description, cover_url, location_address)
    VALUES (${input.date}, ${input.startsTime}, ${input.staffId}::uuid, ${input.captureModality},
            ${input.locationName}, ${slotMinutes}, ${capacity}, ${input.createdBy},
            ${input.title || null}, ${input.description || null}, ${input.coverUrl || null}, ${input.locationAddress || null})
    RETURNING id
  `) as Array<{ id: string }>;
  return rows[0].id;
}

export async function updateCollectiveSession(
  id: string,
  patch: {
    title?: string | null;
    description?: string | null;
    coverUrl?: string | null;
    locationName?: string | null;
    locationAddress?: string | null;
    status?: 'open' | 'closed' | 'cancelled';
  },
): Promise<void> {
  const sql = getDb();
  await ensureBookingCaptureSchema(sql);
  await sql`
    UPDATE capture_collective_sessions SET
      title = COALESCE(${patch.title ?? null}, title),
      description = COALESCE(${patch.description ?? null}, description),
      cover_url = COALESCE(${patch.coverUrl ?? null}, cover_url),
      location_name = COALESCE(${patch.locationName ?? null}, location_name),
      location_address = COALESCE(${patch.locationAddress ?? null}, location_address),
      status = COALESCE(${patch.status ?? null}, status)
    WHERE id = ${id}::uuid
  `;
}

export async function bookCollectiveSlot(input: {
  user: AuthPayload;
  sessionId: string;
  slotIndex: number;
  contactPhone: string;
  notes: string;
}) {
  const sql = getDb();
  await ensureBookingCaptureSchema(sql);
  const found = (await sql`
    SELECT id, session_date::text AS session_date, starts_time::text AS starts_time,
           staff_profile_id, capture_modality, location_name, slot_minutes, capacity
      FROM capture_collective_sessions WHERE id = ${input.sessionId}::uuid AND status = 'open' LIMIT 1
  `) as Array<Record<string, any>>;
  const session = found[0];
  if (!session) throw new Error('Este dia coletivo não está mais aberto.');
  if (input.slotIndex < 0 || input.slotIndex >= Number(session.capacity)) throw new Error('Vaga inválida.');

  const { startsAt, endsAt } = slotRange(session.session_date, session.starts_time, input.slotIndex, Number(session.slot_minutes));
  if (new Date(startsAt).getTime() < Date.now()) throw new Error('Esta vaga já passou.');

  const dup = (await sql`
    SELECT 1 FROM bookings
     WHERE collective_session_id = ${input.sessionId}::uuid AND profile_id = ${input.user.sub}
       AND status IN ('pending', 'confirmed') LIMIT 1
  `) as unknown[];
  if (dup[0]) throw new Error('Você já tem uma vaga neste dia coletivo.');

  const bookingCode = `AG-${crypto.randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase()}`;
  try {
    const rows = (await sql`
      INSERT INTO bookings (
        booking_code, profile_id, service_code, assigned_staff_id, status, starts_at, ends_at,
        location_kind, location_name, client_notes, capture_modality, contact_phone,
        booking_kind, collective_session_id, slot_index
      ) VALUES (
        ${bookingCode}, ${input.user.sub}, 'content_capture', ${session.staff_profile_id}, 'pending',
        ${startsAt}, ${endsAt}, 'in_person', ${session.location_name || null}, ${input.notes || null},
        ${session.capture_modality || null}, ${input.contactPhone},
        'collective', ${input.sessionId}::uuid, ${input.slotIndex}
      ) RETURNING id, booking_code, starts_at, ends_at, status
    `) as Array<Record<string, any>>;
    await sql`
      INSERT INTO booking_events (booking_id, event_type, actor_profile_id, payload)
      VALUES (${rows[0].id}, 'requested', ${input.user.sub},
              ${JSON.stringify({ kind: 'collective', sessionId: input.sessionId, slotIndex: input.slotIndex })}::jsonb)
    `;
    await ensureLeadFromCapture(input.user, input.contactPhone, input.notes).catch((e) =>
      console.error('[collective] lead falhou', e),
    );
    return rows[0];
  } catch (error: any) {
    if (error?.code === '23505' || error?.code === '23P01') {
      throw new Error('Esta vaga acabou de ser reservada. Escolha outra.');
    }
    throw error;
  }
}
