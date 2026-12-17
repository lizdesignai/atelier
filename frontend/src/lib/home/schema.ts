// src/lib/home/schema.ts
// Migração idempotente e aditiva para os cards personalizados do Deck da Home (/home).

import type { NeonQueryFunction } from '@neondatabase/serverless';

type Sql = NeonQueryFunction<false, false>;

let schemaReady: Promise<void> | null = null;

export function ensureHomeSchema(sql: Sql): Promise<void> {
  if (!schemaReady) {
    schemaReady = runMigration(sql).catch(err => {
      schemaReady = null;
      throw err;
    });
  }
  return schemaReady;
}

async function runMigration(sql: Sql) {
  await sql`
    CREATE TABLE IF NOT EXISTS public.atelier_home_slides (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      title TEXT NOT NULL,
      subtitle TEXT,
      eyebrow VARCHAR(60),
      media_url TEXT,
      media_fit VARCHAR(12) NOT NULL DEFAULT 'cover',
      accent_tone VARCHAR(20) NOT NULL DEFAULT 'navy',
      cta_label VARCHAR(60),
      cta_href TEXT,
      is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
      display_order INTEGER NOT NULL DEFAULT 0,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      starts_at TIMESTAMPTZ,
      ends_at TIMESTAMPTZ,
      created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_atelier_home_slides_order
      ON public.atelier_home_slides (is_active, is_pinned DESC, display_order ASC, created_at DESC)
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS public.atelier_home_slide_reactions (
      slide_key VARCHAR(120) NOT NULL,
      user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
      emoji VARCHAR(16) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (slide_key, user_id, emoji)
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_home_slide_reactions_key
      ON public.atelier_home_slide_reactions (slide_key, created_at DESC)
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS public.atelier_home_notification_reads (
      user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
      notification_key VARCHAR(160) NOT NULL,
      seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (user_id, notification_key)
    )
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_home_notification_reads_user
      ON public.atelier_home_notification_reads (user_id, seen_at DESC)
  `;
}
