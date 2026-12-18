'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import type {
  ComputedLaunchKpis,
  LaunchArchitectureKey,
  LaunchBlueprintRecord,
  LaunchBusinessModel,
  LaunchDocumentRecord,
  LaunchKpiSnapshot,
  LaunchMacrophaseCode,
  ReadinessEvaluationResult,
  ReadinessScoresMap,
} from '@/lib/launch/launchTypes';

export interface LaunchPortfolioItem {
  projectId: string;
  clientId: string | null;
  clientName: string;
  clientAvatar: string | null;
  serviceType: string;
  packageLabel: string;
  status: string;
  financialValue: number;
  blueprint: LaunchBlueprintRecord;
  totalItems: number;
  doneItems: number;
  approvedDocs: number;
}

export interface LaunchDossierPayload {
  project: {
    id: string;
    client_id: string | null;
    service_type: string;
    type: string;
    status: string;
    financial_value: number;
    client_name: string | null;
    client_empresa: string | null;
    client_avatar: string | null;
  };
  blueprint: LaunchBlueprintRecord;
  evaluation: ReadinessEvaluationResult;
  complianceSummary: {
    total: number;
    approved: number;
    pendingItems: Array<{ key: string; title: string }>;
    canOpenConversion: boolean;
  };
  documents: LaunchDocumentRecord[];
  workItems: any[];
  kpiSnapshots: Array<LaunchKpiSnapshot & { computed: ComputedLaunchKpis }>;
  team: Array<{ id: string; nome: string; avatar_url: string | null; role: string; cargo: string | null }>;
  viewer: { id: string; role: string; isManager: boolean };
}

export const showLaunchToast = (msg: string) => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('showToast', { detail: msg }));
  }
};

function broadcastOpsSync() {
  try {
    const ch = new BroadcastChannel('atelier-ops-sync');
    ch.postMessage({ type: 'launch_updated', at: Date.now() });
    ch.close();
  } catch {
    // noop
  }
}

