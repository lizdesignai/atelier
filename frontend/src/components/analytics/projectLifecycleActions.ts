// src/components/analytics/projectLifecycleActions.ts
// Helpers HTTP e payloads para ciclo de vida de projetos e criação de demandas no Analytics.

import type { TesseraWorkItem } from '@/lib/tessera/types';
import type { ComposerSubmission } from './analyticsTypes';

export type QuickCompleteItemContext = Pick<
  TesseraWorkItem,
  'status_id' | 'blocked_at' | 'checklist_total' | 'checklist_completed'
>;

export type CompleteAnalyticsWorkItemResult =
  | { ok: true; message: string }
  | { ok: false; error: string; openDrawer?: boolean };

export interface CloseProjectResponse {
  success: boolean;
  message?: string;
  data?: {
    closedTasksCount?: number;
    closedWorkItemsCount?: number;
    closedSessionsCount?: number;
  };
}

export async function finalizeProjectRequest(projectId: string): Promise<CloseProjectResponse> {
  const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/close`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error || 'Não foi possível finalizar o projeto.');
  return json as CloseProjectResponse;
}

export async function reactivateProjectRequest(projectId: string): Promise<void> {
  const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/reactivate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error || 'Não foi possível reativar o projeto.');
}

export async function finalizeAgencyRequest(agencyId: string): Promise<CloseProjectResponse> {
  const res = await fetch(`/api/agencies/${encodeURIComponent(agencyId)}/close`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error || 'Não foi possível finalizar o projeto com a agência.');
  return json as CloseProjectResponse;
}

export async function reactivateAgencyRequest(agencyId: string): Promise<void> {
  const res = await fetch(`/api/agencies/${encodeURIComponent(agencyId)}/reactivate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error || 'Não foi possível reativar o projeto com a agência.');
}

export async function completeAnalyticsWorkItem(
  itemId: string,
  item?: QuickCompleteItemContext,
): Promise<CompleteAnalyticsWorkItemResult> {
  if (item?.status_id === 'done') {
    return { ok: true, message: 'Demanda já concluída.' };
  }
  if (item?.status_id === 'canceled') {
    return { ok: false, error: 'Demanda cancelada: reative nos detalhes antes de concluir.', openDrawer: true };
  }
  if (item?.blocked_at) {
    return { ok: false, error: 'Demanda bloqueada: remova o bloqueio nos detalhes antes de concluir.', openDrawer: true };
  }
  if (item && (item.checklist_total || 0) > (item.checklist_completed || 0)) {
    return {
      ok: false,
      error: 'Existem itens pendentes no checklist. Abra a demanda para concluí-los.',
      openDrawer: true,
    };
  }

  const isQaReview = item?.status_id === 'internal_review';
  const endpoint = isQaReview
    ? `/api/tessera/reviews/${itemId}/decide`
    : `/api/tessera/work-items/${itemId}/transition`;
  const payload = isQaReview
    ? { decision: 'approved', target_status: 'done', comment: 'Aprovado e concluído via Analytics' }
    : { to_status: 'done', reason: 'Concluído via Analytics' };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      ok: false,
      error: json?.error || 'Não foi possível concluir a demanda.',
      openDrawer: res.status === 422,
    };
  }

  return {
    ok: true,
    message: isQaReview ? 'Revisão QA aprovada e demanda entregue.' : 'Demanda marcada como entregue.',
  };
}

export function buildWorkItemCreatePayload(sub: ComposerSubmission): Record<string, unknown> {
  const meta: Record<string, string> = { source_origin: `analytics:${sub.mode}` };
  if (sub.meetingLink?.trim()) meta.meeting_link = sub.meetingLink.trim();
  if (sub.location?.trim()) meta.location = sub.location.trim();

  return {
    title: sub.title.trim(),
    type: sub.mode === 'meeting' ? 'reuniao' : sub.mode === 'shooting' ? 'captacao' : sub.type,
    priority: sub.priority,
    owner_id: sub.ownerId || null,
    project_id: sub.targetKind === 'project' ? sub.projectId || null : null,
    agency_id: sub.targetKind === 'agency' ? sub.agencyId || null : null,
    subclient_id: sub.targetKind === 'agency' ? sub.subclientId || null : null,
    due_at: sub.dueAt ? new Date(`${sub.dueAt}T18:00:00Z`).toISOString() : null,
    estimate_minutes: sub.estimateMinutes || 60,
    description: sub.description.trim() || null,
    caption: sub.caption?.trim() || undefined,
    deliverables: sub.deliverables,
    metadata: meta,
  };
}
