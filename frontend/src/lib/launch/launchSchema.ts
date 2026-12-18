import type { NeonQueryFunction } from '@neondatabase/serverless';

type Sql = NeonQueryFunction<false, false>;

let launchSchemaReady: Promise<void> | null = null;

/**
 * Garante de forma idempotente as tabelas do Sistema Fórmula de Lançamento (SLA).
 */
export function ensureLaunchSchema(sql: Sql): Promise<void> {
  if (!launchSchemaReady) {
    launchSchemaReady = runLaunchMigration(sql).catch((err) => {
      launchSchemaReady = null;
      throw err;
    });
  }
  return launchSchemaReady;
}

async function runLaunchMigration(sql: Sql) {
  await sql`
    CREATE TABLE IF NOT EXISTS public.launch_blueprints (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      project_id UUID NOT NULL UNIQUE REFERENCES public.projects(id) ON DELETE CASCADE,
      package_scope VARCHAR(40) NOT NULL DEFAULT 'full_cycle',
      schedule_modality VARCHAR(32) NOT NULL DEFAULT 'estruturante',
      start_date DATE NOT NULL DEFAULT CURRENT_DATE,
      target_launch_date DATE,
      readiness_scores JSONB NOT NULL DEFAULT '{}'::jsonb,
      readiness_verdict VARCHAR(32) NOT NULL DEFAULT 'pending',
      business_model VARCHAR(40) NOT NULL DEFAULT 'infoproduto',
      primary_architecture VARCHAR(48),
      complementary_architectures TEXT[] NOT NULL DEFAULT '{}',
      architecture_confirmed_at TIMESTAMPTZ,
      architecture_injected_keys TEXT[] NOT NULL DEFAULT '{}',
      active_macrophase VARCHAR(16) NOT NULL DEFAULT '00',
      phase_gates JSONB NOT NULL DEFAULT '{}'::jsonb,
      compliance_checks JSONB NOT NULL DEFAULT '{}'::jsonb,
      daci_roles JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`CREATE INDEX IF NOT EXISTS idx_launch_blueprints_project ON public.launch_blueprints (project_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS public.launch_documents (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      launch_id UUID NOT NULL REFERENCES public.launch_blueprints(id) ON DELETE CASCADE,
      doc_code VARCHAR(8) NOT NULL,
      title VARCHAR(160) NOT NULL,
      macrophase_code VARCHAR(8) NOT NULL,
      status VARCHAR(24) NOT NULL DEFAULT 'pending',
      external_url TEXT,
      file_url TEXT,
      notes TEXT,
      updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
      approved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
      approved_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (launch_id, doc_code)
    )
  `;

  await sql`CREATE INDEX IF NOT EXISTS idx_launch_documents_launch ON public.launch_documents (launch_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS public.launch_kpi_snapshots (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      launch_id UUID NOT NULL REFERENCES public.launch_blueprints(id) ON DELETE CASCADE,
      cycle_label VARCHAR(80) NOT NULL,
      recorded_at DATE NOT NULL DEFAULT CURRENT_DATE,
      ad_spend NUMERIC(14,2) NOT NULL DEFAULT 0,
      variable_costs NUMERIC(14,2) NOT NULL DEFAULT 0,
      impressions_or_reach INT NOT NULL DEFAULT 0,
      leads_captured INT NOT NULL DEFAULT 0,
      leads_qualified INT NOT NULL DEFAULT 0,
      activated_participants INT NOT NULL DEFAULT 0,
      buyers_count INT NOT NULL DEFAULT 0,
      orders_count INT NOT NULL DEFAULT 0,
      gross_revenue NUMERIC(14,2) NOT NULL DEFAULT 0,
      refunds_count INT NOT NULL DEFAULT 0,
      refunds_value NUMERIC(14,2) NOT NULL DEFAULT 0,
      retained_buyers_count INT,
      notes TEXT,
      created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`CREATE INDEX IF NOT EXISTS idx_launch_kpi_snapshots_launch_date ON public.launch_kpi_snapshots (launch_id, recorded_at DESC)`;
}
