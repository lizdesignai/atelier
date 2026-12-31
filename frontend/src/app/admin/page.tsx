// src/app/admin/page.tsx
'use client';

import { useState } from 'react';
import { AtelierEditorialLoader } from '@/components/shared/AtelierEditorialLoader';
import { AccessCredentialsModal } from '@/components/clientes/AccessCredentialsModal';
import { NewProjectModal } from '@/components/clientes/NewProjectModal';
import { QgAccountsRail } from '@/components/qg/QgAccountsRail';
import { QgAgendaFollowupsView } from '@/components/qg/QgAgendaFollowupsView';
import { QgDossierPane } from '@/components/qg/QgDossierPane';
import { QgMasthead } from '@/components/qg/QgMasthead';
import { QgMeetingModal } from '@/components/qg/QgMeetingModal';
import { QgPesquisasView } from '@/components/qg/QgPesquisasView';
import { useQgWorkspace } from '@/components/qg/useQgWorkspace';

export default function AdminDashboard() {
  const qg = useQgWorkspace();
  const [mobilePane, setMobilePane] = useState<'rail' | 'dossier'>('rail');

  const handleOpenPesquisaInDossier = (pesquisa: any) => {
    const tpId = `pesq:${pesquisa.pesquisa_type}:${pesquisa.id}`;
    const ownerAcc = qg.accounts.find(acc => acc.touchpoints.some(t => t.id === tpId));
    if (ownerAcc) {
      qg.setRailFilter('todos');
      qg.selectAccount(ownerAcc);
      qg.setSelectedTouchpointId(tpId);
      qg.setActiveView('mesa');
      setMobilePane('dossier');
    }
  };

  return (
    <div className="flex flex-col min-h-full lg:h-[calc(100vh-76px)] max-w-[1540px] mx-auto px-2.5 sm:px-6 pt-2 sm:pt-3 pb-24 lg:pb-4 gap-3 overflow-y-auto lg:overflow-hidden">
      <QgMasthead
        summary={qg.summary}
        activeView={qg.activeView}
        onChangeView={qg.setActiveView}
        onJumpToRail={filter => {
          qg.setActiveView('mesa');
          qg.setRailFilter(filter);
          setMobilePane('rail');
        }}
        onOpenNewMeeting={() => qg.openMeetingModal(qg.selectedAccount)}
        onRefresh={() => void qg.fetchDashboardData()}
        isLoading={qg.isLoading}
      />

      {qg.isLoading ? (
        <AtelierEditorialLoader fullHeight />
      ) : qg.activeView === 'mesa' ? (
        <div className="flex-1 lg:min-h-0 flex gap-3 lg:overflow-hidden">
          <div className={`${mobilePane === 'rail' ? 'flex w-full' : 'hidden'} lg:flex lg:w-auto lg:min-h-0`}>
            <QgAccountsRail
              accounts={qg.railAccounts}
              totalCount={qg.accounts.length}
              selectedKey={qg.selectedAccount?.key || ''}
              railFilter={qg.railFilter}
              serviceFilter={qg.serviceFilter}
              searchTerm={qg.searchTerm}
              onSelectAccount={acc => {
                qg.selectAccount(acc);
                setMobilePane('dossier');
              }}
              onChangeRailFilter={qg.setRailFilter}
              onChangeServiceFilter={qg.setServiceFilter}
              onChangeSearch={qg.setSearchTerm}
            />
          </div>

          <div className={`${mobilePane === 'dossier' ? 'flex' : 'hidden'} lg:flex flex-1 min-w-0 lg:min-h-0`}>
            <QgDossierPane
              account={qg.selectedAccount}
              selectedTouchpointId={qg.selectedTouchpointId}
              team={qg.bridge.team}
              viewerId={qg.bridge.viewer?.id}
              isMutating={qg.isMutating}
              isGeneratingPDF={qg.isGeneratingPDF}
              onSelectTouchpoint={qg.setSelectedTouchpointId}
              onCreateProject={qg.openCreateProjectForAccount}
              onOpenMeeting={acc => qg.openMeetingModal(acc)}
              onCreateTask={qg.createFollowupTask}
              onDownloadFormularioPdf={qg.downloadFormularioPdf}
              onDownloadBriefingPdf={qg.downloadBriefingPdf}
              onDownloadMapaPdf={qg.downloadMapaPdf}
              onBackToRail={() => setMobilePane('rail')}
            />
          </div>
        </div>
      ) : (
        <div className="flex-1 lg:min-h-0 lg:overflow-y-auto custom-scrollbar pr-1">
          {qg.activeView === 'agenda' && (
            <QgAgendaFollowupsView
              bridge={qg.bridge}
              onNewMeeting={() => qg.openMeetingModal(qg.selectedAccount)}
            />
          )}
          {qg.activeView === 'nps' && (
            <QgPesquisasView
              pesquisas={qg.pesquisas}
              onOpenInDossier={handleOpenPesquisaInDossier}
            />
          )}
        </div>
      )}

      <QgMeetingModal
        account={qg.meetingModalAccount}
        accounts={qg.accounts}
        team={qg.bridge.team}
        viewerId={qg.bridge.viewer?.id}
        isProcessing={qg.isMutating}
        onClose={qg.closeMeetingModal}
        onSubmit={qg.scheduleCommercialMeeting}
      />

      <NewProjectModal
        key={qg.projectModalLaunch ? JSON.stringify(qg.projectModalLaunch) : 'closed'}
        isOpen={Boolean(qg.projectModalLaunch)}
        initialClientId={qg.projectModalLaunch?.initialClientId}
        initialNewClient={qg.projectModalLaunch?.initialNewClient}
        initialServiceType={qg.projectModalLaunch?.initialServiceType}
        availableClients={qg.availableClients}
        onClose={qg.closeProjectModal}
        onCreated={cred => void qg.handleProjectCreated(cred)}
      />

      <AccessCredentialsModal data={qg.accessPopup} onClose={() => qg.setAccessPopup(null)} />
    </div>
  );
}
