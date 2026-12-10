-- Migração aditiva da Fase 2: índice de auditoria de decisões operacionais e perfil de trabalho padrão.
-- Idempotente; não altera demandas, prazos ou atribuições existentes.

CREATE INDEX IF NOT EXISTS idx_tessera_audit_ops_decisions
  ON public.tessera_audit_events (organization_id, entity_type, entity_id, action, created_at DESC);

UPDATE public.tessera_memberships
SET settings = COALESCE(settings, '{}'::jsonb) || jsonb_build_object(
  'work_profile',
  COALESCE(
    settings->'work_profile',
    jsonb_build_object(
      'max_wip', 3,
      'work_days', jsonb_build_array(1, 2, 3, 4, 5),
      'assigned_project_ids', '[]'::jsonb,
      'assigned_client_ids', '[]'::jsonb,
      'restricted_project_ids', '[]'::jsonb,
      'absences', '[]'::jsonb,
      'notes', ''
    )
  )
)
WHERE settings IS NULL OR settings->'work_profile' IS NULL;
