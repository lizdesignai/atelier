// src/components/cockpit/useCockpitActions.ts
// Ações otimistas e integrações auxiliares do /cockpit (Instagram Sync, Direcionamento PDF, NPS e Planos).

'use client';

import { useCallback, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { NotificationEngine } from '@/lib/NotificationEngine';
import { downloadDirecionamentoPdfBlob } from './cockpitDataLoader';

export const showCockpitToast = (message: string) => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('showToast', { detail: message }));
  }
};

interface UseCockpitActionsParams {
  project: any;
  clientId: string;
  clientName: string;
  currentUsername: string;
  presencaData: any;
  setPresencaData: React.Dispatch<React.SetStateAction<any>>;
  pulseData: any;
  setPulseData: React.Dispatch<React.SetStateAction<any>>;
  pulseAnswers: Record<string, string>;
  setClientProfile: React.Dispatch<React.SetStateAction<any>>;
  setInstagramAnalytics: React.Dispatch<React.SetStateAction<any>>;
  setMonthlyPlan: React.Dispatch<React.SetStateAction<any[]>>;
  setIsPulseModalOpen: (open: boolean) => void;
  setShowNpsModal: (open: boolean) => void;
  setShowUpsellModal: (open: boolean) => void;
}

export function useCockpitActions({
  project,
  clientId,
  clientName,
  currentUsername,
  presencaData,
  setPresencaData,
  pulseData,
  setPulseData,
  pulseAnswers,
  setClientProfile,
  setInstagramAnalytics,
  setMonthlyPlan,
  setIsPulseModalOpen,
  setShowNpsModal,
  setShowUpsellModal,
}: UseCockpitActionsParams) {
  const [isSubmittingPulse, setIsSubmittingPulse] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [isSyncingInstagram, setIsSyncingInstagram] = useState(false);
  const [isSavingUsername, setIsSavingUsername] = useState(false);

  const submitPulse = useCallback(async () => {
    const cycleId = pulseData?.cycleId || presencaData?.cycle?.id;
    if (!cycleId) return;
    setIsSubmittingPulse(true);
    try {
      const res = await fetch('/api/presenca/pulse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cycleId, answers: pulseAnswers }),
      });
      const json = await res.json();
      if (json.error) throw new Error(json.error);
      setIsPulseModalOpen(false);
      setPulseData((prev: any) => ({ ...prev, needed: false, existingAnswers: pulseAnswers }));
      setPresencaData((prev: any) =>
        prev?.cycle
          ? { ...prev, cycle: { ...prev.cycle, pulse_answers: pulseAnswers, pulse_answered_at: new Date().toISOString() } }
          : prev,
      );
      showCockpitToast('Direcionamento registrado com sucesso.');
    } catch (e: any) {
      showCockpitToast('Erro ao salvar direcionamento: ' + (e?.message || ''));
    } finally {
      setIsSubmittingPulse(false);
    }
  }, [pulseData, presencaData, pulseAnswers, setIsPulseModalOpen, setPulseData, setPresencaData]);

  const downloadDirecionamentoPdf = useCallback(async () => {
    if (!presencaData?.cycle) return;
    setIsDownloadingPdf(true);
    try {
      await downloadDirecionamentoPdfBlob({
        clientName,
        cycle: presencaData.cycle,
        answers: pulseAnswers || presencaData.cycle.pulse_answers || {},
      });
      showCockpitToast('Documento estratégico baixado.');
    } catch {
      showCockpitToast('Não foi possível gerar o PDF.');
    } finally {
      setIsDownloadingPdf(false);
    }
  }, [presencaData, clientName, pulseAnswers]);

  const saveInstagramUsername = useCallback(async (rawInput: string) => {
    const clean = rawInput.replace(/^@/, '').trim().toLowerCase();
    if (!clean) return false;
    setIsSavingUsername(true);
    try {
      const res = await fetch('/api/sync-instagram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: clean, projectId: project?.id, clientId }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Falha ao validar perfil');
      setClientProfile((prev: any) => ({
        ...prev,
        username: clean,
        instagram: clean,
        avatar_url: json.profile?.avatar_url || prev?.avatar_url,
      }));
      if (project?.id) {
        const updated = await fetch(`/api/sync-instagram?projectId=${project.id}`).then(r => r.json()).catch(() => null);
        if (updated?.success) setInstagramAnalytics(updated);
      }
      showCockpitToast(`@${clean} conectado e sincronizado.`);
      return true;
    } catch (err: any) {
      showCockpitToast('Não foi possível salvar o perfil: ' + (err?.message || ''));
      return false;
    } finally {
      setIsSavingUsername(false);
    }
  }, [project?.id, clientId, setClientProfile, setInstagramAnalytics]);

  const syncInstagram = useCallback(async () => {
    if (!currentUsername || !project?.id) {
      showCockpitToast('Informe o @perfil do Instagram antes de sincronizar.');
      return;
    }
    setIsSyncingInstagram(true);
    try {
      const res = await fetch('/api/sync-instagram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: currentUsername, projectId: project.id, clientId: clientId || project.client_id }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        const updated = await fetch(`/api/sync-instagram?projectId=${project.id}`).then(r => r.json()).catch(() => null);
        if (updated?.success) setInstagramAnalytics(updated);
        showCockpitToast('Telemetria do Instagram atualizada.');
      } else {
        showCockpitToast(json.error || 'Não foi possível atualizar a telemetria agora.');
      }
    } catch {
      showCockpitToast('Não foi possível atualizar a telemetria agora.');
    } finally {
      setIsSyncingInstagram(false);
    }
  }, [currentUsername, project, clientId, setInstagramAnalytics]);

  const approveLegacyPlan = useCallback(async (planId: string) => {
    setMonthlyPlan(prev => prev.filter(p => p.id !== planId));
    await (supabase.from('content_planning') as any).update({ status: 'approved' }).eq('id', planId);
    setShowNpsModal(true);
  }, [setMonthlyPlan, setShowNpsModal]);

  const rejectLegacyPlan = useCallback(async (planId: string, feedback: string) => {
    if (!feedback.trim()) return;
    setMonthlyPlan(prev => prev.filter(p => p.id !== planId));
    await (supabase.from('content_planning') as any).update({ status: 'needs_revision', feedback }).eq('id', planId);
    showCockpitToast('Solicitação de ajuste enviada.');
  }, [setMonthlyPlan]);

  const submitNps = useCallback(async (score: number, feedback: string) => {
    if (!project) return;
    await (supabase.from('t_nps_scores') as any).insert({ project_id: project.id, client_id: clientId, score, feedback });
    setShowNpsModal(false);
    if (score >= 9) setTimeout(() => setShowUpsellModal(true), 350);
    else showCockpitToast('Avaliação registrada. Obrigado pela confiança.');
  }, [project, clientId, setShowNpsModal, setShowUpsellModal]);

  const acceptUpsell = useCallback(async (score: number | null) => {
    setShowUpsellModal(false);
    showCockpitToast('Nossa direção entrará em contato em breve.');
    await NotificationEngine.notifyManagement(
      'Interesse em Expansão de Escopo',
      `O cliente ${clientName} avaliou com nota ${score ?? 10} e deseja conhecer novos formatos.`,
      'success',
      '/admin/clientes',
    );
  }, [clientName, setShowUpsellModal]);

  return {
    isSubmittingPulse,
    submitPulse,
    isDownloadingPdf,
    downloadDirecionamentoPdf,
    isSyncingInstagram,
    syncInstagram,
    isSavingUsername,
    saveInstagramUsername,
    approveLegacyPlan,
    rejectLegacyPlan,
    submitNps,
    acceptUpsell,
  };
}
