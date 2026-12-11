'use client';

import React from 'react';
import { Calendar, FileText, Loader2, UploadCloud, X } from 'lucide-react';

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
  { id: 'discover', label: '01 Descoberta' },
  { id: 'define', label: '02 Direcionamento' },
  { id: 'develop', label: '03 Criação' },
  { id: 'present', label: '04 Apresentação' },
  { id: 'refine', label: '05 Refinamento' },
  { id: 'linkpage', label: '06 Linkpage' },
  { id: 'deliver', label: '07 Entrega' },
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
  return (
    <div className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 px-4 py-2.5 flex flex-wrap xl:flex-nowrap items-center justify-between gap-2.5 shrink-0">
      <div className="flex flex-wrap items-center gap-1.5">
        {IDV_PHASES.map(ph => {
          const active = currentPhase === ph.id;
          return (
            <button
              key={ph.id}
              type="button"
              onClick={() => onStageChange(ph.id)}
              className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider border whitespace-nowrap transition-all cursor-pointer ${
                active
                  ? 'bg-[var(--color-veronna-navy)] text-white border-[var(--color-veronna-navy)]'
                  : 'bg-[#FAF7F2] text-[var(--color-veronna-grafite)]/70 border-[var(--color-veronna-navy)]/10 hover:border-[var(--color-veronna-navy)]/30'
              }`}
            >
              {ph.label}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {stats.total > 0 && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/10 text-[11px] text-[var(--color-veronna-grafite)]/75">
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

        <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)]/60">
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
          <label className="px-3 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[var(--color-veronna-navy)]/8 border border-dashed border-[var(--color-veronna-navy)]/25 text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors">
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
