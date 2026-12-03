-- 012_booking_expansion_core.sql
CREATE TABLE IF NOT EXISTS public.booking_reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('email', 'whatsapp')), reminder_kind TEXT NOT NULL,
  scheduled_for TIMESTAMPTZ NOT NULL, sent_at TIMESTAMPTZ, status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sent','failed','skipped')),
  last_error TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), UNIQUE(booking_id, channel, reminder_kind)
);
CREATE TABLE IF NOT EXISTS public.booking_waitlist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL, service_code TEXT NOT NULL REFERENCES public.booking_service_types(code),
  preferred_date DATE, preferred_region TEXT, notes TEXT, status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting','offered','fulfilled','cancelled','expired')),
  offered_at TIMESTAMPTZ, expires_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_booking_waitlist_matching ON public.booking_waitlist(service_code, preferred_date) WHERE status = 'waiting';
CREATE TABLE IF NOT EXISTS public.booking_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), resource_type TEXT NOT NULL CHECK (resource_type IN ('region','unit','equipment','team_member')),
  name TEXT NOT NULL, capacity INTEGER NOT NULL DEFAULT 1 CHECK (capacity > 0), is_active BOOLEAN NOT NULL DEFAULT TRUE, metadata JSONB NOT NULL DEFAULT '{}'::jsonb, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS public.booking_resource_assignments (
  booking_id UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE, resource_id UUID NOT NULL REFERENCES public.booking_resources(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY (booking_id, resource_id)
);
