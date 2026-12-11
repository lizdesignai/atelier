'use client';

import React, { Suspense } from 'react';
import { FolderKanban, Loader2 } from 'lucide-react';
import { ClientIdvHeader } from '@/components/client-idv/ClientIdvHeader';
import { ClientIdvJourneyTrail } from '@/components/client-idv/ClientIdvJourneyTrail';
import { ClientIdvMagazineStageCard } from '@/components/client-idv/ClientIdvMagazineCard';
import { ClientIdvSneakPeekCard } from '@/components/client-idv/ClientIdvSneakPeekCard';
import { ClientIdvMobileExperience } from '@/components/client-idv/ClientIdvMobileExperience';
import { ClientIdvMobileSheets } from '@/components/client-idv/ClientIdvMobileSheets';
import { ClientIdvModalHost } from '@/components/client-idv/ClientIdvModalHost';
import { ClientIdvQuickDeck } from '@/components/client-idv/ClientIdvQuickDeck';
import { ClientIdvStageCanvas } from '@/components/client-idv/ClientIdvStageCanvas';
import { ClientIdvStudioPanel } from '@/components/client-idv/ClientIdvStudioPanel';
import { useClientIdvPortal } from '@/components/client-idv/useClientIdvPortal';

function ClientIdvPortalShell() {
  const p = useClientIdvPortal();

  if (p.isLoading) {
    return (
      <div className="flex flex-1 h-full items-center justify-center gap-3">
        <Loader2 size={24} className="animate-spin text-[var(--color-veronna-navy)]" />
        <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--color-veronna-navy)]/55">
          Preparando seu Atelier...
        </span>
      </div>
    );
  }

  if (!p.payload?.project) {
    return (
      <div className="flex flex-col items-center justify-center flex-1 h-full gap-3 text-center px-6 opacity-75">
        <FolderKanban size={36} className="text-[var(--color-veronna-navy)]" />
        <h1 className="font-elegant text-3xl text-[var(--color-veronna-grafite)]">
          Sua marca está prestes a iniciar a jornada
        </h1>
        <p className="text-xs text-[var(--color-veronna-grafite)]/65 max-w-md">
          Assim que o estúdio ativar sua trilha criativa, você acompanhará aqui cada capítulo em tempo real.
        </p>
      </div>
    );
  }

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const clientFirstName = p.payload.client?.nome?.trim().split(/\s+/)[0] || 'Cliente';
  const brandName = p.payload.client?.empresa || p.payload.client?.nome || 'Sua Marca';
  const safeDesktopIdx = Math.min(p.desktopCoverIndex, p.studioUpdates.length);
  const coverPhoto = p.studioUpdates.find(u => u.image_url)?.image_url || null;
  const stagePending =
    p.pendingActions.find(a => a.stageId === p.selectedStage.id) || p.pendingActions[0] || null;

  return (
    <div className="flex flex-col gap-3 w-full max-w-[1400px] mx-auto lg:h-full lg:min-h-0 lg:overflow-hidden px-2 sm:px-4 pt-1 pb-20 lg:pb-12">
      <ClientIdvMobileExperience
        greeting={greeting}
        clientFirstName={clientFirstName}
        brandName={brandName}
        isPreview={p.payload.isPreview}
        countdown={p.countdown}
        currentStageId={p.currentStageId}
        selectedStage={p.selectedStage}
        pendingStageIds={p.pendingStageIds}
        pendingActions={p.pendingActions}
        activeItem={p.activeSpotlightItem}
        presentationMilestone={p.presentationMilestone}
        studioUpdates={p.studioUpdates}
        onSelectStage={p.setSelectedStageId}
        onTriggerStageAction={p.handleTriggerStageAction}
        onReactToUpdate={p.handleReactToUpdate}
        onOpenSheet={tab => {
          p.setSheetTab(tab);
          p.setSheetOpen(true);
        }}
      />

      <div className="hidden lg:flex lg:flex-col lg:flex-1 lg:min-h-0 lg:overflow-hidden gap-3">
        <ClientIdvHeader
          greeting={greeting}
          clientFirstName={clientFirstName}
          isPreview={p.payload.isPreview}
          brandName={brandName}
          countdown={p.countdown}
          pendingCount={p.pendingActions.length}
        />

        <ClientIdvJourneyTrail
          currentStageId={p.currentStageId}
          selectedStageId={p.selectedStageId}
          pendingStageIds={p.pendingStageIds}
          onSelectStage={p.setSelectedStageId}
        />

        <div className="flex-1 min-h-0 grid grid-cols-12 gap-5 items-stretch overflow-hidden">
          <div className="col-span-4 flex flex-col items-center justify-center gap-2 min-h-0 overflow-hidden py-1">
            <div className="h-full max-h-full aspect-[9/16] max-w-full flex items-center justify-center">
              {safeDesktopIdx === 0 ? (
                <ClientIdvMagazineStageCard
                  brandName={brandName}
                  stage={p.selectedStage}
                  currentStageId={p.currentStageId}
                  activeItem={p.activeSpotlightItem}
                  pendingAction={stagePending}
                  presentationMilestone={p.presentationMilestone}
                  coverImageUrl={coverPhoto}
                  onTrigger={
                    p.selectedStage.actionKind
                      ? () => p.handleTriggerStageAction(p.selectedStage)
                      : undefined
                  }
                />
              ) : (
                <ClientIdvSneakPeekCard
                  update={p.studioUpdates[safeDesktopIdx - 1]}
                  onReact={p.handleReactToUpdate}
                />
              )}
            </div>

            {p.studioUpdates.length > 0 && (
              <div className="shrink-0 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => p.setDesktopCoverIndex(0)}
                  className={`px-2.5 py-0.5 rounded-full text-[9.5px] font-bold uppercase tracking-wider cursor-pointer ${
                    safeDesktopIdx === 0
                      ? 'bg-[var(--color-veronna-navy)] text-white'
                      : 'bg-white/80 text-[var(--color-veronna-grafite)]/70'
                  }`}
                >
                  Capa
                </button>
                {p.studioUpdates.slice(0, 4).map((u, idx) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => p.setDesktopCoverIndex(idx + 1)}
                    className={`px-2.5 py-0.5 rounded-full text-[9.5px] font-bold uppercase tracking-wider cursor-pointer ${
                      safeDesktopIdx === idx + 1
                        ? 'bg-[var(--color-veronna-navy)] text-white'
                        : 'bg-white/80 text-[var(--color-veronna-grafite)]/70'
                    }`}
                  >
                    Bastidor {idx + 1}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="col-span-8 grid grid-cols-12 gap-4 min-h-0 overflow-hidden">
            <ClientIdvStageCanvas
              currentStageId={p.currentStageId}
              selectedStage={p.selectedStage}
              stageItems={p.stageItems}
              pendingActions={p.pendingActions}
              presentationMilestone={p.presentationMilestone}
              onTriggerStageAction={p.handleTriggerStageAction}
            />

            <ClientIdvStudioPanel
              workItems={p.workItems}
              currentStageId={p.currentStageId}
              progress={p.progress}
              onSelectStage={p.setSelectedStageId}
              onOpenDocuments={() => {
                p.setSheetTab('documentos');
                p.setSheetOpen(true);
              }}
            />
          </div>
        </div>
      </div>

      <ClientIdvQuickDeck
        mode={p.quickDeckMode}
        curadoriaItems={p.payload.curadoriaItems}
        territoryEvaluation={p.payload.territoryEvaluation}
        onClose={() => p.setQuickDeckMode(null)}
        onCompleted={p.fetchPortal}
        onOpenFullDirecionar={tab => p.openDirecionar(tab)}
      />

      <ClientIdvMobileSheets
        open={p.sheetOpen}
        activeTab={p.sheetTab}
        onChangeTab={p.setSheetTab}
        onClose={() => p.setSheetOpen(false)}
        workItems={p.workItems}
        project={p.payload.project}
        latestDirecionamento={p.payload.signals.latestDirecionamento}
        onSelectStage={p.setSelectedStageId}
        onOpenDirecionar={p.openDirecionar}
      />

      <ClientIdvModalHost
        activeModal={p.activeModal}
        direcionarTab={p.direcionarTab}
        onClose={() => {
          p.setActiveModal(null);
          p.fetchPortal();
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
