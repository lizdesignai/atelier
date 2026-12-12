// src/components/focus/useUnifiedFocus.ts
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { broadcastOpsSync, useOpsRealtimeSync } from '@/lib/ops/opsBroadcast';
import type { TesseraWorkItem, WorkItemStatus } from '@/lib/tessera/types';
import type { FocusAssignedClient } from '@/lib/tessera/workTypes';
import {
  type DurationPromptState,
  executeColumnMove,
  postFocusSession,
  postItemTransition,
} from './focusActions';
import {
  buildFocusColumns,
  buildMonthCalendarGrid,
  type FocusColumnId,
  type UnifiedFocusPayload,
} from './focusTypes';

export function useUnifiedFocus() {
  const [board, setBoard] = useState<UnifiedFocusPayload | null>(null);
  const [ownerFilter, setOwnerFilter] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [liveSeconds, setLiveSeconds] = useState(0);

  const [selectedClient, setSelectedClient] = useState<FocusAssignedClient | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [monthOffset, setMonthOffset] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [todayOnly, setTodayOnly] = useState(false);

  const [forceModalItem, setForceModalItem] = useState<{ id: string; title: string } | null>(null);
  const [forceReason, setForceReason] = useState('');
  const [isForcing, setIsForcing] = useState(false);

  const [durationPrompt, setDurationPrompt] = useState<DurationPromptState | null>(null);
  const [isSubmittingDuration, setIsSubmittingDuration] = useState(false);
  const [isBulkApproving, setIsBulkApproving] = useState(false);

  const notify = useCallback((type: 'ok' | 'err', text: string) => {
    setBanner({ type, text });
    window.setTimeout(() => {
      setBanner(curr => (curr?.text === text ? null : curr));
    }, 5000);
  }, []);

  const loadFocus = useCallback(
    async (silent = false) => {
      if (!silent) setIsLoading(true);
      try {
        const qs = ownerFilter ? `?owner_id=${encodeURIComponent(ownerFilter)}` : '';
        const res = await fetch(`/api/tessera/focus${qs}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Falha ao carregar Meu Focus.');
        setBoard(data as UnifiedFocusPayload);
        setLiveSeconds(data.active_session?.elapsed_seconds || 0);

        if (!silent && typeof window !== 'undefined') {
          const taskParam = new URLSearchParams(window.location.search).get('task');
          if (taskParam) setSelectedItemId(taskParam);
        }
      } catch (err: any) {
        if (!silent) notify('err', err.message || 'Erro de comunicação ao carregar Focus.');
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [ownerFilter, notify],
  );

  useEffect(() => {
    loadFocus(false);
  }, [loadFocus]);

  useOpsRealtimeSync(
    useCallback(() => {
      loadFocus(true);
    }, [loadFocus]),
    { intervalMs: 30_000 },
  );

  useEffect(() => {
    if (!board?.active_session) return;
    const t = window.setInterval(() => setLiveSeconds(s => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [board?.active_session]);

  const isViewingSelf = !board || board.target_owner_id === board.viewer.id;
  const isManager = Boolean(board?.viewer?.isManager);

  const columns = useMemo(
    () =>
      buildFocusColumns(board, {
        selectedClient,
        selectedDate,
        searchQuery,
        todayOnly,
      }),
    [board, selectedClient, selectedDate, searchQuery, todayOnly],
  );

  const monthModel = useMemo(
    () => buildMonthCalendarGrid(board, monthOffset),
    [board, monthOffset],
  );

  const handleSession = useCallback(
    async (action: 'start' | 'stop', itemId?: string) => {
      try {
        await postFocusSession(action, itemId);
        notify(
          'ok',
          action === 'start'
            ? 'Sessão de foco iniciada no servidor.'
            : 'Sessão encerrada e minutos salvos.',
        );
        await loadFocus(true);
      } catch (err: any) {
        notify('err', err.message || 'Falha ao controlar sessão.');
      }
    },
    [loadFocus, notify],
  );

  const submitTransition = useCallback(
    async (itemId: string, toStatus: WorkItemStatus, reason: string, actualMinutes: number | null = null) => {
      setIsSubmittingDuration(true);
      try {
        await postItemTransition(itemId, toStatus, reason, actualMinutes);
        setDurationPrompt(null);
        notify('ok', toStatus === 'internal_review' ? 'Enviado para Revisão QA!' : 'Status atualizado.');
        await loadFocus(true);
      } catch (err: any) {
        if (err?.needsDeliverable) setSelectedItemId(itemId);
        notify('err', err.message || 'Falha ao atualizar status.');
      } finally {
        setIsSubmittingDuration(false);
      }
    },
    [loadFocus, notify],
  );

  const moveItemToColumn = useCallback(
    async (item: TesseraWorkItem, targetColumn: FocusColumnId) => {
      await executeColumnMove({
        item,
        targetColumn,
        activeSessionItemId: board?.active_session?.work_item_id || null,
        isManager,
        onNeedsDeliverable: id => setSelectedItemId(id),
        onNeedsDurationPrompt: prompt => setDurationPrompt(prompt),
        onSuccess: async msg => {
          notify('ok', msg);
          await loadFocus(true);
        },
        onError: msg => notify('err', msg),
      });
    },
    [board?.active_session?.work_item_id, isManager, loadFocus, notify],
  );

  const handleConfirmForceToday = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!forceModalItem) return;
      setIsForcing(true);
      try {
        const res = await fetch('/api/tessera/focus/force-today', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ work_item_id: forceModalItem.id, reason: forceReason }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Falha ao fixar item para hoje.');
        notify('ok', 'Item destacado para Hoje!');
        setForceModalItem(null);
        setForceReason('');
        broadcastOpsSync('focus', 'force_today');
        await loadFocus(true);
      } catch (err: any) {
        notify('err', err.message);
      } finally {
        setIsForcing(false);
      }
    },
    [forceModalItem, forceReason, loadFocus, notify],
  );

  const handleClearForce = useCallback(
    async (itemId: string) => {
      try {
        const res = await fetch('/api/tessera/focus/force-today', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ work_item_id: itemId, clear: true }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Erro ao remover destaque.');
        notify('ok', 'Destaque de urgência removido.');
        broadcastOpsSync('focus', 'clear_force');
        await loadFocus(true);
      } catch (err: any) {
        notify('err', err.message);
      }
    },
    [loadFocus, notify],
  );

  const handleBulkApproveReview = useCallback(async () => {
    const ids = columns.internal_review.map(c => c.item.id);
    if (!ids.length) return;
    setIsBulkApproving(true);
    try {
      const res = await fetch('/api/tessera/reviews/bulk-approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falha na aprovação em lote.');
      notify('ok', `${data.approved?.length || ids.length} entrega(s) aprovada(s) em lote!`);
      broadcastOpsSync('focus', 'bulk_approve');
      await loadFocus(true);
    } catch (err: any) {
      notify('err', err.message || 'Erro ao aprovar em lote.');
    } finally {
      setIsBulkApproving(false);
    }
  }, [columns.internal_review, loadFocus, notify]);

  return {
    board,
    isLoading,
    banner,
    isViewingSelf,
    isManager,
    ownerFilter,
    setOwnerFilter,
    selectedItemId,
    setSelectedItemId,
    liveSeconds,
    selectedClient,
    setSelectedClient,
    selectedDate,
    setSelectedDate,
    monthOffset,
    setMonthOffset,
    monthModel,
    searchQuery,
    setSearchQuery,
    todayOnly,
    setTodayOnly,
    columns,
    forceModalItem,
    setForceModalItem,
    forceReason,
    setForceReason,
    isForcing,
    durationPrompt,
    setDurationPrompt,
    isSubmittingDuration,
    isBulkApproving,
    loadFocus,
    handleSession,
    moveItemToColumn,
    submitTransition,
    handleConfirmForceToday,
    handleClearForce,
    handleBulkApproveReview,
  };
}
