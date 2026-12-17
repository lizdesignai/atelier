// src/app/admin/analytics/page.tsx
'use client';

import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { TaskDrawer } from '@/components/tessera/TaskDrawer';
import { AnalyticsHeader } from '@/components/analytics/AnalyticsHeader';
import { AgencyTrelloDrawer } from '@/components/analytics/AgencyTrelloDrawer';
import { BulkActionDock } from '@/components/analytics/BulkActionDock';
import { EntityOperationsPane } from '@/components/analytics/EntityOperationsPane';
import { FinalizeProjectModal } from '@/components/analytics/FinalizeProjectModal';
import { LiveExecutionStrip } from '@/components/analytics/LiveExecutionStrip';
import { LiveQueueSidebar } from '@/components/analytics/LiveQueueSidebar';
import { RoutingAndSkillsModal } from '@/components/analytics/RoutingAndSkillsModal';
import { UnifiedWalletRail } from '@/components/analytics/UnifiedWalletRail';
import { UnifiedWorkComposerModal } from '@/components/analytics/UnifiedWorkComposerModal';
import type { ComposerMode, WalletEntity } from '@/components/analytics/analyticsTypes';
import { isItemOpen } from '@/components/analytics/analyticsGrouping';
import { useAnalyticsHub } from '@/components/analytics/useAnalyticsHub';
import { broadcastOpsSync } from '@/lib/ops/opsBroadcast';

type MobilePane = 'wallet' | 'entity' | 'queue';

