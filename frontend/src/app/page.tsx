'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { FolderKanban, Loader2 } from 'lucide-react';
import { ClientIdvHeader } from '@/components/client-idv/ClientIdvHeader';
import { ClientIdvJourneyTrail } from '@/components/client-idv/ClientIdvJourneyTrail';
import { ClientIdvModalHost, type ClientIdvModalKind } from '@/components/client-idv/ClientIdvModalHost';
import {
  ClientIdvStageCanvas,
  resolveItemStageId,
  type ClientPendingAction,
} from '@/components/client-idv/ClientIdvStageCanvas';
import { ClientIdvStudioPanel } from '@/components/client-idv/ClientIdvStudioPanel';
import { useDynamicTitle } from '@/hooks/useDynamicTitle';
import {
  CLIENT_IDV_STAGES,
  computeHonestProgress,
  normalizeClientIdvPhase,
  type ClientIdvStageDef,
  type ClientIdvStageId,
} from '@/lib/idv/clientIdvStages';
import type { ClientIdvPortalPayload } from '@/lib/idv/clientIdvPortalQueries';

function showToast(message: string) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('showToast', { detail: message }));
  }
}

function ClientIdvPortalShell() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const previewProjectId = searchParams.get('project_id');

  const [payload, setPayload] = useState<ClientIdvPortalPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedStageId, setSelectedStageId] = useState<ClientIdvStageId>('discover');
  const [activeModal, setActiveModal] = useState<ClientIdvModalKind>(null);
  const [direcionarTab, setDirecionarTab] = useState<'curadoria' | 'territorios' | 'direcionamento'>('direcionamento');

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
        const normalized = normalizeClientIdvPhase(data.project.idv_phase || data.project.fase);
        setSelectedStageId(normalized);
      }
    } catch (err: any) {
      showToast(err?.message || 'Erro ao sincronizar projeto.');
    } finally {
      setIsLoading(false);
    }
  }, [previewProjectId, router]);

  useEffect(() => {
    fetchPortal();
  }, [fetchPortal]);

  useDynamicTitle({
    projectName: payload?.client?.nome || payload?.client?.empresa || undefined,
    tabName: 'Identidade Visual',
  });

  const currentStageId = useMemo(
    () => normalizeClientIdvPhase(payload?.project?.idv_phase || payload?.project?.fase),
    [payload?.project?.idv_phase, payload?.project?.fase],
  );

  const workItems = payload?.workItems || [];
  const progress = useMemo(() => computeHonestProgress(workItems), [workItems]);

  const openDirecionar = useCallback((tab: 'curadoria' | 'territorios' | 'direcionamento') => {
    setDirecionarTab(tab);
    setActiveModal('direcionar');
  }, []);

  const pendingActions = useMemo<ClientPendingAction[]>(() => {
    if (!payload?.project) return [];
    const list: ClientPendingAction[] = [];
    const { isDirecionamentoPending, isTerritoryPending, hasPendingCuradoria } = payload.signals;

    if (isDirecionamentoPending) {
      list.push({
        id: 'direcionamento',
        stageId: 'define',
        badge: 'Etapa 02 · Direcionamento Criativo',
        title: 'Aprovação do Direcionamento Criativo',
        description: 'O PDF com atmosfera estética e diretrizes da marca está pronto.',
        guidance: 'Revise o documento e envie seu parecer.',
        buttonLabel: 'Revisar Direcionamento',
        onTrigger: () => openDirecionar('direcionamento'),
      });
    }

    if (isTerritoryPending) {
      list.push({
        id: 'territorios',
        stageId: 'define',
        badge: 'Etapa 02 · Territórios Visuais',
        title: 'Escolha do Território Conceitual',
        description: 'As propostas conceituais criadas para a marca aguardam sua seleção.',
        guidance: 'Explore os universos e escolha o caminho ideal.',
        buttonLabel: 'Escolher Território',
        onTrigger: () => openDirecionar('territorios'),
      });
    }

    if (hasPendingCuradoria) {
      list.push({
        id: 'curadoria',
        stageId: 'define',
        badge: 'Etapa 02 · Curadoria Visual',
        title: 'Avaliação da Curadoria de Referências',
        description: 'Referências estéticas aguardam sua nota para calibrar paleta e tipografia.',
        guidance: 'Responda às referências selecionadas.',
        buttonLabel: 'Avaliar Curadoria',
        onTrigger: () => openDirecionar('curadoria'),
      });
    }

    if (currentStageId === 'present') {
      list.push({
        id: 'revelar',
        stageId: 'present',
        badge: 'Etapa 04 · Apresentação Executiva',
        title: 'Cerimônia de Revelação da Marca',
        description: 'Sua nova identidade visual está pronta para apresentação e aprovação.',
        guidance: 'Acesse a cerimônia e registre sua decisão.',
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

  const handleTriggerStageAction = useCallback(
    (stage: ClientIdvStageDef) => {
      if (stage.actionKind === 'descobrir') setActiveModal('descobrir');
      else if (stage.actionKind === 'direcionar') openDirecionar('direcionamento');
      else if (stage.actionKind === 'revelar') setActiveModal('revelar');
      else if (stage.actionKind === 'cofre') {
        if (payload?.project?.brand_os_url) {
          window.open(payload.project.brand_os_url, '_blank', 'noopener,noreferrer');
        } else {
          showToast('Os ativos finais do Cofre estão sendo finalizados pelo estúdio.');
        }
      }
    },
    [openDirecionar, payload?.project?.brand_os_url],
  );

  if (isLoading) {
    return (
      <div className="flex flex-1 h-full items-center justify-center gap-3">
        <Loader2 size={24} className="animate-spin text-[var(--color-veronna-navy)]" />
        <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--color-veronna-navy)]/55">
          Preparando seu Atelier...
        </span>
      </div>
    );
  }

  if (!payload?.project) {
    return (
      <div className="flex flex-col items-center justify-center flex-1 h-full gap-3 text-center px-6 opacity-75">
        <FolderKanban size={36} className="text-[var(--color-veronna-navy)]" />
        <h1 className="font-elegant text-3xl text-[var(--color-veronna-grafite)]">
          Seu projeto de Identidade Visual está em preparação
        </h1>
        <p className="text-xs text-[var(--color-veronna-grafite)]/65 max-w-md">
          Assim que o estúdio ativar sua trilha criativa, você acompanhará aqui cada etapa em tempo real.
        </p>
      </div>
    );
  }

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const clientFirstName = payload.client?.nome?.trim().split(/\s+/)[0] || 'Cliente';

  return (
    <div className="flex flex-col gap-3 w-full max-w-[1400px] mx-auto lg:h-full lg:min-h-0 lg:overflow-hidden px-2 sm:px-4 pt-1 pb-20 lg:pb-12">
      <ClientIdvHeader
        greeting={greeting}
        clientFirstName={clientFirstName}
        isPreview={payload.isPreview}
        project={payload.project}
        progress={progress}
        pendingCount={pendingActions.length}
        latestDirecionamento={payload.signals.latestDirecionamento}
        isDirecionamentoPending={payload.signals.isDirecionamentoPending}
        onOpenDirecionar={openDirecionar}
      />

      <ClientIdvJourneyTrail
        currentStageId={currentStageId}
        selectedStageId={selectedStageId}
        pendingStageIds={pendingStageIds}
        onSelectStage={setSelectedStageId}
      />

      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch lg:overflow-hidden">
        <ClientIdvStageCanvas
          currentStageId={currentStageId}
          selectedStage={selectedStage}
          stageItems={stageItems}
          pendingActions={pendingActions}
          onTriggerStageAction={handleTriggerStageAction}
        />

        <ClientIdvStudioPanel
          workItems={workItems}
          currentStageId={currentStageId}
          progress={progress}
          onSelectStage={setSelectedStageId}
        />
      </div>

      <ClientIdvModalHost
        activeModal={activeModal}
        direcionarTab={direcionarTab}
        onClose={() => {
          setActiveModal(null);
          fetchPortal();
        }}
      />
    </div>
  );
}

export default function Home() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 h-full items-center justify-center text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--color-veronna-navy)]/50">
          Carregando Identidade Visual...
        </div>
      }
    >
      <ClientIdvPortalShell />
    </Suspense>
  );
}
