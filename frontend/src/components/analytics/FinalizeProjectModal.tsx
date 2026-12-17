// src/components/analytics/FinalizeProjectModal.tsx
'use client';

import React from 'react';
import { Archive, Loader2, ShieldCheck, X } from 'lucide-react';
import type { WalletEntity } from './analyticsTypes';

interface FinalizeProjectModalProps {
  entity: WalletEntity | null;
  isSubmitting: boolean;
  onClose: () => void;
  onConfirm: (entity: WalletEntity) => Promise<boolean> | void;
}

export const FinalizeProjectModal: React.FC<FinalizeProjectModalProps> = ({
  entity,
  isSubmitting,
  onClose,
  onConfirm,
}) => {
  if (!entity) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="finalize-project-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B192B]/60 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-[1.5rem] bg-[#FAF7F2] dark:bg-[#0F2136] border border-[#142C48]/15 dark:border-white/15 shadow-2xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#8E0B1A]/12 text-[#8E0B1A] dark:text-[#F28B95] flex items-center justify-center shrink-0">
              <Archive className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#142C48]/55 dark:text-[#B9D1E3]/70">
                Encerramento · {entity.label}
              </span>
              <h3
                id="finalize-project-title"
                className="font-elegant text-xl text-[#142C48] dark:text-[#F2ECE3] truncate"
              >
                {entity.kind === 'agency'
                  ? `Finalizar projeto com ${entity.name}?`
                  : `Finalizar projeto de ${entity.name}?`}
              </h3>
            </div>
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-full text-[#142C48]/50 hover:text-[#142C48] dark:text-white/50 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl p-3.5 bg-emerald-500/10 border border-emerald-600/25 flex items-start gap-2.5 text-xs text-emerald-900 dark:text-emerald-200">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-300" />
          <p className="leading-relaxed">
            <strong>
              {entity.kind === 'agency'
                ? 'A agência e seus subclientes permanecem salvos na base e no CRM.'
                : 'O cliente permanece salvo na base e no CRM.'}
            </strong>{' '}
            Apenas este projeto deixará de ficar ativo no Atelier e poderá ser reativado quando necessário em <em>Finalizados</em>.
          </p>
        </div>

        <p className="text-xs leading-relaxed text-[#142C48]/75 dark:text-[#E8E3DD]/75">
          {entity.openCount > 0
            ? `${entity.openCount} demanda(s) em aberto vinculada(s) a este projeto e eventuais cronômetros ativos serão encerrados para limpar o Focus, Home e Analytics.`
            : 'O projeto sairá imediatamente da carteira ativa do Analytics sem apagar seu histórico.'}
        </p>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="px-4 py-2 rounded-full text-xs font-semibold text-[#142C48]/75 dark:text-[#E8E3DD]/75 hover:bg-black/5 dark:hover:bg-white/10 transition cursor-pointer disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => void onConfirm(entity)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-[#8E0B1A] text-white hover:bg-[#730815] transition cursor-pointer disabled:opacity-60"
          >
            {isSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Archive className="w-3.5 h-3.5" />}
            <span>Finalizar projeto</span>
          </button>
        </div>
      </div>
    </div>
  );
};
