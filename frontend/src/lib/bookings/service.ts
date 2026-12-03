import 'server-only';

import crypto from 'node:crypto';
import { getDb } from '@/lib/db';
import type { AuthPayload } from '@/lib/auth';
import type { BookingAudience, BookingEntitlement } from '@/lib/identity/types';
import { externalBusy } from '@/lib/calendar/service';

const TIMEZONE = 'America/Sao_Paulo';
const UTC_OFFSET = '-03:00';

type ServiceRow = {
  code: string;
  label: string;
  audience: BookingAudience;
  default_duration_minutes: number;
  min_notice_hours: number;
  max_advance_days: number;
};

type AvailabilityRule = {
  staff_profile_id: string;
  starts_at: string;
  ends_at: string;
  slot_interval_minutes: number;
};

export type AvailableSlot = { startsAt: string; endsAt: string };

function localDateFor(instant: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(instant);
}

function weekdayFor(date: string): number {
  // Domingo = 0, convenção usada em booking_availability_rules.
  return new Date(`${date}T12:00:00${UTC_OFFSET}`).getDay();
}

function atSaoPaulo(date: string, time: string): Date {
  return new Date(`${date}T${time.slice(0, 5)}:00${UTC_OFFSET}`);
}

function addMinutes(instant: Date, minutes: number): Date {
  return new Date(instant.getTime() + minutes * 60_000);
}

function isActiveProduct(project: any): boolean {
  const raw = `${project.service_type || ''} ${project.type || ''} ${project.service || ''}`.toLowerCase();
  return !raw.includes('mapa');
}

export async function getBookingEntitlement(user: AuthPayload): Promise<BookingEntitlement> {
  const sql = getDb();
  const projects = await sql`
    SELECT service_type, type, service
    FROM projects
    WHERE client_id = ${user.sub} AND status IN ('active', 'delivered', 'completed')
  `;
  const hasActiveProduct = projects.some(isActiveProduct);
  return {
    profileId: user.sub,
    hasActiveProduct,
    canBookCapture: hasActiveProduct,
    canBookDiscovery: true,
    canAccessMapa: true,
    canAccessCommunity: true,
  };
}

export async function getEligibleServices(user: AuthPayload): Promise<ServiceRow[]> {
  const entitlement = await getBookingEntitlement(user);
  const sql = getDb();
  const services = await sql`
    SELECT code, label, audience, default_duration_minutes, min_notice_hours, max_advance_days
    FROM booking_service_types
    WHERE is_active = TRUE
    ORDER BY CASE code WHEN 'content_capture' THEN 1 WHEN 'strategy_meeting' THEN 2 ELSE 3 END
  ` as ServiceRow[];
  return services.filter((service) => {
    if (service.audience === 'prospect') return entitlement.canBookDiscovery;
    if (service.audience === 'client') return entitlement.canBookCapture;
    return entitlement.canBookDiscovery || entitlement.canBookCapture;
  });
}

async function getService(code: string): Promise<ServiceRow | null> {
  const sql = getDb();
  const rows = await sql`
    SELECT code, label, audience, default_duration_minutes, min_notice_hours, max_advance_days
    FROM booking_service_types WHERE code = ${code} AND is_active = TRUE LIMIT 1
  ` as ServiceRow[];
  return rows[0] || null;
}

async function ensureServiceAccess(user: AuthPayload, service: ServiceRow): Promise<void> {
  const services = await getEligibleServices(user);
  if (!services.some((item) => item.code === service.code)) {
    throw new Error('Este serviço não está disponível para o seu perfil neste momento.');
  }
}

