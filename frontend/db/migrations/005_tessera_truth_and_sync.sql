-- 005_tessera_truth_and_sync.sql
-- Onda 1: Saneamento forense, paridade bidirecional tasks <-> tessera_work_items,
-- preservação de entregas concluídas arquivadas, reconciliação de sessões e memberships.
-- Totalmente idempotente e executado em transação única pelo migrate.mjs.

-- 1. Extensão estrutural de tessera_work_items e tessera_work_sessions
ALTER TABLE public.tessera_work_items ADD COLUMN IF NOT EXISTS agency_id UUID;
ALTER TABLE public.tessera_work_items ADD COLUMN IF NOT EXISTS subclient_id UUID;
ALTER TABLE public.tessera_work_items ADD COLUMN IF NOT EXISTS cycle_id UUID;
ALTER TABLE public.tessera_work_items ADD COLUMN IF NOT EXISTS depends_on_id UUID;

ALTER TABLE public.tessera_work_sessions ADD COLUMN IF NOT EXISTS legacy_session_id UUID;

CREATE INDEX IF NOT EXISTS idx_tessera_work_items_agency
  ON public.tessera_work_items (agency_id) WHERE agency_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tessera_work_items_subclient
  ON public.tessera_work_items (subclient_id) WHERE subclient_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tessera_work_items_cycle
  ON public.tessera_work_items (cycle_id) WHERE cycle_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tessera_work_items_active_org_status
  ON public.tessera_work_items (organization_id, status_id) WHERE archived_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_tessera_sessions_legacy_id
  ON public.tessera_work_sessions (legacy_session_id) WHERE legacy_session_id IS NOT NULL;

