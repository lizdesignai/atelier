import { getDb } from '@/lib/db';
import { toIsoDateOnly } from '@/lib/dateInput';
import { isValidRealEmail } from '@/lib/resend';
import { ensureCrmSchema } from './crmSchema';
import { loadBriefingSignals } from './clientDossierQueries';

export type SmartSegmentKey =
  | 'idv_upsell_presenca'
  | 'leads_quentes'
  | 'briefing_sem_projeto'
  | 'renovacao_30d'
  | 'contas_atencao'
  | 'vip_alto_valor';

export interface AudienceRecipient {
  id: string;
  nome: string;
  email: string;
  empresa: string | null;
  source: 'client' | 'lead';
  tags: string[];
}

export interface SmartSegmentSummary {
  key: SmartSegmentKey;
  name: string;
  description: string;
  category: 'Expansão' | 'Prospecção' | 'Retenção' | 'Relacionamento';
  count: number;
  sampleRecipients: AudienceRecipient[];
}

interface SegmentEvalContext {
  clients: Array<{
    id: string;
    nome: string;
    email: string;
    empresa: string | null;
    tags: string[];
    hasActiveIdv: boolean;
    hasAnyIdv: boolean;
    hasActiveIg: boolean;
    hasPausedOrArchivedOnly: boolean;
    hasExpiring30d: boolean;
    hasOverdueFin: boolean;
    totalMonthlyOrContractValue: number;
    hasPendingBriefing: boolean;
  }>;
  leads: AudienceRecipient[];
  avgContractValue: number;
}

const SEGMENT_DEFS: Array<{
  key: SmartSegmentKey;
  name: string;
  description: string;
  category: SmartSegmentSummary['category'];
  match: (ctx: SegmentEvalContext) => AudienceRecipient[];
}> = [
  {
    key: 'idv_upsell_presenca',
    name: 'Clientes IDV sem Gerenciamento',
    description: 'Clientes de Identidade Visual prontos para expandir para Gestão de Instagram.',
    category: 'Expansão',
    match: (ctx) =>
      ctx.clients
        .filter((c) => c.hasAnyIdv && !c.hasActiveIg)
        .map((c) => ({ id: c.id, nome: c.nome, email: c.email, empresa: c.empresa, source: 'client', tags: c.tags })),
  },
  {
    key: 'leads_quentes',
    name: 'Leads em Prospecção',
    description: 'Contatos comerciais e orçamentos abertos que ainda não fecharam projeto.',
    category: 'Prospecção',
    match: (ctx) => ctx.leads,
  },
  {
    key: 'briefing_sem_projeto',
    name: 'Briefing Respondido sem Projeto',
    description: 'Clientes que já enviaram o Briefing e aguardam ativação do projeto.',
    category: 'Prospecção',
    match: (ctx) =>
      ctx.clients
        .filter((c) => c.hasPendingBriefing)
        .map((c) => ({ id: c.id, nome: c.nome, email: c.email, empresa: c.empresa, source: 'client', tags: c.tags })),
  },
  {
    key: 'renovacao_30d',
    name: 'Renovação nos Próximos 30 dias',
    description: 'Contratos com vigência encerrando em até 30 dias ou marcados para renovação.',
    category: 'Retenção',
    match: (ctx) =>
      ctx.clients
        .filter((c) => c.hasExpiring30d || c.tags.some((t) => t.toLowerCase().includes('renova')))
        .map((c) => ({ id: c.id, nome: c.nome, email: c.email, empresa: c.empresa, source: 'client', tags: c.tags })),
  },
  {
    key: 'contas_atencao',
    name: 'Reativação & Contas em Atenção',
    description: 'Clientes pausados/arquivados, com tag de risco ou pendência financeira.',
    category: 'Retenção',
    match: (ctx) =>
      ctx.clients
        .filter((c) => c.hasPausedOrArchivedOnly || c.hasOverdueFin || c.tags.some((t) => t.toLowerCase().includes('risco') || t.toLowerCase().includes('aten')))
        .map((c) => ({ id: c.id, nome: c.nome, email: c.email, empresa: c.empresa, source: 'client', tags: c.tags })),
  },
  {
    key: 'vip_alto_valor',
    name: 'Clientes VIP & Alto Valor',
    description: 'Contas marcadas como VIP ou com ticket contratual acima da média da carteira.',
    category: 'Relacionamento',
    match: (ctx) =>
      ctx.clients
        .filter((c) => c.tags.some((t) => t.toLowerCase() === 'vip') || (ctx.avgContractValue > 0 && c.totalMonthlyOrContractValue >= ctx.avgContractValue))
        .map((c) => ({ id: c.id, nome: c.nome, email: c.email, empresa: c.empresa, source: 'client', tags: c.tags })),
  },
];

