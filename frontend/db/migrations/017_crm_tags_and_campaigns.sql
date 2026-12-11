-- 017_crm_tags_and_campaigns.sql
-- CRM & Gestão de Clientes: Tags de segmentação e Campanhas de E-mail Marketing (Resend)

CREATE TABLE IF NOT EXISTS public.crm_tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(80) NOT NULL UNIQUE,
  slug VARCHAR(80) NOT NULL UNIQUE,
  color VARCHAR(24) NOT NULL DEFAULT '#142C48',
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.crm_tags (name, slug, color, description) VALUES
  ('VIP', 'vip', '#640606', 'Clientes estratégicos de alto valor e atendimento prioritário'),
  ('Presença', 'presenca', '#142C48', 'Contas recorrentes de Gestão de Instagram e conteúdo contínuo'),
  ('Identidade Visual', 'identidade-visual', '#1F513F', 'Projetos de branding, posicionamento e sistema visual'),
  ('Renovação Próxima', 'renovacao-proxima', '#B45309', 'Contratos com ciclo ou vigência próximos da renovação'),
  ('Atenção / Risco', 'atencao-risco', '#991B1B', 'Contas com atrasos, bloqueios ou margem comprimida'),
  ('Upsell', 'upsell', '#4338CA', 'Clientes com potencial de expansão de escopo ou novos pacotes'),
  ('Lead', 'lead', '#D97706', 'Cadastrado no sistema sem projeto de IDV ou produto atribuído'),
  ('O Mapa', 'o-mapa', '#0F766E', 'Clientes que adquiriram a consultoria estratégica O Mapa')
ON CONFLICT (slug) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.crm_client_tags (
  client_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tag_id UUID NOT NULL REFERENCES public.crm_tags(id) ON DELETE CASCADE,
  source VARCHAR(16) NOT NULL DEFAULT 'manual',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (client_id, tag_id)
);

ALTER TABLE public.crm_client_tags ADD COLUMN IF NOT EXISTS source VARCHAR(16) NOT NULL DEFAULT 'manual';

CREATE INDEX IF NOT EXISTS idx_crm_client_tags_tag ON public.crm_client_tags (tag_id);

CREATE TABLE IF NOT EXISTS public.crm_client_tag_suppressions (
  client_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tag_id UUID NOT NULL REFERENCES public.crm_tags(id) ON DELETE CASCADE,
  suppressed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (client_id, tag_id)
);

CREATE INDEX IF NOT EXISTS idx_crm_client_tag_suppressions_tag ON public.crm_client_tag_suppressions (tag_id);

CREATE TABLE IF NOT EXISTS public.crm_email_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(160) NOT NULL,
  subject VARCHAR(200) NOT NULL,
  body_markdown TEXT NOT NULL,
  target_audience_type VARCHAR(20) NOT NULL DEFAULT 'clients',
  target_tag_ids UUID[] NOT NULL DEFAULT '{}',
  target_service_filter VARCHAR(80),
  smart_segment_key VARCHAR(64),
  status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sending', 'sent', 'failed')),
  sent_count INT NOT NULL DEFAULT 0,
  failed_count INT NOT NULL DEFAULT 0,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.crm_email_campaigns ADD COLUMN IF NOT EXISTS target_audience_type VARCHAR(20) NOT NULL DEFAULT 'clients';
ALTER TABLE public.crm_email_campaigns ADD COLUMN IF NOT EXISTS smart_segment_key VARCHAR(64);

CREATE TABLE IF NOT EXISTS public.crm_email_sends (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES public.crm_email_campaigns(id) ON DELETE CASCADE,
  client_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  recipient_email VARCHAR(255) NOT NULL,
  recipient_name VARCHAR(160),
  status VARCHAR(20) NOT NULL CHECK (status IN ('sent', 'failed')),
  provider_message_id TEXT,
  error_message TEXT,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_crm_email_sends_campaign ON public.crm_email_sends (campaign_id);
