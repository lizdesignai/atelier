-- 019_studio_agenda_overrides.sql
-- Overrides pontuais de disponibilidade por data (fechar dia ou alterar janela de atendimento)
-- e ajuste de antecedência dos serviços da Agenda Central do Studio.

CREATE TABLE IF NOT EXISTS public.booking_date_overrides (
  override_date DATE PRIMARY KEY,
  is_closed BOOLEAN NOT NULL DEFAULT FALSE,
  starts_at TIME,
  ends_at TIME,
  reason TEXT,
  updated_by_profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_booking_date_overrides_window CHECK (
    is_closed = TRUE OR (starts_at IS NOT NULL AND ends_at IS NOT NULL AND ends_at > starts_at)
  )
);

-- Antecedência pragmática para reuniões (2h descoberta, 4h estratégica, 24h captação)
UPDATE public.booking_service_types
SET min_notice_hours = CASE code
  WHEN 'discovery_call' THEN 2
  WHEN 'strategy_meeting' THEN 4
  WHEN 'content_capture' THEN 24
  ELSE min_notice_hours
END,
updated_at = NOW();
