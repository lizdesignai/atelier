// Pure economic & health calculations for the CRM 360° module.
// Reuses Tessera's rate map without inventing or extrapolating hours.
import type { MemberRateInfo } from '@/lib/tessera/intelligenceEconomics';
import { DEFAULT_FALLBACK_HOURLY_COST } from '@/lib/tessera/intelligenceTypes';
import type {
  ClientHealthStatus,
  ClientWorkItemSummary,
  CollaboratorHoursRow,
  CrmPeriod,
  ProjectEconomicsDetail,
  UnifiedClientBooking,
} from './types';

export interface RawSessionInput {
  workItemId: string;
  projectId: string | null;
  userId: string;
  userName: string;
  userAvatar: string | null;
  userRole: string;
  minutes: number;
  startedAt: string;
}

export interface RawWorkItemInput {
  id: string;
  projectId: string | null;
  title: string;
  type: string;
  statusId: string;
  priority: string;
  ownerId: string | null;
  ownerName: string | null;
  ownerAvatar: string | null;
  estimateMinutes: number;
  actualMinutes: number;
  dueAt: string | null;
  internalDueAt: string | null;
  completedAt: string | null;
  blockedAt: string | null;
  isAdhoc: boolean;
}

export interface RawProjectInput {
  id: string;
  clientId: string | null;
  title: string;
  serviceType: string;
  packageLabel: string;
  status: string;
  paymentRecurrence: string | null;
  paymentMethod?: string | null;
  billingDate: string | null;
  contractStart: string | null;
  contractEnd: string | null;
  postsQuantity?: number;
  videosQuantity?: number;
  financialValue: number;
  trelloUrl: string | null;
  contractUrl?: string | null;
}

export function resolvePeriodStartIso(period: CrmPeriod, now = new Date()): string | null {
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const d = now.getUTCDate();
  if (period === 'all') return null;
  if (period === 'month') {
    return `${y}-${String(m + 1).padStart(2, '0')}-01`;
  }
  const days = period === '90d' ? 90 : 30;
  const start = new Date(Date.UTC(y, m, d - days));
  return start.toISOString().slice(0, 10);
}

