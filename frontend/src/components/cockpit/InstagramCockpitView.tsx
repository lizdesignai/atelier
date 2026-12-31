'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { ClientEditorialCalendarModal } from './ClientEditorialCalendarModal';
import { CockpitCreativeLightbox } from './CockpitCreativeLightbox';
import { CockpitCurationShowcase } from './CockpitCurationShowcase';
import { CockpitEditorialHeader } from './CockpitEditorialHeader';
import { CockpitEditorialTimeline } from './CockpitEditorialTimeline';
import { CockpitRitualModals } from './CockpitRitualModals';
import { InstagramTelemetryDrawer } from './InstagramTelemetryDrawer';
import { showCockpitToast, type useCockpitController } from './useCockpitController';

const MissionsVaultModal = dynamic(() => import('../MissionsVaultModal'), { ssr: false });
const AdvancedInstagramMetricsModal = dynamic(() => import('../AdvancedInstagramMetricsModal'), { ssr: false });

type CockpitController = ReturnType<typeof useCockpitController>;

export function InstagramCockpitView({ ctrl }: { ctrl: CockpitController }) {
  const unlockedItems = ctrl.items.filter(i => !i.isLocked);
  const activeIdx = ctrl.activeLightboxId
    ? unlockedItems.findIndex(i => i.id === ctrl.activeLightboxId)
    : -1;
  const activeItem = activeIdx >= 0 ? unlockedItems[activeIdx] : null;

  return (
    <div className="w-full max-w-[1380px] mx-auto px-4 sm:px-8 pt-4 pb-28 space-y-12">
      <CockpitEditorialHeader
        greeting={ctrl.greeting}
        clientName={ctrl.clientName}
        project={ctrl.project}
        cycleMonthInfo={ctrl.cycleMonthInfo}
        currentUsername={ctrl.currentUsername}
        currentAvatarUrl={ctrl.currentAvatarUrl}
        instagramAnalytics={ctrl.instagramAnalytics}
        isSyncingInstagram={ctrl.isSyncingInstagram}
        isSavingUsername={ctrl.isSavingUsername}
        onSaveUsername={ctrl.saveInstagramUsername}
        onManualSync={ctrl.syncInstagram}
        onOpenTelemetry={() => ctrl.setIsTelemetryOpen(true)}
        onOpenCycleGovernance={() => ctrl.setIsCycleModalOpen(true)}
      />

      <CockpitCurationShowcase
        items={ctrl.items}
        editorialPlan={ctrl.editorialPlan}
        monthlyPlan={ctrl.monthlyPlan}
        currentFocus={ctrl.currentFocus}
        busyItemId={ctrl.busyItemId}
        pulseAnswered={Boolean(ctrl.presencaData?.cycle?.pulse_answered_at)}
        pulseObjective={ctrl.presencaData?.cycle?.objective}
        isDownloadingPdf={ctrl.isDownloadingPdf}
        pendingMissions={ctrl.pendingMissions}
        onOpenCalendar={() => ctrl.setIsEditorialCalendarOpen(true)}
        onInspectItem={id => ctrl.setActiveLightboxId(id)}
        onQuickApprove={id => ctrl.mutateItemDecision({ itemId: id, action: 'approve' })}
        onOpenPulse={() => ctrl.setIsPulseModalOpen(true)}
        onDownloadPulsePdf={ctrl.downloadDirecionamentoPdf}
        onOpenMissions={() => ctrl.setIsMissionsModalOpen(true)}
        onOpenLegacyPdf={url => ctrl.setPreviewPdfUrl(url)}
        onApproveLegacyPlan={ctrl.approveLegacyPlan}
      />

      <CockpitEditorialTimeline
        items={ctrl.items}
        cycleMonthInfo={ctrl.cycleMonthInfo}
        allCycles={Array.isArray(ctrl.presencaData?.allCycles) ? ctrl.presencaData.allCycles : []}
        selectedCycleId={ctrl.selectedCycleId}
        isSwitchingCycle={ctrl.isSwitchingCycle}
        onSwitchCycle={ctrl.switchCycle}
        onSelectItem={id => ctrl.setActiveLightboxId(id)}
        onBlockedClick={days =>
          showCockpitToast(`Esta entrega será liberada para avaliação em ${days} dia${days > 1 ? 's' : ''}.`)
        }
      />

      {/* Theatre Lightbox Unificado */}
      <CockpitCreativeLightbox
        item={activeItem}
        itemIndex={Math.max(0, activeIdx)}
        totalItems={unlockedItems.length}
        areFoundationalApproved={ctrl.areFoundationalApproved}
        isBusy={Boolean(activeItem && ctrl.busyItemId === activeItem.id)}
        onClose={() => ctrl.setActiveLightboxId(null)}
        onPrevItem={() => {
          if (!unlockedItems.length) return;
          const prev = activeIdx > 0 ? activeIdx - 1 : unlockedItems.length - 1;
          ctrl.setActiveLightboxId(unlockedItems[prev].id);
        }}
        onNextItem={() => {
          if (!unlockedItems.length) return;
          const next = activeIdx < unlockedItems.length - 1 ? activeIdx + 1 : 0;
          ctrl.setActiveLightboxId(unlockedItems[next].id);
        }}
        onApprove={(id, optionalComment) =>
          ctrl.mutateItemDecision({ itemId: id, action: 'approve', comment: optionalComment })
        }
        onRequestAdjust={(id, comment, adjustType) =>
          ctrl.mutateItemDecision({ itemId: id, action: 'request_adjust', comment, adjustType })
        }
        onComment={(id, comment) =>
          ctrl.mutateItemDecision({ itemId: id, action: 'comment', comment })
        }
      />

      {/* Calendário Editorial Interativo (Corrigido dentro do escopo Instagram!) */}
      {ctrl.isEditorialCalendarOpen && (
        <ClientEditorialCalendarModal
          plan={ctrl.editorialPlan}
          onClose={() => ctrl.setIsEditorialCalendarOpen(false)}
          onApproved={() => {
            ctrl.setEditorialPlan(prev => (prev ? { ...prev, status: 'approved' } : prev));
            showCockpitToast('Pauta editorial aprovada! As entregas entraram em produção.');
            ctrl.refreshCockpit({ silent: true });
          }}
          onAdjustRequested={() => {
            ctrl.setEditorialPlan(prev => (prev ? { ...prev, status: 'adjust_requested' } : prev));
            showCockpitToast('Solicitação de ajuste encaminhada à direção.');
            ctrl.refreshCockpit({ silent: true });
          }}
        />
      )}

      {/* Gaveta Lateral de Telemetria do Instagram */}
      <InstagramTelemetryDrawer
        isOpen={ctrl.isTelemetryOpen}
        onClose={() => ctrl.setIsTelemetryOpen(false)}
        currentUsername={ctrl.currentUsername}
        instagramAnalytics={ctrl.instagramAnalytics}
        isSyncing={ctrl.isSyncingInstagram}
        onSync={ctrl.syncInstagram}
        onOpenAdvancedMetrics={() => ctrl.setIsAdvancedMetricsOpen(true)}
      />

      <CockpitRitualModals
        isPulseOpen={ctrl.isPulseModalOpen}
        onClosePulse={() => ctrl.setIsPulseModalOpen(false)}
        pulseAnswers={ctrl.pulseAnswers}
        onChangePulseAnswers={ctrl.setPulseAnswers}
        pulseAnswered={Boolean(ctrl.presencaData?.cycle?.pulse_answered_at)}
        isSubmittingPulse={ctrl.isSubmittingPulse}
        onSubmitPulse={ctrl.submitPulse}
        isDownloadingPdf={ctrl.isDownloadingPdf}
        onDownloadPulsePdf={ctrl.downloadDirecionamentoPdf}
        isCycleOpen={ctrl.isCycleModalOpen}
        onCloseCycle={() => ctrl.setIsCycleModalOpen(false)}
        presencaData={ctrl.presencaData}
        previewPdfUrl={ctrl.previewPdfUrl}
        onClosePreviewPdf={() => ctrl.setPreviewPdfUrl(null)}
        showNpsModal={ctrl.showNpsModal}
        onCloseNps={() => ctrl.setShowNpsModal(false)}
        onSubmitNps={ctrl.submitNps}
        showUpsellModal={ctrl.showUpsellModal}
        onCloseUpsell={() => ctrl.setShowUpsellModal(false)}
        onAcceptUpsell={ctrl.acceptUpsell}
      />

      <MissionsVaultModal
        isOpen={ctrl.isMissionsModalOpen}
        onClose={() => ctrl.setIsMissionsModalOpen(false)}
        projectId={ctrl.project?.id}
        clientId={ctrl.clientId}
        clientName={ctrl.clientName}
      />

      <AdvancedInstagramMetricsModal
        isOpen={ctrl.isAdvancedMetricsOpen}
        onClose={() => ctrl.setIsAdvancedMetricsOpen(false)}
        analytics={ctrl.instagramAnalytics}
        presencaData={ctrl.presencaData}
        onSync={ctrl.syncInstagram}
        isSyncing={ctrl.isSyncingInstagram}
      />
    </div>
  );
}
