// src/components/qg/useQgWorkspace.ts
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { AccessPopupPayload } from '@/components/clientes/AccessCredentialsModal';
import { useGlobalStore } from '@/contexts/GlobalStore';
import { broadcastOpsSync } from '@/lib/ops/opsBroadcast';
import { emitQgToast } from './qgHelpers';
import { downloadBriefingPdf, downloadFormularioPdf, downloadMapaPdf } from './qgPdfActions';
import { buildAccountProjectLaunch, buildUnifiedQgAccounts, computeUnifiedQgSummary } from './qgUnifier';
import { useQgInstagramPulse } from './useQgInstagramPulse';
import type {
  QgAccountDossier,
  QgAvailableClient,
  QgPlatformBridge,
  QgProjectMatrixRow,
  QgProjectModalLaunch,
  QgRailFilter,
  QgServiceFilter,
  QgServiceType,
  QgWorkspaceView,
} from './qgTypes';

export function useQgWorkspace() {
  const { refreshGlobalData } = useGlobalStore();

  const [activeView, setActiveView] = useState<QgWorkspaceView>('mesa');
  const [railFilter, setRailFilter] = useState<QgRailFilter>('acao');
  const [serviceFilter, setServiceFilter] = useState<QgServiceFilter>('all');
  const [searchTerm, setSearchTerm] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [isMutating, setIsMutating] = useState(false);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);

  const [consultorias, setConsultorias] = useState<any[]>([]);
  const [briefings, setBriefings] = useState<any[]>([]);
  const [formularios, setFormularios] = useState<any[]>([]);
  const [pesquisas, setPesquisas] = useState<any[]>([]);
  const [mapas, setMapas] = useState<any[]>([]);
  const [availableClients, setAvailableClients] = useState<QgAvailableClient[]>([]);
  const [clientsOverview, setClientsOverview] = useState<Array<{ clientId: string; healthStatus?: string }>>([]);
  const [projectsMatrix, setProjectsMatrix] = useState<QgProjectMatrixRow[]>([]);
  const [bridge, setBridge] = useState<QgPlatformBridge>({
    team: [],
    prospectMeetings: [],
    commercialTasks: [],
    upcomingBookings: [],
    viewer: null,
  });

  const [selectedAccountKey, setSelectedAccountKey] = useState<string>('');
  const [selectedTouchpointId, setSelectedTouchpointId] = useState<string>('');
  const [projectModalLaunch, setProjectModalLaunch] = useState<QgProjectModalLaunch | null>(null);
  const [accessPopup, setAccessPopup] = useState<AccessPopupPayload | null>(null);
  const [meetingModalAccount, setMeetingModalAccount] = useState<QgAccountDossier | null | undefined>(undefined);

  const pulse = useQgInstagramPulse(activeView);

  const refreshBridge = useCallback(async () => {
    try {
      const res = await fetch('/api/qg/bridge');
      if (!res.ok) return;
      const json = await res.json();
      if (json?.data) setBridge(json.data);
    } catch {
      // Silencioso em degradação
    }
  }, []);

  const refreshPlatformClients = useCallback(async () => {
    try {
      const res = await fetch('/api/clients/overview?period=all');
      if (!res.ok) return;
      const json = await res.json();
      const d = json?.data;
      if (!d) return;
      setAvailableClients(Array.isArray(d.availableClients) ? d.availableClients : []);
      setClientsOverview(Array.isArray(d.clients) ? d.clients : []);
      setProjectsMatrix(Array.isArray(d.projectsMatrix) ? d.projectsMatrix : []);
    } catch {
      // Sem permissão CRM
    }
  }, []);

  const fetchDashboardData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [resCons, resBrief, resForms, resPesq, resMapa, resOverview, resBridge] = await Promise.all([
        fetch('/api/consultorias/list').then(r => r.json()).catch(() => ({ success: false, data: [] })),
        fetch('/api/briefings/list').then(r => r.json()).catch(() => ({ success: false, data: [] })),
        fetch('/api/forms/list').then(r => r.json()).catch(() => ({ success: false, forms: [] })),
        fetch('/api/pesquisas/list').then(r => r.json()).catch(() => ({ success: false, data: [] })),
        fetch('/api/mapa/list').then(r => r.json()).catch(() => ({ success: false, data: [] })),
        fetch('/api/clients/overview?period=all').then(r => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/qg/bridge').then(r => (r.ok ? r.json() : null)).catch(() => null),
      ]);

      if (resCons?.success && resCons.data) setConsultorias(resCons.data);
      if (resForms?.success && resForms.forms) setFormularios(resForms.forms);
      if (resBrief?.success && resBrief.data) setBriefings(resBrief.data);
      if (resPesq?.success && resPesq.data) setPesquisas(resPesq.data);
      if (resMapa?.success && resMapa.data) setMapas(resMapa.data);
      if (resOverview?.data) {
        setAvailableClients(Array.isArray(resOverview.data.availableClients) ? resOverview.data.availableClients : []);
        setClientsOverview(Array.isArray(resOverview.data.clients) ? resOverview.data.clients : []);
        setProjectsMatrix(Array.isArray(resOverview.data.projectsMatrix) ? resOverview.data.projectsMatrix : []);
      }
      if (resBridge?.data) setBridge(resBridge.data);
    } catch (e) {
      console.error('[QG Workspace Error]:', e);
      emitQgToast('Erro ao sincronizar QG da Liziane.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchDashboardData();
  }, [fetchDashboardData]);

  const accounts = useMemo(
    () =>
      buildUnifiedQgAccounts({
        consultorias,
        formularios,
        briefings,
        pesquisas,
        mapas,
        prospectMeetings: bridge.prospectMeetings,
        availableClients,
        clientsOverview,
        projectsMatrix,
        commercialTasks: bridge.commercialTasks,
      }),
    [consultorias, formularios, briefings, pesquisas, mapas, bridge.prospectMeetings, bridge.commercialTasks, availableClients, clientsOverview, projectsMatrix],
  );

  const summary = useMemo(
    () => computeUnifiedQgSummary(accounts, bridge.commercialTasks, bridge.prospectMeetings.length + bridge.upcomingBookings.length, pesquisas),
    [accounts, bridge.commercialTasks, bridge.prospectMeetings.length, bridge.upcomingBookings.length, pesquisas],
  );

  const railAccounts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return accounts.filter(acc => {
      if (railFilter === 'acao' && !acc.needsAction) return false;
      if (railFilter === 'briefings' && !acc.touchpoints.some(t => t.kind === 'briefing')) return false;
      if (railFilter === 'funil' && acc.stage !== 'funil') return false;
      if (serviceFilter === 'idv' && acc.serviceSide !== 'idv' && acc.serviceSide !== 'both') return false;
      if (serviceFilter === 'insta' && acc.serviceSide !== 'insta' && acc.serviceSide !== 'both') return false;
      if (!q) return true;
      return `${acc.nome} ${acc.empresa} ${acc.email} ${acc.nicho} ${acc.instagram}`.toLowerCase().includes(q);
    });
  }, [accounts, railFilter, serviceFilter, searchTerm]);

  const selectedAccount = useMemo(
    () => railAccounts.find(a => a.key === selectedAccountKey) || railAccounts[0] || accounts.find(a => a.key === selectedAccountKey) || accounts[0] || null,
    [railAccounts, accounts, selectedAccountKey],
  );

  useEffect(() => {
    if (!selectedAccount) return;
    if (!selectedAccount.touchpoints.some(t => t.id === selectedTouchpointId)) {
      const preferred =
        selectedAccount.touchpoints.find(t => t.kind === 'briefing') ||
        selectedAccount.touchpoints.find(t => t.isUnread) ||
        selectedAccount.touchpoints[0];
      setSelectedTouchpointId(preferred?.id || '');
    }
  }, [selectedAccount, selectedTouchpointId]);

  const selectAccount = useCallback((account: QgAccountDossier) => {
    setSelectedAccountKey(account.key);
    const preferred =
      account.touchpoints.find(t => t.kind === 'briefing') ||
      account.touchpoints.find(t => t.isUnread) ||
      account.touchpoints[0];
    setSelectedTouchpointId(preferred?.id || '');

    if (account.unreadForms.length > 0) {
      const unreadIds = new Set(account.unreadForms.map(u => `${u.table}:${u.id}`));
      setFormularios(prev => prev.map(f => (unreadIds.has(`${f.table_name}:${f.id}`) ? { ...f, lido: true } : f)));
      for (const u of account.unreadForms) {
        void fetch('/api/forms/mark-read', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: u.id, table: u.table }),
        }).catch(() => {});
      }
    }
  }, []);

  const postBridgeAction = useCallback(
    async (payload: Record<string, unknown>, successMsg: string) => {
      setIsMutating(true);
      try {
        const res = await fetch('/api/qg/bridge', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json?.error || 'Erro ao integrar ação no Atelier.');
        emitQgToast(successMsg);
        broadcastOpsSync('analytics', String(payload.kind || 'qg_action'));
        await refreshBridge();
        return true;
      } catch (err: any) {
        emitQgToast(err?.message || 'Erro ao salvar integração.');
        return false;
      } finally {
        setIsMutating(false);
      }
    },
    [refreshBridge],
  );

  const openCreateProjectForAccount = useCallback((account: QgAccountDossier, preferredService?: QgServiceType) => {
    setProjectModalLaunch(buildAccountProjectLaunch(account, preferredService));
  }, []);

  const handleProjectCreated = useCallback(
    async (credentials?: AccessPopupPayload) => {
      setProjectModalLaunch(null);
      if (credentials) setAccessPopup(credentials);
      refreshGlobalData();
      broadcastOpsSync('analytics', 'qg_project_created');
      await Promise.all([refreshPlatformClients(), refreshBridge()]);
    },
    [refreshGlobalData, refreshPlatformClients, refreshBridge],
  );

  const runPdf = useCallback(async (fn: () => Promise<void>) => {
    setIsGeneratingPDF(true);
    try {
      await fn();
    } finally {
      setIsGeneratingPDF(false);
    }
  }, []);

  return {
    activeView, setActiveView, railFilter, setRailFilter, serviceFilter, setServiceFilter, searchTerm, setSearchTerm,
    isLoading, isMutating, isGeneratingPDF, accounts, railAccounts, summary, selectedAccount,
    selectedTouchpointId, setSelectedTouchpointId, selectAccount, bridge, availableClients, pesquisas,
    projectModalLaunch, openCreateProjectForAccount, closeProjectModal: () => setProjectModalLaunch(null),
    handleProjectCreated, accessPopup, setAccessPopup,
    meetingModalAccount, openMeetingModal: (acc?: QgAccountDossier | null) => setMeetingModalAccount(acc ?? null),
    closeMeetingModal: () => setMeetingModalAccount(undefined),
    createFollowupTask: (p: Record<string, unknown>) => postBridgeAction({ kind: 'task', ...p }, 'Tarefa enviada para o Focus & Tessera!'),
    scheduleCommercialMeeting: (p: Record<string, unknown>) => postBridgeAction({ kind: 'meeting', ...p }, 'Reunião sincronizada na Agenda & Focus!'),
    fetchDashboardData,
    downloadFormularioPdf: (form: any) => void runPdf(() => downloadFormularioPdf(form)),
    downloadBriefingPdf: (brief: any) => void runPdf(() => downloadBriefingPdf(brief)),
    downloadMapaPdf: (mapa: any) => void runPdf(() => downloadMapaPdf(mapa)),
    ...pulse,
  };
}