export function useLaunchWorkspace() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [portfolio, setPortfolio] = useState<LaunchPortfolioItem[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string>('');
  const [dossier, setDossier] = useState<LaunchDossierPayload | null>(null);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [isLoadingDossier, setIsLoadingDossier] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [complianceOverridePrompt, setComplianceOverridePrompt] = useState<{
    macrophaseCode: LaunchMacrophaseCode;
    pendingItems: Array<{ key: string; title: string }>;
  } | null>(null);

  const loadPortfolio = useCallback(async () => {
    setIsLoadingList(true);
    try {
      const res = await fetch('/api/launches', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Falha ao listar lançamentos.');
      const list: LaunchPortfolioItem[] = json.launches || [];
      setPortfolio(list);
      const paramId = searchParams?.get('project_id') || searchParams?.get('projectId') || '';
      const valid = list.find((l) => l.projectId === paramId)?.projectId || list[0]?.projectId || '';
      setActiveProjectId((prev) => (prev && list.some((l) => l.projectId === prev) ? prev : valid));
    } catch (err: any) {
      showLaunchToast(err?.message || 'Erro ao carregar carteira de lançamentos.');
    } finally {
      setIsLoadingList(false);
    }
  }, [searchParams]);

  const loadDossier = useCallback(async (projectId: string) => {
    if (!projectId) {
      setDossier(null);
      return;
    }
    setIsLoadingDossier(true);
    try {
      const res = await fetch(`/api/launches/${projectId}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Falha ao carregar dossiê.');
      setDossier(json);
    } catch (err: any) {
      showLaunchToast(err?.message || 'Erro ao carregar lançamento.');
    } finally {
      setIsLoadingDossier(false);
    }
  }, []);

  useEffect(() => {
    loadPortfolio();
  }, [loadPortfolio]);

  useEffect(() => {
    if (activeProjectId) loadDossier(activeProjectId);
  }, [activeProjectId, loadDossier]);

  const selectProject = (projectId: string) => {
    setActiveProjectId(projectId);
    router.replace(`/admin/lancamentos?project_id=${projectId}`);
  };

  const patchBlueprint = async (payload: Record<string, any>, successMsg?: string) => {
    if (!activeProjectId) return null;
    setIsSaving(true);
    try {
      const res = await fetch(`/api/launches/${activeProjectId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 409 && json?.requiresComplianceOverride) {
        setComplianceOverridePrompt({
          macrophaseCode: payload?.gateAction?.macrophaseCode || '08',
          pendingItems: json.pendingItems || [],
        });
        return null;
      }
      if (!res.ok) throw new Error(json?.error || 'Falha ao salvar alteração.');
      setDossier(json);
      setComplianceOverridePrompt(null);
      broadcastOpsSync();
      if (successMsg) showLaunchToast(successMsg);
      return json as LaunchDossierPayload;
    } catch (err: any) {
      showLaunchToast(err?.message || 'Erro ao salvar.');
      return null;
    } finally {
      setIsSaving(false);
    }
  };

  const saveReadinessAndArchitecture = async (params: {
    readiness_scores: ReadinessScoresMap;
    business_model: LaunchBusinessModel;
    primary_architecture: LaunchArchitectureKey | null;
    complementary_architectures: LaunchArchitectureKey[];
  }) => patchBlueprint(params, 'Diagnóstico e seleção estratégica salvos.');

  const injectArchitectureAnnexes = async (
    primary_architecture: LaunchArchitectureKey,
    complementary_architectures: LaunchArchitectureKey[],
  ) => {
    if (!activeProjectId) return;
    setIsSaving(true);
    try {
      const res = await fetch(`/api/launches/${activeProjectId}/inject-architecture`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ primary_architecture, complementary_architectures }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || 'Falha ao injetar anexos.');
      setDossier(json);
      broadcastOpsSync();
      const n = Number(json?.injectResult?.injected || 0);
      showLaunchToast(n > 0 ? `${n} anexo(s) da arquitetura injetado(s) no Tessera.` : 'Anexos da arquitetura já sincronizados.');
    } catch (err: any) {
      showLaunchToast(err?.message || 'Erro ao injetar anexos.');
    } finally {
      setIsSaving(false);
    }
  };

  const updateDocument = async (
    docCode: string,
    payload: { status?: 'pending' | 'in_review' | 'approved'; external_url?: string; notes?: string },
  ) => {
    if (!activeProjectId) return;
    setIsSaving(true);
    try {
      const res = await fetch(`/api/launches/${activeProjectId}/documents/${docCode}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || 'Erro ao atualizar documento.');
      await loadDossier(activeProjectId);
      showLaunchToast(`Documento ${docCode} atualizado.`);
    } catch (err: any) {
      showLaunchToast(err?.message || 'Falha ao salvar documento.');
    } finally {
      setIsSaving(false);
    }
  };

  const createKpiSnapshot = async (payload: Record<string, any>) => {
    if (!activeProjectId) return false;
    setIsSaving(true);
    try {
      const res = await fetch(`/api/launches/${activeProjectId}/kpis`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || 'Erro ao salvar KPIs.');
      await loadDossier(activeProjectId);
      showLaunchToast('Ciclo de indicadores registrado.');
      return true;
    } catch (err: any) {
      showLaunchToast(err?.message || 'Erro ao registrar KPIs.');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const deleteKpiSnapshot = async (snapshotId: string) => {
    if (!activeProjectId) return;
    setIsSaving(true);
    try {
      const res = await fetch(`/api/launches/${activeProjectId}/kpis?snapshotId=${snapshotId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Erro ao remover registro.');
      await loadDossier(activeProjectId);
      showLaunchToast('Registro de KPI removido.');
    } catch (err: any) {
      showLaunchToast(err?.message || 'Erro ao remover.');
    } finally {
      setIsSaving(false);
    }
  };

  return {
    portfolio,
    activeProjectId,
    dossier,
    isLoadingList,
    isLoadingDossier,
    isSaving,
    complianceOverridePrompt,
    setComplianceOverridePrompt,
    selectProject,
    refreshDossier: () => activeProjectId && loadDossier(activeProjectId),
    patchBlueprint,
    saveReadinessAndArchitecture,
    injectArchitectureAnnexes,
    updateDocument,
    createKpiSnapshot,
    deleteKpiSnapshot,
  };
}
