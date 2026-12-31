import 'server-only';

import { getDb } from '@/lib/db';
import type { AuthPayload } from '@/lib/auth';
import { NotificationEngine } from '@/lib/NotificationEngine';
import { removeBookingFromCalendars, syncConfirmedBookingToCalendars } from '@/lib/calendar/service';
import { localDateFor } from './availabilityRules';
import { getAvailability } from './service';
import { syncBookingToTessera } from './tesseraSync';

type BookingRow = {
  id: string; booking_code: string; profile_id: string; project_id: string | null;
  assigned_staff_id: string | null; service_code: string; status: string;
  starts_at: string; ends_at: string; location_name: string | null; location_address: string | null;
  client_notes: string | null; task_id: string | null; prospect_meeting_id: string | null;
  client_name: string | null; staff_name: string | null;
};

const serviceLabel: Record<string, string> = {
  content_capture: 'Captação de conteúdo', strategy_meeting: 'Reunião estratégica', discovery_call: 'Conversa de descoberta',
};

function description(booking: BookingRow): string {
  return [
    `Reserva ${booking.booking_code}`,
    booking.location_name ? `Local: ${booking.location_name}` : null,
    booking.location_address ? `Endereço: ${booking.location_address}` : null,
    booking.client_notes ? `Observações do cliente: ${booking.client_notes}` : null,
  ].filter(Boolean).join('\n');
}

async function readBooking(id: string): Promise<BookingRow | null> {
  const sql = getDb();
  const rows = await sql`
    SELECT b.*, client.nome AS client_name, staff.nome AS staff_name
    FROM bookings b
    JOIN profiles client ON client.id = b.profile_id
    LEFT JOIN profiles staff ON staff.id = b.assigned_staff_id
    WHERE b.id = ${id} LIMIT 1
  ` as BookingRow[];
  return rows[0] || null;
}

/** Cria uma única tarefa e um único espelho na agenda interna para cada reserva. */
export async function projectBooking(id: string): Promise<BookingRow | null> {
  const sql = getDb();
  let booking = await readBooking(id);
  if (!booking) return null;
  const label = serviceLabel[booking.service_code] || 'Reserva de agenda';

  if (!booking.task_id && booking.assigned_staff_id) {
    const task = await sql`
      INSERT INTO tasks (project_id, client_id, assigned_to, title, description, task_type, stage, deadline, status, estimated_time, is_adhoc)
      VALUES (
        ${booking.project_id}, ${booking.profile_id}, ${booking.assigned_staff_id},
        ${`${booking.service_code === 'content_capture' ? '📸' : '🤝'} ${label}: ${booking.client_name || 'Cliente'}`},
        ${description(booking)}, ${booking.service_code === 'content_capture' ? 'captacao' : 'meeting'},
        'Logística Externa', ${booking.starts_at}, 'pending',
        ${Math.max(30, Math.round((new Date(booking.ends_at).getTime() - new Date(booking.starts_at).getTime()) / 60000))}, true
      ) RETURNING id
    ` as Array<{ id: string }>;
    await sql`UPDATE bookings SET task_id = ${task[0].id}, projected_at = NOW(), updated_at = NOW() WHERE id = ${id} AND task_id IS NULL`;
  }

  booking = await readBooking(id);
  if (!booking) return null;
  if (!booking.prospect_meeting_id) {
    const meeting = await sql`
      INSERT INTO prospect_meetings (title, meeting_date, status, notes)
      VALUES (
        ${`[${booking.service_code === 'content_capture' ? 'CAPTAÇÃO' : 'AGENDA'}] ${label} — ${booking.client_name || 'Cliente'} (${booking.booking_code})`},
        ${booking.starts_at}, ${booking.status}, ${description(booking)}
      ) RETURNING id
    ` as Array<{ id: string }>;
    await sql`UPDATE bookings SET prospect_meeting_id = ${meeting[0].id}, projected_at = NOW(), updated_at = NOW() WHERE id = ${id} AND prospect_meeting_id IS NULL`;
  }
  await syncBookingToTessera(id).catch((err) => console.error('[booking:tesseraSync] projectBooking', err));
  return readBooking(id);
}

