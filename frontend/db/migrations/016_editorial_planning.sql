-- 016_editorial_planning.sql
-- Tabelas de Planejamento Editorial Integrado (Presenca -> Cockpit -> Tessera/Tasks)

CREATE TABLE IF NOT EXISTS public.ig_editorial_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  cycle_id UUID,
  organization_id UUID,
  title TEXT NOT NULL,
  objectives_goals TEXT NOT NULL DEFAULT '',
  inspirations_references TEXT NOT NULL DEFAULT '',
  status VARCHAR(30) NOT NULL DEFAULT 'draft',
  client_feedback TEXT,
  pdf_exported_at TIMESTAMPTZ,
  sent_for_approval_at TIMESTAMPTZ,
  approved_at TIMESTAMPTZ,
  approved_by UUID,
  created_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ig_editorial_plans_project
  ON public.ig_editorial_plans (project_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_ig_editorial_plans_status
  ON public.ig_editorial_plans (status, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.ig_editorial_plan_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID NOT NULL REFERENCES public.ig_editorial_plans(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  team_instructions TEXT NOT NULL DEFAULT '',
  content_type VARCHAR(40) NOT NULL DEFAULT 'post_estatico',
  delivery_date DATE,
  approval_date DATE,
  publish_date DATE NOT NULL,
  references_text TEXT NOT NULL DEFAULT '',
  external_links JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 0,
  linked_work_item_id UUID,
  linked_task_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ig_editorial_plan_items_plan
  ON public.ig_editorial_plan_items (plan_id, publish_date ASC, sort_order ASC);