-- 2. Função imutável de normalização dos tipos criativos/operacionais reais do Studio
CREATE OR REPLACE FUNCTION public.fn_normalize_tessera_work_type(raw_type text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $fn$
  SELECT CASE lower(trim(coalesce(raw_type, '')))
    WHEN '' THEN 'task'
    WHEN 'copywriting' THEN 'copy'
    WHEN 'meeting' THEN 'reuniao'
    WHEN 'report' THEN 'relatorio'
    WHEN 'approval' THEN 'aprovacao'
    WHEN 'scheduling' THEN 'agendamento'
    ELSE lower(trim(raw_type))
  END;
$fn$;

-- 3. Auto-provisionamento de membros internos em tessera_memberships
CREATE OR REPLACE FUNCTION public.fn_sync_profile_to_tessera_membership()
RETURNS trigger
LANGUAGE plpgsql
AS $fn$
DECLARE
  v_org_id uuid;
  v_member_role varchar;
BEGIN
  SELECT id INTO v_org_id FROM public.tessera_organizations WHERE slug = 'studio-veronna' LIMIT 1;
  IF v_org_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF COALESCE(NEW.role, '') IN ('admin', 'gestor', 'colaborador')
     AND COALESCE(NEW.contract_status, 'active') <> 'dismissed' THEN
    v_member_role := CASE
      WHEN NEW.role = 'admin' THEN 'admin'
      WHEN NEW.role = 'gestor' THEN 'gestor'
      ELSE 'colaborador'
    END;

    INSERT INTO public.tessera_memberships (organization_id, user_id, role, weekly_capacity_hours)
    VALUES (v_org_id, NEW.id, v_member_role, 30)
    ON CONFLICT (organization_id, user_id) DO UPDATE SET
      role = CASE
        WHEN public.tessera_memberships.role = 'owner' THEN 'owner'
        ELSE EXCLUDED.role
      END,
      updated_at = NOW();
  END IF;

  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_profiles_sync_tessera_membership ON public.profiles;
CREATE TRIGGER trg_profiles_sync_tessera_membership
  AFTER INSERT OR UPDATE OF role, contract_status ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.fn_sync_profile_to_tessera_membership();

-- Garantir imediatamente todos os membros ativos atuais (inclui Henrik Gois)
INSERT INTO public.tessera_memberships (organization_id, user_id, role, weekly_capacity_hours)
SELECT
  o.id,
  p.id,
  CASE
    WHEN p.role = 'admin' THEN 'admin'
    WHEN p.role = 'gestor' THEN 'gestor'
    ELSE 'colaborador'
  END,
  30
FROM public.profiles p
CROSS JOIN (SELECT id FROM public.tessera_organizations WHERE slug = 'studio-veronna' LIMIT 1) o
WHERE COALESCE(p.role, '') IN ('admin', 'gestor', 'colaborador')
  AND COALESCE(p.contract_status, 'active') <> 'dismissed'
ON CONFLICT (organization_id, user_id) DO NOTHING;

-- 4. Reescrita corrigida do trigger tasks -> tessera_work_items
CREATE OR REPLACE FUNCTION public.fn_sync_task_to_tessera()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
  v_org_id uuid;
  v_valid_project_id uuid;
  v_valid_owner_id uuid;
  v_target_status varchar;
  v_target_priority varchar;
  v_target_archived_at timestamptz;
  v_prev_status varchar;
  v_prev_changed_at timestamptz;
  v_legacy_meta jsonb;
  v_client_visible boolean;
BEGIN
  IF pg_trigger_depth() > 1 THEN
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.tessera_work_items WHERE id = OLD.id;
    RETURN OLD;
  END IF;

  SELECT id INTO v_org_id FROM public.tessera_organizations WHERE slug = 'studio-veronna' LIMIT 1;
  IF v_org_id IS NULL THEN
    v_org_id := '9e4d0261-e26d-4d92-8097-bb1850c1d958'::uuid;
  END IF;

  SELECT p.id INTO v_valid_project_id FROM public.projects p WHERE p.id = NEW.project_id LIMIT 1;
  SELECT pr.id INTO v_valid_owner_id FROM public.profiles pr WHERE pr.id = NEW.assigned_to LIMIT 1;

  SELECT status_id INTO v_prev_status FROM public.tessera_work_items WHERE id = NEW.id LIMIT 1;

  v_target_status := CASE
    WHEN NEW.status = 'in_progress' THEN 'in_progress'
    WHEN NEW.status IN ('completed', 'done', 'approved') THEN 'done'
    WHEN NEW.status = 'review' THEN 'internal_review'
    WHEN NEW.status = 'pending_client_approval' THEN 'client_approval'
    WHEN NEW.status = 'scheduled' THEN 'scheduled'
    WHEN NEW.status = 'draft' THEN 'inbox'
    WHEN NEW.status IN ('canceled', 'cancelled') THEN 'canceled'
    WHEN NEW.status = 'archived' THEN
      CASE
        WHEN NEW.completed_at IS NOT NULL OR v_prev_status = 'done' THEN 'done'
        ELSE 'canceled'
      END
    WHEN NEW.status IN ('pending', 'pendente') THEN
      CASE
        WHEN NEW.started_at IS NOT NULL THEN 'in_progress'
        WHEN v_valid_owner_id IS NULL THEN 'inbox'
        ELSE 'ready'
      END
    ELSE
      CASE WHEN v_valid_owner_id IS NULL THEN 'inbox' ELSE 'ready' END
  END;

  v_target_archived_at := CASE
    WHEN NEW.status IN ('archived', 'canceled', 'cancelled')
      THEN COALESCE(NEW.updated_at, NEW.completed_at, NOW())
    ELSE NULL
  END;

  v_target_priority := CASE
    WHEN NEW.urgency IS TRUE OR COALESCE(NEW.priority_score, 0) >= 900 THEN 'urgent'
    WHEN COALESCE(NEW.priority_score, 0) >= 600 THEN 'high'
    WHEN COALESCE(NEW.priority_score, 0) >= 300 THEN 'medium'
    ELSE 'low'
  END;

  v_client_visible := COALESCE(NEW.ig_is_piece, FALSE)
    OR NEW.status = 'pending_client_approval'
    OR COALESCE(NEW.stage, '') IN ('present', 'client_review', 'deliver', 'Aprovação');

  v_legacy_meta := jsonb_strip_nulls(jsonb_build_object(
    'legacy_attachment_url', NULLIF(TRIM(COALESCE(NEW.attachment_url, '')), ''),
    'legacy_external_link', NULLIF(TRIM(COALESCE(NEW.external_link, '')), ''),
    'legacy_external_links', CASE
      WHEN jsonb_typeof(NEW.external_links) = 'array' AND jsonb_array_length(NEW.external_links) > 0
      THEN NEW.external_links ELSE NULL END,
    'legacy_media_assets', CASE
      WHEN jsonb_typeof(NEW.media_assets) = 'array' AND jsonb_array_length(NEW.media_assets) > 0
      THEN NEW.media_assets ELSE NULL END,
    'caption', NULLIF(TRIM(COALESCE(NEW.caption, '')), ''),
    'admin_feedback', NULLIF(TRIM(COALESCE(NEW.admin_feedback, '')), ''),
    'ig_is_piece', CASE WHEN NEW.ig_is_piece IS TRUE THEN true ELSE NULL END,
    'ig_format', NULLIF(TRIM(COALESCE(NEW.ig_format, '')), ''),
    'ig_pillar', NULLIF(TRIM(COALESCE(NEW.ig_pillar, '')), ''),
    'ig_objective', NULLIF(TRIM(COALESCE(NEW.ig_objective, '')), ''),
    'ig_publish_status', NULLIF(TRIM(COALESCE(NEW.ig_publish_status, '')), ''),
    'ig_scheduled_for', NEW.ig_scheduled_for,
    'ig_revision_round', CASE WHEN COALESCE(NEW.ig_revision_round, 0) > 0 THEN NEW.ig_revision_round ELSE NULL END,
    'is_adhoc', CASE WHEN NEW.is_adhoc IS TRUE THEN true ELSE NULL END
  ));

  INSERT INTO public.tessera_work_items (
    id,
    organization_id,
    project_id,
    agency_id,
    subclient_id,
    cycle_id,
    depends_on_id,
    owner_id,
    type,
    title,
    description,
    status_id,
    priority,
    start_at,
    due_at,
    internal_due_at,
    estimate_minutes,
    actual_minutes,
    blocked_at,
    blocked_reason,
    client_visible,
    stage_id,
    metadata,
    archived_at,
    created_at,
    updated_at,
    completed_at
  ) VALUES (
    NEW.id,
    v_org_id,
    v_valid_project_id,
    NEW.agency_id,
    NEW.subclient_id,
    NEW.cycle_id,
    NEW.depends_on,
    v_valid_owner_id,
    public.fn_normalize_tessera_work_type(COALESCE(NULLIF(TRIM(NEW.task_type), ''), NEW.type)),
    COALESCE(NULLIF(TRIM(NEW.title), ''), 'Demanda sem título'),
    NEW.description,
    v_target_status,
    v_target_priority,
    NEW.started_at,
    NEW.deadline,
    COALESCE(NEW.internal_deadline, NEW.deadline),
    COALESCE(NEW.estimated_minutes, NEW.estimated_time, 60),
    COALESCE(NEW.actual_time, 0),
    CASE WHEN NEW.is_blocked IS TRUE THEN COALESCE(NEW.updated_at, NOW()) ELSE NULL END,
    CASE WHEN NEW.is_blocked IS TRUE THEN 'Bloqueio operacional' ELSE NULL END,
    v_client_visible,
    NEW.stage,
    v_legacy_meta,
    v_target_archived_at,
    COALESCE(NEW.created_at, NOW()),
    COALESCE(NEW.updated_at, NOW()),
    NEW.completed_at
  )
  ON CONFLICT (id) DO UPDATE SET
    project_id = EXCLUDED.project_id,
    agency_id = EXCLUDED.agency_id,
    subclient_id = EXCLUDED.subclient_id,
    cycle_id = EXCLUDED.cycle_id,
    depends_on_id = EXCLUDED.depends_on_id,
    owner_id = EXCLUDED.owner_id,
    type = EXCLUDED.type,
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    status_id = EXCLUDED.status_id,
    priority = EXCLUDED.priority,
    start_at = COALESCE(EXCLUDED.start_at, public.tessera_work_items.start_at),
    due_at = EXCLUDED.due_at,
    internal_due_at = EXCLUDED.internal_due_at,
    estimate_minutes = EXCLUDED.estimate_minutes,
    actual_minutes = GREATEST(EXCLUDED.actual_minutes, COALESCE(public.tessera_work_items.actual_minutes, 0)),
    blocked_at = CASE
      WHEN NEW.is_blocked IS TRUE THEN COALESCE(public.tessera_work_items.blocked_at, EXCLUDED.blocked_at, NOW())
      ELSE NULL
    END,
    blocked_reason = CASE
      WHEN NEW.is_blocked IS TRUE THEN COALESCE(public.tessera_work_items.blocked_reason, EXCLUDED.blocked_reason, 'Bloqueio operacional')
      ELSE NULL
    END,
    client_visible = (COALESCE(public.tessera_work_items.client_visible, FALSE) OR EXCLUDED.client_visible),
    stage_id = EXCLUDED.stage_id,
    metadata = COALESCE(public.tessera_work_items.metadata, '{}'::jsonb) || v_legacy_meta,
    archived_at = CASE
      WHEN NEW.status IN ('archived', 'canceled', 'cancelled')
        THEN COALESCE(public.tessera_work_items.archived_at, EXCLUDED.archived_at, NOW())
      ELSE NULL
    END,
    updated_at = EXCLUDED.updated_at,
    completed_at = EXCLUDED.completed_at;

  -- Registrar transição real de status no histórico do Tessera quando originada fora do Tessera
  IF v_prev_status IS DISTINCT FROM v_target_status THEN
    SELECT MAX(h.created_at) INTO v_prev_changed_at
    FROM public.tessera_status_history h
    WHERE h.work_item_id = NEW.id;

    INSERT INTO public.tessera_status_history (
      work_item_id, from_status, to_status, changed_by, reason, duration_seconds, created_at
    ) VALUES (
      NEW.id,
      v_prev_status,
      v_target_status,
      v_valid_owner_id,
      CASE WHEN v_prev_status IS NULL THEN 'Sincronização inicial Atelier' ELSE 'Sincronização operacional Atelier' END,
      CASE
        WHEN v_prev_status IS NULL THEN 0
        ELSE GREATEST(0, EXTRACT(EPOCH FROM (NOW() - COALESCE(v_prev_changed_at, NEW.created_at, NOW())))::int)
      END,
      NOW()
    );
  END IF;

  RETURN NEW;
END;
$function$;

-- 5. Reescrita corrigida do trigger tessera_work_items -> tasks
CREATE OR REPLACE FUNCTION public.fn_sync_tessera_to_task()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
  v_target_status varchar;
  v_priority_score numeric;
BEGIN
  IF pg_trigger_depth() > 1 THEN
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    DELETE FROM public.tasks WHERE id = OLD.id;
    RETURN OLD;
  END IF;

  v_target_status := CASE
    WHEN NEW.archived_at IS NOT NULL THEN 'archived'
    WHEN NEW.status_id = 'done' THEN 'completed'
    WHEN NEW.status_id = 'canceled' THEN 'archived'
    WHEN NEW.status_id = 'internal_review' THEN 'review'
    WHEN NEW.status_id = 'client_approval' THEN 'pending_client_approval'
    WHEN NEW.status_id = 'in_progress' THEN 'in_progress'
    WHEN NEW.status_id = 'scheduled' THEN 'pending'
    WHEN NEW.status_id = 'ready' THEN 'pending'
    WHEN NEW.status_id = 'inbox' THEN 'draft'
    ELSE 'pending'
  END;

  v_priority_score := CASE
    WHEN NEW.priority = 'urgent' OR NEW.urgency_override IS TRUE THEN 950
    WHEN NEW.priority = 'high' THEN 700
    WHEN NEW.priority = 'medium' THEN 400
    ELSE 150
  END;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.tasks (
      id,
      project_id,
      agency_id,
      subclient_id,
      cycle_id,
      depends_on,
      assigned_to,
      title,
      description,
      status,
      urgency,
      priority_score,
      deadline,
      internal_deadline,
      started_at,
      estimated_minutes,
      estimated_time,
      actual_time,
      is_blocked,
      stage,
      type,
      task_type,
      created_at,
      updated_at,
      completed_at
    ) VALUES (
      NEW.id,
      NEW.project_id,
      NEW.agency_id,
      NEW.subclient_id,
      NEW.cycle_id,
      NEW.depends_on_id,
      NEW.owner_id,
      NEW.title,
      NEW.description,
      v_target_status,
      (NEW.priority = 'urgent' OR NEW.urgency_override IS TRUE),
      v_priority_score,
      NEW.due_at,
      COALESCE(NEW.internal_due_at, NEW.due_at),
      CASE WHEN NEW.status_id = 'in_progress' THEN COALESCE(NEW.start_at, NOW()) ELSE NEW.start_at END,
      NEW.estimate_minutes,
      NEW.estimate_minutes,
      COALESCE(NEW.actual_minutes, 0),
      (NEW.blocked_at IS NOT NULL),
      COALESCE(NEW.stage_id, 'Demanda Pontual'),
      NEW.type,
      NEW.type,
      COALESCE(NEW.created_at, NOW()),
      COALESCE(NEW.updated_at, NOW()),
      NEW.completed_at
    )
    ON CONFLICT (id) DO UPDATE SET
      project_id = EXCLUDED.project_id,
      agency_id = COALESCE(EXCLUDED.agency_id, public.tasks.agency_id),
      subclient_id = COALESCE(EXCLUDED.subclient_id, public.tasks.subclient_id),
      cycle_id = COALESCE(EXCLUDED.cycle_id, public.tasks.cycle_id),
      depends_on = COALESCE(EXCLUDED.depends_on, public.tasks.depends_on),
      assigned_to = EXCLUDED.assigned_to,
      title = EXCLUDED.title,
      description = EXCLUDED.description,
      status = EXCLUDED.status,
      urgency = EXCLUDED.urgency,
      priority_score = EXCLUDED.priority_score,
      deadline = EXCLUDED.deadline,
      internal_deadline = EXCLUDED.internal_deadline,
      started_at = CASE
        WHEN NEW.status_id = 'in_progress' THEN COALESCE(public.tasks.started_at, EXCLUDED.started_at, NOW())
        ELSE NULL
      END,
      estimated_minutes = EXCLUDED.estimated_minutes,
      estimated_time = EXCLUDED.estimated_time,
      actual_time = EXCLUDED.actual_time,
      is_blocked = EXCLUDED.is_blocked,
      stage = EXCLUDED.stage,
      type = EXCLUDED.type,
      task_type = EXCLUDED.task_type,
      updated_at = EXCLUDED.updated_at,
      completed_at = EXCLUDED.completed_at;
  ELSIF TG_OP = 'UPDATE' THEN
    UPDATE public.tasks SET
      project_id = NEW.project_id,
      agency_id = COALESCE(NEW.agency_id, agency_id),
      subclient_id = COALESCE(NEW.subclient_id, subclient_id),
      cycle_id = COALESCE(NEW.cycle_id, cycle_id),
      depends_on = COALESCE(NEW.depends_on_id, depends_on),
      assigned_to = NEW.owner_id,
      title = NEW.title,
      description = NEW.description,
      status = CASE
        WHEN NEW.archived_at IS NULL AND NEW.status_id = 'inbox' AND OLD.status_id = 'inbox' AND status IN ('pending', 'draft')
          THEN status
        ELSE v_target_status
      END,
      urgency = (NEW.priority = 'urgent' OR NEW.urgency_override IS TRUE),
      priority_score = v_priority_score,
      deadline = NEW.due_at,
      internal_deadline = COALESCE(NEW.internal_due_at, NEW.due_at),
      started_at = CASE
        WHEN NEW.status_id = 'in_progress' THEN COALESCE(started_at, NEW.start_at, NOW())
        ELSE NULL
      END,
      estimated_minutes = NEW.estimate_minutes,
      estimated_time = NEW.estimate_minutes,
      actual_time = COALESCE(NEW.actual_minutes, 0),
      is_blocked = (NEW.blocked_at IS NOT NULL),
      stage = COALESCE(NEW.stage_id, stage),
      type = NEW.type,
      task_type = NEW.type,
      updated_at = COALESCE(NEW.updated_at, NOW()),
      completed_at = NEW.completed_at
    WHERE id = NEW.id;
  END IF;

  RETURN NEW;
END;
$function$;

-- 6. Reconciliação Histórica (executada sem disparar recursão indevida; sessão desabilita triggers durante backfill em massa)
-- 6.1 Limpar assigned_to e project_id órfãos (usuários/projetos deletados) em tasks, preservando rastro em tessera_work_items.metadata
UPDATE public.tessera_work_items w
SET metadata = COALESCE(w.metadata, '{}'::jsonb) || jsonb_strip_nulls(jsonb_build_object(
  'legacy_deleted_assignee_id', CASE
    WHEN t.assigned_to IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = t.assigned_to)
    THEN t.assigned_to::text ELSE NULL END,
  'legacy_deleted_project_id', CASE
    WHEN t.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.projects pr WHERE pr.id = t.project_id)
    THEN t.project_id::text ELSE NULL END
))
FROM public.tasks t
WHERE w.id = t.id
  AND (
    (t.assigned_to IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = t.assigned_to))
    OR (t.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.projects pr WHERE pr.id = t.project_id))
  );

