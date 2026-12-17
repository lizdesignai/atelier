// src/components/analytics/useAnalyticsHub.ts
'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { broadcastOpsSync, useOpsRealtimeSync } from '@/lib/ops/opsBroadcast';
import { buildFinalizedWallet, buildUnifiedWallet, isIdvProject } from './analyticsGrouping';
import {
  buildWorkItemCreatePayload,
  completeAnalyticsWorkItem,
  finalizeAgencyRequest,
  finalizeProjectRequest,
  reactivateAgencyRequest,
  reactivateProjectRequest,
} from './projectLifecycleActions';
import type {
  AnalyticsLiveDigest,
  AnalyticsOperationalPayload,
  ComposerSubmission,
  LiveSessionItem,
  WalletEntity,
} from './analyticsTypes';

export function useAnalyticsHub() {
  const [payload, setPayload] = useState<AnalyticsOperationalPayload | null>(null);
  const [liveSessions, setLiveSessions] = useState<LiveSessionItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isMutating, setIsMutating] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [selectedEntityId, setSelectedEntityId] = useState<string>('');
  const [selectedEntityKind, setSelectedEntityKind] = useState<'project' | 'agency'>('project');
  const [selectedSubclientId, setSelectedSubclientId] = useState<string>('');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [walletMode, setWalletMode] = useState<'active' | 'finalized'>('active');

  const [isBulkMode, setIsBulkMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const digestRef = useRef<AnalyticsLiveDigest | null>(null);

  const notify = useCallback((type: 'ok' | 'err', text: string) => {
    setBanner({ type, text });
    window.setTimeout(() => {
      setBanner(curr => (curr?.text === text ? null : curr));
    }, 5000);
  }, []);

  const loadOperational = useCallback(
    async (silent = false) => {
      if (!silent) setIsLoading(true);
      try {
        const res = await fetch('/api/analytics/operational');
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Falha ao carregar Analytics.');
        const data = json.data as AnalyticsOperationalPayload;
        setPayload(data);
        setLiveSessions(data.activeSessions || []);
      } catch (err: any) {
        if (!silent) notify('err', err.message || 'Erro ao carregar dados operacionais.');
      } finally {
        if (!silent) setIsLoading(false);
      }
    },
    [notify],
  );

  useEffect(() => {
    loadOperational(false);
  }, [loadOperational]);

  const syncLiveOnly = useCallback(async () => {
    try {
      const res = await fetch('/api/analytics/live');
      if (!res.ok) return;
      const json = await res.json();
      setLiveSessions(json.activeSessions || []);
      const next: AnalyticsLiveDigest | undefined = json.digest;
      const prev = digestRef.current;
      digestRef.current = next || null;
      if (
        prev &&
        next &&
        (prev.lastUpdatedAt !== next.lastUpdatedAt ||
          prev.openCount !== next.openCount ||
          prev.inProgressCount !== next.inProgressCount ||
          prev.reviewCount !== next.reviewCount ||
          prev.doneCount !== next.doneCount)
      ) {
        await loadOperational(true);
      }
    } catch (err) {
      console.warn('[useAnalyticsHub] Falha no sync leve:', err);
    }
  }, [loadOperational]);

  useOpsRealtimeSync(
    useCallback(
      reason => {
        if (reason === 'broadcast') loadOperational(true);
        else syncLiveOnly();
      },
      [loadOperational, syncLiveOnly],
    ),
    { intervalMs: 30_000 },
  );

  // Tick local de 1s para cronômetros ativos na barra Ao Vivo
  useEffect(() => {
    if (!liveSessions.length) return;
    const t = window.setInterval(() => {
      setLiveSessions(prev => prev.map(s => ({ ...s, elapsed_seconds: (s.elapsed_seconds || 0) + 1 })));
    }, 1000);
    return () => window.clearInterval(t);
  }, [liveSessions.length]);

  const wallet: WalletEntity[] = useMemo(() => {
    if (!payload) return [];
    return buildUnifiedWallet(payload.projects, payload.agencies, payload.workItems);
  }, [payload]);

  const finalizedWallet: WalletEntity[] = useMemo(() => {
    if (!payload) return [];
    return buildFinalizedWallet(payload.finalizedProjects || [], payload.finalizedAgencies || []);
  }, [payload]);

  const activeWallet = walletMode === 'finalized' ? finalizedWallet : wallet;

  useEffect(() => {
    if (!activeWallet.length) return;
    const exists = activeWallet.some(w => w.id === selectedEntityId && w.kind === selectedEntityKind);
    if (!exists) {
      setSelectedEntityId(activeWallet[0].id);
      setSelectedEntityKind(activeWallet[0].kind);
      setSelectedSubclientId('');
    }
  }, [activeWallet, selectedEntityId, selectedEntityKind]);

  const selectedEntity = useMemo(
    () => activeWallet.find(w => w.id === selectedEntityId && w.kind === selectedEntityKind) || null,
    [activeWallet, selectedEntityId, selectedEntityKind],
  );

  const selectEntity = useCallback((id: string, kind: 'project' | 'agency') => {
    setSelectedEntityId(id);
    setSelectedEntityKind(kind);
    setSelectedSubclientId('');
  }, []);

  const toggleSelectId = useCallback((id: string) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  }, []);

  const completeWorkItem = useCallback(
    async (itemId: string) => {
      try {
        const item = payload?.workItems.find(w => w.id === itemId);
        const result = await completeAnalyticsWorkItem(itemId, item);
        if ('error' in result) {
          notify('err', result.error);
          if (result.openDrawer) setSelectedItemId(itemId);
          return;
        }
        notify('ok', result.message);
        broadcastOpsSync('analytics', 'item_complete');
        await loadOperational(true);
      } catch (err: any) {
        notify('err', err?.message || 'Não foi possível concluir a demanda.');
      }
    },
    [loadOperational, notify, payload?.workItems],
  );

  const createWorkItem = useCallback(
    async (sub: ComposerSubmission) => {
      setIsMutating(true);
      try {
        const res = await fetch('/api/tessera/work-items', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(buildWorkItemCreatePayload(sub)),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Erro ao criar demanda.');
        notify('ok', 'Demanda despachada no Tessera!');
        broadcastOpsSync('analytics', 'item_created');
        await loadOperational(true);
        return true;
      } catch (err: any) {
        notify('err', err.message);
        return false;
      } finally {
        setIsMutating(false);
      }
    },
    [loadOperational, notify],
  );

  const runBulkAction = useCallback(
    async (action: 'update' | 'complete' | 'archive', opts?: { owner_id?: string; due_at?: string }) => {
      if (!selectedIds.length) return;
      setIsMutating(true);
      try {
        const res = await fetch('/api/analytics/bulk', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action,
            ids: selectedIds,
            owner_id: opts?.owner_id || undefined,
            due_at: opts?.due_at ? new Date(`${opts.due_at}T18:00:00Z`).toISOString() : undefined,
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Erro na ação em lote.');
        notify('ok', `${json.count ?? selectedIds.length} demanda(s) atualizada(s) em lote.`);
        setSelectedIds([]);
        setIsBulkMode(false);
        broadcastOpsSync('analytics', `bulk:${action}`);
        await loadOperational(true);
      } catch (err: any) {
        notify('err', err.message);
      } finally {
        setIsMutating(false);
      }
    },
    [loadOperational, notify, selectedIds],
  );

  const runAutoDeploy = useCallback(
    async (entity: WalletEntity) => {
      if (entity.kind !== 'project' || !entity.project) return;
      setIsMutating(true);
      try {
        const isIdv = isIdvProject(entity.project);
        const url = isIdv
          ? `/api/projects/${entity.project.id}/generate-idv-tasks`
          : `/api/presenca/sync?projectId=${encodeURIComponent(entity.project.id)}`;
        const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Falha ao gerar entregas automáticas.');
        notify('ok', isIdv ? 'Trilha IDV sincronizada com o Tessera!' : 'Ciclo Gestão de Marca sincronizado com o Tessera!');
        broadcastOpsSync('analytics', 'auto_deploy');
        await loadOperational(true);
      } catch (err: any) {
        notify('err', err.message);
      } finally {
        setIsMutating(false);
      }
    },
    [loadOperational, notify],
  );

  const runMetaMutation = useCallback(
    async (body: Record<string, unknown>, successMsg?: string) => {
      setIsMutating(true);
      try {
        const res = await fetch('/api/analytics/meta', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Erro ao atualizar configuração.');
        if (successMsg) notify('ok', successMsg);
        broadcastOpsSync('analytics', `meta:${String(body.action || '')}`);
        await loadOperational(true);
        return json;
      } catch (err: any) {
        notify('err', err.message);
        return null;
      } finally {
        setIsMutating(false);
      }
    },
    [loadOperational, notify],
  );

  const finalizeProject = useCallback(
    async (entity: WalletEntity) => {
      setIsMutating(true);
      try {
        if (entity.kind === 'agency') {
          await finalizeAgencyRequest(entity.id);
          notify('ok', `Projeto com agência "${entity.name}" finalizado. A agência permanece salva na base.`);
          broadcastOpsSync('analytics', 'agency_closed');
        } else {
          await finalizeProjectRequest(entity.id);
          notify('ok', `Projeto "${entity.name}" finalizado. O cliente permanece salvo na base.`);
          broadcastOpsSync('analytics', 'project_closed');
        }
        await loadOperational(true);
        return true;
      } catch (err: any) {
        notify('err', err.message || 'Não foi possível finalizar o projeto.');
        return false;
      } finally {
        setIsMutating(false);
      }
    },
    [loadOperational, notify],
  );

  const reactivateProject = useCallback(
    async (entity: WalletEntity) => {
      setIsMutating(true);
      try {
        if (entity.kind === 'agency') {
          await reactivateAgencyRequest(entity.id);
          notify('ok', `Projeto com agência "${entity.name}" reativado na carteira do Atelier.`);
          broadcastOpsSync('analytics', 'agency_reactivated');
        } else {
          await reactivateProjectRequest(entity.id);
          notify('ok', `Projeto "${entity.name}" reativado na carteira do Atelier.`);
          broadcastOpsSync('analytics', 'project_reactivated');
        }
        setWalletMode('active');
        await loadOperational(true);
        return true;
      } catch (err: any) {
        notify('err', err.message || 'Não foi possível reativar o projeto.');
        return false;
      } finally {
        setIsMutating(false);
      }
    },
    [loadOperational, notify],
  );

  return {
    payload, liveSessions, wallet, finalizedWallet, activeWallet,
    walletMode, setWalletMode, selectedEntity, selectedEntityId,
    selectedEntityKind, selectedSubclientId, setSelectedSubclientId,
    selectEntity, selectedItemId, setSelectedItemId, isLoading,
    isMutating, banner, notify, isBulkMode, setIsBulkMode,
    selectedIds, setSelectedIds, toggleSelectId, loadOperational,
    completeWorkItem, createWorkItem, runBulkAction, runAutoDeploy,
    runMetaMutation, finalizeProject, reactivateProject,
  };
}
