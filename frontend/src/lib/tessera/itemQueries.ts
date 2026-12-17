// src/lib/tessera/itemQueries.ts
// Consultas e tipos compartilhados pelos serviços de domínio do Tessera.
import { getDb } from '@/lib/db';
import { loadClientTagsMap } from '@/lib/clients/clientDossierQueries';
import { notFound } from './errors';
import { deliverablesOf, isValidDeliverableUrl, type ClientTagSummary, type TesseraWorkItem } from './types';
import { resolveOperationalPolicy, type OperationalPolicy } from './operationalPolicy';

export { deliverablesOf, isValidDeliverableUrl };

export interface Actor { id: string; isManager: boolean; role?: string }

export const sqlClient = () => getDb();

/** SELECT base de work item com joins (Projetos diretos + Agências White-Label + Subclientes). */
export const ITEM_SELECT = `
  SELECT w.*,
    p.nome AS owner_name,
    p.avatar_url AS owner_avatar,
    CASE
      WHEN asb.id IS NOT NULL AND ag.id IS NOT NULL THEN asb.name || ' · ' || ag.name
      WHEN asb.id IS NOT NULL THEN asb.name
      WHEN ag.id IS NOT NULL THEN ag.name
      WHEN pr.id IS NOT NULL THEN COALESCE(NULLIF(TRIM(pc.empresa), ''), pc.nome, pr.service_type, pr.type, 'Projeto')
      WHEN NULLIF(TRIM(w.metadata->>'client_name'), '') IS NOT NULL THEN w.metadata->>'client_name'
      ELSE NULL
    END AS project_title,
    pr.client_id AS client_id,
    COALESCE(pc.nome, asb.name, ag.name, NULLIF(TRIM(w.metadata->>'client_name'), '')) AS client_name,
    pc.avatar_url AS client_avatar,
    pr.service_type AS project_service_type,
    ag.name AS agency_name,
    asb.name AS subclient_name,
    COALESCE(
      (SELECT sp.image_url FROM public.social_posts sp WHERE sp.task_id = w.id AND sp.image_url IS NOT NULL ORDER BY sp.created_at DESC LIMIT 1),
      (SELECT t.attachment_url FROM public.tasks t WHERE t.id = w.id AND t.attachment_url IS NOT NULL LIMIT 1)
    ) AS cover_image_url,
    (SELECT COUNT(*)::int FROM public.tessera_checklist_items c WHERE c.work_item_id = w.id) AS checklist_total,
    (SELECT COUNT(*)::int FROM public.tessera_checklist_items c WHERE c.work_item_id = w.id AND c.is_completed) AS checklist_completed
  FROM public.tessera_work_items w
  LEFT JOIN public.profiles p ON p.id = w.owner_id
  LEFT JOIN public.projects pr ON pr.id = w.project_id
  LEFT JOIN public.profiles pc ON pc.id = pr.client_id
  LEFT JOIN public.agencies ag ON ag.id = w.agency_id
  LEFT JOIN public.agency_subclients asb ON asb.id = w.subclient_id
`;

export async function attachClientTagsToItems<T extends { client_id?: string | null; client_tags?: ClientTagSummary[] }>(
  items: T[],
): Promise<T[]> {
  if (!items.length) return items;
  const tagMap = await loadClientTagsMap().catch(err => {
    console.warn('[Tessera:attachClientTags] Falha ao carregar tags:', err);
    return new Map();
  });
  return items.map(item => {
    const cid = item.client_id ? String(item.client_id) : null;
    const rawTags = cid ? tagMap.get(cid) || [] : [];
    return {
      ...item,
      client_tags: rawTags.map((t: any) => ({
        id: String(t.id),
        name: String(t.name),
        slug: String(t.slug),
        color: String(t.color || '#142C48'),
      })),
    };
  });
}

export async function fetchItem(orgId: string, id: string): Promise<TesseraWorkItem> {
  const rows = await sqlClient().query(
    `${ITEM_SELECT} WHERE w.id = $1::uuid AND w.organization_id = $2::uuid LIMIT 1;`,
    [id, orgId],
  );
  if (!rows.length) throw notFound();
  const [enriched] = await attachClientTagsToItems(rows as TesseraWorkItem[]);
  return enriched;
}

export interface OrgSettings {
  workdayMinutes: number;
  workDays: number[];
  timezone: string;
  wipLimits: Record<string, number>;
  operationalPolicy: OperationalPolicy;
}

