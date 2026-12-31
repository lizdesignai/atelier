'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight, Camera, ChevronDown, Clock, Edit3,
  FolderKanban, Layers, Loader2, Lock,
} from 'lucide-react';
import { StatusBadge } from '@/components/tessera/StatusBadge';
import { AssigneeBadge } from '@/components/shared/AssigneeBadge';
import type { TesseraWorkItem } from '@/lib/tessera/types';
import { IdvGovernanceBar } from './IdvGovernanceBar';

interface IdvOverviewTrailTabProps {
  project: any;
  workItems: TesseraWorkItem[];
  deadlineDate: string;
  contractUrl: string;
  isUploadingContract: boolean;
  isGeneratingTrail: boolean;
  onDeadlineChange: (newDate: string) => void;
  onStageChange: (newPhase: string) => void;
  onContractUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onContractClear: () => void;
  onGenerateTrail: () => void;
  onOpenWorkItem: (id: string) => void;
  onOpenStudioUpdate?: () => void;
}

const PHASE_LABELS: Record<string, string> = {
  discover: '01 · Descoberta & Briefing',
  define: '02 · Curadoria & Direcionamento',
  develop: '03 · Desenvolvimento Visual',
  present: '04 · Apresentação',
  refine: '05 · Refinamento',
  deliver: '06 · Brand Book & Handover',
  linkpage: '07 · Desenvolvimento da Linkpage',
  outros: 'Demandas Complementares',
};

function formatUtcShortDate(iso?: string | null): string | null {
  if (!iso) return null;
  const datePart = String(iso).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return null;
  const [y, m, d] = datePart.split('-');
  return `${d}/${m}/${y}`;
}

