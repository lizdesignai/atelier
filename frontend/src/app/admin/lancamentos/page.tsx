'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { Loader2, Rocket } from 'lucide-react';
import { TaskDrawer } from '@/components/tessera/TaskDrawer';
import { LaunchComplianceTab } from '@/components/lancamentos/LaunchComplianceTab';
import { LaunchDiagnosticsTab } from '@/components/lancamentos/LaunchDiagnosticsTab';
import { LaunchDocumentsTab } from '@/components/lancamentos/LaunchDocumentsTab';
import { LaunchKpisTab } from '@/components/lancamentos/LaunchKpisTab';
import { LaunchMacrophasesTab } from '@/components/lancamentos/LaunchMacrophasesTab';
import { LaunchWorkspaceHeader, type LaunchTabId } from '@/components/lancamentos/LaunchWorkspaceHeader';
import { useLaunchWorkspace } from '@/components/lancamentos/useLaunchWorkspace';

function LaunchWorkspaceShell() {
  const ws = useLaunchWorkspace();
  const [activeTab, setActiveTab] = useState<LaunchTabId>('trilha');
  const [selectedWorkItemId, setSelectedWorkItemId] = useState<string | null>(null);

  if (ws.isLoadingList) {
    return (
      <div className="flex flex-col flex-1 h-full items-center justify-center gap-3">
        <Loader2 size={26} className="animate-spin text-[var(--color-veronna-navy)]" />
        <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--color-veronna-navy)]/55">
          Carregando Mesa de Lançamento · SLA
        </span>
      </div>
    );
  }

  if (ws.portfolio.length === 0 || !ws.activeProjectId) {
    return (
      <div className="flex flex-col items-center justify-center flex-1 h-full gap-3 text-center px-6">
        <Rocket size={36} className="text-[#7C2D12]" />
        <h2 className="font-elegant text-3xl text-[var(--color-atelier-grafite)]">
          Nenhum projeto de Fórmula de Lançamento ativo
        </h2>
        <p className="text-xs text-[var(--color-atelier-grafite)]/65 max-w-md">
          Ative o produto <strong>Fórmula de Lançamento</strong> em um cliente ou contrato no CRM para inicializar as macrofases 00–09 no Tessera.
        </p>
        <Link
          href="/admin/clientes"
          className="px-4 py-2 rounded-xl bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-xs font-bold"
        >
          Ir para Carteira CRM
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 w-full max-w-[1440px] mx-auto h-full min-h-0 overflow-hidden px-1 sm:px-4 pt-1 pb-10">
      <LaunchWorkspaceHeader
        portfolio={ws.portfolio}
        activeProjectId={ws.activeProjectId}
        dossier={ws.dossier}
        activeTab={activeTab}
        onSelectProject={ws.selectProject}
        onSelectTab={setActiveTab}
      />

      {ws.isLoadingDossier || !ws.dossier ? (
        <div className="flex-1 flex items-center justify-center gap-2 text-xs text-[var(--color-atelier-grafite)]/60">
          <Loader2 size={18} className="animate-spin" />
          <span>Sincronizando Blueprint, Documentos e Tessera...</span>
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {activeTab === 'trilha' && (
            <LaunchMacrophasesTab
              dossier={ws.dossier}
              isSaving={ws.isSaving}
              complianceOverridePrompt={ws.complianceOverridePrompt}
              onDismissCompliancePrompt={() => {
                ws.setComplianceOverridePrompt(null);
                setActiveTab('conformidade');
              }}
              onApproveGate={(code) =>
                ws.patchBlueprint(
                  { gateAction: { macrophaseCode: code, action: 'approve' } },
                  `Critério de passagem da Macrofase ${code} aprovado.`,
                )
              }
              onPromotePhase={(code, forceComplianceOverride) =>
                ws.patchBlueprint(
                  {
                    gateAction: {
                      macrophaseCode: code,
                      action: 'promote',
                      ...(forceComplianceOverride ? { forceComplianceOverride: true } : {}),
                    },
                  },
                  `Demandas da Macrofase ${code} liberadas no Focus.`,
                )
              }
              onInspectWorkItem={(id) => setSelectedWorkItemId(id)}
            />
          )}

          {activeTab === 'diagnostico' && (
            <LaunchDiagnosticsTab
              dossier={ws.dossier}
              isSaving={ws.isSaving}
              onSaveStrategy={ws.saveReadinessAndArchitecture}
              onInjectAnnexes={ws.injectArchitectureAnnexes}
            />
          )}

          {activeTab === 'documentos' && (
            <LaunchDocumentsTab
              dossier={ws.dossier}
              isSaving={ws.isSaving}
              onUpdateDocument={ws.updateDocument}
            />
          )}

          {activeTab === 'conformidade' && (
            <LaunchComplianceTab
              dossier={ws.dossier}
              isSaving={ws.isSaving}
              onSaveCompliance={(checks) =>
                ws.patchBlueprint({ compliance_checks: checks }, 'Checklist de conformidade atualizado.')
              }
            />
          )}

          {activeTab === 'indicadores' && (
            <LaunchKpisTab
              dossier={ws.dossier}
              isSaving={ws.isSaving}
              onCreateSnapshot={ws.createKpiSnapshot}
              onDeleteSnapshot={ws.deleteKpiSnapshot}
            />
          )}
        </div>
      )}

      <TaskDrawer
        itemId={selectedWorkItemId}
        variant="modal"
        onClose={() => setSelectedWorkItemId(null)}
        onUpdated={ws.refreshDossier}
      />
    </div>
  );
}

export default function LancamentosAdminPage() {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 h-full items-center justify-center text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--color-veronna-navy)]/50">
          Carregando Lançamentos...
        </div>
      }
    >
      <LaunchWorkspaceShell />
    </Suspense>
  );
}
