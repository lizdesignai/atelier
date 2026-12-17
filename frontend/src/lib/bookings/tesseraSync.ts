// src/lib/bookings/tesseraSync.ts
// Sincronização idempotente e rastreável entre Agenda de Captações (bookings) e Tessera/Focus/Analytics.

import { getDb } from '@/lib/db';
import { ensureBookingCaptureSchema } from './captureSchema';
import type { WorkItemPriority, WorkItemStatus, WorkItemType } from '@/lib/tessera/types';

export interface BookingForTesseraSync {
  id: string;
  booking_code: string;
  profile_id: string;
  project_id: string | null;
  assigned_staff_id: string | null;
  service_code: string;
  capture_modality: string | null;
  booking_kind: string | null;
  status: string;
  starts_at: string;
  ends_at: string;
  location_kind: string | null;
  location_name: string | null;
  location_address: string | null;
  client_notes: string | null;
  decision_note?: string | null;
  task_id: string | null;
  work_item_id: string | null;
  client_name: string | null;
}

export interface BookingTesseraPayload {
  type: WorkItemType;
  stage_id: string;
  title: string;
  description: string;
  status_id: WorkItemStatus;
  priority: WorkItemPriority;
  owner_id: string | null;
  start_at: string;
  internal_due_at: string;
  due_at: string;
  estimate_minutes: number;
  archived_at: string | null;
  metadata: Record<string, unknown>;
}

const SERVICE_TITLE_PREFIX: Record<string, string> = {
  content_capture: 'Captação',
  collective_capture: 'Captação Coletiva',
  studio_meeting: 'Reunião no Studio',
  strategy_meeting: 'Reunião Estratégica',
  discovery_call: 'Alinhamento Inicial',
};

const MODALITY_LABELS: Record<string, string> = {
  photo: 'Foto',
  video: 'Vídeo',
};

