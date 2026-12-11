// src/components/cockpit/useCockpitController.ts
// Orquestrador reativo e otimista do /cockpit (Zero window.location.reload, sincronizado com Tessera).

'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useProfile } from '@/hooks/useProfile';
import { normalizeImageUrl } from '@/lib/imageUtils';
import { isClientVisibleTask, parseSafeLocalDate } from '@/lib/presenca/demandTypes';
import type { EditorialPlanRecord } from '@/lib/presenca/editorialPlanTypes';
import { fetchCockpitTasks } from '@/app/cockpit/actions';
import { enrichCockpitItems, type CockpitCurationItem, type CycleMonthInfo } from './cockpitTypes';
import { loadCockpitSnapshot } from './cockpitDataLoader';
import { showCockpitToast, useCockpitActions } from './useCockpitActions';

export { showCockpitToast };

export function useCockpitController() {
  const router = useRouter();
  const { data: userProfile } = useProfile();

  const [isLoading, setIsLoading] = useState(true);
  const [greeting, setGreeting] = useState('Olá');
  const [clientId, setClientId] = useState('');
  const [clientName, setClientName] = useState('Cliente');
  const [clientProfile, setClientProfile] = useState<any>(null);
  const [project, setProject] = useState<any>(null);
  const [currentFocus, setCurrentFocus] = useState('');

  const [presencaData, setPresencaData] = useState<any>(null);
  const [selectedCycleId, setSelectedCycleId] = useState('');
  const [isSwitchingCycle, setIsSwitchingCycle] = useState(false);
  const [pulseData, setPulseData] = useState<any>(null);
  const [pulseAnswers, setPulseAnswers] = useState<Record<string, string>>({});
  const [instagramAnalytics, setInstagramAnalytics] = useState<any>(null);

  const [editorialPlan, setEditorialPlan] = useState<EditorialPlanRecord | null>(null);
  const [monthTasks, setMonthTasks] = useState<any[]>([]);
  const [allPosts, setAllPosts] = useState<any[]>([]);
  const [pendingMissions, setPendingMissions] = useState(0);
  const [monthlyPlan, setMonthlyPlan] = useState<any[]>([]);
  const [busyItemId, setBusyItemId] = useState<string | null>(null);

  // Painéis e modais
  const [activeLightboxId, setActiveLightboxId] = useState<string | null>(null);
  const [isEditorialCalendarOpen, setIsEditorialCalendarOpen] = useState(false);
  const [isTelemetryOpen, setIsTelemetryOpen] = useState(false);
  const [isAdvancedMetricsOpen, setIsAdvancedMetricsOpen] = useState(false);
  const [isPulseModalOpen, setIsPulseModalOpen] = useState(false);
  const [isCycleModalOpen, setIsCycleModalOpen] = useState(false);
  const [isMissionsModalOpen, setIsMissionsModalOpen] = useState(false);
  const [previewPdfUrl, setPreviewPdfUrl] = useState<string | null>(null);
  const [showNpsModal, setShowNpsModal] = useState(false);
  const [showUpsellModal, setShowUpsellModal] = useState(false);

  useEffect(() => {
    const h = new Date().getHours();
    setGreeting(h < 12 ? 'Bom dia' : h < 19 ? 'Boa tarde' : 'Boa noite');
  }, []);

  const refreshCockpit = useCallback(async (opts?: { silent?: boolean }) => {
    if (!opts?.silent) setIsLoading(true);
    try {
      const snap = await loadCockpitSnapshot();
      if (snap.redirectTo) {
        router.replace(snap.redirectTo);
        return;
      }
      setClientId(snap.clientId);
      setClientName(snap.clientName);
      setClientProfile(snap.clientProfile);
      setProject(snap.project);
      setCurrentFocus(snap.currentFocus);
      setPresencaData(snap.presencaData);
      if (snap.selectedCycleId) setSelectedCycleId(snap.selectedCycleId);
      setPulseData(snap.pulseData);
      if (Object.keys(snap.pulseAnswers).length > 0) setPulseAnswers(snap.pulseAnswers);
      setInstagramAnalytics(snap.instagramAnalytics);
      setEditorialPlan(snap.editorialPlan);
      setMonthTasks(snap.monthTasks);
      setAllPosts(snap.allPosts);
      setPendingMissions(snap.pendingMissions);
      setMonthlyPlan(snap.monthlyPlan);
    } catch (err) {
      console.error('[Cockpit] Falha ao atualizar dados:', err);
    } finally {
      setIsLoading(false);
    }
  }, [router]);

  useEffect(() => {
    refreshCockpit();
    const poll = setInterval(() => refreshCockpit({ silent: true }), 35000);
    return () => clearInterval(poll);
  }, [refreshCockpit]);

  const items: CockpitCurationItem[] = useMemo(
    () => enrichCockpitItems(monthTasks, allPosts, project?.content_release_day),
    [monthTasks, allPosts, project?.content_release_day],
  );

  const areFoundationalApproved = useMemo(
    () => items.filter(i => i.meta.isFoundational && i.requiresClientApproval).every(i => i.bucket === 'approved'),
    [items],
  );

  const cycleMonthInfo: CycleMonthInfo = useMemo(() => {
    const rawDate = presencaData?.cycle?.period_start
      ? parseSafeLocalDate(presencaData.cycle.period_start)
      : project?.billing_date ? parseSafeLocalDate(project.billing_date) : new Date();
    const rawMonthName = rawDate.toLocaleDateString('pt-BR', { month: 'long' });
    const monthName = rawMonthName.charAt(0).toUpperCase() + rawMonthName.slice(1);
    let periodLabel = '';
    if (presencaData?.cycle?.period_start && presencaData?.cycle?.period_end) {
      const s = parseSafeLocalDate(presencaData.cycle.period_start);
      const e = parseSafeLocalDate(presencaData.cycle.period_end);
      periodLabel = `${s.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')} — ${e.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')}`;
    }
    return { monthName, rawMonthName, periodLabel, cycleNumber: presencaData?.cycle?.cycle_number || 1 };
  }, [presencaData?.cycle, project?.billing_date]);

  const currentUsername = useMemo(() => {
    const raw = instagramAnalytics?.profile?.username || clientProfile?.username || clientProfile?.instagram || project?.profiles?.username || presencaData?.client_username || '';
    return raw ? String(raw).replace(/^@/, '').trim() : '';
  }, [instagramAnalytics, clientProfile, project, presencaData]);

  const currentAvatarUrl = useMemo(() => {
    const raw = instagramAnalytics?.profile?.avatar_url || clientProfile?.avatar_url || userProfile?.avatar_url || null;
    return raw ? normalizeImageUrl(raw, currentUsername) : null;
  }, [instagramAnalytics, clientProfile, userProfile, currentUsername]);

  const switchCycle = useCallback(async (cycleId: string) => {
    if (!project?.id || !cycleId) return;
    setSelectedCycleId(cycleId);
    setIsSwitchingCycle(true);
    try {
      const pRes = await fetch(`/api/presenca?projectId=${project.id}&cycleId=${cycleId}`).then(r => r.json());
      if (pRes && !pRes.error && pRes.cycle) {
        setPresencaData((prev: any) => ({ ...prev, ...pRes, allCycles: pRes.allCycles || prev?.allCycles }));
        const sRange = pRes.cycle.period_start ? new Date(pRes.cycle.period_start).toISOString() : new Date().toISOString();
        const eRange = pRes.cycle.period_end ? new Date(new Date(pRes.cycle.period_end).getTime() + 86400000).toISOString() : new Date().toISOString();
        const raw = await fetchCockpitTasks(project.id, clientId || project.client_id, sRange, eRange, Date.now(), pRes.cycle.id);
        const cn = pRes.cycle.cycle_number ?? 1;
        setMonthTasks((raw || []).filter((t: any) => isClientVisibleTask(t, false, cn)));
      }
    } catch {
      showCockpitToast('Não foi possível carregar o ciclo selecionado.');
    } finally {
      setIsSwitchingCycle(false);
    }
  }, [project, clientId]);

  const mutateItemDecision = useCallback(async (params: {
    itemId: string;
    action: 'approve' | 'request_adjust' | 'comment';
    comment?: string;
    adjustType?: string;
  }) => {
    const { itemId, action, comment, adjustType } = params;
    const prevTasks = monthTasks;
    const prevPosts = allPosts;
    const optimisticEntry = {
      id: `opt-${Date.now()}`,
      authorName: clientName,
      role: 'client',
      content: comment || (action === 'approve' ? 'Aprovado pelo cliente.' : 'Ajuste solicitado.'),
      adjustType: action === 'request_adjust' ? adjustType || 'visual' : undefined,
      isCommentOnly: action === 'comment',
      createdAt: new Date().toISOString(),
    };

    setBusyItemId(itemId);
    setMonthTasks(curr =>
      curr.map(t => {
        if (String(t.id) !== itemId) return t;
        let thread: any[] = [];
        try { thread = t.admin_feedback ? (Array.isArray(t.admin_feedback) ? [...t.admin_feedback] : JSON.parse(t.admin_feedback)) : []; } catch { thread = []; }
        return {
          ...t,
          status: action === 'approve' ? 'completed' : action === 'request_adjust' ? 'review' : t.status,
          ig_publish_status: action === 'approve' ? 'approved' : action === 'request_adjust' ? 'adjust_requested' : t.ig_publish_status,
          admin_feedback: JSON.stringify([...thread, optimisticEntry]),
        };
      }),
    );
    if (action !== 'comment') {
      setAllPosts(curr =>
        curr.map(p => String(p.task_id || p.id) === itemId ? { ...p, status: action === 'approve' ? 'approved' : 'needs_revision' } : p),
      );
    }

    try {
      const res = await fetch('/api/presenca/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskId: itemId, action, adjustType, comment, actorId: clientId, actorName: clientName, actorRole: 'client' }),
      });
      if (!res.ok) throw new Error('Falha');
      showCockpitToast(action === 'approve' ? 'Entrega aprovada com sucesso.' : action === 'request_adjust' ? 'Solicitação de ajuste enviada à direção de arte.' : 'Comentário registrado.');
    } catch {
      setMonthTasks(prevTasks);
      setAllPosts(prevPosts);
      showCockpitToast('Não foi possível registrar sua decisão. Tente novamente.');
    } finally {
      setBusyItemId(null);
    }
  }, [monthTasks, allPosts, clientId, clientName]);

  const actions = useCockpitActions({
    project, clientId, clientName, currentUsername,
    presencaData, setPresencaData, pulseData, setPulseData, pulseAnswers,
    setClientProfile, setInstagramAnalytics, setMonthlyPlan,
    setIsPulseModalOpen, setShowNpsModal, setShowUpsellModal,
  });

  return {
    isLoading, greeting, clientId, clientName, project, currentFocus,
    presencaData, selectedCycleId, isSwitchingCycle, switchCycle,
    pulseAnswers, setPulseAnswers, instagramAnalytics, currentUsername, currentAvatarUrl,
    editorialPlan, setEditorialPlan, items, areFoundationalApproved, cycleMonthInfo,
    pendingMissions, monthlyPlan, busyItemId, mutateItemDecision, refreshCockpit,
    activeLightboxId, setActiveLightboxId,
    isEditorialCalendarOpen, setIsEditorialCalendarOpen,
    isTelemetryOpen, setIsTelemetryOpen,
    isAdvancedMetricsOpen, setIsAdvancedMetricsOpen,
    isPulseModalOpen, setIsPulseModalOpen,
    isCycleModalOpen, setIsCycleModalOpen,
    isMissionsModalOpen, setIsMissionsModalOpen,
    previewPdfUrl, setPreviewPdfUrl,
    showNpsModal, setShowNpsModal,
    showUpsellModal, setShowUpsellModal,
    ...actions,
  };
}