ALTER TABLE public.tasks DISABLE TRIGGER trg_tasks_sync_to_tessera;
ALTER TABLE public.tessera_work_items DISABLE TRIGGER trg_tessera_sync_to_tasks;

UPDATE public.tasks t
SET
  assigned_to = CASE WHEN EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = t.assigned_to) THEN t.assigned_to ELSE NULL END,
  project_id = CASE WHEN EXISTS (SELECT 1 FROM public.projects pr WHERE pr.id = t.project_id) THEN t.project_id ELSE NULL END
WHERE
  (t.assigned_to IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = t.assigned_to))
  OR (t.project_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.projects pr WHERE pr.id = t.project_id));

-- 6.2 Reconciliar todas as 1.449 linhas de tessera_work_items com tasks (incluindo as 436 entregas arquivadas que estavam como canceled!)
UPDATE public.tessera_work_items w
SET
  project_id = t.project_id,
  agency_id = t.agency_id,
  subclient_id = t.subclient_id,
  cycle_id = t.cycle_id,
  depends_on_id = t.depends_on,
  owner_id = t.assigned_to,
  type = public.fn_normalize_tessera_work_type(COALESCE(NULLIF(TRIM(t.task_type), ''), t.type, w.type)),
  title = COALESCE(NULLIF(TRIM(t.title), ''), w.title, 'Demanda sem título'),
  description = t.description,
  status_id = CASE
    WHEN t.status = 'in_progress' THEN 'in_progress'
    WHEN t.status IN ('completed', 'done', 'approved') THEN 'done'
    WHEN t.status = 'review' THEN 'internal_review'
    WHEN t.status = 'pending_client_approval' THEN 'client_approval'
    WHEN t.status = 'scheduled' THEN 'scheduled'
    WHEN t.status = 'draft' THEN 'inbox'
    WHEN t.status IN ('canceled', 'cancelled') THEN 'canceled'
    WHEN t.status = 'archived' THEN
      CASE WHEN t.completed_at IS NOT NULL THEN 'done' ELSE 'canceled' END
    WHEN t.status IN ('pending', 'pendente') THEN
      CASE
        WHEN t.started_at IS NOT NULL THEN 'in_progress'
        WHEN t.assigned_to IS NULL THEN 'inbox'
        ELSE 'ready'
      END
    ELSE
      CASE WHEN t.assigned_to IS NULL THEN 'inbox' ELSE 'ready' END
  END,
  start_at = COALESCE(t.started_at, w.start_at),
  due_at = t.deadline,
  internal_due_at = COALESCE(t.internal_deadline, t.deadline),
  estimate_minutes = COALESCE(t.estimated_minutes, t.estimated_time, w.estimate_minutes, 60),
  blocked_at = CASE
    WHEN t.is_blocked IS TRUE THEN COALESCE(w.blocked_at, t.updated_at, NOW())
    ELSE w.blocked_at
  END,
  blocked_reason = CASE
    WHEN t.is_blocked IS TRUE THEN COALESCE(w.blocked_reason, 'Bloqueio operacional')
    ELSE w.blocked_reason
  END,
  -- Limpar falsos bloqueios em itens já concluídos
  completed_at = t.completed_at,
  archived_at = CASE
    WHEN t.status IN ('archived', 'canceled', 'cancelled')
      THEN COALESCE(w.archived_at, t.updated_at, t.completed_at, NOW())
    ELSE NULL
  END,
  client_visible = (
    COALESCE(w.client_visible, FALSE)
    OR COALESCE(t.ig_is_piece, FALSE)
    OR t.status = 'pending_client_approval'
    OR COALESCE(t.stage, '') IN ('present', 'client_review', 'deliver', 'Aprovação')
  ),
  stage_id = COALESCE(t.stage, w.stage_id),
  metadata = COALESCE(w.metadata, '{}'::jsonb) || jsonb_strip_nulls(jsonb_build_object(
    'legacy_attachment_url', NULLIF(TRIM(COALESCE(t.attachment_url, '')), ''),
    'legacy_external_link', NULLIF(TRIM(COALESCE(t.external_link, '')), ''),
    'legacy_external_links', CASE
      WHEN jsonb_typeof(t.external_links) = 'array' AND jsonb_array_length(t.external_links) > 0
      THEN t.external_links ELSE NULL END,
    'legacy_media_assets', CASE
      WHEN jsonb_typeof(t.media_assets) = 'array' AND jsonb_array_length(t.media_assets) > 0
      THEN t.media_assets ELSE NULL END,
    'caption', NULLIF(TRIM(COALESCE(t.caption, '')), ''),
    'admin_feedback', NULLIF(TRIM(COALESCE(t.admin_feedback, '')), ''),
    'ig_is_piece', CASE WHEN t.ig_is_piece IS TRUE THEN true ELSE NULL END,
    'ig_format', NULLIF(TRIM(COALESCE(t.ig_format, '')), ''),
    'ig_pillar', NULLIF(TRIM(COALESCE(t.ig_pillar, '')), ''),
    'ig_objective', NULLIF(TRIM(COALESCE(t.ig_objective, '')), ''),
    'ig_publish_status', NULLIF(TRIM(COALESCE(t.ig_publish_status, '')), ''),
    'ig_scheduled_for', t.ig_scheduled_for,
    'ig_revision_round', CASE WHEN COALESCE(t.ig_revision_round, 0) > 0 THEN t.ig_revision_round ELSE NULL END,
    'is_adhoc', CASE WHEN t.is_adhoc IS TRUE THEN true ELSE NULL END
  ))