async function buildSegmentContext(): Promise<SegmentEvalContext> {
  const sql = getDb();
  await ensureCrmSchema(sql);

  const [profilesRows, projectsRows, tagRows, leadsRows, overdueRows, briefingSignals] = await Promise.all([
    sql`SELECT id, nome, email, empresa, role FROM public.profiles WHERE role IN ('client', 'lead') AND email IS NOT NULL`,
    sql`SELECT id, client_id, service_type, type, status, financial_value, contract_end FROM public.projects WHERE status IN ('active', 'delivered', 'completed', 'archived', 'paused')`,
    sql`
      SELECT ct.client_id, t.name
      FROM public.crm_client_tags ct
      JOIN public.crm_tags t ON t.id = ct.tag_id
    `.catch(() => []),
    sql`SELECT id, nome, email, nicho FROM public.leads WHERE status = 'prospect' AND email IS NOT NULL`.catch(() => []),
    sql`
      SELECT DISTINCT client_id
      FROM public.fin_entries
      WHERE kind = 'revenue' AND status NOT IN ('paid', 'cancelled') AND due_date < CURRENT_DATE AND client_id IS NOT NULL
    `.catch(() => []),
    loadBriefingSignals(),
  ]);

  const tagsByClient = new Map<string, string[]>();
  for (const r of tagRows as any[]) {
    const cid = String(r.client_id);
    const list = tagsByClient.get(cid) || [];
    list.push(String(r.name));
    tagsByClient.set(cid, list);
  }

  const overdueSet = new Set((overdueRows as any[]).map((r) => String(r.client_id)));
  const projectsByClient = new Map<string, any[]>();
  for (const p of projectsRows as any[]) {
    if (!p.client_id) continue;
    const cid = String(p.client_id);
    const list = projectsByClient.get(cid) || [];
    list.push(p);
    projectsByClient.set(cid, list);
  }

  const nowMs = Date.now();
  const in30dMs = nowMs + 30 * 86400_000;

  const clientProfiles = (profilesRows as any[]).filter((p) => p.role === 'client' && isValidRealEmail(p.email));
  const clients = clientProfiles.map((p) => {
    const cid = String(p.id);
    const projs = projectsByClient.get(cid) || [];
    const activeProjs = projs.filter((pr) => pr.status === 'active');

    const hasAnyIdv = projs.some((pr) => String(pr.service_type || '').toLowerCase().includes('identidade'));
    const hasActiveIdv = activeProjs.some((pr) => String(pr.service_type || '').toLowerCase().includes('identidade'));
    const hasActiveIg = activeProjs.some((pr) => {
      const s = `${pr.service_type || ''} ${pr.type || ''}`.toLowerCase();
      return s.includes('instagram') || s.includes('gestão') || s.includes('pacote');
    });
    const hasExpiring30d = activeProjs.some((pr) => {
      const endIso = toIsoDateOnly(pr.contract_end);
      if (!endIso) return false;
      const ms = Date.parse(endIso);
      return !Number.isNaN(ms) && ms >= nowMs && ms <= in30dMs;
    });
    const totalMonthlyOrContractValue = activeProjs.reduce((sum, pr) => sum + Math.max(0, Number(pr.financial_value || 0)), 0);

    const pEmail = String(p.email || '').toLowerCase().trim();
    const pName = String(p.nome || '').toLowerCase().trim();
    const hasPendingBriefing = briefingSignals.some((b) => {
      const m = (b.clientId && b.clientId === cid) || (pEmail && b.email === pEmail) || (pName.length >= 4 && b.nome === pName);
      if (!m) return false;
      return b.serviceType === 'Identidade Visual' ? !hasActiveIdv : !hasActiveIg;
    });

    return {
      id: cid,
      nome: String(p.nome || 'Cliente'),
      email: String(p.email),
      empresa: p.empresa ? String(p.empresa) : null,
      tags: tagsByClient.get(cid) || [],
      hasActiveIdv,
      hasAnyIdv,
      hasActiveIg,
      hasPausedOrArchivedOnly: projs.length > 0 && activeProjs.length === 0,
      hasExpiring30d,
      hasOverdueFin: overdueSet.has(cid),
      totalMonthlyOrContractValue,
      hasPendingBriefing,
    };
  });

  const nonZeroValues = clients.map((c) => c.totalMonthlyOrContractValue).filter((v) => v > 0);
  const avgContractValue = nonZeroValues.length > 0
    ? nonZeroValues.reduce((a, b) => a + b, 0) / nonZeroValues.length
    : 0;

  // Deduplicate leads by email across profiles(role='lead') and public.leads
  const seenLeadEmails = new Set<string>();
  const leads: AudienceRecipient[] = [];
  for (const p of (profilesRows as any[]).filter((r) => r.role === 'lead' && isValidRealEmail(r.email))) {
    const em = String(p.email).toLowerCase().trim();
    if (seenLeadEmails.has(em)) continue;
    seenLeadEmails.add(em);
    leads.push({
      id: String(p.id),
      nome: String(p.nome || 'Lead'),
      email: String(p.email),
      empresa: p.empresa ? String(p.empresa) : null,
      source: 'lead',
      tags: [],
    });
  }
  for (const l of leadsRows as any[]) {
    if (!isValidRealEmail(l.email)) continue;
    const em = String(l.email).toLowerCase().trim();
    if (seenLeadEmails.has(em)) continue;
    seenLeadEmails.add(em);
    leads.push({
      id: String(l.id),
      nome: String(l.nome || 'Lead'),
      email: String(l.email),
      empresa: l.nicho ? String(l.nicho) : null,
      source: 'lead',
      tags: [],
    });
  }

  return { clients, leads, avgContractValue };
}

export async function listSmartSegments(): Promise<SmartSegmentSummary[]> {
  const ctx = await buildSegmentContext();
  return SEGMENT_DEFS.map((def) => {
    const matched = def.match(ctx);
    return {
      key: def.key,
      name: def.name,
      description: def.description,
      category: def.category,
      count: matched.length,
      sampleRecipients: matched.slice(0, 5),
    };
  });
}

export async function resolveSmartSegmentRecipients(segmentKey: SmartSegmentKey): Promise<AudienceRecipient[]> {
  const def = SEGMENT_DEFS.find((d) => d.key === segmentKey);
  if (!def) return [];
  const ctx = await buildSegmentContext();
  return def.match(ctx);
}
