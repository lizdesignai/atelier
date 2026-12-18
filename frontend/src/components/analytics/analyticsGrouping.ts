// src/components/analytics/analyticsGrouping.ts
import { CLIENT_IDV_STAGES, normalizeClientIdvPhase } from '@/lib/idv/clientIdvStages';
import { LAUNCH_MACROPHASES } from '@/lib/launch/launchMacrophasesExec';
import type { TesseraWorkItem } from '@/lib/tessera/types';
import type {
  AnalyticsAgency,
  AnalyticsProject,
  WalletEntity,
  WorkItemStageGroup,
} from './analyticsTypes';

export function isIdvProject(p?: Partial<AnalyticsProject> | null): boolean {
  if (!p) return false;
  const st = String(p.service_type || '').toLowerCase();
  const tp = String(p.type || '').toLowerCase();
  return st.includes('identidade visual') || tp.includes('identidade visual') || st === 'idv' || tp === 'idv';
}

export function isMapaProject(p?: Partial<AnalyticsProject> | null): boolean {
  if (!p) return false;
  const raw = `${p.service_type || ''} ${p.type || ''}`.toLowerCase();
  return raw.includes('mapa');
}

export function isLaunchProject(p?: Partial<AnalyticsProject> | null): boolean {
  if (!p) return false;
  const raw = `${p.service_type || ''} ${p.type || ''}`.toLowerCase();
  return /lan[cç]amento/.test(raw);
}

export function isTrafficProject(p?: Partial<AnalyticsProject> | null): boolean {
  if (!p) return false;
  const raw = `${p.service_type || ''} ${p.type || ''}`.toLowerCase();
  return /tr[aá]fego/.test(raw);
}

function hasIdvDeadline(p: AnalyticsProject): boolean {
  return Boolean(p.data_limite || p.delivery_target_date || p.deadline || p.contract_end);
}

export function isItemOpen(item: Pick<TesseraWorkItem, 'status_id'>): boolean {
  return item.status_id !== 'done' && item.status_id !== 'canceled';
}

export function isItemOverdue(
  item: Pick<TesseraWorkItem, 'status_id' | 'due_at' | 'internal_due_at'>,
  todayYmd = new Date().toISOString().slice(0, 10),
): boolean {
  if (!isItemOpen(item)) return false;
  const raw = item.internal_due_at || item.due_at;
  if (!raw) return false;
  return String(raw).slice(0, 10) < todayYmd;
}

export function buildUnifiedWallet(
  projects: AnalyticsProject[],
  agencies: AnalyticsAgency[],
  workItems: TesseraWorkItem[],
  todayYmd = new Date().toISOString().slice(0, 10),
): WalletEntity[] {
  const projectStats = new Map<string, { open: number; overdue: number }>();
  const agencyStats = new Map<string, { open: number; overdue: number }>();

  for (const w of workItems) {
    if (!isItemOpen(w)) continue;
    const overdue = isItemOverdue(w, todayYmd);
    if (w.agency_id) {
      const s = agencyStats.get(w.agency_id) || { open: 0, overdue: 0 };
      s.open += 1;
      if (overdue) s.overdue += 1;
      agencyStats.set(w.agency_id, s);
    } else if (w.project_id) {
      const s = projectStats.get(w.project_id) || { open: 0, overdue: 0 };
      s.open += 1;
      if (overdue) s.overdue += 1;
      projectStats.set(w.project_id, s);
    }
  }

  const wallet: WalletEntity[] = [];

  for (const p of projects) {
    if (p.status !== 'active') continue;
    if (isMapaProject(p)) continue;
    const idv = isIdvProject(p);
    const launch = !idv && isLaunchProject(p);
    const traffic = !idv && !launch && isTrafficProject(p);
    if (idv && !hasIdvDeadline(p)) continue;
    const stats = projectStats.get(p.id) || { open: 0, overdue: 0 };
    const name = (p.client_empresa || p.client_name || p.service_type || 'Cliente').trim();
    wallet.push({
      id: p.id,
      kind: 'project',
      name,
      label: idv ? 'IDV' : launch ? 'Fórmula de Lançamento' : traffic ? 'Gestão de Tráfego' : 'Gestão de Marca',
      isIdv: idv,
      isLaunch: launch,
      avatar_url: p.client_avatar || null,
      client_id: p.client_id,
      openCount: stats.open,
      overdueCount: stats.overdue,
      project: p,
    });
  }

  for (const ag of agencies) {
    const stats = agencyStats.get(ag.id) || { open: 0, overdue: 0 };
    wallet.push({
      id: ag.id,
      kind: 'agency',
      name: ag.name,
      label: 'Agência',
      isIdv: false,
      avatar_url: null,
      client_id: null,
      openCount: stats.open,
      overdueCount: stats.overdue,
      agency: ag,
    });
  }

  return wallet.sort((a, b) => a.name.localeCompare(b.name));
}