FROM public.tasks t
WHERE w.id = t.id;

-- Limpar blocked_at residual nos 12 itens já concluídos (done/canceled)
UPDATE public.tessera_work_items
SET blocked_at = NULL, blocked_reason = NULL, blocker_owner_id = NULL
WHERE status_id IN ('done', 'canceled') AND blocked_at IS NOT NULL;

-- 6.3 Vincular sessões duplicadas (mesmo item + usuário + início < 5s) para eliminar dupla contagem (2x)
WITH matched_pairs AS (
  SELECT DISTINCT ON (ts.id)
    ts.id AS ts_id,
    ws.id AS ws_id
  FROM public.tessera_work_sessions ts
  JOIN public.work_sessions ws
    ON ws.task_id = ts.work_item_id
   AND ws.user_id = ts.user_id
   AND ws.id <> ts.id
   AND ABS(EXTRACT(EPOCH FROM (ts.started_at - ws.start_time))) < 5
  WHERE ts.legacy_session_id IS NULL
  ORDER BY ts.id, ABS(EXTRACT(EPOCH FROM (ts.started_at - ws.start_time))) ASC
),
unique_ws AS (
  SELECT DISTINCT ON (ws_id) ts_id, ws_id
  FROM matched_pairs
  ORDER BY ws_id, ts_id
)
UPDATE public.tessera_work_sessions ts
SET legacy_session_id = u.ws_id
FROM unique_ws u
WHERE ts.id = u.ts_id
  AND NOT EXISTS (
    SELECT 1 FROM public.tessera_work_sessions x WHERE x.legacy_session_id = u.ws_id
  );