export async function getAvailability(user: AuthPayload, serviceCode: string, date: string): Promise<AvailableSlot[]> {
  const service = await getService(serviceCode);
  if (!service) throw new Error('Serviço de agenda indisponível.');
  await ensureServiceAccess(user, service);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Data inválida.');
  const today = localDateFor(new Date());
  const finalDate = new Date(`${today}T12:00:00${UTC_OFFSET}`);
  finalDate.setDate(finalDate.getDate() + service.max_advance_days);
  const maxDate = localDateFor(finalDate);
  if (date < today || date > maxDate) return [];

  const weekday = weekdayFor(date);
  const sql = getDb();
  const rules = await sql`
    SELECT staff_profile_id, starts_at::text, ends_at::text, slot_interval_minutes
    FROM booking_availability_rules
    WHERE service_code = ${serviceCode} AND weekday = ${weekday} AND is_active = TRUE
  ` as AvailabilityRule[];

  const dayStart = atSaoPaulo(date, '00:00');
  const dayEnd = addMinutes(dayStart, 24 * 60);
  const blackouts = await sql`
    SELECT staff_profile_id, starts_at, ends_at
    FROM booking_blackouts
    WHERE starts_at < ${dayEnd.toISOString()} AND ends_at > ${dayStart.toISOString()}
  ` as any[];
  const booked = await sql`
    SELECT assigned_staff_id, starts_at, ends_at
    FROM bookings
    WHERE status IN ('pending', 'confirmed')
      AND starts_at < ${dayEnd.toISOString()} AND ends_at > ${dayStart.toISOString()}
  ` as any[];
  const calendarBusy = await externalBusy([...new Set(rules.map((rule) => rule.staff_profile_id))], dayStart.toISOString(), dayEnd.toISOString());

  const now = new Date();
  const slots = new Map<string, AvailableSlot>();
  for (const rule of rules) {
    let cursor = atSaoPaulo(date, rule.starts_at);
    const limit = atSaoPaulo(date, rule.ends_at);
    while (addMinutes(cursor, service.default_duration_minutes) <= limit) {
      const endsAt = addMinutes(cursor, service.default_duration_minutes);
      const hasNotice = cursor.getTime() >= now.getTime() + service.min_notice_hours * 3_600_000;
      const overlaps = (entry: any) =>
        entry.starts_at && entry.ends_at &&
        new Date(entry.starts_at) < endsAt && new Date(entry.ends_at) > cursor;
      const unavailable =
        blackouts.some((entry) => (!entry.staff_profile_id || entry.staff_profile_id === rule.staff_profile_id) && overlaps(entry)) ||
        booked.some((entry) => entry.assigned_staff_id === rule.staff_profile_id && overlaps(entry)) ||
        (calendarBusy.get(rule.staff_profile_id) || []).some((entry) => overlaps(entry));
      if (hasNotice && !unavailable) {
        const startsAt = cursor.toISOString();
        slots.set(startsAt, { startsAt, endsAt: endsAt.toISOString() });
      }
      cursor = addMinutes(cursor, rule.slot_interval_minutes);
    }
  }
  return [...slots.values()].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export async function createBooking(input: {
  user: AuthPayload;
  serviceCode: string;
  startsAt: string;
  projectId?: string | null;
  locationKind?: string;
  locationName?: string;
  locationAddress?: string;
  clientNotes?: string;
}): Promise<{ id: string; bookingCode: string; startsAt: string; endsAt: string; status: string }> {
  const service = await getService(input.serviceCode);
  if (!service) throw new Error('Serviço de agenda indisponível.');
  await ensureServiceAccess(input.user, service);
  const startsAt = new Date(input.startsAt);
  if (Number.isNaN(startsAt.getTime())) throw new Error('Horário inválido.');

  const date = localDateFor(startsAt);
  const slots = await getAvailability(input.user, input.serviceCode, date);
  const requestedSlot = slots.find((slot) => slot.startsAt === startsAt.toISOString());
  if (!requestedSlot) throw new Error('Este horário não está mais disponível. Escolha outro.');

  const sql = getDb();
  if (input.projectId) {
    const project = await sql`
      SELECT id FROM projects
      WHERE id = ${input.projectId} AND client_id = ${input.user.sub}
      LIMIT 1
    `;
    if (!project[0]) throw new Error('Projeto inválido para esta reserva.');
  }

  // Seleciona uma pessoa disponível somente no servidor; o cliente não escolhe o responsável.
  const weekday = weekdayFor(date);
  const rules = await sql`
    SELECT staff_profile_id, starts_at::text, ends_at::text, slot_interval_minutes
    FROM booking_availability_rules
    WHERE service_code = ${input.serviceCode} AND weekday = ${weekday} AND is_active = TRUE
    ORDER BY created_at ASC
  ` as AvailabilityRule[];
  const activeBooked = await sql`
    SELECT assigned_staff_id, starts_at, ends_at FROM bookings
    WHERE status IN ('pending', 'confirmed')
      AND starts_at < ${requestedSlot.endsAt} AND ends_at > ${requestedSlot.startsAt}
  ` as any[];
  const activeBlackouts = await sql`
    SELECT staff_profile_id, starts_at, ends_at FROM booking_blackouts
    WHERE starts_at < ${requestedSlot.endsAt} AND ends_at > ${requestedSlot.startsAt}
  ` as any[];
  const overlapsRequestedSlot = (entry: any) =>
    new Date(entry.starts_at) < new Date(requestedSlot.endsAt) && new Date(entry.ends_at) > startsAt;
  const chosen = rules.find((rule) => {
    const ruleStart = atSaoPaulo(date, rule.starts_at);
    const ruleEnd = atSaoPaulo(date, rule.ends_at);
    const blocked = activeBlackouts.some((entry) =>
      (!entry.staff_profile_id || entry.staff_profile_id === rule.staff_profile_id) && overlapsRequestedSlot(entry)
    );
    const occupied = activeBooked.some((entry) =>
      entry.assigned_staff_id === rule.staff_profile_id && overlapsRequestedSlot(entry)
    );
    return startsAt >= ruleStart && new Date(requestedSlot.endsAt) <= ruleEnd && !blocked && !occupied;
  });
  if (!chosen) throw new Error('Não foi possível atribuir a equipe para este horário.');

  const bookingCode = `AG-${crypto.randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase()}`;
  try {
    const rows = await sql`
      INSERT INTO bookings (
        booking_code, profile_id, project_id, service_code, assigned_staff_id, status,
        starts_at, ends_at, location_kind, location_name, location_address, client_notes
      ) VALUES (
        ${bookingCode}, ${input.user.sub}, ${input.projectId || null}, ${input.serviceCode}, ${chosen.staff_profile_id}, 'pending',
        ${requestedSlot.startsAt}, ${requestedSlot.endsAt}, ${input.locationKind || 'to_define'},
        ${input.locationName || null}, ${input.locationAddress || null}, ${input.clientNotes || null}
      ) RETURNING id, booking_code, starts_at, ends_at, status
    ` as any[];
    await sql`
      INSERT INTO booking_events (booking_id, event_type, actor_profile_id, payload)
      VALUES (${rows[0].id}, 'requested', ${input.user.sub}, ${JSON.stringify({ serviceCode: input.serviceCode })}::jsonb)
    `;
    return { id: rows[0].id, bookingCode: rows[0].booking_code, startsAt: rows[0].starts_at, endsAt: rows[0].ends_at, status: rows[0].status };
  } catch (error: any) {
    if (error?.code === '23P01') throw new Error('Este horário acabou de ser reservado. Escolha outro.');
    throw error;
  }
}