export async function notifyBookingRequested(id: string) {
  const booking = await readBooking(id);
  if (!booking) return;
  const label = serviceLabel[booking.service_code] || 'Reserva';
  const when = new Date(booking.starts_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'medium', timeStyle: 'short' });
  await NotificationEngine.notifyManagement(
    `Nova reserva: ${label}`,
    `${booking.client_name || 'Cliente'} solicitou ${label.toLowerCase()} para ${when}.`,
    'action', '/admin/agenda/reservas', { extraData: { clientName: booking.client_name || undefined, taskName: booking.booking_code, deadline: booking.starts_at } },
  );
  if (booking.assigned_staff_id) {
    await NotificationEngine.notifyUser(booking.assigned_staff_id, `Nova reserva atribuída: ${label}`, `${booking.client_name || 'Cliente'} solicitou ${label.toLowerCase()} em ${when}.`, 'action', '/admin/agenda/reservas');
  }
}

export async function decideBooking(id: string, action: 'confirm' | 'decline', actorId: string, note?: string) {
  const sql = getDb();
  const status = action === 'confirm' ? 'confirmed' : 'cancelled';
  const rows = await sql`
    UPDATE bookings SET status = ${status}, confirmed_at = CASE WHEN ${action} = 'confirm' THEN NOW() ELSE confirmed_at END,
      cancelled_at = CASE WHEN ${action} = 'decline' THEN NOW() ELSE cancelled_at END,
      decision_note = ${note || null}, updated_at = NOW()
    WHERE id = ${id} AND status = 'pending'
    RETURNING id
  `;
  if (!rows[0]) throw new Error('Esta reserva já foi tratada ou não está disponível.');
  await sql`INSERT INTO booking_events (booking_id, event_type, actor_profile_id, payload) VALUES (${id}, ${action === 'confirm' ? 'confirmed' : 'cancelled'}, ${actorId}, ${JSON.stringify({ source: 'management', note: note || null })}::jsonb)`;
  const booking = await readBooking(id);
  if (!booking) return null;

  if (action === 'confirm') await syncConfirmedBookingToCalendars(id);
  if (action === 'decline') await removeBookingFromCalendars(id);

  if (booking.task_id) {
    await sql`UPDATE tasks SET status = ${action === 'confirm' ? 'pending' : 'canceled'}, admin_feedback = ${note || null}, updated_at = NOW() WHERE id = ${booking.task_id}`;
  }
  if (booking.prospect_meeting_id) {
    await sql`UPDATE prospect_meetings SET status = ${status}, notes = COALESCE(notes, '') || ${note ? `\nDecisão: ${note}` : ''} WHERE id = ${booking.prospect_meeting_id}`;
  }
  await syncBookingToTessera(id).catch((err) => console.error('[booking:tesseraSync] decideBooking', err));
  const label = serviceLabel[booking.service_code] || 'Reserva';
  const when = new Date(booking.starts_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'medium', timeStyle: 'short' });
  await NotificationEngine.notifyUser(
    booking.profile_id,
    action === 'confirm' ? `${label} confirmada` : `${label} não confirmada`,
    action === 'confirm' ? `Seu encontro está confirmado para ${when}.` : `Não conseguimos confirmar o horário de ${when}.${note ? ` ${note}` : ' Entre em contato para encontrarmos uma nova opção.'}`,
    action === 'confirm' ? 'success' : 'warning', '/agenda',
  );
  return booking;
}

/** Cancela uma reserva pelo cliente e mantém os espelhos internos alinhados. */
export async function cancelBookingByClient(id: string, profileId: string, reason?: string) {
  const sql = getDb();
  const rows = await sql`
    UPDATE bookings
    SET status = 'cancelled', cancelled_at = NOW(), cancellation_reason = ${reason || null}, updated_at = NOW()
    WHERE id = ${id} AND profile_id = ${profileId}
      AND status IN ('pending', 'confirmed')
      AND starts_at > NOW() + INTERVAL '24 hours'
    RETURNING id
  `;
  if (!rows[0]) throw new Error('Esta reserva não pode mais ser cancelada por aqui.');
  await sql`
    INSERT INTO booking_events (booking_id, event_type, actor_profile_id, payload)
    VALUES (${id}, 'cancelled', ${profileId}, ${JSON.stringify({ source: 'client', reason: reason || null })}::jsonb)
  `;
  const booking = await readBooking(id);
  if (!booking) return null;
  await removeBookingFromCalendars(id);
  if (booking.task_id) {
    await sql`UPDATE tasks SET status = 'canceled', updated_at = NOW() WHERE id = ${booking.task_id}`;
  }
  if (booking.prospect_meeting_id) {
    await sql`UPDATE prospect_meetings SET status = 'cancelled' WHERE id = ${booking.prospect_meeting_id}`;
  }
  await syncBookingToTessera(id).catch((err) => console.error('[booking:tesseraSync] cancelBooking', err));
  await NotificationEngine.notifyManagement(
    `Reserva cancelada: ${serviceLabel[booking.service_code] || 'Agenda'}`,
    `${booking.client_name || 'Cliente'} cancelou a reserva ${booking.booking_code}.${reason ? ` Motivo: ${reason}` : ''}`,
    'warning', '/admin/agenda/reservas',
  );
  return booking;
}