export async function getOrgSettings(orgId: string): Promise<OrgSettings> {
  const rows = await sqlClient().query(
    `SELECT timezone, settings FROM public.tessera_organizations WHERE id = $1::uuid LIMIT 1;`,
    [orgId],
  );
  const row = rows[0] as { timezone?: string; settings?: Record<string, any> } | undefined;
  const s = row?.settings || {};
  const hours = Number(s.workday_hours);
  return {
    workdayMinutes: Math.round((hours > 0 ? hours : 6) * 60),
    workDays: Array.isArray(s.work_days) && s.work_days.length ? s.work_days.map(Number) : [1, 2, 3, 4, 5],
    timezone: row?.timezone || 'America/Sao_Paulo',
    wipLimits: s.wip_limits && typeof s.wip_limits === 'object' ? s.wip_limits : {},
    operationalPolicy: resolveOperationalPolicy(s.operational_policy),
  };
}

export async function isOrgMember(orgId: string, userId: string): Promise<boolean> {
  const rows = await sqlClient().query(
    `SELECT 1 FROM public.tessera_memberships WHERE organization_id = $1::uuid AND user_id = $2::uuid
     UNION
     SELECT 1 FROM public.profiles WHERE id = $2::uuid AND role IN ('admin', 'gestor', 'colaborador')
     LIMIT 1;`,
    [orgId, userId],
  );
  return rows.length > 0;
}

export interface LegacyFeedbackComment {
  id: string;
  work_item_id: string;
  author_id: null;
  author_name: string;
  body: string;
  created_at: string;
}

/** Converte `metadata.admin_feedback` (JSON do Cockpit/Presença ou texto legado) em entradas de comentário legíveis. */
export function legacyFeedbackCommentsOf(item: Pick<TesseraWorkItem, 'id' | 'metadata' | 'updated_at'>): LegacyFeedbackComment[] {
  const raw = (item?.metadata as any)?.admin_feedback;
  if (typeof raw !== 'string' || !raw.trim()) return [];
  const trimmed = raw.trim();

  try {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return parsed
        .filter((entry: any) => entry && typeof entry.content === 'string' && entry.content.trim())
        .map((entry: any, idx: number) => {
          const roleBadge = entry.role === 'client' || entry.role === 'cliente' ? ' (Cliente · Portal)' : '';
          const adjustBadge = entry.adjustType ? `[${entry.adjustType}] ` : '';
          return {
            id: String(entry.id || `legacy-fb-${item.id}-${idx}`),
            work_item_id: item.id,
            author_id: null,
            author_name: `${entry.authorName || 'Portal Atelier'}${roleBadge}`,
            body: `${adjustBadge}${entry.content.trim()}`,
            created_at: entry.createdAt && !Number.isNaN(Date.parse(entry.createdAt))
              ? new Date(entry.createdAt).toISOString()
              : item.updated_at,
          };
        });
    }
  } catch {
    // Texto simples de curadoria legada
  }

  return [
    {
      id: `legacy-fb-${item.id}-0`,
      work_item_id: item.id,
      author_id: null,
      author_name: 'Histórico de Curadoria',
      body: trimmed,
      created_at: item.updated_at,
    },
  ];
}

export interface OrgMember {
  id: string;
  name: string;
  email?: string;
  role: string;
  avatar_url?: string | null;
  weekly_capacity_hours?: number;
}

export async function listOrgMembers(orgId: string): Promise<OrgMember[]> {
  const rows = await sqlClient().query(
    `SELECT p.id, COALESCE(p.nome, p.email, 'Membro') AS name, p.email, p.role, p.avatar_url,
            COALESCE(m.weekly_capacity_hours, 30)::numeric AS weekly_capacity_hours
       FROM public.profiles p
       LEFT JOIN public.tessera_memberships m ON m.user_id = p.id AND m.organization_id = $1::uuid
      WHERE COALESCE(p.role, '') IN ('admin', 'gestor', 'colaborador')
        AND COALESCE(p.contract_status, 'active') != 'dismissed'
      ORDER BY p.nome ASC NULLS LAST;`,
    [orgId],
  );
  return rows as OrgMember[];
}

export interface OrgProject {
  id: string;
  client_id?: string | null;
  title: string;
  client_name: string;
  client_tags?: ClientTagSummary[];
  service_type: string;
  stage_label: string;
}

export async function listOrgProjects(): Promise<OrgProject[]> {
  const rows = await sqlClient().query(
    `SELECT pr.id,
            pr.client_id,
            COALESCE(NULLIF(TRIM(pc.empresa), ''), pc.nome, pr.type, 'Projeto Ativo') AS title,
            COALESCE(pc.nome, 'Cliente') AS client_name,
            COALESCE(pr.service_type, pr.type, 'idv') AS service_type,
            COALESCE(pr.idv_phase, pr.fase, 'Em Produção') AS stage_label
       FROM public.projects pr
       LEFT JOIN public.profiles pc ON pc.id = pr.client_id
      WHERE pr.status NOT IN ('delivered', 'archived', 'canceled')
      ORDER BY title ASC
      LIMIT 100;`,
  );
  return attachClientTagsToItems(rows as OrgProject[]);
}

