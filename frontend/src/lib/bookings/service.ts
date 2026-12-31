import 'server-only';

import crypto from 'node:crypto';
import { getDb } from '@/lib/db';
import type { AuthPayload } from '@/lib/auth';
import type { BookingAudience, BookingEntitlement } from '@/lib/identity/types';
import { isActiveStudioProject } from '@/lib/productHelper';
import {
  computeDaySlots,
  loadRangeSnapshot,
  localDateFor,
  STUDIO_UTC_OFFSET,
  type DayAvailabilityResult,
} from './availabilityEngine';

export type AvailableSlot = { startsAt: string; endsAt: string };

type ServiceRow = {
  code: string;
  label: string;
  audience: BookingAudience;
  default_duration_minutes: number;
  min_notice_hours: number;
  max_advance_days: number;
};

export interface MonthDaySummary {
  date: string;
  status: 'available' | 'capture_day' | 'closed' | 'full' | 'past';
  availableCount: number;
  label: string | null;
}

export async function getBookingEntitlement(user: AuthPayload): Promise<BookingEntitlement> {
  const sql = getDb();
  const projects = await sql`
    SELECT service_type, type, status
    FROM projects
    WHERE client_id = ${user.sub} AND status IN ('active', 'delivered', 'completed')
  `;
  const hasActiveProduct = projects.some(isActiveStudioProject);
  return {
    profileId: user.sub,
    hasActiveProduct,
    canBookCapture: true, // captação aberta a todos; sem produto ativo o pedido vira lead
    canBookDiscovery: true,
    canAccessMapa: true,
    canAccessCommunity: true,
  };
}

export async function getEligibleServices(user: AuthPayload): Promise<ServiceRow[]> {
  const entitlement = await getBookingEntitlement(user);
  const sql = getDb();
  const services = (await sql`
    SELECT code, label, audience, default_duration_minutes, min_notice_hours, max_advance_days
    FROM booking_service_types
    WHERE is_active = TRUE
    ORDER BY CASE code WHEN 'content_capture' THEN 1 WHEN 'strategy_meeting' THEN 2 ELSE 3 END
  `) as ServiceRow[];

  // Agenda do cliente = exclusivamente captação presencial (foto/vídeo).
  if (user.role === 'client') return services.filter((service) => service.code === 'content_capture');
  if (user.role !== 'client') return services;

  return services.filter((service) => {
    if (service.audience === 'prospect') return entitlement.canBookDiscovery;
    if (service.audience === 'client') return entitlement.canBookCapture;
    return entitlement.canBookDiscovery || entitlement.canBookCapture;
  });
}

async function getService(code: string): Promise<ServiceRow | null> {
  const sql = getDb();
  const rows = (await sql`
    SELECT code, label, audience, default_duration_minutes, min_notice_hours, max_advance_days
    FROM booking_service_types
    WHERE code = ${code} AND is_active = TRUE
    LIMIT 1
  `) as ServiceRow[];
  return rows[0] || null;
}

async function ensureServiceAccess(user: AuthPayload, service: ServiceRow): Promise<void> {
  const services = await getEligibleServices(user);
  if (!services.some((item) => item.code === service.code)) {
    throw new Error('Este serviço não está disponível para o seu perfil neste momento.');
  }
}

export async function getAvailability(
  user: AuthPayload,
  serviceCode: string,
  date: string,
  options?: { staffId?: string | null; excludeBookingId?: string | null },
): Promise<DayAvailabilityResult> {
  const service = await getService(serviceCode);
  if (!service) throw new Error('Serviço de agenda indisponível.');
  await ensureServiceAccess(user, service);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Data inválida.');
  const today = localDateFor(new Date());
  const finalDate = new Date(`${today}T12:00:00${STUDIO_UTC_OFFSET}`);
  finalDate.setDate(finalDate.getDate() + service.max_advance_days);
  const maxDate = localDateFor(finalDate);

  if (date < today || date > maxDate) {
    return {
      date,
      slots: [],
      blockedReason: 'past_or_out_of_range',
      blockedLabel: 'Data fora do período disponível para reserva.',
      window: null,
    };
  }

  const snapshot = await loadRangeSnapshot(date, date, options);
  return computeDaySlots({
    date,
    durationMinutes: service.default_duration_minutes,
    minNoticeHours: service.min_notice_hours,
    override: snapshot.overridesByDate.get(date) || null,
    captureDayLabel: snapshot.captureDates.get(date) || null,
    busyIntervals: snapshot.busyIntervals,
  });
}

