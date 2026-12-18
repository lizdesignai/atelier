import { getDb } from '@/lib/db';
import { toIsoDateOnly } from '@/lib/dateInput';
import { ensureCrmSchema } from './crmSchema';

export const AUTO_TAG_RULES: Record<string, { label: string }> = {
  lead: { label: 'Sem projeto ativo ou entregue (IDV, Gestão de Marca, O Mapa, Tráfego ou Lançamento)' },
  presenca: { label: 'Projeto ativo de Gestão de Marca' },
  'identidade-visual': { label: 'Projeto de Identidade Visual ativo ou entregue' },
  'o-mapa': { label: 'Projeto da consultoria O Mapa ativo ou entregue' },
  'gestao-trafego': { label: 'Adicional ativo de Gestão de Tráfego Pago' },
  'formula-lancamento': { label: 'Projeto do Sistema Fórmula de Lançamento ativo ou entregue' },
  upsell: { label: 'Cliente de IDV ou O Mapa sem Gestão de Marca ativa' },
  'renovacao-proxima': { label: 'Contrato vencendo em até 30 dias ou ciclo encerrando em 7 dias' },
  'atencao-risco': { label: 'Recebível vencido no B&P ou demanda atrasada/bloqueada no Tessera' },
  vip: { label: '2+ produtos ativos simultâneos ou valor contratual acima do patamar VIP' },
};

export const AUTO_TAG_SLUGS = new Set(Object.keys(AUTO_TAG_RULES));

export function getAutoTagMeta(slug: string): { isAuto: boolean; autoRuleLabel: string | null } {
  const rule = AUTO_TAG_RULES[slug];
  return rule ? { isAuto: true, autoRuleLabel: rule.label } : { isAuto: false, autoRuleLabel: null };
}

export interface AutoTagProjectInput {
  status: string;
  service_type: string | null;
  type: string | null;
  financial_value?: number | string | null;
  contract_end?: string | null;
}

export interface ClientAutoTagSignals {
  projects: AutoTagProjectInput[];
  hasExpiringCycle7d: boolean;
  hasOverdueReceivable: boolean;
  hasOverdueOrBlockedWorkItem: boolean;
  nowMs?: number;
}

const VALID_PROJECT_STATUSES = new Set(['active', 'delivered', 'completed', 'paused']);
const PRODUCT_PROJECT_STATUSES = new Set(['active', 'delivered', 'completed']);

function isTrafficProject(p: AutoTagProjectInput): boolean {
  const svc = String(p.service_type || '').toLowerCase();
  const typ = String(p.type || '').toLowerCase();
  return /tr[aá]fego/.test(svc) || /tr[aá]fego/.test(typ);
}

function isLaunchProject(p: AutoTagProjectInput): boolean {
  const svc = String(p.service_type || '').toLowerCase();
  const typ = String(p.type || '').toLowerCase();
  return /lan[cç]amento/.test(svc) || /lan[cç]amento/.test(typ);
}

function isPresencaProject(p: AutoTagProjectInput): boolean {
  if (isTrafficProject(p) || isLaunchProject(p)) return false;
  const svc = String(p.service_type || '').toLowerCase();
  const typ = String(p.type || '').toLowerCase();
  return svc.includes('instagram') || svc.includes('gestão') || svc.includes('presença') || typ.startsWith('pacote');
}

function isIdvProject(p: AutoTagProjectInput): boolean {
  return String(p.service_type || '').toLowerCase().includes('identidade');
}

function isMapaProject(p: AutoTagProjectInput): boolean {
  const svc = String(p.service_type || '').toLowerCase();
  const typ = String(p.type || '').toLowerCase();
  return svc.includes('mapa') || typ.includes('mapa');
}

/**
 * Avalia de forma pura quais slugs de tags automáticas se aplicam a um cliente.
 */
