// src/components/focus/focusActions.ts
import { broadcastOpsSync } from '@/lib/ops/opsBroadcast';
import { validateTransition } from '@/lib/tessera/stateMachine';
import {
  CREATIVE_DELIVERABLE_TYPES,
  deliverablesOf,
  type TesseraWorkItem,
  type WorkItemStatus,
} from '@/lib/tessera/types';
import type { FocusColumnId } from './focusTypes';

export interface DurationPromptState {
  itemId: string;
  title: string;
  targetStatus: WorkItemStatus;
  targetLabel: string;
}

export async function postFocusSession(action: 'start' | 'stop', itemId?: string) {
  const res = await fetch('/api/tessera/focus/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, work_item_id: itemId }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erro ao controlar cronômetro.');
  broadcastOpsSync('focus', `session:${action}`);
  return data;
}

export async function postItemTransition(
  itemId: string,
  toStatus: WorkItemStatus,
  reason: string,
  actualMinutes: number | null = null,
) {
  const res = await fetch(`/api/tessera/work-items/${itemId}/transition`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      to_status: toStatus,
      reason,
      ...(actualMinutes ? { actual_minutes: actualMinutes } : {}),
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.error || 'Não foi possível movimentar a demanda.') as Error & {
      needsDeliverable?: boolean;
    };
    err.needsDeliverable =
      res.status === 422 && String(data.error || '').toLowerCase().includes('anexar');
    throw err;
  }
  broadcastOpsSync('focus', `transition:${toStatus}`);
  return data;
}

export async function postReviewDecision(
  itemId: string,
  decision: 'approved' | 'request_changes',
  targetStatus?: 'client_approval' | 'done',
) {
  const res = await fetch(`/api/tessera/reviews/${itemId}/decide`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      decision,
      ...(targetStatus ? { target_status: targetStatus } : {}),
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Falha ao registrar decisão de revisão.');
  broadcastOpsSync('focus', `review:${decision}:${targetStatus || 'auto'}`);
  return data;
}

export async function executeColumnMove(params: {
  item: TesseraWorkItem;
  targetColumn: FocusColumnId;
  isManager: boolean;
  activeSessionItemId: string | null;
  onNeedsDeliverable: (itemId: string) => void;
  onNeedsDurationPrompt: (prompt: DurationPromptState) => void;
  onSuccess: (msg: string) => Promise<void>;
  onError: (msg: string) => void;
}) {
  const { item, targetColumn, isManager, activeSessionItemId } = params;
  if (item.blocked_at) {
    params.onError('Item bloqueado: abra os detalhes para remover o bloqueio antes de mover.');
    return;
  }

  try {
    if (targetColumn === 'todo') {
      if (item.status_id === 'inbox' || item.status_id === 'ready' || item.status_id === 'in_progress') {
        return;
      }
      await postItemTransition(item.id, 'in_progress', 'Retornado para A Fazer');
      await params.onSuccess('Demanda retornada para A Fazer.');
      return;
    }

    if (targetColumn === 'internal_review') {
      if (item.status_id === 'internal_review') return;
      if (CREATIVE_DELIVERABLE_TYPES.has(item.type) && deliverablesOf(item).length === 0) {
        params.onError('Anexe a prévia ou link da entrega antes de enviar para Revisão Interna.');
        params.onNeedsDeliverable(item.id);
        return;
      }
      if (item.status_id === 'inbox') {
        await postItemTransition(item.id, 'ready', 'Ativado para revisão');
      }
      if (item.status_id === 'ready' || item.status_id === 'inbox') {
        await postItemTransition(item.id, 'in_progress', 'Início automático para revisão');
      }
      const hasRunningSession = activeSessionItemId === item.id;
      if (!hasRunningSession && (item.actual_minutes || 0) === 0) {
        params.onNeedsDurationPrompt({
          itemId: item.id,
          title: item.title,
          targetStatus: 'internal_review',
          targetLabel: 'Revisão Interna',
        });
        return;
      }
      await postItemTransition(item.id, 'internal_review', 'Enviado para Revisão Interna via Focus');
      await params.onSuccess('Enviado para Revisão Interna!');
      return;
    }

    if (targetColumn === 'client_approval') {
      if (item.status_id === 'client_approval' || item.status_id === 'scheduled') return;
      if (!isManager) {
        params.onError('Apenas gestores aprovam e enviam demandas para Aprovação do Cliente.');
        return;
      }
      if (item.status_id === 'internal_review') {
        await postReviewDecision(item.id, 'approved', 'client_approval');
        await params.onSuccess('Aprovado internamente e enviado para Aprovação do Cliente!');
        return;
      }
      params.onError('Envie a demanda para Revisão Interna antes de liberar para o cliente.');
      return;
    }

    if (targetColumn === 'done') {
      if (!isManager) {
        params.onError('Apenas gestores podem concluir demandas diretamente.');
        return;
      }
      if (item.status_id === 'internal_review') {
        await postReviewDecision(item.id, 'approved', 'done');
        await params.onSuccess('Entrega aprovada e concluída em todo o Atelier!');
        return;
      }
      if (item.status_id === 'client_approval' || item.status_id === 'scheduled') {
        await postItemTransition(item.id, 'done', 'Aprovação do cliente confirmada via Focus');
        await params.onSuccess('Entrega concluída e sincronizada em todo o Atelier!');
        return;
      }
      const check = validateTransition(item.status_id, 'done', {
        hasOwner: Boolean(item.owner_id),
        hasChecklistPending: (item.checklist_total || 0) > (item.checklist_completed || 0),
        allowManagerDirectComplete: isManager,
      });
      if (!check.allowed) {
        params.onError(check.reason || 'Transição não permitida.');
        params.onNeedsDeliverable(item.id);
        return;
      }
      await postItemTransition(item.id, 'done', 'Concluído via Focus');
      await params.onSuccess('Demanda concluída e sincronizada!');
    }
  } catch (err: any) {
    if (err?.needsDeliverable) params.onNeedsDeliverable(item.id);
    params.onError(err?.message || 'Falha ao atualizar demanda.');
  }
}
