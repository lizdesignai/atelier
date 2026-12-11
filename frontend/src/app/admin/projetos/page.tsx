'use client';

import React, { Suspense, useState } from 'react';
import { FolderKanban, Loader2 } from 'lucide-react';
import { TaskDrawer } from '@/components/tessera/TaskDrawer';
import { useDynamicTitle } from '@/hooks/useDynamicTitle';
import { IdvBriefingTab } from '@/components/projetos/IdvBriefingTab';
import { IdvDeliveryVaultTab } from '@/components/projetos/IdvDeliveryVaultTab';
import { IdvDirecionarTab } from '@/components/projetos/IdvDirecionarTab';
import { IdvOverviewTrailTab } from '@/components/projetos/IdvOverviewTrailTab';
import { IdvWorkspaceHeader, type IdvTabId } from '@/components/projetos/IdvWorkspaceHeader';
import { showIdvToast, useIdvWorkspace } from '@/components/projetos/useIdvWorkspace';

function IdvWorkspaceShell() {
  const ws = useIdvWorkspace();
  const [activeTab, setActiveTab] = useState<IdvTabId>('trilha');
  const [selectedWorkItemId, setSelectedWorkItemId] = useState<string | null>(null);

  useDynamicTitle({
    projectName: ws.currentProject?.profiles?.nome,
    tabName: 'Identidade Visual',
  });

  if (ws.isLoadingProjects) {
    return (
      <div className="flex flex-col h-[calc(100vh-120px)] items-center justify-center gap-3">
        <Loader2 size={26} className="animate-spin text-[var(--color-veronna-navy)]" />
        <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--color-veronna-navy)]/55">
          Carregando Studio Veronna · Identidade Visual
        </span>
      </div>
    );
  }

  if (!ws.currentProject || !ws.activeProjectId) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-120px)] gap-3 opacity-55">
        <FolderKanban size={36} className="text-[var(--color-veronna-navy)]" />
        <h2 className="font-elegant text-3xl text-[var(--color-veronna-grafite)]">
          Nenhum projeto de Identidade Visual ativo
        </h2>
        <p className="text-xs text-[var(--color-veronna-grafite)]/60">
          Ative o produto Identidade Visual na carteira do CRM para iniciar a trilha.
        </p>
      </div>
    );
  }

  const projectName = ws.currentProject.profiles?.nome || ws.currentProject.profiles?.empresa || 'Cliente';

  return (
    <div className="h-[calc(100dvh-64px)] flex flex-col overflow-hidden bg-[#FAF7F2]">
      <div className="shrink-0 w-full max-w-[1440px] mx-auto px-4 sm:px-8 pt-6 pb-3">
        <IdvWorkspaceHeader
          projects={ws.projects}
          currentProject={ws.currentProject}
          activeProjectId={ws.activeProjectId}
          activeTab={activeTab}
          isTogglingStatus={ws.isTogglingStatus}
          onSelectProject={ws.selectProject}
          onSelectTab={setActiveTab}
          onMarkDelivered={() => ws.handleStatusTransition('deliver')}
          onArchiveProject={() => ws.handleStatusTransition('archive')}
          onReactivateProject={() => ws.handleStatusTransition('reactivate')}
        />
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar">
        <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-8 pt-4 pb-16">
          {ws.isLoadingWorkspace ? (
            <div className="py-16 flex items-center justify-center gap-2 text-xs text-[var(--color-veronna-navy)]/60">
              <Loader2 size={18} className="animate-spin" />
              <span>Sincronizando Trilha & Dossiê no Tessera...</span>
            </div>
          ) : (
            <>
              {activeTab === 'trilha' && (
                <IdvOverviewTrailTab
                  project={ws.currentProject}
                  workItems={ws.workItems}
                  deadlineDate={ws.deadlineDate}
                  contractUrl={ws.contractUrl}
                  isUploadingContract={ws.isUploadingContract}
                  isGeneratingTrail={ws.isGeneratingTrail}
                  onDeadlineChange={ws.handleDeadlineChange}
                  onStageChange={ws.handleStageChange}
                  onContractUpload={ws.handleContractUpload}
                  onContractClear={ws.handleContractClear}
                  onGenerateTrail={ws.handleGenerateTrail}
                  onAddLinkpageStage={ws.handleAddLinkpageStage}
                  onOpenWorkItem={id => setSelectedWorkItemId(id)}
                />
              )}

              {activeTab === 'briefing' && (
                <IdvBriefingTab
                  projectName={projectName}
                  clientBriefing={ws.clientBriefing}
                  briefingAiInsight={ws.briefingAiInsight}
                  competitorsData={ws.competitorsData}
                  isGeneratingInsight={ws.isGeneratingBriefingInsight}
                  isSyncingCompetitors={ws.isSyncingCompetitors}
                  isGeneratingPdf={ws.isGeneratingPdf}
                  onReturnBriefing={ws.handleReturnBriefing}
                  onGenerateInsight={ws.handleGenerateBriefingInsight}
                  onSyncCompetitors={ws.handleSyncCompetitors}
                  onDownloadPdf={ws.handleDownloadBriefingPdf}
                />
              )}

              {activeTab === 'direcionar' && (
                <IdvDirecionarTab
                  projectId={ws.activeProjectId}
                  projectName={projectName}
                  clientMoodboard={ws.clientMoodboard}
                  adminRefs={ws.adminRefs}
                  curadoriaAiInsight={ws.curadoriaAiInsight}
                  isGeneratingInsight={ws.isGeneratingCuradoriaInsight}
                  isGeneratingPdf={ws.isGeneratingCuradoriaPdf}
                  isSendingRef={ws.isSendingRef}
                  newRefTitle={ws.newRefTitle}
                  newRefImagePreviews={ws.newRefImagePreviews}
                  setNewRefTitle={ws.setNewRefTitle}
                  onMultiImageUpload={ws.handleMultiImageUploadRef}
                  onRemoveRefImage={ws.handleRemoveRefImage}
                  onAddAdminRef={ws.handleAddAdminRef}
                  onRemoveAdminRef={ws.handleRemoveAdminRef}
                  onGenerateCuradoriaInsight={ws.handleGenerateCuradoriaInsight}
                  onDownloadCuradoriaPdf={ws.handleDownloadCuradoriaPdf}
                  onTaskUpdate={ws.refreshWorkspace}
                />
              )}

              {activeTab === 'entrega' && (
                <IdvDeliveryVaultTab
                  project={ws.currentProject}
                  isCofreUnlocked={ws.isCofreUnlocked}
                  onUnlockVault={() => {
                    ws.setIsForceUnlocked(true);
                    showIdvToast('Acesso ao Cofre liberado manualmente.');
                  }}
                  onUpdateProject={ws.refreshWorkspace}
                />
              )}
            </>
          )}
        </div>
      </div>

      <TaskDrawer
        itemId={selectedWorkItemId}
        onClose={() => setSelectedWorkItemId(null)}
        onUpdated={ws.refreshWorkspace}
      />
    </div>
  );
}

export default function ProjetosAdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[calc(100vh-120px)] items-center justify-center text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--color-veronna-navy)]/50">
          Carregando Identidade Visual...
        </div>
      }
    >
      <IdvWorkspaceShell />
    </Suspense>
  );
}