export async function getMonthAvailabilitySummary(
  user: AuthPayload,
  serviceCode: string,
  yearMonth: string,
  options?: { staffId?: string | null },
): Promise<MonthDaySummary[]> {
  const service = await getService(serviceCode);
  if (!service) throw new Error('Serviço de agenda indisponível.');
  await ensureServiceAccess(user, service);

  if (!/^\d{4}-\d{2}$/.test(yearMonth)) throw new Error('Mês inválido.');
  const [yStr, mStr] = yearMonth.split('-');
  const year = Number(yStr);
  const monthIndex = Number(mStr) - 1;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const firstDate = `${yearMonth}-01`;
  const lastDate = `${yearMonth}-${String(daysInMonth).padStart(2, '0')}`;
  const today = localDateFor(new Date());
  const finalDate = new Date(`${today}T12:00:00${STUDIO_UTC_OFFSET}`);
  finalDate.setDate(finalDate.getDate() + service.max_advance_days);
  const maxDate = localDateFor(finalDate);

  const snapshot = await loadRangeSnapshot(firstDate, lastDate, options);
  const now = new Date();
  const out: MonthDaySummary[] = [];

  for (let day = 1; day <= daysInMonth; day++) {
    const date = `${yearMonth}-${String(day).padStart(2, '0')}`;
    if (date < today || date > maxDate) {
      out.push({ date, status: 'past', availableCount: 0, label: null });
      continue;
    }

    const res = computeDaySlots({
      date,
      durationMinutes: service.default_duration_minutes,
      minNoticeHours: service.min_notice_hours,
      now,
      override: snapshot.overridesByDate.get(date) || null,
      captureDayLabel: snapshot.captureDates.get(date) || null,
      busyIntervals: snapshot.busyIntervals,
    });

    if (res.blockedReason === 'capture_day') {
      out.push({ date, status: 'capture_day', availableCount: 0, label: res.blockedLabel });
    } else if (res.blockedReason === 'closed_sunday' || res.blockedReason === 'manual_closed' || res.blockedReason === 'holiday') {
      out.push({ date, status: 'closed', availableCount: 0, label: res.blockedLabel });
    } else if (res.slots.length === 0) {
      out.push({ date, status: 'full', availableCount: 0, label: 'Sem horários livres' });
    } else {
      out.push({ date, status: 'available', availableCount: res.slots.length, label: null });
    }
  }

  return out;
}

