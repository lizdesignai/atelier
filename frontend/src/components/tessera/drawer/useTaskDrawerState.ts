// src/components/tessera/drawer/useTaskDrawerState.ts
'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { deliverablesOf, type WorkItemStatus } from '@/lib/tessera/types';
import {
  toDateInputValue,
  type DrawerDetailResponse,
  type OverviewFormState,
} from './drawerTypes';

const INITIAL_FORM: OverviewFormState = {
  title: '',
  description: '',
  acceptanceCriteria: '',
  type: 'task',
  priority: 'medium',
  ownerId: '',
  reviewerId: '',
  dueAt: '',
  internalDueAt: '',
  estimateMinutes: 60,
  remainingMinutes: '',
  clientVisible: false,
  deliverables: [],
  caption: '',
};

export function useTaskDrawerState(itemId: string | null, onUpdated?: () => void) {
  const [data, setData] = useState<DrawerDetailResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [form, setForm] = useState<OverviewFormState>(INITIAL_FORM);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [showBlockInput, setShowBlockInput] = useState(false);
  const [blockReason, setBlockReason] = useState('');
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [rejectCategory, setRejectCategory] = useState('visual');
  const [rejectComment, setRejectComment] = useState('');
  const [newChecklistTitle, setNewChecklistTitle] = useState('');
  const [newCommentBody, setNewCommentBody] = useState('');
  const [liveElapsed, setLiveElapsed] = useState(0);
  const [pendingDurationStatus, setPendingDurationStatus] = useState<WorkItemStatus | null>(null);
  const [isSubmittingDuration, setIsSubmittingDuration] = useState(false);

  const notify = (type: 'ok' | 'err', text: string) => {
    setBannerMsg({ type, text });
    setTimeout(() => setBannerMsg(null), 4500);
  };

  const setFormField = <K extends keyof OverviewFormState>(key: K, value: OverviewFormState[K]) => {
    setForm(prev => ({ ...prev, [key]: value }));
  };

  const loadDetail = useCallback(async () => {
    if (!itemId) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/tessera/work-items/${itemId}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Falha ao carregar item.');
      const d = json as DrawerDetailResponse;
      setData(d);
      setForm({
        title: d.item.title || '',
        description: d.item.description || '',
        acceptanceCriteria: d.item.acceptance_criteria || '',
        type: d.item.type,
        priority: d.item.priority,
        ownerId: d.item.owner_id || '',
        reviewerId: d.item.reviewer_id || '',
        dueAt: toDateInputValue(d.item.due_at),
        internalDueAt: toDateInputValue(d.item.internal_due_at),
        estimateMinutes: d.item.estimate_minutes || 60,
        remainingMinutes:
          d.item.remaining_estimate_minutes !== null && d.item.remaining_estimate_minutes !== undefined
            ? String(d.item.remaining_estimate_minutes)
            : '',
        clientVisible: Boolean(d.item.client_visible),
        deliverables: deliverablesOf(d.item),
        caption: typeof (d.item.metadata as any)?.caption === 'string' ? (d.item.metadata as any).caption : '',
      });
      setLiveElapsed(d.sessions.open?.elapsed_seconds || 0);
    } catch (err: any) {
      setError(err.message || 'Erro de comunicação.');
    } finally {
      setIsLoading(false);
    }
  }, [itemId]);

  useEffect(() => {
    if (itemId) {
      loadDetail();
      setShowBlockInput(false);
      setShowRejectForm(false);
    } else {
      setData(null);
    }
  }, [itemId, loadDetail]);

  useEffect(() => {
    if (!data?.sessions.open) return;
    const interval = setInterval(() => setLiveElapsed(prev => prev + 1), 1000);
    return () => clearInterval(interval);
  }, [data?.sessions.open]);

  const handleSaveFields = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    setIsSaving(true);
    try {
      const patch: Record<string, any> = {
        version: data.item.version,
        description: form.description.trim() || null,
        remaining_estimate_minutes: form.remainingMinutes === '' ? null : Number(form.remainingMinutes),
        metadata: {
          ...(data.item.metadata || {}),
          deliverables: form.deliverables,
          caption: form.caption.trim() || null,
        },
      };
      if (data.permissions.canEditAll) {
        patch.title = form.title.trim();
        patch.type = form.type;
        patch.priority = form.priority;
        patch.owner_id = form.ownerId || null;
        patch.reviewer_id = form.reviewerId || null;
        patch.due_at = form.dueAt ? new Date(`${form.dueAt}T18:00:00.000Z`).toISOString() : null;
        patch.internal_due_at = form.internalDueAt ? new Date(`${form.internalDueAt}T18:00:00.000Z`).toISOString() : null;
        patch.estimate_minutes = Number(form.estimateMinutes);
        patch.acceptance_criteria = form.acceptanceCriteria.trim() || null;
        patch.client_visible = form.clientVisible;
      }
      const res = await fetch(`/api/tessera/work-items/${data.item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Erro ao salvar alterações.');
      notify('ok', 'Alterações salvas com sucesso.');
      await loadDetail();
      onUpdated?.();
    } catch (err: any) {
      notify('err', err.message || 'Erro ao salvar.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDirectFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (!data || files.length === 0) return;
    setIsUploadingFile(true);
    try {
      const uploadedEntries: Array<{ label: string; url: string }> = [];
      for (const file of files.slice(0, 6)) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
        const fd = new FormData();
        fd.append('bucket', 'deliverables');
        fd.append('path', `${data.item.id}/${Date.now()}-${safeName}`);
        fd.append('file', file);
        fd.append('contentType', file.type || 'application/octet-stream');
        const upRes = await fetch('/api/storage/upload', { method: 'POST', body: fd });
        const upJson = await upRes.json();
        if (!upRes.ok || !upJson?.data?.publicUrl) throw new Error(upJson?.error?.message || `Falha ao enviar ${file.name}`);
        uploadedEntries.push({ label: file.name, url: upJson.data.publicUrl });
      }
      const nextDeliverables = [...form.deliverables, ...uploadedEntries];
      setFormField('deliverables', nextDeliverables);
      const saveRes = await fetch(`/api/tessera/work-items/${data.item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          version: data.item.version,
          metadata: { ...(data.item.metadata || {}), deliverables: nextDeliverables, caption: form.caption.trim() || null },
        }),
      });
      if (saveRes.ok) {
        notify('ok', `${uploadedEntries.length} arquivo(s) anexado(s) e sincronizado(s) com o portal!`);
        await loadDetail();
        onUpdated?.();
      } else {
        notify('ok', 'Arquivo enviado! Clique em Salvar Alterações para confirmar.');
      }
    } catch (err: any) {
      notify('err', err.message || 'Erro no upload do arquivo.');
    } finally {
      setIsUploadingFile(false);
    }
  };

  const executeTransition = async (toStatus: WorkItemStatus, actualMinutes: number | null = null) => {
    if (!data) return;
    setIsSubmittingDuration(true);
    try {
      const res = await fetch(`/api/tessera/work-items/${data.item.id}/transition`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to_status: toStatus, ...(actualMinutes ? { actual_minutes: actualMinutes } : {}) }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Transição não permitida.');
      setPendingDurationStatus(null);
      notify('ok', 'Status atualizado.');
      await loadDetail();
      onUpdated?.();
    } catch (err: any) {
      notify('err', err.message);
    } finally {
      setIsSubmittingDuration(false);
    }
  };

  const handleTransition = async (toStatus: WorkItemStatus) => {
    if (!data) return;
    if ((toStatus === 'done' || toStatus === 'internal_review') && !data.sessions.open && (data.item.actual_minutes || 0) === 0) {
      setPendingDurationStatus(toStatus);
      return;
    }
    await executeTransition(toStatus, null);
  };

  const runAction = async (url: string, init: RequestInit, okMessage: string, after?: () => void) => {
    try {
      const res = await fetch(url, init);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Falha na operação.');
      after?.();
      if (okMessage) notify('ok', okMessage);
      await loadDetail();
      onUpdated?.();
    } catch (err: any) {
      notify('err', err.message);
    }
  };

  const handleToggleBlock = (blocked: boolean) =>
    data &&
    runAction(
      `/api/tessera/work-items/${data.item.id}/block`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ blocked, reason: blocked ? blockReason : null }) },
      blocked ? 'Item marcado como bloqueado.' : 'Bloqueio removido.',
      () => {
        setShowBlockInput(false);
        setBlockReason('');
      },
    );

  const handleSessionToggle = (action: 'start' | 'stop') =>
    data &&
    runAction(
      '/api/tessera/focus/session',
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, work_item_id: data.item.id }) },
      action === 'start' ? 'Cronômetro iniciado no servidor.' : 'Sessão encerrada e tempo contabilizado.',
    );

  const handleReviewDecision = async (decision: 'approved' | 'request_changes') => {
    if (!data) return;
    try {
      const res = await fetch(`/api/tessera/reviews/${data.item.id}/decide`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          decision,
          reason_category: decision === 'request_changes' ? rejectCategory : undefined,
          comment: decision === 'request_changes' ? rejectComment : 'Aprovado em revisão de QA',
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        const extra = Array.isArray(json.details) ? ` (${json.details.join(' ')})` : '';
        throw new Error((json.error || 'Erro ao registrar decisão.') + extra);
      }
      setShowRejectForm(false);
      setRejectComment('');
      if (json.exceeded_revision_limit) {
        notify('err', `Ajustes solicitados (Rodada ${json.revision_round}/${json.max_revision_rounds} — limite de revisões excedido!).`);
      } else {
        notify('ok', decision === 'approved' ? 'Item aprovado no QA!' : 'Pedido de ajustes enviado ao responsável.');
      }
      await loadDetail();
      onUpdated?.();
    } catch (err: any) {
      notify('err', err.message);
    }
  };

  const handleAddChecklist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data || !newChecklistTitle.trim()) return;
    await runAction(
      `/api/tessera/work-items/${data.item.id}/checklist`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: newChecklistTitle.trim() }) },
      '',
      () => setNewChecklistTitle(''),
    );
  };

  const handleToggleChecklist = (checklistId: string, isCompleted: boolean) =>
    data &&
    runAction(`/api/tessera/work-items/${data.item.id}/checklist`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ checklist_id: checklistId, is_completed: isCompleted }),
    }, '');

  const handleDeleteChecklist = (checklistId: string) =>
    data &&
    runAction(`/api/tessera/work-items/${data.item.id}/checklist?checklist_id=${checklistId}`, { method: 'DELETE' }, '');

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data || !newCommentBody.trim()) return;
    await runAction(
      `/api/tessera/work-items/${data.item.id}/comments`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body: newCommentBody.trim() }) },
      '',
      () => setNewCommentBody(''),
    );
  };

  return {
    data, isLoading, error, bannerMsg, setBannerMsg, form, setFormField,
    isUploadingFile, isSaving, showBlockInput, setShowBlockInput, blockReason, setBlockReason,
    showRejectForm, setShowRejectForm, rejectCategory, setRejectCategory, rejectComment, setRejectComment,
    newChecklistTitle, setNewChecklistTitle, newCommentBody, setNewCommentBody, liveElapsed,
    pendingDurationStatus, setPendingDurationStatus, isSubmittingDuration,
    handleSaveFields, handleDirectFileUpload, executeTransition, handleTransition,
    handleToggleBlock, handleSessionToggle, handleReviewDecision,
    handleAddChecklist, handleToggleChecklist, handleDeleteChecklist, handleAddComment,
  };
}