export async function reassignBookingStaff(id: string, assignedStaffId: string, actorId: string) {
  const sql = getDb();
  const rows = await sql`
    UPDATE public.bookings
       SET assigned_staff_id = ${assignedStaffId}::uuid, updated_at = NOW()
     WHERE id = ${id}::uuid
     RETURNING id
  `;
  if (!rows[0]) throw new Error('Reserva não encontrada.');
  await sql`
    INSERT INTO public.booking_events (booking_id, event_type, actor_profile_id, payload)
    VALUES (${id}::uuid, 'reassigned', ${actorId}::uuid, ${JSON.stringify({ assignedStaffId })}::jsonb)
  `;
  const updated = await readBooking(id);
  if (updated?.task_id) {
    await sql`UPDATE public.tasks SET assigned_to = ${assignedStaffId}::uuid, updated_at = NOW() WHERE id = ${updated.task_id}::uuid`;
  }
  await syncBookingToTessera(id).catch((err) => console.error('[booking:tesseraSync] reassignBooking', err));
  if (updated?.status === 'confirmed') {
    await syncConfirmedBookingToCalendars(id);
  }
  return updated;
}

/** Reagenda uma reserva validando conflitos sem auto-bloqueio e atualizando calendário via PATCH idempotente. */
export async function rescheduleBooking(
  id: string,
  input: { startsAt: string; actor: AuthPayload; isAdmin?: boolean; note?: string },
) {
  const booking = await readBooking(id);
  if (!booking) throw new Error('Reserva não encontrada.');
  if (!['pending', 'confirmed'].includes(booking.status)) {
    throw new Error('Apenas reservas pendentes ou confirmadas podem ser reagendadas.');
  }
  if (!input.isAdmin) {
    if (booking.profile_id !== input.actor.sub) {
      throw new Error('Você não tem permissão para reagendar esta reserva.');
    }
    const minCutoffMs = Date.now() + 24 * 3_600_000;
    if (new Date(booking.starts_at).getTime() <= minCutoffMs) {
      throw new Error('Esta reserva não pode mais ser reagendada por aqui (menos de 24h).');
    }
  }

  const nextStart = new Date(input.startsAt);
  if (Number.isNaN(nextStart.getTime())) throw new Error('Novo horário inválido.');
  const date = localDateFor(nextStart);
  const availability = await getAvailability(input.actor, booking.service_code, date, {
    staffId: booking.assigned_staff_id,
    excludeBookingId: id,
  });
  const matchingSlot = availability.slots.find((slot) => slot.startsAt === nextStart.toISOString());
  if (!matchingSlot) {
    throw new Error(
      availability.blockedReason === 'capture_day'
        ? 'Este dia está bloqueado por captação.'
        : 'O novo horário não está disponível para este especialista.',
    );
  }

  const sql = getDb();
  await sql`
    UPDATE public.bookings
       SET starts_at = ${matchingSlot.startsAt}, ends_at = ${matchingSlot.endsAt}, updated_at = NOW()
     WHERE id = ${id}::uuid
  `;
  await sql`
    INSERT INTO public.booking_events (booking_id, event_type, actor_profile_id, payload)
    VALUES (
      ${id}::uuid, 'rescheduled', ${input.actor.sub}::uuid,
      ${JSON.stringify({ previousStartsAt: booking.starts_at, startsAt: matchingSlot.startsAt, note: input.note || null })}::jsonb
    )
  `;
  if (booking.task_id) {
    await sql`UPDATE public.tasks SET deadline = ${matchingSlot.startsAt}, updated_at = NOW() WHERE id = ${booking.task_id}::uuid`;
  }
  if (booking.prospect_meeting_id) {
    await sql`UPDATE public.prospect_meetings SET meeting_date = ${matchingSlot.startsAt} WHERE id = ${booking.prospect_meeting_id}::uuid`;
  }
  await syncBookingToTessera(id).catch((err) => console.error('[booking:tesseraSync] rescheduleBooking', err));
  if (booking.status === 'confirmed') {
    await syncConfirmedBookingToCalendars(id);
  }
  return readBooking(id);
}