function buildBookingDescription(booking: BookingForTesseraSync): string {
  const locationLabel =
    booking.location_name?.trim() ||
    (booking.location_kind === 'studio' ? 'Studio Veronna' : booking.location_kind === 'external' ? 'Externa' : null);

  return [
    `Reserva ${booking.booking_code}`,
    locationLabel ? `Local: ${locationLabel}` : null,
    booking.location_address?.trim() ? `Endereço: ${booking.location_address.trim()}` : null,
    booking.client_notes?.trim() ? `Observações: ${booking.client_notes.trim()}` : null,
    booking.decision_note?.trim() ? `Decisão: ${booking.decision_note.trim()}` : null,
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildTesseraPayloadFromBooking(
  booking: BookingForTesseraSync,
  existingStatus?: string | null,
  now = new Date(),
): BookingTesseraPayload {
  const isCapture =
    booking.service_code === 'content_capture' ||
    booking.service_code === 'collective_capture' ||
    booking.booking_kind === 'collective';

  const type: WorkItemType = isCapture ? 'captacao' : 'reuniao';
  const clientName = booking.client_name?.trim() || 'Cliente Atelier';

  let prefix = SERVICE_TITLE_PREFIX[booking.service_code] || 'Agenda';
  if (isCapture) {
    if (booking.booking_kind === 'collective' || booking.service_code === 'collective_capture') {
      prefix = 'Captação Coletiva';
    } else if (booking.capture_modality && MODALITY_LABELS[booking.capture_modality]) {
      prefix = `Captação (${MODALITY_LABELS[booking.capture_modality]})`;
    } else {
      prefix = 'Captação';
    }
  }

  const normalizedBookingStatus = (booking.status || 'pending').toLowerCase();
  const isCanceled = ['cancelled', 'canceled', 'declined', 'no_show'].includes(normalizedBookingStatus);
  const isCompleted = normalizedBookingStatus === 'completed';

  let status_id: WorkItemStatus;
  if (isCanceled) {
    status_id = 'canceled';
  } else if (isCompleted) {
    status_id = 'done';
  } else if (existingStatus === 'in_progress' || existingStatus === 'done') {
    status_id = existingStatus;
  } else {
    status_id = booking.assigned_staff_id ? 'ready' : 'inbox';
  }

  const startMs = new Date(booking.starts_at).getTime();
  const endMs = new Date(booking.ends_at).getTime();
  const durationMinutes =
    Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs
      ? Math.max(30, Math.round((endMs - startMs) / 60000))
      : 60;

  return {
    type,
    stage_id: isCapture ? 'Captação & Mídia' : 'Alinhamento',
    title: `${prefix}: ${clientName}`,
    description: buildBookingDescription(booking),
    status_id,
    priority: isCapture ? 'high' : 'medium',
    owner_id: booking.assigned_staff_id || null,
    start_at: booking.starts_at,
    internal_due_at: booking.starts_at,
    due_at: booking.ends_at || booking.starts_at,
    estimate_minutes: durationMinutes,
    archived_at: isCanceled ? now.toISOString() : null,
    metadata: {
      source: 'booking_agenda',
      booking_id: booking.id,
      booking_code: booking.booking_code,
      booking_status: normalizedBookingStatus,
      booking_kind: booking.booking_kind || 'individual',
      service_code: booking.service_code,
      capture_modality: booking.capture_modality,
      client_id: booking.profile_id,
      client_name: clientName,
      location_kind: booking.location_kind,
      location_name: booking.location_name,
      location_address: booking.location_address,
      starts_at: booking.starts_at,
      ends_at: booking.ends_at,
    },
  };
}

async function resolveDefaultOrgId(): Promise<string | null> {
  const sql = getDb();
  const rows = (await sql.query(
    `SELECT id FROM public.tessera_organizations WHERE slug = 'studio-veronna' LIMIT 1;`,
  )) as Array<{ id: string }>;
  return rows[0]?.id || null;
}

export async function syncBookingToTessera(bookingId: string): Promise<string | null> {
  const sql = getDb();
  await ensureBookingCaptureSchema(sql);

  const bookingRows = (await sql.query(
    `SELECT b.id, b.booking_code, b.profile_id, b.project_id, b.assigned_staff_id,
            b.service_code, b.capture_modality, b.booking_kind, b.status,
            b.starts_at, b.ends_at, b.location_kind, b.location_name, b.location_address,
            b.client_notes, b.decision_note, b.task_id, b.work_item_id,
            COALESCE(NULLIF(TRIM(client.empresa), ''), client.nome, 'Cliente Atelier') AS client_name
       FROM public.bookings b
       JOIN public.profiles client ON client.id = b.profile_id
      WHERE b.id = $1::uuid
      LIMIT 1;`,
    [bookingId],
  )) as BookingForTesseraSync[];

  const booking = bookingRows[0];
  if (!booking) return null;

  const orgId = await resolveDefaultOrgId();
  if (!orgId) return null;

  let resolvedProjectId = booking.project_id;
  if (!resolvedProjectId) {
    const projectRows = (await sql.query(
      `SELECT id FROM public.projects WHERE client_id = $1::uuid AND status = 'active' ORDER BY updated_at DESC LIMIT 1;`,
      [booking.profile_id],
    )) as Array<{ id: string }>;
    resolvedProjectId = projectRows[0]?.id || null;
  }

  const existingRows = (await sql.query(
    `SELECT id, status_id
       FROM public.tessera_work_items
      WHERE organization_id = $1::uuid
        AND (
          ($2::uuid IS NOT NULL AND id = $2::uuid)
          OR ($3::uuid IS NOT NULL AND id = $3::uuid)
          OR metadata->>'booking_id' = $4
        )
      ORDER BY CASE WHEN id = $2::uuid THEN 0 WHEN id = $3::uuid THEN 1 ELSE 2 END
      LIMIT 1;`,
    [orgId, booking.work_item_id, booking.task_id, booking.id],
  )) as Array<{ id: string; status_id: string }>;

  const existing = existingRows[0] || null;
  const payload = buildTesseraPayloadFromBooking(booking, existing?.status_id);

  let workItemId: string;

  if (existing) {
    await sql.query(
      `UPDATE public.tessera_work_items
          SET project_id = COALESCE($2::uuid, project_id),
              owner_id = $3::uuid,
              type = $4,
              title = $5,
              description = $6,
              status_id = $7,
              priority = $8,
              stage_id = $9,
              start_at = $10::timestamptz,
              internal_due_at = $11::timestamptz,
              due_at = $12::timestamptz,
              estimate_minutes = $13,
              archived_at = $14::timestamptz,
              metadata = COALESCE(metadata, '{}'::jsonb) || $15::jsonb,
              updated_at = NOW()
        WHERE id = $1::uuid;`,
      [
        existing.id, resolvedProjectId, payload.owner_id, payload.type, payload.title,
        payload.description, payload.status_id, payload.priority, payload.stage_id,
        payload.start_at, payload.internal_due_at, payload.due_at, payload.estimate_minutes,
        payload.archived_at, JSON.stringify(payload.metadata),
      ],
    );
    workItemId = existing.id;
  } else {
    const inserted = (await sql.query(
      `INSERT INTO public.tessera_work_items (
         organization_id, project_id, owner_id, type, title, description, status_id,
         priority, stage_id, start_at, internal_due_at, due_at, estimate_minutes,
         client_visible, archived_at, metadata
       )
       VALUES (
         $1::uuid, $2::uuid, $3::uuid, $4, $5, $6, $7,
         $8, $9, $10::timestamptz, $11::timestamptz, $12::timestamptz, $13,
         FALSE, $14::timestamptz, $15::jsonb
       )
       RETURNING id;`,
      [
        orgId, resolvedProjectId, payload.owner_id, payload.type, payload.title,
        payload.description, payload.status_id, payload.priority, payload.stage_id,
        payload.start_at, payload.internal_due_at, payload.due_at, payload.estimate_minutes,
        payload.archived_at, JSON.stringify(payload.metadata),
      ],
    )) as Array<{ id: string }>;
    workItemId = inserted[0].id;
  }

  await sql.query(
    `UPDATE public.bookings
        SET work_item_id = $2::uuid,
            projected_at = COALESCE(projected_at, NOW())
      WHERE id = $1::uuid
        AND work_item_id IS DISTINCT FROM $2::uuid;`,
    [booking.id, workItemId],
  );

  return workItemId;
}

let lastBatchSyncAt = 0;

export async function syncActiveBookingsToTessera(options?: { force?: boolean; limit?: number }): Promise<number> {
  const now = Date.now();
  if (!options?.force && now - lastBatchSyncAt < 30_000) return 0;
  lastBatchSyncAt = now;

  const sql = getDb();
  await ensureBookingCaptureSchema(sql);

  const limit = Math.min(Math.max(options?.limit ?? 30, 1), 100);
  const rows = (await sql.query(
    `SELECT b.id
       FROM public.bookings b
       LEFT JOIN public.tessera_work_items w ON w.id = b.work_item_id
      WHERE (
        b.status IN ('pending', 'confirmed', 'completed')
        AND (b.work_item_id IS NULL OR w.id IS NULL OR b.updated_at > COALESCE(w.updated_at, to_timestamp(0)))
      ) OR (
        b.status IN ('cancelled', 'canceled', 'declined', 'no_show')
        AND b.work_item_id IS NOT NULL
        AND w.id IS NOT NULL
        AND w.status_id <> 'canceled'
      )
      ORDER BY b.starts_at DESC
      LIMIT $1;`,
    [limit],
  )) as Array<{ id: string }>;

  let synced = 0;
  for (const row of rows) {
    try {
      const id = await syncBookingToTessera(row.id);
      if (id) synced += 1;
    } catch (err) {
      console.warn(`[booking:tesseraSync] Falha ao sincronizar reserva ${row.id}:`, err);
    }
  }
  return synced;
}