export function IdvOverviewTrailTab({
  project,
  workItems,
  deadlineDate,
  contractUrl,
  isUploadingContract,
  isGeneratingTrail,
  onDeadlineChange,
  onStageChange,
  onContractUpload,
  onContractClear,
  onGenerateTrail,
  onOpenWorkItem,
  onOpenStudioUpdate,
}: IdvOverviewTrailTabProps) {
  const currentPhase = String(project.idv_phase || project.fase || 'discover').toLowerCase();

  const stats = useMemo(() => {
    const active = workItems.filter(w => w.status_id !== 'canceled');
    const done = active.filter(w => w.status_id === 'done').length;
    const blocked = active.filter(w => Boolean(w.blocked_at)).length;
    const awaitingClient = active.filter(w => w.status_id === 'client_approval').length;
    return { total: active.length, done, blocked, awaitingClient };
  }, [workItems]);

  const groupedItems = useMemo(() => {
    const order = ['discover', 'define', 'develop', 'present', 'refine', 'deliver', 'linkpage', 'outros'];
    const map = new Map<string, TesseraWorkItem[]>();
    for (const key of order) map.set(key, []);

    for (const item of workItems) {
      const rawPhase = String((item.metadata as any)?.idv_phase || item.stage_id || 'outros').toLowerCase();
      const key = map.has(rawPhase) ? rawPhase : 'outros';
      map.get(key)!.push(item);
    }
    return order
      .map(key => ({ key, label: PHASE_LABELS[key] || key, items: map.get(key)! }))
      .filter(g => g.items.length > 0);
  }, [workItems]);

  const [expandedPhases, setExpandedPhases] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (groupedItems.length === 0) return;
    const hasCurrentGroup = groupedItems.some(g => g.key === currentPhase);
    const defaultKey = hasCurrentGroup
      ? currentPhase
      : (groupedItems.find(g => g.items.some(i => i.status_id !== 'done'))?.key || groupedItems[0].key);
    const next: Record<string, boolean> = {};
    for (const g of groupedItems) next[g.key] = g.key === defaultKey;
    setExpandedPhases(next);
  }, [project.id, currentPhase, groupedItems.length]);

  const allExpanded = groupedItems.length > 0 && groupedItems.every(g => expandedPhases[g.key]);

  const toggleAllPhases = () => {
    const target = !allExpanded;
    const next: Record<string, boolean> = {};
    for (const g of groupedItems) next[g.key] = target;
    setExpandedPhases(next);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
      <IdvGovernanceBar
        currentPhase={currentPhase}
        stats={stats}
        deadlineDate={deadlineDate}
        contractUrl={contractUrl}
        isUploadingContract={isUploadingContract}
        onDeadlineChange={onDeadlineChange}
        onStageChange={onStageChange}
        onContractUpload={onContractUpload}
        onContractClear={onContractClear}
      />

      {/* Trilha da Marca em Acordeão com Scroll Interno no desktop e fluxo livre no mobile */}
      <section className="flex-1 lg:min-h-0 flex flex-col bg-[var(--panel-bg)] rounded-2xl border border-[var(--panel-border)] overflow-hidden">
        <div className="shrink-0 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-veronna-navy)]/8">
          <div>
            <h2 className="font-elegant text-xl sm:text-2xl text-[var(--color-veronna-grafite)] leading-tight">
              Trilha da Marca
            </h2>
            <p className="text-[11px] text-[var(--color-veronna-grafite)]/60 mt-0.5">
              Clique em qualquer etapa para editar prazos, responsável, anexos e respostas do cliente.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenStudioUpdate && (
              <button
                type="button"
                onClick={onOpenStudioUpdate}
                className="px-3.5 py-1.5 rounded-full bg-white border border-[var(--color-veronna-navy)]/15 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-veronna-navy)] hover:border-[var(--color-veronna-navy)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Camera size={12} />
                <span>Postar Bastidor</span>
              </button>
            )}
            {workItems.length === 0 ? (
              <button
                type="button"
                onClick={onGenerateTrail}
                disabled={isGeneratingTrail}
                className="px-4 py-2 rounded-full bg-[var(--color-veronna-navy)] hover:bg-[var(--color-veronna-royal)] text-white text-[10px] font-bold uppercase tracking-[0.14em] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isGeneratingTrail ? <Loader2 size={13} className="animate-spin" /> : <Layers size={13} />}
                <span>Gerar Trilha da Marca</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={toggleAllPhases}
                  className="px-3.5 py-1.5 rounded-full bg-white border border-[var(--color-veronna-navy)]/15 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-veronna-grafite)]/75 hover:border-[var(--color-veronna-navy)] cursor-pointer"
                >
                  {allExpanded ? 'Recolher etapas' : 'Expandir etapas'}
                </button>
                <Link
                  href={`/tessera/projects?project_id=${project.id}`}
                  className="px-3.5 py-1.5 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-veronna-navy)] inline-flex items-center gap-1.5 hover:bg-white"
                >
                  <FolderKanban size={12} />
                  <span>Gerenciar no Quadro</span>
                  <ArrowRight size={11} />
                </Link>
              </>
            )}
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 sm:p-5">
          {workItems.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="font-elegant text-2xl text-[var(--color-veronna-grafite)]">
                Trilha ainda não iniciada.
              </p>
              <p className="text-xs text-[var(--color-veronna-grafite)]/60 max-w-md mx-auto">
                Ao gerar a Trilha da Marca ({project.idv_product || 'IDV-CORE'}), todas as etapas — incluindo o Desenvolvimento da Linkpage — nascem sincronizadas com o roteamento da conta.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {groupedItems.map(group => {
                const isOpen = Boolean(expandedPhases[group.key]);
                const doneInGroup = group.items.filter(i => i.status_id === 'done').length;
                const isCurrent = group.key === currentPhase;
                const hasAlert = group.items.some(i => Boolean(i.blocked_at) || i.status_id === 'client_approval');

                return (
                  <div
                    key={group.key}
                    className={`rounded-xl border transition-colors overflow-hidden ${
                      isCurrent ? 'border-[var(--color-veronna-navy)]/30 bg-[#FAF7F2]/40' : 'border-[var(--color-veronna-navy)]/10 bg-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedPhases(prev => ({ ...prev, [group.key]: !prev[group.key] }))}
                      className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[#FAF7F2]/70 transition-colors"
                    >
                      <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                        <ChevronDown
                          size={15}
                          className={`text-[var(--color-veronna-navy)]/60 transition-transform shrink-0 ${isOpen ? 'rotate-180' : ''}`}
                        />
                        <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--color-veronna-navy)]">
                          {group.label}
                        </span>
                        {isCurrent && (
                          <span className="px-2 py-0.5 rounded-full bg-[var(--color-veronna-navy)] text-white text-[9px] font-bold uppercase tracking-wider">
                            Etapa Atual
                          </span>
                        )}
                        {hasAlert && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[9px] font-bold uppercase tracking-wider">
                            Atenção
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-semibold text-[var(--color-veronna-grafite)]/65 tabular-nums shrink-0">
                        {doneInGroup}/{group.items.length} concluídas
                      </span>
                    </button>

                    {isOpen && (
                      <div className="divide-y divide-[var(--color-veronna-navy)]/8 border-t border-[var(--color-veronna-navy)]/8 bg-white">
                        {group.items.map(item => {
                          const dueLabel = formatUtcShortDate(item.internal_due_at || item.due_at);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => onOpenWorkItem(item.id)}
                              className="group w-full px-4 py-2.5 bg-white hover:bg-[#FAF7F2]/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                {item.blocked_at && <Lock size={13} className="text-[var(--color-veronna-bordo)] shrink-0" />}
                                <span className="text-xs font-semibold text-[var(--color-veronna-grafite)] group-hover:text-[var(--color-veronna-navy)] truncate">
                                  {item.title}
                                </span>
                              </div>
                              <div className="flex flex-wrap items-center gap-3 shrink-0 text-[11px] text-[var(--color-veronna-grafite)]/65">
                                <StatusBadge status={item.status_id} size="sm" />
                                <AssigneeBadge
                                  name={item.owner_name}
                                  avatarUrl={item.owner_avatar}
                                  size="xs"
                                  emptyLabel="Sem responsável"
                                  className="max-w-[160px]"
                                />
                                {(item.checklist_total || 0) > 0 && (
                                  <span className="tabular-nums">
                                    {item.checklist_completed}/{item.checklist_total}
                                  </span>
                                )}
                                {dueLabel && (
                                  <span className="inline-flex items-center gap-1 tabular-nums">
                                    <Clock size={11} />
                                    {dueLabel}
                                  </span>
                                )}
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)]/60 group-hover:text-[var(--color-veronna-navy)]">
                                  <Edit3 size={11} />
                                  <span className="hidden md:inline">Editar</span>
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