export function evaluateAutoTagSlugsForClient(
  input: ClientAutoTagSignals,
  avgActiveContractValue: number,
): string[] {
  const nowMs = input.nowMs ?? Date.now();
  const minEndMs = nowMs - 7 * 86_400_000;
  const maxEndMs = nowMs + 30 * 86_400_000;

  const trackedProjects = input.projects.filter((p) => VALID_PROJECT_STATUSES.has(String(p.status || '')));
  const productProjects = trackedProjects.filter((p) => PRODUCT_PROJECT_STATUSES.has(String(p.status || '')));
  const activeProjects = trackedProjects.filter((p) => p.status === 'active');

  const slugs: string[] = [];

  if (trackedProjects.length === 0) {
    slugs.push('lead');
  }

  const hasActivePresenca = activeProjects.some(isPresencaProject);
  const hasIdv = productProjects.some(isIdvProject);
  const hasMapa = productProjects.some(isMapaProject);
  const hasActiveTraffic = activeProjects.some(isTrafficProject);
  const hasLaunch = productProjects.some(isLaunchProject);

  if (hasActivePresenca) slugs.push('presenca');
  if (hasIdv) slugs.push('identidade-visual');
  if (hasMapa) slugs.push('o-mapa');
  if (hasActiveTraffic) slugs.push('gestao-trafego');
  if (hasLaunch) slugs.push('formula-lancamento');
  if ((hasIdv || hasMapa) && !hasActivePresenca) slugs.push('upsell');

  const hasExpiringContract = activeProjects.some((p) => {
    const endIso = toIsoDateOnly(p.contract_end);
    if (!endIso) return false;
    const ms = Date.parse(endIso);
    return !Number.isNaN(ms) && ms >= minEndMs && ms <= maxEndMs;
  });
  if (hasExpiringContract || input.hasExpiringCycle7d) {
    slugs.push('renovacao-proxima');
  }

  if (input.hasOverdueReceivable || input.hasOverdueOrBlockedWorkItem) {
    slugs.push('atencao-risco');
  }

  const activeProducts = new Set<string>();
  let activeContractTotal = 0;
  for (const p of activeProjects) {
    if (isTrafficProject(p)) activeProducts.add('trafego');
    else if (isLaunchProject(p)) activeProducts.add('lancamento');
    else if (isPresencaProject(p)) activeProducts.add('presenca');
    else if (isIdvProject(p)) activeProducts.add('idv');
    else if (isMapaProject(p)) activeProducts.add('mapa');
    else if (p.service_type) activeProducts.add(String(p.service_type).toLowerCase().trim());

    activeContractTotal += Math.max(0, Number(p.financial_value || 0));
  }

  const vipThreshold = Math.max(avgActiveContractValue * 1.2, 1500);
  if (activeProducts.size >= 2 || (activeContractTotal > 0 && activeContractTotal >= vipThreshold)) {
    slugs.push('vip');
  }

  return slugs;
}

const SYNC_COOLDOWN_MS = 10_000;
let lastSyncAtMs = 0;
let inFlightSync: Promise<{ added: number; removed: number; evaluatedClients: number }> | null = null;

export function invalidateAutoTagsCooldown(): void {
  lastSyncAtMs = 0;
}

