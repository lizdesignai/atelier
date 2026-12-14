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
  await sql`ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS google_event_url TEXT`;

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

function inferCapabilityFromProfile(
  cargo: string | null,
  skills: unknown,
): { canVideo: boolean; canPhoto: boolean } {
  const tokens: string[] = [];
  if (typeof cargo === 'string') tokens.push(cargo);
  if (Array.isArray(skills)) {
    for (const s of skills) {
      if (typeof s === 'string') tokens.push(s);
    }
  } else if (typeof skills === 'string') {
    tokens.push(skills);
  }
  const hay = tokens.join(' ').toLowerCase();
  const hasVideo = /v[ií]deo|film|audiovisual|motion|reel|editor|capta/.test(hay);
  const hasPhoto = /foto|fotograf|retrato|editorial|dire[cç][aã]o|arte|capta/.test(hay);
  if (!hasVideo && !hasPhoto) return { canVideo: true, canPhoto: true };
  return { canVideo: hasVideo, canPhoto: hasPhoto };
}

export async function listCaptureSpecialists(
  sql: Sql,
  modality?: CaptureModality | null,
  includeAllTeam = false,
): Promise<CaptureSpecialistItem[]> {
  await ensureBookingCaptureSchema(sql);

  const rows = (await sql`
    SELECT p.id, p.nome, p.cargo, p.avatar_url, p.email, p.skills,
           s.profile_id AS configured_id,
           s.can_video, s.can_photo, s.bio_short, s.is_active
      FROM public.profiles p
      LEFT JOIN public.booking_capture_specialists s ON s.profile_id = p.id
     WHERE p.role IN ('admin', 'gestor', 'colaborador')
       AND COALESCE(p.contract_status, 'active') <> 'dismissed'
     ORDER BY CASE p.role WHEN 'colaborador' THEN 0 WHEN 'gestor' THEN 1 ELSE 2 END, p.nome ASC NULLS LAST
  `) as Array<Record<string, unknown>>;

  const hasExplicitActive = rows.some(
    r => r.configured_id && r.is_active !== false && (Boolean(r.can_video) || Boolean(r.can_photo)),
  );

  const mapped: CaptureSpecialistItem[] = rows.map(r => {
    const isConfigured = Boolean(r.configured_id);
    if (isConfigured) {
      return {
        id: String(r.id),
        name: String(r.nome || r.email || 'Equipe Studio'),
        cargo: r.cargo ? String(r.cargo) : null,
        avatar_url: r.avatar_url ? String(r.avatar_url) : null,
        email: r.email ? String(r.email) : null,
        can_video: r.is_active !== false && Boolean(r.can_video),
        can_photo: r.is_active !== false && Boolean(r.can_photo),
        bio_short: r.bio_short ? String(r.bio_short) : null,
        configured: true,
      };
    }

    const inferred = inferCapabilityFromProfile(
      r.cargo ? String(r.cargo) : null,
      r.skills,
    );
    return {
      id: String(r.id),
      name: String(r.nome || r.email || 'Equipe Studio'),
      cargo: r.cargo ? String(r.cargo) : null,
      avatar_url: r.avatar_url ? String(r.avatar_url) : null,
      email: r.email ? String(r.email) : null,
      can_video: hasExplicitActive ? false : inferred.canVideo,
      can_photo: hasExplicitActive ? false : inferred.canPhoto,
      bio_short: null,
      configured: false,
    };
  });

  if (includeAllTeam) return mapped;

  return mapped.filter(item => {
    if (modality === 'video') return item.can_video;
    if (modality === 'photo') return item.can_photo;
    return item.can_video || item.can_photo;
  });
}
