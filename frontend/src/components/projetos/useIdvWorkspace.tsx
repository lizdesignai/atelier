'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { updateProjectAction } from '@/app/actions/projects';
import { useGlobalStore } from '@/contexts/GlobalStore';
import { NotificationEngine } from '@/lib/NotificationEngine';
import { supabase } from '@/lib/supabase';
import type { TesseraWorkItem } from '@/lib/tessera/types';
import {
  exportBriefingPdf,
  exportCuradoriaPdf,
  requestBriefingInsight,
  requestCuradoriaInsight,
  showIdvToast,
  syncBriefingCompetitors,
  uploadCuradoriaDirection,
  uploadSignedContract,
} from './idvWorkspaceActions';

export { showIdvToast };

function extractDateInputValue(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'string') return val.slice(0, 10);
  if (val instanceof Date && !Number.isNaN(val.getTime())) return val.toISOString().slice(0, 10);
  return '';
}

function isUtcDateReached(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const targetMs = Date.parse(`${dateStr}T00:00:00Z`);
  const now = new Date();
  const todayUtcMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return targetMs <= todayUtcMs;
}

export function useIdvWorkspace() {
  const searchParams = useSearchParams();
  const urlProjectId = searchParams?.get('projectId');
  const { setActiveProjectId: setGlobalActiveProjectId, refreshGlobalData } = useGlobalStore();

  const [projects, setProjects] = useState<any[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);
  const [isLoadingWorkspace, setIsLoadingWorkspace] = useState(false);

  const [workItems, setWorkItems] = useState<TesseraWorkItem[]>([]);
  const [clientBriefing, setClientBriefing] = useState<any>(null);
  const [competitorsData, setCompetitorsData] = useState<any[] | null>(null);
  const [clientMoodboard, setClientMoodboard] = useState<string[]>([]);
  const [adminRefs, setAdminRefs] = useState<any[]>([]);

  const [deadlineDate, setDeadlineDate] = useState('');
  const [contractUrl, setContractUrl] = useState('');
  const [briefingAiInsight, setBriefingAiInsight] = useState<string | null>(null);
  const [curadoriaAiInsight, setCuradoriaAiInsight] = useState<string | null>(null);
  const [isForceUnlocked, setIsForceUnlocked] = useState(false);

  const [isTogglingStatus, setIsTogglingStatus] = useState(false);
  const [isUploadingContract, setIsUploadingContract] = useState(false);
  const [isGeneratingTrail, setIsGeneratingTrail] = useState(false);
  const [isGeneratingBriefingInsight, setIsGeneratingBriefingInsight] = useState(false);
  const [isGeneratingCuradoriaInsight, setIsGeneratingCuradoriaInsight] = useState(false);
  const [isSyncingCompetitors, setIsSyncingCompetitors] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isGeneratingCuradoriaPdf, setIsGeneratingCuradoriaPdf] = useState(false);

  const [newRefTitle, setNewRefTitle] = useState('');
  const [newRefImageFiles, setNewRefImageFiles] = useState<File[]>([]);
  const [newRefImagePreviews, setNewRefImagePreviews] = useState<string[]>([]);
  const [isSendingRef, setIsSendingRef] = useState(false);

  const loadProjects = useCallback(async () => {
    try {
      const res = await fetch('/api/projects/idv');
      if (res.ok) {
        const json = await res.json();
        const list = json.data || [];
        setProjects(list);
        if (list.length > 0) {
          setActiveProjectId(prev => {
            if (prev && list.some((p: any) => p.id === prev)) return prev;
            const matched = urlProjectId ? list.find((p: any) => p.id === urlProjectId) : null;
            const targetId = matched ? matched.id : list[0].id;
            setGlobalActiveProjectId(targetId);
            return targetId;
          });
        }
      }
    } catch {
      showIdvToast('Não foi possível carregar os projetos de Identidade Visual.');
    } finally {
      setIsLoadingProjects(false);
    }
  }, [urlProjectId, setGlobalActiveProjectId]);

  const loadWorkspace = useCallback(async (projectId: string) => {
    setIsLoadingWorkspace(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/idv-workspace`);
      if (!res.ok) return;
      const json = await res.json();
      const d = json.data;
      if (!d) return;

      if (d.project) {
        setProjects(prev => prev.map(p => (p.id === projectId ? { ...p, ...d.project } : p)));
        setDeadlineDate(extractDateInputValue(d.project.data_limite));
        setContractUrl(d.project.contract_url || '');
        setBriefingAiInsight(d.project.briefing_ai_insight || null);
        setCuradoriaAiInsight(d.project.curadoria_ai_insight || null);
      }
      setWorkItems(Array.isArray(d.workItems) ? d.workItems : []);
      setClientBriefing(d.briefing || null);
      setCompetitorsData(d.competitorsData || null);
      setClientMoodboard(Array.isArray(d.curadoria?.clientMoodboard) ? d.curadoria.clientMoodboard : []);
      setAdminRefs(Array.isArray(d.curadoria?.adminRefs) ? d.curadoria.adminRefs : []);
    } catch {
      showIdvToast('Erro ao carregar dados do projeto.');
    } finally {
      setIsLoadingWorkspace(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    if (activeProjectId) {
      setIsForceUnlocked(false);
      loadWorkspace(activeProjectId);
    }
  }, [activeProjectId, loadWorkspace]);

  const selectProject = (projectId: string) => {
    setActiveProjectId(projectId);
    setGlobalActiveProjectId(projectId);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('projectId', projectId);
      window.history.replaceState(null, '', url.toString());
    }
  };

  const currentProject = projects.find(p => p.id === activeProjectId) || null;
  const isCofreUnlocked = isForceUnlocked || isUtcDateReached(deadlineDate);

  const patchProjectLocal = (patch: Record<string, any>) => {
    if (!activeProjectId) return;
    setProjects(prev => prev.map(p => (p.id === activeProjectId ? { ...p, ...patch } : p)));
  };

  const handleDeadlineChange = async (newDate: string) => {
    if (!activeProjectId) return;
    setDeadlineDate(newDate);
    setIsForceUnlocked(false);
    await updateProjectAction(activeProjectId, { data_limite: newDate });
    patchProjectLocal({ data_limite: newDate });
    showIdvToast(`Prazo atualizado: ${newDate.split('-').reverse().join('/')}`);
  };

  const handleStageChange = async (newPhase: string) => {
    if (!activeProjectId) return;
    await updateProjectAction(activeProjectId, { idv_phase: newPhase, fase: newPhase });
    patchProjectLocal({ idv_phase: newPhase, fase: newPhase });
    showIdvToast('Etapa do projeto atualizada.');
  };

  const handleGenerateTrail = async () => {
    if (!activeProjectId) return;
    setIsGeneratingTrail(true);
    try {
      const res = await fetch(`/api/projects/${activeProjectId}/generate-idv-tasks`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao gerar Trilha.');
      showIdvToast('Trilha da Marca criada no Tessera.');
      await loadWorkspace(activeProjectId);
      refreshGlobalData();
    } catch (e: any) {
      showIdvToast(e?.message || 'Erro ao gerar Trilha da Marca.');
    } finally {
      setIsGeneratingTrail(false);
    }
  };

  const handleAddLinkpageStage = async () => {
    if (!activeProjectId) return;
    setIsGeneratingTrail(true);
    try {
      const res = await fetch(`/api/projects/${activeProjectId}/generate-idv-tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stage: 'linkpage' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao adicionar etapa Linkpage.');
      showIdvToast(`${data.count || 4} demandas da Linkpage adicionadas ao Tessera.`);
      await loadWorkspace(activeProjectId);
      refreshGlobalData();
    } catch (e: any) {
      showIdvToast(e?.message || 'Erro ao adicionar etapa Linkpage.');
    } finally {
      setIsGeneratingTrail(false);
    }
  };

  const handleContractUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeProjectId) return;
    setIsUploadingContract(true);
    try {
      const url = await uploadSignedContract(activeProjectId, currentProject, file);
      setContractUrl(url);
      patchProjectLocal({ contract_url: url });
      showIdvToast('Contrato anexado com sucesso.');
    } catch {
      showIdvToast('Erro ao fazer upload do contrato.');
    } finally {
      setIsUploadingContract(false);
    }
  };

  const handleContractClear = async () => {
    if (!activeProjectId || !window.confirm('Remover referência do contrato vigente?')) return;
    await updateProjectAction(activeProjectId, { contract_url: null });
    setContractUrl('');
    patchProjectLocal({ contract_url: null });
    showIdvToast('Contrato removido.');
  };

  const handleStatusTransition = async (mode: 'deliver' | 'archive' | 'reactivate') => {
    if (!activeProjectId || !currentProject) return;
    const prompts = {
      deliver: 'Marcar projeto como ENTREGUE? O cliente terá 15 dias de acesso ao painel.',
      archive: 'ATENÇÃO: O cliente perderá acesso IMEDIATO ao projeto. Prosseguir?',
      reactivate: 'Reativar este projeto e restaurar o acesso completo ao cliente?',
    };
    if (!window.confirm(prompts[mode])) return;
    setIsTogglingStatus(true);
    try {
      const payload =
        mode === 'deliver'
          ? { status: 'delivered', delivered_at: new Date().toISOString() }
          : mode === 'archive'
            ? { status: 'archived' }
            : { status: 'active', delivered_at: null };
      await updateProjectAction(activeProjectId, payload);
      patchProjectLocal(payload);
      showIdvToast(
        mode === 'deliver' ? 'Projeto marcado como Entregue.' : mode === 'archive' ? 'Projeto arquivado.' : 'Projeto reativado.',
      );
      refreshGlobalData();
    } catch {
      showIdvToast('Erro ao atualizar status do projeto.');
    } finally {
      setIsTogglingStatus(false);
    }
  };

  const handleReturnBriefing = async () => {
    if (!activeProjectId || !clientBriefing) return;
    if (!window.confirm('Solicitar revisão do briefing para o cliente?')) return;
    setClientBriefing(null);
    await (supabase.from('client_briefings') as any).update({ is_completed: false }).eq('project_id', activeProjectId);
    if (currentProject?.client_id) {
      await NotificationEngine.notifyUser(
        currentProject.client_id,
        'Briefing Devolvido (Revisão Necessária)',
        'A equipe analisou seu Briefing e solicita mais detalhes. Por favor, revise-o no Meu Espaço.',
        'action',
        '/',
      );
    }
    showIdvToast('Solicitação de revisão enviada ao cliente.');
  };

  const handleGenerateBriefingInsight = async () => {
    if (!activeProjectId || !clientBriefing) return;
    setIsGeneratingBriefingInsight(true);
    try {
      const insight = await requestBriefingInsight(activeProjectId, clientBriefing, currentProject);
      setBriefingAiInsight(insight);
      showIdvToast('Análise Estratégica gerada com sucesso.');
    } catch {
      showIdvToast('Erro ao processar análise da IA.');
    } finally {
      setIsGeneratingBriefingInsight(false);
    }
  };

  const handleSyncCompetitors = async () => {
    if (!activeProjectId) return;
    setIsSyncingCompetitors(true);
    try {
      const list = await syncBriefingCompetitors(activeProjectId);
      setCompetitorsData(list);
      showIdvToast(`${list.length} concorrentes mapeados via Apify.`);
    } catch (e: any) {
      showIdvToast(e?.message || 'Erro ao sincronizar concorrentes.');
    } finally {
      setIsSyncingCompetitors(false);
    }
  };

  const handleDownloadBriefingPdf = async () => {
    if (!clientBriefing) return;
    setIsGeneratingPdf(true);
    try {
      await exportBriefingPdf({
        clientBriefing,
        projectName: currentProject?.profiles?.nome || 'Cliente',
        aiInsight: briefingAiInsight,
        competitorsData,
      });
      showIdvToast('PDF Estratégico exportado.');
    } catch {
      showIdvToast('Erro ao gerar o PDF do Briefing.');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleMultiImageUploadRef = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      setNewRefImageFiles(prev => [...prev, ...files]);
      setNewRefImagePreviews(prev => [...prev, ...files.map(f => URL.createObjectURL(f))]);
    }
  };

  const handleRemoveRefImage = (index: number) => {
    setNewRefImageFiles(prev => prev.filter((_, i) => i !== index));
    setNewRefImagePreviews(prev => prev.filter((_, i) => i !== index));
  };

  const handleAddAdminRef = async () => {
    if (!newRefTitle || newRefImageFiles.length === 0 || !activeProjectId) {
      showIdvToast('Adicione um título e pelo menos uma imagem.');
      return;
    }
    setIsSendingRef(true);
    try {
      const created = await uploadCuradoriaDirection(activeProjectId, newRefTitle, newRefImageFiles);
      if (created) setAdminRefs(prev => [...prev.filter(Boolean), created]);
      setNewRefTitle('');
      setNewRefImageFiles([]);
      setNewRefImagePreviews([]);
      showIdvToast('Direção visual enviada.');
    } catch {
      showIdvToast('Erro ao enviar direção visual.');
    } finally {
      setIsSendingRef(false);
    }
  };

  const handleRemoveAdminRef = async (id: string) => {
    if (!window.confirm('Remover esta direção visual permanentemente?')) return;
    setAdminRefs(prev => prev.filter(r => r.id !== id));
    await (supabase.from('design_directions') as any).delete().eq('id', id);
    showIdvToast('Direção visual removida.');
  };

  const handleGenerateCuradoriaInsight = async () => {
    if (!activeProjectId || adminRefs.length === 0) return;
    setIsGeneratingCuradoriaInsight(true);
    try {
      const insight = await requestCuradoriaInsight(
        activeProjectId,
        adminRefs,
        clientMoodboard,
        currentProject?.profiles?.nome,
      );
      setCuradoriaAiInsight(insight);
      showIdvToast('Análise visual gerada.');
    } catch {
      showIdvToast('Erro ao processar análise da IA.');
    } finally {
      setIsGeneratingCuradoriaInsight(false);
    }
  };

  const handleDownloadCuradoriaPdf = async () => {
    if (adminRefs.length === 0) return;
    setIsGeneratingCuradoriaPdf(true);
    try {
      await exportCuradoriaPdf({
        adminRefs,
        projectName: currentProject?.profiles?.nome || 'Cliente',
        aiInsight: curadoriaAiInsight,
      });
      showIdvToast('PDF da Curadoria exportado.');
    } catch {
      showIdvToast('Erro ao gerar PDF da Curadoria.');
    } finally {
      setIsGeneratingCuradoriaPdf(false);
    }
  };

  return {
    projects,
    currentProject,
    activeProjectId,
    selectProject,
    isLoadingProjects,
    isLoadingWorkspace,
    refreshWorkspace: () => (activeProjectId ? loadWorkspace(activeProjectId) : Promise.resolve()),
    workItems,
    clientBriefing,
    competitorsData,
    clientMoodboard,
    adminRefs,
    deadlineDate,
    contractUrl,
    briefingAiInsight,
    curadoriaAiInsight,
    isForceUnlocked,
    setIsForceUnlocked,
    isCofreUnlocked,
    isTogglingStatus,
    isUploadingContract,
    isGeneratingTrail,
    isGeneratingBriefingInsight,
    isGeneratingCuradoriaInsight,
    isSyncingCompetitors,
    isGeneratingPdf,
    isGeneratingCuradoriaPdf,
    newRefTitle,
    setNewRefTitle,
    newRefImagePreviews,
    isSendingRef,
    handleDeadlineChange,
    handleStageChange,
    handleGenerateTrail,
    handleAddLinkpageStage,
    handleContractUpload,
    handleContractClear,
    handleStatusTransition,
    handleReturnBriefing,
    handleGenerateBriefingInsight,
    handleSyncCompetitors,
    handleDownloadBriefingPdf,
    handleMultiImageUploadRef,
    handleRemoveRefImage,
    handleAddAdminRef,
    handleRemoveAdminRef,
    handleGenerateCuradoriaInsight,
    handleDownloadCuradoriaPdf,
  };
}
