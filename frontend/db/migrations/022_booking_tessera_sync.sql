-- 022_booking_tessera_sync.sql
-- Liga reservas da Agenda de Captações diretamente à tabela canônica tessera_work_items.

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS work_item_id UUID REFERENCES public.tessera_work_items(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_work_item_unique
  ON public.bookings (work_item_id)
  WHERE work_item_id IS NOT NULL;