export function computeProjectEconomics(params: {
  project: RawProjectInput;
  workItems: RawWorkItemInput[];
  sessions: RawSessionInput[];
  recognizedRevenue: number;
  memberRateMap: Map<string, MemberRateInfo>;
  referenceRate?: number;
  nowMs?: number;
}): ProjectEconomicsDetail {
  const {
    project,
    workItems,
    sessions,
    recognizedRevenue,
    memberRateMap,
    referenceRate = DEFAULT_FALLBACK_HOURLY_COST,
    nowMs = Date.now(),
  } = params;

  const sessionMinsByItem = new Map<string, number>();
  const collabMap = new Map<string, {
    userId: string;
    name: string;
    avatarUrl: string | null;
    role: string;
    realMinutes: number;
    hourlyRate: number;
    demands: Set<string>;
  }>();

  for (const s of sessions) {
    const mins = Math.max(0, Number(s.minutes) || 0);
    if (mins <= 0) continue;
    sessionMinsByItem.set(s.workItemId, (sessionMinsByItem.get(s.workItemId) || 0) + mins);

    const rate = memberRateMap.get(s.userId)?.rate ?? referenceRate;
    const cur = collabMap.get(s.userId) || {
      userId: s.userId,
      name: s.userName || 'Colaborador',
      avatarUrl: s.userAvatar || null,
      role: s.userRole || 'colaborador',
      realMinutes: 0,
      hourlyRate: rate,
      demands: new Set<string>(),
    };
    cur.realMinutes += mins;
    cur.demands.add(s.workItemId);
    collabMap.set(s.userId, cur);
  }

  let totalRealMinutes = 0;
  let totalEstimatedMinutes = 0;
  let deliveredCount = 0;
  let openCount = 0;
  let overdueCount = 0;
  let blockedCount = 0;

  const itemSummaries: ClientWorkItemSummary[] = [];

  for (const w of workItems) {
    const sessMins = sessionMinsByItem.get(w.id) || 0;
    const itemRealMins = Math.max(sessMins, Number(w.actualMinutes) || 0);
    // Attribute item-level residual minutes (when no session row exists) to owner if available
    if (itemRealMins > sessMins && w.ownerId) {
      const residual = itemRealMins - sessMins;
      const rate = memberRateMap.get(w.ownerId)?.rate ?? referenceRate;
      const cur = collabMap.get(w.ownerId) || {
        userId: w.ownerId,
        name: w.ownerName || 'Colaborador',
        avatarUrl: w.ownerAvatar || null,
        role: 'colaborador',
        realMinutes: 0,
        hourlyRate: rate,
        demands: new Set<string>(),
      };
      cur.realMinutes += residual;
      cur.demands.add(w.id);
      collabMap.set(w.ownerId, cur);
    }

    totalRealMinutes += itemRealMins;
    totalEstimatedMinutes += Math.max(0, Number(w.estimateMinutes) || 0);

    const isDone = w.statusId === 'done';
    const isCanceled = w.statusId === 'canceled';
    if (isDone) {
      deliveredCount += 1;
    } else if (!isCanceled) {
      openCount += 1;
      const dueStr = w.internalDueAt || w.dueAt;
      if (dueStr && Date.parse(dueStr) < nowMs) {
        overdueCount += 1;
      }
      if (w.blockedAt) {
        blockedCount += 1;
      }
    }

    itemSummaries.push({
      id: w.id,
      projectId: w.projectId,
      title: w.title,
      type: w.type,
      statusId: w.statusId,
      priority: w.priority,
      ownerId: w.ownerId,
      ownerName: w.ownerName,
      ownerAvatar: w.ownerAvatar,
      estimateMinutes: Number(w.estimateMinutes) || 0,
      actualMinutes: itemRealMins,
      dueAt: w.dueAt,
      completedAt: w.completedAt,
      blockedAt: w.blockedAt,
      isAdhoc: w.isAdhoc,
    });
  }

  const collaborators: CollaboratorHoursRow[] = Array.from(collabMap.values())
    .map(c => {
      const realHours = Math.round((c.realMinutes / 60) * 100) / 100;
      const cost = Math.round(realHours * c.hourlyRate * 100) / 100;
      return {
        userId: c.userId,
        name: c.name,
        avatarUrl: c.avatarUrl,
        role: c.role,
        realMinutes: c.realMinutes,
        realHours,
        hourlyRate: c.hourlyRate,
        cost,
        demandsCount: c.demands.size,
      };
    })
    .sort((a, b) => b.realMinutes - a.realMinutes);

  const realHours = Math.round((totalRealMinutes / 60) * 100) / 100;
  const estimatedHours = Math.round((totalEstimatedMinutes / 60) * 100) / 100;
  const operationalCost = Math.round(collaborators.reduce((s, c) => s + c.cost, 0) * 100) / 100;

  const revenueBase = recognizedRevenue > 0 ? recognizedRevenue : project.financialValue;
  const activeDemandsTotal = deliveredCount + openCount;
  const progressPct = activeDemandsTotal > 0 ? Math.round((deliveredCount / activeDemandsTotal) * 100) : 0;
  const valuePerDemand = deliveredCount > 0 && revenueBase > 0
    ? Math.round((revenueBase / deliveredCount) * 100) / 100
    : null;
  const effectiveHourlyRate = realHours > 0 && revenueBase > 0
    ? Math.round((revenueBase / realHours) * 100) / 100
    : null;
  const marginValue = Math.round((revenueBase - operationalCost) * 100) / 100;
  const marginPct = revenueBase > 0 ? Math.round((marginValue / revenueBase) * 1000) / 10 : null;

  const topCollab = collaborators[0];
  const leadCollaborator = topCollab
    ? { userId: topCollab.userId, name: topCollab.name, avatarUrl: topCollab.avatarUrl, hours: topCollab.realHours }
    : null;

  return {
    projectId: project.id,
    clientId: project.clientId,
    title: project.title,
    serviceType: project.serviceType,
    packageLabel: project.packageLabel,
    status: project.status,
    paymentRecurrence: project.paymentRecurrence,
    paymentMethod: project.paymentMethod || null,
    billingDate: project.billingDate,
    contractStart: project.contractStart,
    contractEnd: project.contractEnd,
    postsQuantity: project.postsQuantity ?? 0,
    videosQuantity: project.videosQuantity ?? 0,
    contractUrl: project.contractUrl || null,
    revenue: project.financialValue,
    recognizedRevenue: revenueBase,
    realMinutes: totalRealMinutes,
    realHours,
    estimatedMinutes: totalEstimatedMinutes,
    estimatedHours,
    deliveredCount,
    totalDemandsCount: activeDemandsTotal,
    openCount,
    overdueCount,
    blockedCount,
    progressPct,
    valuePerDemand,
    effectiveHourlyRate,
    operationalCost,
    marginValue,
    marginPct,
    leadCollaborator,
    collaborators,
    workItems: itemSummaries,
    trelloUrl: project.trelloUrl,
  };
}