export async function syncAutoClientTags(options?: {
  resetOverrides?: boolean;
  force?: boolean;
}): Promise<{ added: number; removed: number; evaluatedClients: number }> {
  const force = Boolean(options?.force || options?.resetOverrides);
  if (!force && Date.now() - lastSyncAtMs < SYNC_COOLDOWN_MS) {
    return { added: 0, removed: 0, evaluatedClients: 0 };
  }
  if (!force && inFlightSync) {
    return inFlightSync;
  }

  const run = async (): Promise<{ added: number; removed: number; evaluatedClients: number }> => {
    const sql = getDb();
    await ensureCrmSchema(sql);

    if (options?.resetOverrides) {
      await sql`DELETE FROM public.crm_client_tag_suppressions`;
    }

    const [
      tagRows,
      clientRows,
      projectRows,
      cycleRows,
      overdueFinRows,
      overdueWorkRows,
      existingClientTagsRows,
      suppressionRows,
    ] = await Promise.all([
      sql`SELECT id, slug FROM public.crm_tags`,
      sql`SELECT id FROM public.profiles WHERE role = 'client'`,
      sql`
        SELECT client_id, status, service_type, type, financial_value, contract_end
        FROM public.projects
        WHERE client_id IS NOT NULL
          AND status IN ('active', 'delivered', 'completed', 'paused')
      `,
      sql`
        SELECT DISTINCT client_id
        FROM public.ig_cycles
        WHERE status = 'open'
          AND client_id IS NOT NULL
          AND period_end <= CURRENT_DATE + INTERVAL '7 days'
      `.catch(() => []),
      sql`
        SELECT DISTINCT client_id
        FROM public.fin_entries
        WHERE kind = 'revenue'
          AND status NOT IN ('paid', 'cancelled')
          AND due_date < CURRENT_DATE
          AND client_id IS NOT NULL
      `.catch(() => []),
      sql`
        SELECT DISTINCT p.client_id
        FROM public.tessera_work_items w
        JOIN public.projects p ON p.id = w.project_id
        WHERE p.client_id IS NOT NULL
          AND w.archived_at IS NULL
          AND w.status_id NOT IN ('done', 'canceled')
          AND (w.blocked_at IS NOT NULL OR (w.due_at IS NOT NULL AND w.due_at < NOW()))
      `.catch(() => []),
      sql`SELECT client_id, tag_id, COALESCE(source, 'manual') AS source FROM public.crm_client_tags`,
      sql`SELECT client_id, tag_id FROM public.crm_client_tag_suppressions`.catch(() => []),
    ]);

    const slugToTagId = new Map<string, string>();
    const autoTagIds = new Set<string>();
    for (const r of tagRows as any[]) {
      const slug = String(r.slug);
      if (AUTO_TAG_SLUGS.has(slug)) {
        const id = String(r.id);
        slugToTagId.set(slug, id);
        autoTagIds.add(id);
      }
    }

    const projectsByClient = new Map<string, AutoTagProjectInput[]>();
    const activeTotalsByClient = new Map<string, number>();
    for (const p of projectRows as any[]) {
      const cid = String(p.client_id);
      const list = projectsByClient.get(cid) || [];
      list.push(p as AutoTagProjectInput);
      projectsByClient.set(cid, list);
      if (p.status === 'active') {
        const val = Math.max(0, Number(p.financial_value || 0));
        if (val > 0) {
          activeTotalsByClient.set(cid, (activeTotalsByClient.get(cid) || 0) + val);
        }
      }
    }

    const activeTotals = Array.from(activeTotalsByClient.values());
    const avgActiveContractValue = activeTotals.length > 0
      ? activeTotals.reduce((a, b) => a + b, 0) / activeTotals.length
      : 0;

    const expiringCycleSet = new Set((cycleRows as any[]).map((r) => String(r.client_id)));
    const overdueFinSet = new Set((overdueFinRows as any[]).map((r) => String(r.client_id)));
    const overdueWorkSet = new Set((overdueWorkRows as any[]).map((r) => String(r.client_id)));

    const suppressionSet = new Set<string>();
    for (const r of suppressionRows as any[]) {
      suppressionSet.add(`${r.client_id}:${r.tag_id}`);
    }

    const existingMap = new Map<string, 'auto' | 'manual'>();
    for (const r of existingClientTagsRows as any[]) {
      existingMap.set(`${r.client_id}:${r.tag_id}`, r.source === 'auto' ? 'auto' : 'manual');
    }

    const nowMs = Date.now();
    const expectedPairs = new Set<string>();
    const insClients: string[] = [];
    const insTags: string[] = [];

    for (const c of clientRows as any[]) {
      const cid = String(c.id);
      const expectedSlugs = evaluateAutoTagSlugsForClient(
        {
          projects: projectsByClient.get(cid) || [],
          hasExpiringCycle7d: expiringCycleSet.has(cid),
          hasOverdueReceivable: overdueFinSet.has(cid),
          hasOverdueOrBlockedWorkItem: overdueWorkSet.has(cid),
          nowMs,
        },
        avgActiveContractValue,
      );

      for (const slug of expectedSlugs) {
        const tid = slugToTagId.get(slug);
        if (!tid) continue;
        const pairKey = `${cid}:${tid}`;
        expectedPairs.add(pairKey);

        if (!existingMap.has(pairKey) && !suppressionSet.has(pairKey)) {
          insClients.push(cid);
          insTags.push(tid);
        }
      }
    }

    const delClients: string[] = [];
    const delTags: string[] = [];
    for (const [pairKey, source] of existingMap.entries()) {
      if (source !== 'auto') continue;
      const [cid, tid] = pairKey.split(':');
      if (!autoTagIds.has(tid)) continue;
      if (!expectedPairs.has(pairKey)) {
        delClients.push(cid);
        delTags.push(tid);
      }
    }

    if (insClients.length > 0) {
      await sql`
        INSERT INTO public.crm_client_tags (client_id, tag_id, source)
        SELECT u.cid, u.tid, 'auto'
        FROM unnest(${insClients}::uuid[], ${insTags}::uuid[]) AS u(cid, tid)
        ON CONFLICT (client_id, tag_id) DO NOTHING
      `;
    }

    if (delClients.length > 0) {
      await sql`
        DELETE FROM public.crm_client_tags ct
        USING unnest(${delClients}::uuid[], ${delTags}::uuid[]) AS u(cid, tid)
        WHERE ct.client_id = u.cid
          AND ct.tag_id = u.tid
          AND ct.source = 'auto'
      `;
    }

    lastSyncAtMs = Date.now();
    return {
      added: insClients.length,
      removed: delClients.length,
      evaluatedClients: (clientRows as any[]).length,
    };
  };

  inFlightSync = run().finally(() => {
    inFlightSync = null;
  });
  return inFlightSync;
}
