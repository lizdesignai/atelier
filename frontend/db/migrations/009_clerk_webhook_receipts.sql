-- 009_clerk_webhook_receipts.sql
-- Recibos idempotentes para eventos assinados do Clerk.

CREATE TABLE IF NOT EXISTS public.clerk_webhook_receipts (
  svix_id TEXT PRIMARY KEY,
  event_type VARCHAR(80) NOT NULL,
  clerk_user_id TEXT,
  event_timestamp TIMESTAMPTZ,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_clerk_webhook_receipts_user_received
  ON public.clerk_webhook_receipts (clerk_user_id, received_at DESC)
  WHERE clerk_user_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_identity_links_active_profile
  ON public.identity_links (profile_id)
  WHERE status = 'active';