export function computeClientHealthStatus(params: {
  overdueItems: number;
  blockedItems: number;
  overdueReceivablesCount: number;
  marginPct: number | null;
  realHours: number;
  estimatedHours: number;
}): { status: ClientHealthStatus; reasons: string[] } {
  const reasons: string[] = [];
  let severity = 0;

  if (params.overdueReceivablesCount > 0) {
    reasons.push(`${params.overdueReceivablesCount} fatura(s) vencida(s) no B&P`);
    severity += 2;
  }
  if (params.overdueItems >= 3) {
    reasons.push(`${params.overdueItems} demandas atrasadas no Tessera`);
    severity += 2;
  } else if (params.overdueItems > 0) {
    reasons.push(`${params.overdueItems} demanda(s) atrasada(s) no Tessera`);
    severity += 1;
  }
  if (params.blockedItems > 0) {
    reasons.push(`${params.blockedItems} demanda(s) bloqueada(s)`);
    severity += 1;
  }
  if (params.marginPct !== null && params.marginPct < 0) {
    reasons.push(`Margem negativa (${params.marginPct}%)`);
    severity += 2;
  } else if (params.marginPct !== null && params.marginPct < 20) {
    reasons.push(`Margem comprimida (${params.marginPct}%)`);
    severity += 1;
  }
  if (params.estimatedHours > 0 && params.realHours > params.estimatedHours * 1.25) {
    reasons.push(`Horas reais excederam o estimado (${params.realHours}h vs ${params.estimatedHours}h)`);
    severity += 1;
  }

  const status: ClientHealthStatus = severity >= 3 ? 'critico' : severity >= 1 ? 'atencao' : 'saudavel';
  return { status, reasons };
}

export function deduplicateClientBookings(
  bookingsRows: Array<{
    id: string;
    booking_code: string | null;
    service_code: string | null;
    service_name?: string | null;
    status: string;
    starts_at: string;
    ends_at: string | null;
    location_kind: string | null;
    location_name: string | null;
    meeting_url: string | null;
    assigned_staff_id: string | null;
    staff_name: string | null;
    project_id: string | null;
    project_title: string | null;
    task_id: string | null;
  }>,
  analyticsTaskRows: Array<{
    id: string;
    title: string;
    task_type: string | null;
    status: string;
    deadline: string | null;
    description: string | null;
    assigned_to: string | null;
    assignee_name: string | null;
    project_id: string | null;
    project_title: string | null;
  }>,
): UnifiedClientBooking[] {
  const projectedTaskIds = new Set<string>();
  const unified: UnifiedClientBooking[] = [];

  for (const b of bookingsRows) {
    if (b.task_id) projectedTaskIds.add(String(b.task_id));
    const svc = `${b.service_code || ''} ${b.service_name || ''}`.toLowerCase();
    const kind: 'captacao' | 'reuniao' = svc.includes('captac') || svc.includes('shoot') || svc.includes('foto')
      ? 'captacao'
      : 'reuniao';

    unified.push({
      id: `booking-${b.id}`,
      source: 'agenda_booking',
      kind,
      title: b.service_name || (kind === 'captacao' ? 'Captação Agendada' : 'Reunião Agendada'),
      status: b.status,
      startsAt: new Date(b.starts_at).toISOString(),
      endsAt: b.ends_at ? new Date(b.ends_at).toISOString() : null,
      locationLabel: b.location_name || (b.location_kind === 'remote' ? 'Remoto' : null),
      meetingUrl: b.meeting_url || null,
      assigneeId: b.assigned_staff_id,
      assigneeName: b.staff_name,
      projectId: b.project_id,
      projectTitle: b.project_title,
      taskId: b.task_id,
      bookingCode: b.booking_code,
    });
  }

  for (const t of analyticsTaskRows) {
    if (projectedTaskIds.has(String(t.id))) continue;
    if (!t.deadline) continue;
    const rawType = (t.task_type || '').toLowerCase();
    const kind: 'captacao' | 'reuniao' = rawType.includes('captac') || t.title.toLowerCase().includes('captação')
      ? 'captacao'
      : 'reuniao';

    unified.push({
      id: `task-${t.id}`,
      source: 'analytics_task',
      kind,
      title: t.title.replace(/^[📸🤝🗓️]+\s*(CAPTAÇÃO|REUNIÃO):\s*/i, '').trim() || t.title,
      status: t.status,
      startsAt: new Date(t.deadline).toISOString(),
      endsAt: null,
      locationLabel: null,
      meetingUrl: null,
      assigneeId: t.assigned_to,
      assigneeName: t.assignee_name,
      projectId: t.project_id,
      projectTitle: t.project_title,
      taskId: t.id,
      bookingCode: null,
    });
  }

  return unified.sort((a, b) => Date.parse(b.startsAt) - Date.parse(a.startsAt));
}
