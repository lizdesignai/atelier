'use client';

import React from 'react';
import { Calendar, Check, FileText, Loader2, UploadCloud, X } from 'lucide-react';

interface IdvGovernanceBarProps {
  currentPhase: string;
  stats: { total: number; done: number; blocked: number; awaitingClient: number };
  deadlineDate: string;
  contractUrl: string;
  isUploadingContract: boolean;
  onDeadlineChange: (newDate: string) => void;
  onStageChange: (newPhase: string) => void;
  onContractUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onContractClear: () => void;
}

const IDV_PHASES = [
  { id: 'discover', num: '01', label: 'Descoberta' },
  { id: 'define', num: '02', label: 'Direcionamento' },
  { id: 'develop', num: '03', label: 'Criação' },
  { id: 'present', num: '04', label: 'Apresentação' },
  { id: 'refine', num: '05', label: 'Refinamento' },
  { id: 'deliver', num: '06', label: 'Entrega' },
  { id: 'linkpage', num: '07', label: 'Linkpage' },
];

export function IdvGovernanceBar({
  currentPhase,
  stats,
  deadlineDate,
  contractUrl,
  isUploadingContract,
  onDeadlineChange,
  onStageChange,
  onContractUpload,
  onContractClear,
}: IdvGovernanceBarProps) {
  const foundIdx = IDV_PHASES.findIndex(p => p.id === currentPhase);
  const activeIdx = foundIdx >= 0 ? foundIdx : 0;

  return (
    <div className="shrink-0 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 py-0.5">
      {/* Trilha visual das etapas fora de box */}
      <div className="flex-1 min-w-0 overflow-x-auto custom-scrollbar py-1">
        <div className="flex items-center w-full min-w-[660px]">
          {IDV_PHASES.map((ph, idx) => {
            const isActive = idx === activeIdx;
            const isCompleted = idx < activeIdx;

            return (
              <React.Fragment key={ph.id}>
                <button
                  type="button"
                  onClick={() => onStageChange(ph.id)}
                  className="inline-flex items-center gap-1.5 shrink-0 cursor-pointer group"
                >
                  {isCompleted ? (
                    <span className="w-5 h-5 rounded-full bg-[var(--color-veronna-navy)]/15 text-[var(--color-veronna-navy)] flex items-center justify-center">
                      <Check size={11} />
                    </span>
                  ) : isActive ? (
                    <span className="w-6 h-6 rounded-full bg-[var(--color-veronna-navy)] text-white text-[10px] font-bold flex items-center justify-center ring-4 ring-[var(--color-veronna-navy)]/12">
                      {ph.num}
                    </span>
                  ) : (
                    <span className="w-5 h-5 rounded-full border border-[var(--color-veronna-navy)]/20 bg-white/80 text-[var(--color-veronna-grafite)]/55 text-[9.5px] font-semibold flex items-center justify-center group-hover:border-[var(--color-veronna-navy)]/45">
                      {ph.num}
                    </span>
                  )}
                  <span
                    className={
                      isActive
                        ? 'text-[11px] font-bold tracking-wide text-[var(--color-veronna-navy)] whitespace-nowrap'
                        : isCompleted
                          ? 'text-[10.5px] font-semibold text-[var(--color-veronna-grafite)]/80 group-hover:text-[var(--color-veronna-navy)] whitespace-nowrap'
                          : 'text-[10.5px] font-medium text-[var(--color-veronna-grafite)]/50 group-hover:text-[var(--color-veronna-navy)] whitespace-nowrap'
                    }
                  >
                    {ph.label}
                  </span>
                </button>

                {idx < IDV_PHASES.length - 1 && (
                  <div
                    className={
                      idx < activeIdx
                        ? 'flex-1 h-[1.5px] min-w-[12px] mx-2 bg-[var(--color-veronna-navy)]/35 rounded-full'
                        : 'flex-1 h-[1.5px] min-w-[12px] mx-2 bg-[var(--color-veronna-navy)]/12 rounded-full'
                    }
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Controles compactos de progresso, prazo e contrato */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {stats.total > 0 && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/85 border border-[var(--color-veronna-navy)]/10 text-[11px] text-[var(--color-veronna-grafite)]/75">
            <strong className="text-[var(--color-veronna-grafite)] tabular-nums">
              {stats.done}/{stats.total}
            </strong>
            {stats.awaitingClient > 0 && (
              <span className="text-amber-700 font-semibold">· {stats.awaitingClient} cliente</span>
            )}
            {stats.blocked > 0 && (
              <span className="text-[var(--color-veronna-bordo)] font-semibold">· {stats.blocked} bloq.</span>
            )}
          </div>
        )}

        <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/85 border border-[var(--color-veronna-navy)]/15 text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)]/60">
          <Calendar size={11} className="shrink-0" />
          <span>Prazo</span>
          <input
            type="date"
            value={deadlineDate}
            onChange={e => onDeadlineChange(e.target.value)}
            className="bg-transparent text-[11px] font-semibold text-[var(--color-veronna-grafite)] outline-none cursor-pointer"
          />
        </label>

        {!contractUrl ? (
          <label className="px-3 py-1.5 rounded-lg bg-white/85 hover:bg-white border border-dashed border-[var(--color-veronna-navy)]/25 text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors">
            <input type="file" onChange={onContractUpload} disabled={isUploadingContract} className="hidden" />
            {isUploadingContract ? <Loader2 size={12} className="animate-spin" /> : <UploadCloud size={12} />}
            <span>{isUploadingContract ? 'Enviando...' : 'Contrato (PDF)'}</span>
          </label>
        ) : (
          <div className="inline-flex items-center rounded-lg bg-[#1F513F]/10 border border-[#1F513F]/25 overflow-hidden shrink-0">
            <a
              href={contractUrl}
              target="_blank"
              rel="noreferrer"
              className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#1F513F] hover:bg-[#1F513F]/15 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileText size={12} />
              <span>Contrato</span>
            </a>
            <button
              type="button"
              onClick={onContractClear}
              title="Remover contrato"
              aria-label="Remover contrato"
              className="px-2 py-1.5 text-[#1F513F]/75 hover:text-red-600 hover:bg-red-50 border-l border-[#1F513F]/20 cursor-pointer transition-colors"
            >
              <X size={12} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