export default function AnalyticsPage() {
  const hub = useAnalyticsHub();
  const [mobilePane, setMobilePane] = useState<MobilePane>('entity');
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerMode, setComposerMode] = useState<ComposerMode>('demand');
  const [routingModalOpen, setRoutingModalOpen] = useState(false);
  const [agencyDrawerOpen, setAgencyDrawerOpen] = useState(false);
  const [projectToFinalize, setProjectToFinalize] = useState<WalletEntity | null>(null);

  if (hub.isLoading && !hub.payload) {
    return (
      <div className="flex h-[calc(100vh-80px)] items-center justify-center gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-[var(--color-atelier-terracota)]" />
        <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--color-atelier-grafite)]/60">
          Sincronizando Operação em Tempo Real
        </span>
      </div>
    );
  }

  if (!hub.payload) {
    return (
      <div className="flex h-[calc(100vh-80px)] flex-col items-center justify-center gap-3 px-4 text-center">
        <p className="text-sm text-[var(--color-veronna-bordo)]">
          {hub.banner?.text || 'Falha ao carregar Analytics.'}
        </p>
        <button
          type="button"
          onClick={() => hub.loadOperational(false)}
          className="px-4 py-2 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-xs font-semibold"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  const { payload } = hub;
  const openDemandsCount = payload.workItems.filter(isItemOpen).length;

  const openComposer = (mode: ComposerMode) => {
    setComposerMode(mode);
    setComposerOpen(true);
  };

  return (
    <div className="flex flex-col h-[calc(100vh-76px)] max-w-[1540px] mx-auto px-3 sm:px-6 pt-3 pb-4 gap-3 overflow-hidden">
      {hub.banner && (
        <div
          className={`shrink-0 px-4 py-2 rounded-xl border text-xs font-medium ${
            hub.banner.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-[var(--color-veronna-bordo)]/12 border-[var(--color-veronna-bordo)]/35 text-[var(--color-veronna-bordo)]'
          }`}
        >
          {hub.banner.text}
        </div>
      )}

      <AnalyticsHeader
        liveSessionsCount={hub.liveSessions.length}
        isBulkMode={hub.isBulkMode}
        isManager={payload.viewer.isManager}
        onToggleBulk={() => {
          hub.setIsBulkMode(prev => !prev);
          hub.setSelectedIds([]);
        }}
        onOpenComposer={openComposer}
        onOpenRoutingModal={() => setRoutingModalOpen(true)}
        onRefresh={() => hub.loadOperational(false)}
      />

      <LiveExecutionStrip
        sessions={hub.liveSessions}
        onInspectItem={hub.setSelectedItemId}
      />

      <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)] lg:hidden shrink-0">
        {([
          { id: 'wallet', label: `Carteira (${hub.wallet.length})` },
          { id: 'entity', label: 'Projeto' },
          { id: 'queue', label: `Fila (${openDemandsCount})` },
        ] as const).map(tab => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setMobilePane(tab.id)}
            className={`py-1.5 rounded-xl text-[11px] font-semibold transition ${
              mobilePane === tab.id
                ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2]'
                : 'text-[var(--color-atelier-grafite)]/70'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 min-h-0 flex gap-3.5 overflow-hidden">
        <div className={`${mobilePane === 'wallet' ? 'flex w-full' : 'hidden'} lg:flex lg:w-auto min-h-0`}>
          <UnifiedWalletRail
            wallet={hub.activeWallet}
            finalizedCount={hub.finalizedWallet.length}
            walletMode={hub.walletMode}
            onChangeWalletMode={hub.setWalletMode}
            selectedId={hub.selectedEntityId}
            selectedKind={hub.selectedEntityKind}
            onSelect={(id, kind) => {
              hub.selectEntity(id, kind);
              setMobilePane('entity');
            }}
          />
        </div>

        <div className={`${mobilePane === 'entity' ? 'flex' : 'hidden'} lg:flex flex-1 min-w-0 min-h-0`}>
          <EntityOperationsPane
            entity={hub.selectedEntity}
            workItems={payload.workItems}
            subclients={payload.subclients}
            selectedSubclientId={hub.selectedSubclientId}
            onSelectSubclient={hub.setSelectedSubclientId}
            isBulkMode={hub.isBulkMode}
            selectedIds={hub.selectedIds}
            onToggleSelect={hub.toggleSelectId}
            isMutating={hub.isMutating}
            isManager={payload.viewer.isManager}
            onInspectItem={hub.setSelectedItemId}
            onCompleteItem={hub.completeWorkItem}
            onAutoDeploy={hub.runAutoDeploy}
            onUpdateReleaseDay={(projectId, day) =>
              hub.runMetaMutation(
                { action: 'project:update_meta', project_id: projectId, content_release_day: day || null },
                'Dia de liberação atualizado!',
              )
            }
            onOpenComposerForEntity={() => openComposer('demand')}
            onOpenAgencyDrawer={() => setAgencyDrawerOpen(true)}
            onRequestFinalizeProject={setProjectToFinalize}
            onReactivateProject={hub.reactivateProject}
          />
        </div>

        <div className={`${mobilePane === 'queue' ? 'flex w-full' : 'hidden'} lg:flex lg:w-auto min-h-0`}>
          <LiveQueueSidebar
            workItems={payload.workItems}
            team={payload.team}
            liveSessions={hub.liveSessions}
            isBulkMode={hub.isBulkMode}
            selectedIds={hub.selectedIds}
            onToggleSelect={hub.toggleSelectId}
            onInspectItem={hub.setSelectedItemId}
          />
        </div>
      </div>

      <TaskDrawer
        itemId={hub.selectedItemId}
        variant="modal"
        onClose={() => hub.setSelectedItemId(null)}
        onUpdated={() => {
          broadcastOpsSync('analytics', 'drawer_update');
          hub.loadOperational(true);
        }}
      />

      <UnifiedWorkComposerModal
        isOpen={composerOpen}
        initialMode={composerMode}
        wallet={hub.wallet}
        subclients={payload.subclients}
        team={payload.team}
        selectedEntity={hub.selectedEntity}
        selectedSubclientId={hub.selectedSubclientId}
        isSubmitting={hub.isMutating}
        onClose={() => setComposerOpen(false)}
        onSubmit={hub.createWorkItem}
      />

      <RoutingAndSkillsModal
        isOpen={routingModalOpen}
        projects={payload.projects}
        team={payload.team}
        routingRules={payload.routingRules}
        isMutating={hub.isMutating}
        onClose={() => setRoutingModalOpen(false)}
        onMetaAction={hub.runMetaMutation}
      />

      <AgencyTrelloDrawer
        isOpen={agencyDrawerOpen}
        agency={hub.selectedEntity?.kind === 'agency' ? hub.selectedEntity.agency || null : null}
        subclients={payload.subclients}
        selectedSubclientId={hub.selectedSubclientId}
        isMutating={hub.isMutating}
        onClose={() => setAgencyDrawerOpen(false)}
        onMetaAction={hub.runMetaMutation}
        onImportCard={hub.createWorkItem}
      />

      <BulkActionDock
        selectedCount={hub.selectedIds.length}
        team={payload.team}
        isMutating={hub.isMutating}
        onBulkUpdate={opts => hub.runBulkAction('update', opts)}
        onBulkComplete={() => hub.runBulkAction('complete')}
        onBulkArchive={() => hub.runBulkAction('archive')}
        onClear={() => {
          hub.setSelectedIds([]);
          hub.setIsBulkMode(false);
        }}
      />

      <FinalizeProjectModal
        entity={projectToFinalize}
        isSubmitting={hub.isMutating}
        onClose={() => setProjectToFinalize(null)}
        onConfirm={async (entity) => {
          const ok = await hub.finalizeProject(entity);
          if (ok) setProjectToFinalize(null);
          return ok;
        }}
      />
    </div>
  );
}
