'use client';

import React from 'react';
import { Lock, Unlock } from 'lucide-react';
import { ProjectAssetsManager } from '@/components/admin/ProjectAssetsManager';
import RevealCeremonyAdmin from '@/components/admin/RevealCeremonyAdmin';

interface IdvDeliveryVaultTabProps {
  project: any;
  isCofreUnlocked: boolean;
  onUnlockVault: () => void;
  onUpdateProject: () => void;
}

export function IdvDeliveryVaultTab({
  project,
  isCofreUnlocked,
  onUnlockVault,
  onUpdateProject,
}: IdvDeliveryVaultTabProps) {
  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]">
            Encerramento & Handover
          </span>
          <h2 className="font-elegant text-2xl text-[var(--color-veronna-grafite)]">
            Cerimônia de Revelação & Cofre Digital
          </h2>
        </div>

        <button
          type="button"
          onClick={onUnlockVault}
          disabled={isCofreUnlocked}
          className={`px-4 py-2 rounded-full text-[10.5px] font-bold uppercase tracking-[0.14em] inline-flex items-center gap-2 border transition-colors ${
            isCofreUnlocked
              ? 'bg-[#1F513F]/10 border-[#1F513F]/25 text-[#1F513F]'
              : 'bg-[#FAF7F2] border-[var(--color-veronna-navy)]/20 text-[var(--color-veronna-navy)] hover:bg-[var(--color-veronna-navy)] hover:text-white cursor-pointer'
          }`}
        >
          {isCofreUnlocked ? <Unlock size={13} /> : <Lock size={13} />}
          <span>{isCofreUnlocked ? 'Cofre Liberado ao Cliente' : 'Liberar Cofre Manualmente'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <div className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-6">
          <RevealCeremonyAdmin project={project} onUpdate={onUpdateProject} />
        </div>

        <div className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-6 space-y-3">
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]">
            Entrega Final
          </span>
          <ProjectAssetsManager projectId={project.id} />
        </div>
      </div>
    </div>
  );
}