export function buildFinalizedWallet(
  projects: AnalyticsProject[],
  agencies: AnalyticsAgency[] = [],
): WalletEntity[] {
  const finalized: WalletEntity[] = [];

  for (const p of projects) {
    if (p.status !== 'completed' && p.status !== 'delivered') continue;
    if (isMapaProject(p)) continue;
    const idv = isIdvProject(p);
    const launch = !idv && isLaunchProject(p);
    const traffic = !idv && !launch && isTrafficProject(p);
    const name = (p.client_empresa || p.client_name || p.service_type || 'Cliente').trim();
    finalized.push({
      id: p.id,
      kind: 'project',
      name,
      label: idv ? 'IDV' : launch ? 'Fórmula de Lançamento' : traffic ? 'Gestão de Tráfego' : 'Gestão de Marca',
      isIdv: idv,
      isLaunch: launch,
      isFinalized: true,
      avatar_url: p.client_avatar || null,
      client_id: p.client_id,
      openCount: 0,
      overdueCount: 0,
      project: p,
    });
  }

  for (const ag of agencies) {
    if (ag.status !== 'completed' && ag.status !== 'delivered') continue;
    finalized.push({
      id: ag.id,
      kind: 'agency',
      name: ag.name,
      label: 'Agência',
      isIdv: false,
      isFinalized: true,
      avatar_url: null,
      client_id: null,
      openCount: 0,
      overdueCount: 0,
      agency: ag,
    });
  }

  return finalized;
}

const PRESENCA_STAGE_ORDER = [
  'Planejamento & Copy',
  'Captação & Mídia',
  'Design & Produção',
  'Reuniões',
  'Estratégia & Setup',
  'Outras Demandas',
] as const;

function classifyPresencaBucket(item: TesseraWorkItem): string {
  const title = (item.title || '').toLowerCase();
  const stage = (item.stage_id || '').toLowerCase();
  const type = String(item.type || '').toLowerCase();

  if (type === 'reuniao' || title.includes('reunião') || title.includes('reuniao') || stage.includes('reuni')) {
    return 'Reuniões';
  }
  if (type === 'captacao' || title.includes('captação') || title.includes('captacao') || stage.includes('capt')) {
    return 'Captação & Mídia';
  }
  if (
    type === 'planning' ||
    type === 'copy' ||
    type === 'roteiro' ||
    type === 'calendario_editorial' ||
    stage.includes('planej') ||
    stage.includes('copy')
  ) {
    return 'Planejamento & Copy';
  }
  if (type === 'setup' || type === 'relatorio' || type === 'aprovacao' || type === 'agendamento' || stage.includes('setup')) {
    return 'Estratégia & Setup';
  }
  if (
    type === 'design' ||
    type === 'video' ||
    type === 'post_estatico' ||
    type === 'carrossel' ||
    type === 'story' ||
    type === 'reel' ||
    type === 'deliverable'
  ) {
    return 'Design & Produção';
  }
  return 'Outras Demandas';
}

