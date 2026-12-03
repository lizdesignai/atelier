-- 008_booking_identity_foundation.sql
-- Fundação idempotente para identidade Clerk e Agenda de Captações.
-- Esta migração não altera o método de login nem cria reservas.

CREATE EXTENSION IF NOT EXISTS btree_gist;

-- O perfil interno continua sendo a fonte de verdade para papel, produtos e projetos.
-- clerk_user_id é apenas o vínculo estável com o provedor de identidade externo.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS clerk_user_id TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS auth_provider VARCHAR(20) NOT NULL DEFAULT 'legacy';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS identity_linked_at TIMESTAMPTZ;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS legacy_auth_disabled_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_clerk_user_id_unique
  ON public.profiles (clerk_user_id)
  WHERE clerk_user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_email_normalized
  ON public.profiles (LOWER(TRIM(email)));

CREATE TABLE IF NOT EXISTS public.identity_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  clerk_user_id TEXT NOT NULL,
  verified_email TEXT,
  link_source VARCHAR(30) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  linked_by_profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  link_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ,
  CONSTRAINT chk_identity_links_source
    CHECK (link_source IN ('import', 'email_match', 'verified_claim', 'admin_transfer', 'webhook')),
  CONSTRAINT chk_identity_links_status
    CHECK (status IN ('active', 'revoked', 'superseded'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_identity_links_active_clerk_user
  ON public.identity_links (clerk_user_id)
  WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_identity_links_profile_created
  ON public.identity_links (profile_id, created_at DESC);

-- Serviços são configuráveis; a Agenda não decide produtos ou permissões no cliente.
CREATE TABLE IF NOT EXISTS public.booking_service_types (
  code VARCHAR(40) PRIMARY KEY,
  label VARCHAR(120) NOT NULL,
  audience VARCHAR(20) NOT NULL,
  default_duration_minutes INTEGER NOT NULL,
  min_notice_hours INTEGER NOT NULL DEFAULT 24,
  max_advance_days INTEGER NOT NULL DEFAULT 60,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_booking_service_types_audience CHECK (audience IN ('prospect', 'client', 'both')),
  CONSTRAINT chk_booking_service_types_duration CHECK (default_duration_minutes BETWEEN 15 AND 480),
  CONSTRAINT chk_booking_service_types_notice CHECK (min_notice_hours BETWEEN 0 AND 8760),
  CONSTRAINT chk_booking_service_types_advance CHECK (max_advance_days BETWEEN 1 AND 730)
);

INSERT INTO public.booking_service_types
  (code, label, audience, default_duration_minutes, min_notice_hours, max_advance_days)
VALUES
  ('discovery_call', 'Conversa de descoberta', 'prospect', 30, 12, 30),
  ('content_capture', 'Captação de conteúdo', 'client', 120, 48, 60),
  ('strategy_meeting', 'Reunião estratégica', 'client', 60, 24, 45)
ON CONFLICT (code) DO NOTHING;

-- Regras de disponibilidade por membro da equipe e tipo de serviço.
CREATE TABLE IF NOT EXISTS public.booking_availability_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  service_code VARCHAR(40) NOT NULL REFERENCES public.booking_service_types(code),
  weekday SMALLINT NOT NULL,
  starts_at TIME NOT NULL,
  ends_at TIME NOT NULL,
  timezone VARCHAR(64) NOT NULL DEFAULT 'America/Sao_Paulo',
  slot_interval_minutes INTEGER NOT NULL DEFAULT 30,
  capacity INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_booking_availability_weekday CHECK (weekday BETWEEN 0 AND 6),
  CONSTRAINT chk_booking_availability_time CHECK (ends_at > starts_at),
  CONSTRAINT chk_booking_availability_interval CHECK (slot_interval_minutes IN (15, 20, 30, 45, 60)),
  CONSTRAINT chk_booking_availability_capacity CHECK (capacity BETWEEN 1 AND 20)
);

CREATE INDEX IF NOT EXISTS idx_booking_availability_active
  ON public.booking_availability_rules (staff_profile_id, service_code, weekday)
  WHERE is_active = TRUE;

CREATE TABLE IF NOT EXISTS public.booking_blackouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_profile_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  reason TEXT,
  created_by_profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_booking_blackouts_range CHECK (ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS idx_booking_blackouts_period
  ON public.booking_blackouts (starts_at, ends_at);

-- Reserva canônica: tarefas e prospect_meetings serão projeções operacionais em fase posterior.
CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_code VARCHAR(24) NOT NULL UNIQUE,
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  service_code VARCHAR(40) NOT NULL REFERENCES public.booking_service_types(code),
  assigned_staff_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending',
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  timezone VARCHAR(64) NOT NULL DEFAULT 'America/Sao_Paulo',
  location_kind VARCHAR(20) NOT NULL DEFAULT 'to_define',
  location_name VARCHAR(180),
  location_address TEXT,
  meeting_url TEXT,
  client_notes TEXT,
  internal_notes TEXT,
  requested_by_clerk_user_id TEXT,
  cancellation_reason TEXT,
  cancelled_at TIMESTAMPTZ,
  confirmed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_bookings_status CHECK (status IN ('pending', 'confirmed', 'cancelled', 'completed', 'no_show')),
  CONSTRAINT chk_bookings_period CHECK (ends_at > starts_at),
  CONSTRAINT chk_bookings_location_kind CHECK (location_kind IN ('in_person', 'remote', 'hybrid', 'to_define'))
);

CREATE INDEX IF NOT EXISTS idx_bookings_profile_created
  ON public.bookings (profile_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_project_starts
  ON public.bookings (project_id, starts_at)
  WHERE project_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_bookings_staff_starts
  ON public.bookings (assigned_staff_id, starts_at)
  WHERE assigned_staff_id IS NOT NULL AND status IN ('pending', 'confirmed');

-- Uma pessoa não pode ter duas reservas ativas no mesmo intervalo.
ALTER TABLE public.bookings
  DROP CONSTRAINT IF EXISTS bookings_staff_no_overlap;
ALTER TABLE public.bookings
  ADD CONSTRAINT bookings_staff_no_overlap
  EXCLUDE USING gist (
    assigned_staff_id WITH =,
    tstzrange(starts_at, ends_at, '[)') WITH &&
  ) WHERE (assigned_staff_id IS NOT NULL AND status IN ('pending', 'confirmed'));

CREATE TABLE IF NOT EXISTS public.booking_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  event_type VARCHAR(30) NOT NULL,
  actor_profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_clerk_user_id TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_booking_events_type CHECK (event_type IN ('requested', 'confirmed', 'rescheduled', 'cancelled', 'completed', 'no_show', 'staff_assigned', 'notification_sent'))
);

CREATE INDEX IF NOT EXISTS idx_booking_events_booking_created
  ON public.booking_events (booking_id, created_at DESC);