-- 6.4 Importar sessões válidas fechadas de work_sessions ausentes em tessera_work_sessions
INSERT INTO public.tessera_work_sessions (
  id, work_item_id, user_id, started_at, ended_at, minutes, capped, source, legacy_session_id, created_at
)
SELECT
  ws.id,
  ws.task_id,
  ws.user_id,
  ws.start_time,
  ws.end_time,
  LEAST(
    GREATEST(
      COALESCE(ws.duration_minutes, ROUND(EXTRACT(EPOCH FROM (ws.end_time - ws.start_time)) / 60)::int, 0),
      0
    ),
    480
  ),
  COALESCE(ws.duration_minutes, ROUND(EXTRACT(EPOCH FROM (ws.end_time - ws.start_time)) / 60)::int, 0) > 480,
  'legacy_backfill',
  ws.id,
  COALESCE(ws.start_time, NOW())
FROM public.work_sessions ws
WHERE ws.end_time IS NOT NULL
  AND ws.task_id IS NOT NULL
  AND ws.user_id IS NOT NULL
  AND EXISTS (SELECT 1 FROM public.tessera_work_items w WHERE w.id = ws.task_id)
  AND EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = ws.user_id)
  AND NOT EXISTS (
    SELECT 1 FROM public.tessera_work_sessions ts
    WHERE ts.id = ws.id
       OR ts.legacy_session_id = ws.id
       OR (
         ts.work_item_id = ws.task_id
         AND ts.user_id = ws.user_id
         AND ABS(EXTRACT(EPOCH FROM (ts.started_at - ws.start_time))) < 5
       )
  )
