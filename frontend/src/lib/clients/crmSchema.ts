import type { NeonQueryFunction } from '@neondatabase/serverless';

type Sql = NeonQueryFunction<false, false>;

let crmSchemaReady: Promise<void> | null = null;

export function ensureCrmSchema(sql: Sql): Promise<void> {
  if (!crmSchemaReady) {
    crmSchemaReady = runCrmMigration(sql).catch((err) => {
      crmSchemaReady = null;
      throw err;
    });
  }
  return crmSchemaReady;
}

async function runCrmMigration(sql: Sql) {
  await sql`
    CREATE TABLE IF NOT EXISTS public.crm_tags (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(80) NOT NULL UNIQUE,
      slug VARCHAR(80) NOT NULL UNIQUE,
      color VARCHAR(24) NOT NULL DEFAULT '#142C48',
      description TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    INSERT INTO public.crm_tags (name, slug, color, description) VALUES
      ('VIP', 'vip', '#640606', 'Clientes estratégicos de alto valor e atendimento prioritário'),
      ('Gestão de Marca', 'presenca', '#142C48', 'Contas recorrentes de Gestão de Marca, Instagram e conteúdo contínuo'),
      ('Identidade Visual', 'identidade-visual', '#1F513F', 'Projetos de branding, posicionamento e sistema visual'),
      ('Renovação Próxima', 'renovacao-proxima', '#B45309', 'Contratos com ciclo ou vigência próximos da renovação'),
      ('Atenção / Risco', 'atencao-risco', '#991B1B', 'Contas com atrasos, bloqueios ou margem comprimida'),
      ('Upsell', 'upsell', '#4338CA', 'Clientes com potencial de expansão de escopo ou novos pacotes'),
      ('Lead', 'lead', '#D97706', 'Cadastrado no sistema sem projeto de IDV ou produto atribuído'),
      ('O Mapa', 'o-mapa', '#0F766E', 'Clientes que adquiriram a consultoria estratégica O Mapa'),
      ('Gestão de Tráfego', 'gestao-trafego', '#0369A1', 'Clientes com adicional ativo de Gestão de Tráfego Pago'),
      ('Fórmula de Lançamento', 'formula-lancamento', '#7C2D12', 'Clientes com projeto ativo ou entregue do Sistema Fórmula de Lançamento')
    ON CONFLICT (slug) DO NOTHING
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS public.crm_client_tags (
      client_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
      tag_id UUID NOT NULL REFERENCES public.crm_tags(id) ON DELETE CASCADE,
      source VARCHAR(16) NOT NULL DEFAULT 'manual',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (client_id, tag_id)
    )
  `;

  await sql`ALTER TABLE public.crm_client_tags ADD COLUMN IF NOT EXISTS source VARCHAR(16) NOT NULL DEFAULT 'manual'`;
  await sql`CREATE INDEX IF NOT EXISTS idx_crm_client_tags_tag ON public.crm_client_tags (tag_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS public.crm_client_tag_suppressions (
      client_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
      tag_id UUID NOT NULL REFERENCES public.crm_tags(id) ON DELETE CASCADE,
      suppressed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (client_id, tag_id)
    )
  `;

  await sql`CREATE INDEX IF NOT EXISTS idx_crm_client_tag_suppressions_tag ON public.crm_client_tag_suppressions (tag_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS public.crm_email_campaigns (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      name VARCHAR(160) NOT NULL,
      subject VARCHAR(200) NOT NULL,
      body_markdown TEXT NOT NULL,
      target_audience_type VARCHAR(20) NOT NULL DEFAULT 'clients',
      target_tag_ids UUID[] NOT NULL DEFAULT '{}',
      target_service_filter VARCHAR(80),
      smart_segment_key VARCHAR(64),
      status VARCHAR(20) NOT NULL DEFAULT 'draft',
      sent_count INT NOT NULL DEFAULT 0,
      failed_count INT NOT NULL DEFAULT 0,
      created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
      sent_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`ALTER TABLE public.crm_email_campaigns ADD COLUMN IF NOT EXISTS target_audience_type VARCHAR(20) NOT NULL DEFAULT 'clients'`;
  await sql`ALTER TABLE public.crm_email_campaigns ADD COLUMN IF NOT EXISTS smart_segment_key VARCHAR(64)`;

  await sql`
    CREATE TABLE IF NOT EXISTS public.crm_email_sends (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      campaign_id UUID NOT NULL REFERENCES public.crm_email_campaigns(id) ON DELETE CASCADE,
      client_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
      recipient_email VARCHAR(255) NOT NULL,
      recipient_name VARCHAR(160),
      status VARCHAR(20) NOT NULL,
      provider_message_id TEXT,
      error_message TEXT,
      sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`CREATE INDEX IF NOT EXISTS idx_crm_email_sends_campaign ON public.crm_email_sends (campaign_id)`;
}
