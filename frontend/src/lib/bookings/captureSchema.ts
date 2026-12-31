// src/lib/bookings/captureSchema.ts
// Schema idempotente e consulta de especialistas habilitados para Captação (Vídeo / Fotografia).

import type { NeonQueryFunction } from '@neondatabase/serverless';

type Sql = NeonQueryFunction<false, false>;

export type CaptureModality = 'video' | 'photo';

export interface CaptureSpecialistItem {
  id: string;
  name: string;
  cargo: string | null;
  avatar_url: string | null;
  email: string | null;
  can_video: boolean;
  can_photo: boolean;
  tag_video: boolean;
  tag_photo: boolean;
  is_active: boolean;
  bio_short: string | null;
  configured: boolean;
}

let schemaReady: Promise<void> | null = null;

export function ensureBookingCaptureSchema(sql: Sql): Promise<void> {
  if (!schemaReady) {
    schemaReady = runMigration(sql).catch(err => {
      schemaReady = null;
      throw err;
    });
  }
  return schemaReady;
}

async function runMigration(sql: Sql) {
  await sql`ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS capture_modality VARCHAR(20)`;
  await sql`ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS google_event_id TEXT`;
  await sql`ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS google_event_url TEXT`;
  await sql`ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(30)`;
  await sql`ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS booking_kind VARCHAR(20) NOT NULL DEFAULT 'individual'`;
  await sql`ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS collective_session_id UUID`;
  await sql`ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS slot_index SMALLINT`;
  await sql`ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS work_item_id UUID REFERENCES public.tessera_work_items(id) ON DELETE SET NULL`;
  await sql`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_work_item_unique
      ON public.bookings (work_item_id) WHERE work_item_id IS NOT NULL
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS public.capture_collective_sessions (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      session_date DATE NOT NULL,
      starts_time TIME NOT NULL,
      staff_profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
      capture_modality VARCHAR(20),
      location_name VARCHAR(180),
      slot_minutes SMALLINT NOT NULL DEFAULT 40,
      capacity SMALLINT NOT NULL DEFAULT 10,
      status VARCHAR(20) NOT NULL DEFAULT 'open',
      created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT chk_capture_collective_status CHECK (status IN ('open', 'closed', 'cancelled'))
    )
  `;
  await sql`
    CREATE UNIQUE INDEX IF NOT EXISTS uq_booking_collective_slot
      ON public.bookings (collective_session_id, slot_index)
      WHERE collective_session_id IS NOT NULL AND status IN ('pending', 'confirmed')
  `;
  await sql`ALTER TABLE public.capture_collective_sessions ADD COLUMN IF NOT EXISTS title VARCHAR(140)`;
  await sql`ALTER TABLE public.capture_collective_sessions ADD COLUMN IF NOT EXISTS description TEXT`;
  await sql`ALTER TABLE public.capture_collective_sessions ADD COLUMN IF NOT EXISTS cover_url TEXT`;
  await sql`ALTER TABLE public.capture_collective_sessions ADD COLUMN IF NOT EXISTS location_address TEXT`;
  await sql`
    CREATE TABLE IF NOT EXISTS public.booking_capture_config (
      id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
      photo_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      video_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
  await sql`INSERT INTO public.booking_capture_config (id) VALUES (1) ON CONFLICT (id) DO NOTHING`;

  await sql`
    CREATE TABLE IF NOT EXISTS public.booking_capture_specialists (
      profile_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
      can_video BOOLEAN NOT NULL DEFAULT FALSE,
      can_photo BOOLEAN NOT NULL DEFAULT FALSE,
      bio_short TEXT,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
}

export interface CaptureTypesConfig {
  photo: boolean;
  video: boolean;
}

/**
 * Elegibilidade = tag de captação no Tessera (tessera_memberships.settings.capture).
 * Disponibilidade = `is_active` em booking_capture_specialists (padrão: ativo) — controlada na Agenda do admin.
 */
export async function listCaptureSpecialists(
  sql: Sql,
  modality?: CaptureModality | null,
  includeAllTeam = false,
): Promise<CaptureSpecialistItem[]> {
  await ensureBookingCaptureSchema(sql);

  const rows = (await sql`
    SELECT p.id, p.nome, p.cargo, p.avatar_url, p.email,
           BOOL_OR(COALESCE((m.settings->'capture'->>'photo')::boolean, FALSE)) AS tag_photo,
           BOOL_OR(COALESCE((m.settings->'capture'->>'video')::boolean, FALSE)) AS tag_video,
           s.profile_id AS configured_id, s.bio_short, COALESCE(s.is_active, TRUE) AS is_active
      FROM public.profiles p
      LEFT JOIN public.tessera_memberships m ON m.user_id = p.id
      LEFT JOIN public.booking_capture_specialists s ON s.profile_id = p.id
     WHERE p.role IN ('admin', 'gestor', 'colaborador')
       AND COALESCE(p.contract_status, 'active') <> 'dismissed'
     GROUP BY p.id, s.profile_id, s.bio_short, s.is_active
     ORDER BY p.nome ASC NULLS LAST
  `) as Array<Record<string, unknown>>;

  const mapped: CaptureSpecialistItem[] = rows.map(r => {
    const available = r.is_active !== false;
    return {
      id: String(r.id),
      name: String(r.nome || r.email || 'Equipe Studio'),
      cargo: r.cargo ? String(r.cargo) : null,
      avatar_url: r.avatar_url ? String(r.avatar_url) : null,
      email: r.email ? String(r.email) : null,
      can_video: available && Boolean(r.tag_video),
      can_photo: available && Boolean(r.tag_photo),
      tag_video: Boolean(r.tag_video),
      tag_photo: Boolean(r.tag_photo),
      is_active: available,
      bio_short: r.bio_short ? String(r.bio_short) : null,
      configured: Boolean(r.configured_id),
    };
  });

  if (includeAllTeam) return mapped;

  return mapped.filter(item => {
    if (modality === 'video') return item.can_video;
    if (modality === 'photo') return item.can_photo;
    return item.can_video || item.can_photo;
  });
}