ON CONFLICT (id) DO NOTHING;

-- 6.5 Consolidar actual_minutes e tasks.actual_time sem divergências (zero drift)
WITH session_totals AS (
  SELECT work_item_id, COALESCE(SUM(minutes), 0)::int AS sum_minutes
  FROM public.tessera_work_sessions
  WHERE ended_at IS NOT NULL
  GROUP BY work_item_id
)
UPDATE public.tessera_work_items w
SET actual_minutes = GREATEST(
  COALESCE(w.actual_minutes, 0),
  COALESCE(st.sum_minutes, 0)
)
FROM session_totals st
WHERE w.id = st.work_item_id;

UPDATE public.tessera_work_items
SET actual_minutes = 0
WHERE actual_minutes IS NULL;

UPDATE public.tasks t
SET actual_time = COALESCE(w.actual_minutes, 0)
FROM public.tessera_work_items w
WHERE t.id = w.id
  AND t.actual_time IS DISTINCT FROM w.actual_minutes;

ALTER TABLE public.tasks ENABLE TRIGGER trg_tasks_sync_to_tessera;
ALTER TABLE public.tessera_work_items ENABLE TRIGGER trg_tessera_sync_to_tasks;

-- 6.6 Backfill de tessera_task_dependencies a partir de tasks.depends_on válidos
INSERT INTO public.tessera_task_dependencies (blocking_item_id, dependent_item_id)
SELECT w.depends_on_id, w.id
FROM public.tessera_work_items w
WHERE w.depends_on_id IS NOT NULL
  AND w.depends_on_id <> w.id
  AND EXISTS (SELECT 1 FROM public.tessera_work_items b WHERE b.id = w.depends_on_id)
