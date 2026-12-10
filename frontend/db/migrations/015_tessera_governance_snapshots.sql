-- Migração aditiva da Fase 4: histórico diário de snapshots do backtest preditivo.
-- Idempotente; não altera demandas, prazos, atribuições ou eventos existentes.

CREATE TABLE IF NOT EXISTS public.tessera_forecast_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.tessera_organizations(id) ON DELETE CASCADE,
  snapshot_date DATE NOT NULL,
  status VARCHAR(24) NOT NULL,
  readiness_score INTEGER NOT NULL DEFAULT 0,
  train_size INTEGER NOT NULL DEFAULT 0,
  test_size INTEGER NOT NULL DEFAULT 0,
  model_mae_minutes INTEGER,
  human_mae_minutes INTEGER,
  baseline_mae_minutes INTEGER,
  model_mape_pct INTEGER,
  p85_coverage_pct INTEGER,
  risk_brier_score NUMERIC(6, 4),
  should_publish BOOLEAN NOT NULL DEFAULT FALSE,
  gate_reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_tessera_forecast_snapshots_org_date UNIQUE (organization_id, snapshot_date)
);

CREATE INDEX IF NOT EXISTS idx_tessera_forecast_snapshots_org_date
  ON public.tessera_forecast_snapshots (organization_id, snapshot_date DESC);
