-- 010_booking_operational_projection.sql
-- Liga reservas canônicas às projeções operacionais legadas de modo rastreável.

ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS task_id UUID REFERENCES public.tasks(id) ON DELETE SET NULL;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS prospect_meeting_id UUID REFERENCES public.prospect_meetings(id) ON DELETE SET NULL;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS projected_at TIMESTAMPTZ;
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS decision_note TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_task_unique
  ON public.bookings (task_id) WHERE task_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_prospect_meeting_unique
  ON public.bookings (prospect_meeting_id) WHERE prospect_meeting_id IS NOT NULL;