ON CONFLICT (blocking_item_id, dependent_item_id) DO NOTHING;

-- 6.7 Backfill de linha de base em tessera_status_history (para métricas de Lead/Cycle Time e waiting_since na Inbox de QA)
INSERT INTO public.tessera_status_history (
  work_item_id, from_status, to_status, changed_by, reason, duration_seconds, created_at
)
SELECT
  w.id,
  NULL,
  CASE WHEN w.owner_id IS NULL THEN 'inbox' ELSE 'ready' END,
  w.owner_id,
  'Backfill histórico (criação)',
  0,
  COALESCE(w.created_at, NOW())
FROM public.tessera_work_items w
WHERE NOT EXISTS (
  SELECT 1 FROM public.tessera_status_history h WHERE h.work_item_id = w.id
);

-- Evento de entrada em internal_review para os itens atualmente em revisão QA
INSERT INTO public.tessera_status_history (
  work_item_id, from_status, to_status, changed_by, reason, duration_seconds, created_at
)
SELECT
  w.id,
  'in_progress',
  'internal_review',
  w.owner_id,
  'Backfill histórico (envio para QA)',
  GREATEST(0, EXTRACT(EPOCH FROM (COALESCE(w.updated_at, NOW()) - COALESCE(w.created_at, NOW())))::int),
  COALESCE(w.updated_at, NOW())
FROM public.tessera_work_items w
WHERE w.status_id = 'internal_review'
  AND NOT EXISTS (
    SELECT 1 FROM public.tessera_status_history h
    WHERE h.work_item_id = w.id AND h.to_status = 'internal_review'
  );

-- Evento de conclusão para os itens concluídos (viabilizando Lead Time P50/P85 auditável)
INSERT INTO public.tessera_status_history (
  work_item_id, from_status, to_status, changed_by, reason, duration_seconds, created_at
)
SELECT
  w.id,
  'in_progress',
  'done',
  w.owner_id,
  'Backfill histórico (conclusão)',
  GREATEST(0, EXTRACT(EPOCH FROM (w.completed_at - COALESCE(w.created_at, w.completed_at)))::int),
  w.completed_at
FROM public.tessera_work_items w
WHERE w.status_id = 'done'
  AND w.completed_at IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.tessera_status_history h
    WHERE h.work_item_id = w.id AND h.to_status = 'done'
  );