export function groupWorkItemsForEntity(
  items: TesseraWorkItem[],
  isIdv: boolean,
  isLaunch = false,
): WorkItemStageGroup[] {
  const filtered = items.filter(w => !w.title?.trim().toUpperCase().startsWith('GATE'));

  if (isLaunch) {
    const byPhase = new Map<string, TesseraWorkItem[]>();
    for (const m of LAUNCH_MACROPHASES) byPhase.set(m.code, []);
    byPhase.set('other', []);

    for (const item of filtered) {
      const metaCode = (item.metadata as any)?.launch_macrophase;
      const stageCode = String(item.stage_id || '').startsWith('launch_')
        ? String(item.stage_id).replace('launch_', '')
        : '';
      const code = String(metaCode || stageCode || '').padStart(2, '0');
      const target = byPhase.has(code) ? code : 'other';
      byPhase.get(target)!.push(item);
    }

    const groups: WorkItemStageGroup[] = [];
    for (const m of LAUNCH_MACROPHASES) {
      const list = byPhase.get(m.code) || [];
      if (list.length > 0) {
        groups.push({
          id: `launch_${m.code}`,
          label: `${m.code} · ${m.title}`,
          items: list,
          doneCount: list.filter(i => i.status_id === 'done').length,
        });
      }
    }
    const other = byPhase.get('other') || [];
    if (other.length > 0) {
      groups.push({
        id: 'other',
        label: 'Demandas Avulsas',
        items: other,
        doneCount: other.filter(i => i.status_id === 'done').length,
      });
    }
    return groups;
  }

  if (isIdv) {
    const byStage = new Map<string, TesseraWorkItem[]>();
    for (const s of CLIENT_IDV_STAGES) byStage.set(s.id, []);
    byStage.set('other', []);

    for (const item of filtered) {
      const metaPhase = (item.metadata as any)?.idv_phase;
      const rawPhase = metaPhase || item.stage_id;
      const lowerTitle = (item.title || '').toLowerCase();
      let stageId: string = rawPhase ? normalizeClientIdvPhase(String(rawPhase)) : '';

      if (!rawPhase) {
        if (lowerTitle.includes('linkpage')) stageId = 'linkpage';
        else if (lowerTitle.includes('direcionamento') || lowerTitle.includes('curadoria') || lowerTitle.includes('territ')) stageId = 'define';
        else if (lowerTitle.includes('briefing') || lowerTitle.includes('pesquisa')) stageId = 'discover';
        else if (lowerTitle.includes('apresenta')) stageId = 'present';
        else if (lowerTitle.includes('ajuste') || lowerTitle.includes('refin')) stageId = 'refine';
        else if (lowerTitle.includes('brand book') || lowerTitle.includes('handover') || lowerTitle.includes('entrega')) stageId = 'deliver';
        else stageId = 'other';
      }

      if (!byStage.has(stageId)) stageId = 'other';
      byStage.get(stageId)!.push(item);
    }

    const groups: WorkItemStageGroup[] = [];
    for (const s of CLIENT_IDV_STAGES) {
      const list = byStage.get(s.id) || [];
      if (list.length > 0) {
        groups.push({
          id: s.id,
          label: `${s.num} · ${s.label}`,
          items: list,
          doneCount: list.filter(i => i.status_id === 'done').length,
        });
      }
    }
    const other = byStage.get('other') || [];
    if (other.length > 0) {
      groups.push({
        id: 'other',
        label: 'Demandas Avulsas',
        items: other,
        doneCount: other.filter(i => i.status_id === 'done').length,
      });
    }
    return groups;
  }

  const byBucket = new Map<string, TesseraWorkItem[]>();
  for (const name of PRESENCA_STAGE_ORDER) byBucket.set(name, []);

  for (const item of filtered) {
    const bucket = classifyPresencaBucket(item);
    byBucket.get(bucket)!.push(item);
  }

  return PRESENCA_STAGE_ORDER.map(name => {
    const list = byBucket.get(name) || [];
    return {
      id: name,
      label: name,
      items: list,
      doneCount: list.filter(i => i.status_id === 'done').length,
    };
  }).filter(g => g.items.length > 0);
}
