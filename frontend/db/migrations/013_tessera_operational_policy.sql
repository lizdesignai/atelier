-- Contrato de política operacional da Fase 0.
-- Mantém a configuração na organização, sem alterar pessoas, prazos ou atribuições existentes.
UPDATE public.tessera_organizations
SET settings = COALESCE(settings, '{}'::jsonb) || jsonb_build_object(
  'operational_policy',
  COALESCE(
    settings->'operational_policy',
    jsonb_build_object(
      'version', '1.0',
      'daily_capacity_hours', 6,
      'capacity_warning_pct', 85,
      'sustainable_utilization_min_pct', 60,
      'sustainable_utilization_max_pct', 75,
      'burnout_utilization_pct', 85,
      'minimum_completed_items_for_prediction', 30,
      'prediction_history_days', 90
    )
  )
)
WHERE settings->'operational_policy' IS NULL;