export async function resolveDefaultStudioStaffId(): Promise<string | null> {
  const sql = getDb();
  const connected = (await sql`
    SELECT p.id
    FROM public.calendar_connections cc
    JOIN public.profiles p ON p.id = cc.profile_id
    WHERE cc.provider = 'google' AND cc.status = 'active'
    ORDER BY cc.updated_at DESC
    LIMIT 1
  `) as Array<{ id: string }>;
  if (connected[0]?.id) return connected[0].id;

  const managers = (await sql`
    SELECT id
    FROM public.profiles
    WHERE role IN ('admin', 'gestor')
      AND COALESCE(contract_status, 'active') <> 'dismissed'
    ORDER BY CASE role WHEN 'admin' THEN 0 ELSE 1 END, created_at ASC
    LIMIT 1
  `) as Array<{ id: string }>;
  return managers[0]?.id || null;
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
  captureModality?: 'video' | 'photo' | null;
  preferredStaffId?: string | null;
  contactPhone?: string | null;
}): Promise<{
  id: string;
  bookingCode: string;
  startsAt: string;
  endsAt: string;
  status: string;
  captureModality: 'video' | 'photo' | null;
  assignedStaffId: string | null;
  staffName: string | null;
}> {
  const service = await getService(input.serviceCode);
  if (!service) throw new Error('Serviço de agenda indisponível.');
  await ensureServiceAccess(userSafe(input.user), service);

  const startsAt = new Date(input.startsAt);
  if (Number.isNaN(startsAt.getTime())) throw new Error('Horário inválido.');

  const date = localDateFor(startsAt);
  const dayAvailability = await getAvailability(input.user, input.serviceCode, date, {
    staffId: input.preferredStaffId || null,
  });
  const requestedSlot = dayAvailability.slots.find((slot) => slot.startsAt === startsAt.toISOString());
  if (!requestedSlot) {
    throw new Error(
      dayAvailability.blockedReason === 'capture_day'
        ? 'Este dia foi reservado para captação e não aceita novos agendamentos.'
        : 'Este horário não está mais disponível. Escolha outro.'
    );
  }

  const sql = getDb();
  if (input.projectId) {
    const project = await sql`
      SELECT id FROM projects
      WHERE id = ${input.projectId} AND client_id = ${input.user.sub}
      LIMIT 1
    `;
    if (!project[0]) throw new Error('Projeto inválido para esta reserva.');
  }

  let assignedStaffId: string | null = null;
  let staffName: string | null = null;
  if (
    input.serviceCode === 'content_capture' &&
    input.preferredStaffId &&
    /^[0-9a-f-]{36}$/i.test(input.preferredStaffId)
  ) {
    const chosen = (await sql`
      SELECT id, nome
      FROM public.profiles
      WHERE id = ${input.preferredStaffId}::uuid
        AND role IN ('admin', 'gestor', 'colaborador')
        AND COALESCE(contract_status, 'active') <> 'dismissed'
      LIMIT 1
    `) as Array<{ id: string; nome?: string | null }>;
    if (chosen[0]?.id) {
      assignedStaffId = chosen[0].id;
      staffName = chosen[0].nome || null;
    }
  }
  if (!assignedStaffId) {
    assignedStaffId = await resolveDefaultStudioStaffId();
    if (assignedStaffId) {
      const named = (await sql`SELECT nome FROM public.profiles WHERE id = ${assignedStaffId}::uuid LIMIT 1`) as Array<{ nome?: string | null }>;
      staffName = named[0]?.nome || null;
    }
  }

  const normalizedModality: 'video' | 'photo' | null =
    input.serviceCode === 'content_capture' &&
    (input.captureModality === 'video' || input.captureModality === 'photo')
      ? input.captureModality
      : null;

  const autoConfirm = input.serviceCode === 'discovery_call' || input.serviceCode === 'strategy_meeting';
  const initialStatus = autoConfirm ? 'confirmed' : 'pending';
  const bookingCode = `AG-${crypto.randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase()}`;

  try {
    const rows = (await sql`
      INSERT INTO bookings (
        booking_code, profile_id, project_id, service_code, assigned_staff_id, status,
        starts_at, ends_at, location_kind, location_name, location_address, client_notes, confirmed_at
      ) VALUES (
        ${bookingCode}, ${input.user.sub}, ${input.projectId || null}, ${input.serviceCode}, ${assignedStaffId}, ${initialStatus},
        ${requestedSlot.startsAt}, ${requestedSlot.endsAt}, ${input.locationKind || 'to_define'},
        ${input.locationName || null}, ${input.locationAddress || null}, ${input.clientNotes || null},
        ${autoConfirm ? new Date().toISOString() : null}
      ) RETURNING id, booking_code, starts_at, ends_at, status
    `) as any[];

    await sql`
      UPDATE public.bookings
         SET capture_modality = ${normalizedModality},
             contact_phone = ${input.contactPhone || null}
       WHERE id = ${rows[0].id}
    `;

    await sql`
      INSERT INTO booking_events (booking_id, event_type, actor_profile_id, payload)
      VALUES (
        ${rows[0].id},
        ${autoConfirm ? 'confirmed' : 'requested'},
        ${input.user.sub},
        ${JSON.stringify({
          serviceCode: input.serviceCode,
          captureModality: normalizedModality,
          preferredStaffId: assignedStaffId,
          autoConfirmed: autoConfirm,
        })}::jsonb
      )
    `;

    return {
      id: rows[0].id,
      bookingCode: rows[0].booking_code,
      startsAt: rows[0].starts_at,
      endsAt: rows[0].ends_at,
      status: rows[0].status,
      captureModality: normalizedModality,
      assignedStaffId,
      staffName,
    };
  } catch (error: any) {
    if (error?.code === '23P01') throw new Error('Este horário acabou de ser reservado. Escolha outro.');
    throw error;
  }
}

function userSafe(user: AuthPayload): AuthPayload {
  return user;
}
