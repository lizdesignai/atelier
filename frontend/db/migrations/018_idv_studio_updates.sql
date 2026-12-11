-- 018_idv_studio_updates.sql
-- Bastidores da Bancada (Sneak Peeks do estúdio com reação em 1 toque do cliente de IDV)

CREATE TABLE IF NOT EXISTS public.idv_studio_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  author_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  stage_id TEXT NOT NULL DEFAULT 'develop',
  caption TEXT NOT NULL,
  image_url TEXT,
  client_reaction TEXT,
  client_note TEXT,
  reacted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_idv_studio_updates_project_created
  ON public.idv_studio_updates (project_id, created_at DESC);
