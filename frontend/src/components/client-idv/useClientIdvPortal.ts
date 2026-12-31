'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useDynamicTitle } from '@/hooks/useDynamicTitle';
import {
  CLIENT_IDV_STAGES,
  computeEditorialCountdown,
  computeHonestProgress,
  normalizeClientIdvPhase,
  resolvePresentationMilestone,
  type ClientIdvStageDef,
  type ClientIdvStageId,
} from '@/lib/idv/clientIdvStages';
import type { ClientIdvPortalPayload } from '@/lib/idv/clientIdvPortalQueries';
import type { MobileSheetTab } from './ClientIdvMobileSheets';
import type { ClientIdvModalKind } from './ClientIdvModalHost';
import type { QuickDeckMode } from './ClientIdvQuickDeck';
import { resolveItemStageId, type ClientPendingAction } from './ClientIdvStageCanvas';

export function showClientIdvToast(message: string) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('showToast', { detail: message }));
  }
}

export function useClientIdvPortal() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const previewProjectId = searchParams.get('project_id');

  const [payload, setPayload] = useState<ClientIdvPortalPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedStageId, setSelectedStageId] = useState<ClientIdvStageId>('discover');
  const [desktopCoverIndex, setDesktopCoverIndex] = useState(0);
  const [activeModal, setActiveModal] = useState<ClientIdvModalKind>(null);
  const [direcionarTab, setDirecionarTab] = useState<'curadoria' | 'territorios' | 'direcionamento'>('direcionamento');
  const [quickDeckMode, setQuickDeckMode] = useState<QuickDeckMode>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetTab, setSheetTab] = useState<MobileSheetTab>('cronograma');

  const fetchPortal = useCallback(async () => {
    try {
      const qs = previewProjectId ? `?project_id=${encodeURIComponent(previewProjectId)}` : '';
      const res = await fetch(`/api/client/idv-portal${qs}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Erro ao carregar jornada.');
      const data = json.data as ClientIdvPortalPayload;

      if (data.redirectTo) {
        router.replace(data.redirectTo);
        return;
      }

      setPayload(data);
      if (data.project) {
        setSelectedStageId(normalizeClientIdvPhase(data.project.idv_phase || data.project.fase));
      }
    } catch (err: any) {
      showClientIdvToast(err?.message || 'Erro ao sincronizar projeto.');
    } finally {
      setIsLoading(false);
    }
  }, [previewProjectId, router]);

  useEffect(() => {
    fetchPortal();
  }, [fetchPortal]);

  useEffect(() => {
    const onOpenSheet = (e: Event) => {
      const tab = (e as CustomEvent).detail;
      if (tab === 'cronograma' || tab === 'documentos') {
        setSheetTab(tab);
        setSheetOpen(true);
      }
    };
    window.addEventListener('openClientIdvSheet', onOpenSheet);
    return () => window.removeEventListener('openClientIdvSheet', onOpenSheet);
  }, []);

  useDynamicTitle({
    projectName: payload?.client?.nome || payload?.client?.empresa || undefined,
    tabName: 'Identidade Visual',
  });

  const currentStageId = useMemo(
    () => normalizeClientIdvPhase(payload?.project?.idv_phase || payload?.project?.fase),
    [payload?.project?.idv_phase, payload?.project?.fase],
  );

  const workItems = payload?.workItems || [];
  const studioUpdates = payload?.studioUpdates || [];
  const stageCovers = payload?.stageCovers || {};
  const progress = useMemo(() => computeHonestProgress(workItems), [workItems]);

  const countdown = useMemo(
    () =>
      computeEditorialCountdown({
        meetingDate: payload?.project?.meeting_date,
        presentationTargetDate: payload?.project?.presentation_target_date,
        deliveryTargetDate: payload?.project?.delivery_target_date || payload?.project?.data_limite,
      }),
    [payload?.project],
  );

  const presentationMilestone = useMemo(
    () => resolvePresentationMilestone(payload?.project, workItems),
    [payload?.project, workItems],
  );

  const openDirecionar = useCallback((tab: 'curadoria' | 'territorios' | 'direcionamento') => {
    setDirecionarTab(tab);
    setActiveModal('direcionar');
  }, []);

  const pendingActions = useMemo<ClientPendingAction[]>(() => {
    if (!payload?.project) return [];
    const list: ClientPendingAction[] = [];
    const { isBriefingPending, isDirecionamentoPending, isTerritoryPending, hasPendingCuradoria } = payload.signals;

    if (isBriefingPending) {
      list.push({
        id: 'briefing',
        stageId: 'discover',
        badge: 'Capítulo 01 · Descoberta & Briefing',
        title: 'Preencher Briefing Estratégico',
        description: 'Responda às perguntas-chave da sua marca para iniciarmos a direção criativa.',
        guidance: 'Suas respostas vão direto para o dossiê do estúdio.',
        buttonLabel: 'Responder Briefing',
        onTrigger: () => setActiveModal('descobrir'),
      });
    }

    if (isDirecionamentoPending) {
      list.push({
        id: 'direcionamento',
        stageId: 'define',
        badge: 'Capítulo 02 · Direcionamento Criativo',
        title: 'Aprovar Direcionamento Criativo',
        description: 'As diretrizes visuais e atmosfera da sua marca aguardam aprovação.',
        guidance: 'Revise o documento oficial e registre seu parecer.',
        buttonLabel: 'Revisar Direcionamento',
        onTrigger: () => openDirecionar('direcionamento'),
      });
    }

    if (isTerritoryPending) {
      list.push({
        id: 'territorios',
        stageId: 'define',
        badge: 'Capítulo 02 · Territórios Visuais',
        title: 'Escolher Território Conceitual',
        description: 'Explore os universos conceituais criados e sele o caminho da marca.',
        guidance: 'Escolha com um deslizar.',
        buttonLabel: 'Abrir Deck de Territórios',
        onTrigger: () => setQuickDeckMode('territorios'),
      });
    }

    if (hasPendingCuradoria) {
      list.push({
        id: 'curadoria',
        stageId: 'define',
        badge: 'Capítulo 02 · Curadoria Visual',
        title: 'Avaliar Curadoria Estética',
        description: 'Avalie rapidamente as referências para calibrar estética e cor.',
        guidance: 'Vote com um toque.',
        buttonLabel: 'Avaliar no Deck',
        onTrigger: () => setQuickDeckMode('curadoria'),
      });
    }

    if (currentStageId === 'present') {
      list.push({
        id: 'revelar',
        stageId: 'present',
        badge: 'Capítulo 04 · Apresentação Executiva',
        title: 'Cerimônia de Revelação',
        description: 'Sua nova identidade visual está pronta para apresentação e aprovação.',
        guidance: 'Acesse e sele sua decisão.',
        buttonLabel: 'Abrir Apresentação',
        onTrigger: () => setActiveModal('revelar'),
      });
    }

    return list;
  }, [payload, currentStageId, openDirecionar]);

  const pendingStageIds = useMemo(
    () => new Set<ClientIdvStageId>(pendingActions.map(a => a.stageId)),
    [pendingActions],
  );

  const selectedStage = useMemo(
    () => CLIENT_IDV_STAGES.find(s => s.id === selectedStageId) || CLIENT_IDV_STAGES[0],
    [selectedStageId],
  );

  const stageItems = useMemo(
    () => workItems.filter(item => resolveItemStageId(item) === selectedStage.id),
    [workItems, selectedStage.id],
  );

  const activeSpotlightItem = useMemo(() => {
    const activeInStage = stageItems.filter(i =>
      ['in_progress', 'client_approval', 'internal_review'].includes(i.status_id),
    );
    return (
      activeInStage.find(i => i.status_id === 'in_progress' && Boolean(i.owner_name)) ||
      activeInStage.find(i => i.status_id === 'client_approval' && Boolean(i.owner_name)) ||
      activeInStage.find(i => i.status_id === 'internal_review' && Boolean(i.owner_name)) ||
      activeInStage.find(i => i.status_id === 'in_progress') ||
      activeInStage.find(i => i.status_id === 'client_approval') ||
      activeInStage[0] ||
      null
    );
  }, [stageItems]);

  const handleTriggerStageAction = useCallback(
    (stage: ClientIdvStageDef) => {
      if (stage.actionKind === 'descobrir') setActiveModal('descobrir');
      else if (stage.actionKind === 'direcionar') {
        if (payload?.signals.isTerritoryPending) setQuickDeckMode('territorios');
        else if (payload?.signals.hasPendingCuradoria) setQuickDeckMode('curadoria');
        else openDirecionar('direcionamento');
      } else if (stage.actionKind === 'revelar') setActiveModal('revelar');
      else if (stage.actionKind === 'cofre') {
        if (payload?.project?.brand_os_url) {
          window.open(payload.project.brand_os_url, '_blank', 'noopener,noreferrer');
        } else {
          showClientIdvToast('Os ativos finais estão sendo empacotados pelo estúdio.');
        }
      }
    },
    [openDirecionar, payload],
  );

  const handleReactToUpdate = useCallback(
    async (updateId: string, reaction: 'loved' | 'surprised' | 'discuss', note?: string) => {
      const res = await fetch(`/api/client/idv-portal/updates/${updateId}/react`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reaction, note }),
      });
      if (!res.ok) {
        showClientIdvToast('Não foi possível registrar sua reação agora.');
        return;
      }
      setPayload(prev =>
        prev
          ? {
              ...prev,
              studioUpdates: prev.studioUpdates.map(u =>
                u.id === updateId
                  ? { ...u, client_reaction: reaction, client_note: note ?? u.client_note }
                  : u,
              ),
            }
          : prev,
      );
      showClientIdvToast('Reação enviada ao estúdio.');
    },
    [],
  );

  return {
    payload,
    isLoading,
    currentStageId,
    selectedStageId,
    setSelectedStageId,
    selectedStage,
    stageItems,
    workItems,
    studioUpdates,
    stageCovers,
    progress,
    countdown,
    presentationMilestone,
    pendingActions,
    pendingStageIds,
    activeSpotlightItem,
    desktopCoverIndex,
    setDesktopCoverIndex,
    activeModal,
    setActiveModal,
    direcionarTab,
    openDirecionar,
    quickDeckMode,
    setQuickDeckMode,
    sheetOpen,
    setSheetOpen,
    sheetTab,
    setSheetTab,
    fetchPortal,
    handleTriggerStageAction,
    handleReactToUpdate,
  };
}
