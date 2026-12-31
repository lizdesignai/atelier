'use client';

import React, { useMemo, useState } from 'react';
import { Check, PauseCircle, RefreshCw } from 'lucide-react';
import { MOVEMENTS, OBJECTIVE_KINDS, type MovementId } from '@/lib/presenca/constants';
import { computeCycleTemporalState } from '@/lib/presenca/synthesisEligibility';
import { PresencaCycleRenewModal } from './PresencaCycleRenewModal';
import type { PieceFilter } from './usePresencaCycleController';
import type { PresencaTabId } from '../PresencaWorkspaceHeader';

interface PresencaCycleHeaderBarProps {
  cycle: any;
  metrics: any;
  currentMovement: string;
  isPaused: boolean;
  hasSynthesisData: boolean;
  activeFilter?: PieceFilter;
  onSelectFilter?: (filter: PieceFilter) => void;
  onNavigateTab?: (tab: PresencaTabId) => void;
  onRenewCycle: (learnings?: string, nextDecision?: string) => Promise<void>;
}

export function PresencaCycleHeaderBar({
  cycle,
  metrics,
  currentMovement,
  isPaused,
  hasSynthesisData,
  activeFilter = 'all',
  onSelectFilter,
  onNavigateTab,
  onRenewCycle,
}: PresencaCycleHeaderBarProps) {
  const [renewOpen, setRenewOpen] = useState(false);

  const temporal = useMemo(
    () => computeCycleTemporalState(cycle.period_start, cycle.period_end, cycle.status),
    [cycle.period_start, cycle.period_end, cycle.status],
  );

  const visibleMovements = useMemo(
    () => MOVEMENTS.filter(m => (m.id === 'aprender' ? hasSynthesisData : true)),
    [hasSynthesisData],
  );

  const rawActiveIdx = visibleMovements.findIndex(m => m.id === currentMovement);
  const activeIdx =
    rawActiveIdx >= 0
      ? rawActiveIdx
      : currentMovement === 'aprender'
        ? visibleMovements.length - 1
        : 0;

  const totalPieces = Number(metrics.totalPieces || 0);
  const publishedCount = Number(metrics.published || 0);
  const approvedCount = Number(metrics.approved || 0);
  const adjustCount = Number(metrics.adjustRequested || 0);
  const cockpitCount = Number(metrics.awaitingApproval || 0);
  const inDirectionCount = Number(metrics.inProduction || 0);
  const deliveryPct = totalPieces > 0 ? Math.round((publishedCount / totalPieces) * 100) : 0;
  const objectiveLabel = cycle.objective_kind ? OBJECTIVE_KINDS[cycle.objective_kind]?.label : null;

  const toggleFilter = (target: PieceFilter) => {
    if (!onSelectFilter) return;
    onSelectFilter(activeFilter === target ? 'all' : target);
  };

  const handleMovementClick = (id: MovementId) => {
    if (id === 'planejar' && onNavigateTab) return onNavigateTab('planejamento');
    if (id === 'aprender' && hasSynthesisData && onNavigateTab) return onNavigateTab('desempenho');
    if (id === 'produzir') return toggleFilter('production');
    if (id === 'aprovar') return toggleFilter('cockpit');
    if (id === 'publicar') return toggleFilter('approved');
    if (id === 'direcionar' && onSelectFilter) onSelectFilter('all');
  };

  const ledgerCells: Array<{
    key: PieceFilter;
    label: string;
    value: number;
    hint: string;
    valueTone: string;
    barTone: string;
    alertDot?: boolean;
  }> = [
    {
      key: 'production',
      label: 'Em Direção',
      value: inDirectionCount,
      hint: inDirectionCount === 1 ? 'peça em criação' : 'peças em criação',
      valueTone: 'text-[var(--color-veronna-grafite)]',
      barTone: 'bg-[var(--color-veronna-grafite)]',
    },
    {
      key: 'cockpit',
      label: 'No Cockpit',
      value: cockpitCount,
      hint: cockpitCount > 0 ? 'aguardando cliente' : 'nenhuma pendente',
      valueTone: cockpitCount > 0 ? 'text-[var(--color-veronna-navy)]' : 'text-[var(--color-veronna-grafite)]/45',
      barTone: 'bg-[var(--color-veronna-navy)]',
    },
    {
      key: 'adjust',
      label: 'Com Ajuste',
      value: adjustCount,
      hint: adjustCount > 0 ? 'revisão solicitada' : 'sem ressalvas',
      valueTone: adjustCount > 0 ? 'text-[var(--color-veronna-bordo)]' : 'text-[var(--color-veronna-grafite)]/45',
      barTone: 'bg-[var(--color-veronna-bordo)]',
      alertDot: adjustCount > 0,
    },
    {
      key: 'approved',
      label: 'Aprovadas',
      value: approvedCount,
      hint: publishedCount > 0 ? `${publishedCount} já publicadas` : 'prontas para agenda',
      valueTone: approvedCount > 0 ? 'text-[#1F513F]' : 'text-[var(--color-veronna-grafite)]/45',
      barTone: 'bg-[#1F513F]',
    },
  ];

  return (
    <div className="space-y-3.5">
      {isPaused && (
        <div className="px-5 py-3.5 rounded-2xl bg-white border border-[var(--color-veronna-bordo)]/25 flex items-center gap-3 text-xs text-[var(--color-veronna-grafite)]">
          <PauseCircle size={17} className="text-[var(--color-veronna-bordo)] shrink-0" />
          <span>
            <strong className="text-[var(--color-veronna-bordo)]">Contrato em pausa sazonal:</strong> este ciclo permanece preservado e sem carga ativa.
          </span>
        </div>
      )}

      <section className="rounded-[24px] bg-white border border-[var(--color-veronna-navy)]/10 shadow-[0_14px_40px_rgba(20,44,72,0.038)] overflow-hidden">
        {/* Tier 1: Masthead de Identidade e Vigência Editorial */}
        <div className="px-6 sm:px-8 pt-6 pb-5 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5 text-[10px] font-bold uppercase tracking-[0.22em]">
              <span className="w-4 h-[1px] bg-[var(--color-veronna-bordo)]" />
              <span className="text-[var(--color-veronna-navy)] tabular-nums">
                Ciclo {String(cycle.cycle_number || 1).padStart(2, '0')}
              </span>
              <span className="text-[var(--color-veronna-navy)]/25">·</span>
              <span
                className={`inline-flex items-center gap-1.5 ${
                  temporal.phase === 'active'
                    ? 'text-[#1F513F]'
                    : temporal.phase === 'scheduled'
                      ? 'text-[var(--color-veronna-navy)]'
                      : 'text-[var(--color-veronna-grafite)]/50'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    temporal.phase === 'active'
                      ? 'bg-[#1F513F]'
                      : temporal.phase === 'scheduled'
                        ? 'bg-[var(--color-veronna-navy)]'
                        : 'bg-[var(--color-veronna-grafite)]/35'
                  }`}
                />
                {temporal.statusLabel}
              </span>
              {objectiveLabel && (
                <>
                  <span className="text-[var(--color-veronna-navy)]/25">·</span>
                  <span className="text-[var(--color-veronna-grafite)]/60">Ênfase: {objectiveLabel}</span>
                </>
              )}
            </div>

            <h2 className="font-elegant text-[1.85rem] sm:text-[2.25rem] text-[var(--color-veronna-grafite)] leading-none tracking-[-0.015em] tabular-nums">
              {temporal.formattedRange}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {totalPieces > 0 && (
              <div className="hidden sm:flex flex-col items-end gap-1.5 pr-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-veronna-grafite)]/50 tabular-nums">
                  Cadência · {publishedCount}/{totalPieces} no ar
                </span>
                <div className="w-28 h-[3px] rounded-full bg-[var(--color-veronna-navy)]/10 overflow-hidden">
                  <div
                    className="h-full bg-[#1F513F] transition-all duration-500"
                    style={{ width: `${Math.max(deliveryPct, publishedCount > 0 ? 8 : 0)}%` }}
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setRenewOpen(true)}
              className="px-4 py-2 rounded-full bg-[#FAF7F2] hover:bg-[var(--color-veronna-navy)] text-[var(--color-veronna-navy)] hover:text-white border border-[var(--color-veronna-navy)]/14 text-[10px] font-bold uppercase tracking-[0.16em] inline-flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <RefreshCw size={11} />
              <span>Renovar Ciclo</span>
            </button>
          </div>
        </div>

        {/* Tier 2: Ledger Tabular Arquitetural (4 Estágios Filtráveis + Janela Temporal Real) */}
        <div className="grid grid-cols-2 lg:grid-cols-5 border-y border-[var(--color-veronna-navy)]/9 bg-[#FAF7F2]/55 divide-y lg:divide-y-0 sm:divide-x divide-[var(--color-veronna-navy)]/9">
          {ledgerCells.map(cell => {
            const selected = activeFilter === cell.key;
            return (
              <button
                key={cell.key}
                type="button"
                onClick={() => toggleFilter(cell.key)}
                className={`relative px-5 sm:px-6 py-4 text-left transition-colors cursor-pointer group ${
                  selected ? 'bg-white' : 'hover:bg-white/70'
                }`}
              >
                {selected && <span className={`absolute inset-x-0 top-0 h-[2px] ${cell.barTone}`} />}
                <span className="flex items-center justify-between gap-2 text-[9.5px] font-bold uppercase tracking-[0.17em] text-[var(--color-veronna-grafite)]/55 group-hover:text-[var(--color-veronna-navy)] transition-colors">
                  <span>{cell.label}</span>
                  {cell.alertDot && <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-veronna-bordo)]" />}
                </span>
                <span className={`block font-elegant text-[2.05rem] font-bold tabular-nums leading-none mt-1.5 ${cell.valueTone}`}>
                  {cell.value}
                </span>
                <span className="block text-[11px] text-[var(--color-veronna-grafite)]/55 mt-1 truncate">
                  {cell.hint}
                </span>
              </button>
            );
          })}

          <div className="col-span-2 lg:col-span-1 px-5 sm:px-6 py-4 flex flex-col justify-between bg-white/40">
            <span className="block text-[9.5px] font-bold uppercase tracking-[0.17em] text-[var(--color-veronna-grafite)]/55">
              {temporal.primaryMetricLabel}
            </span>
            <span className="block font-elegant text-[2.05rem] font-bold tabular-nums leading-none text-[var(--color-veronna-grafite)] mt-1.5">
              {temporal.primaryMetricValue}
            </span>
            <div className="mt-1 flex items-center justify-between gap-2">
              <span className="text-[11px] text-[var(--color-veronna-grafite)]/55 truncate">
                {temporal.secondaryMetricHint}
              </span>
              {temporal.phase === 'active' && (
                <span className="w-10 h-[2px] rounded-full bg-[var(--color-veronna-navy)]/12 overflow-hidden shrink-0">
                  <span className="block h-full bg-[var(--color-veronna-navy)]" style={{ width: `${temporal.elapsedPct}%` }} />
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Tier 3: Trilho Editorial Contínuo de Movimentos (Sem caixas, 06 oculto sem dados) */}
        <nav
          aria-label="Movimentos do Ciclo"
          className="px-4 sm:px-8 py-3 bg-white flex flex-nowrap items-center justify-between gap-3 overflow-x-auto no-scrollbar"
        >
          {visibleMovements.map((m, idx) => {
            const isActive = idx === activeIdx;
            const isDone = idx < activeIdx;
            return (
              <React.Fragment key={m.id}>
                <button
                  type="button"
                  onClick={() => handleMovementClick(m.id)}
                  className="group inline-flex items-center gap-2 py-1 text-left transition-colors cursor-pointer shrink-0"
                  title={m.hint}
                >
                  {isDone ? (
                    <span className="w-5 h-5 rounded-full bg-[#1F513F]/12 text-[#1F513F] inline-flex items-center justify-center shrink-0">
                      <Check size={10} strokeWidth={2.6} />
                    </span>
                  ) : (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-bold tabular-nums transition-colors ${
                        isActive
                          ? 'bg-[var(--color-veronna-navy)] text-white'
                          : 'text-[var(--color-veronna-grafite)]/35 group-hover:text-[var(--color-veronna-navy)]'
                      }`}
                    >
                      {m.n}
                    </span>
                  )}

                  <span
                    className={`text-xs transition-colors ${
                      isActive
                        ? 'font-bold text-[var(--color-veronna-grafite)]'
                        : isDone
                          ? 'font-medium text-[var(--color-veronna-navy)]'
                          : 'text-[var(--color-veronna-grafite)]/45 group-hover:text-[var(--color-veronna-navy)]'
                    }`}
                  >
                    {m.label}
                  </span>

                  {isActive && (
                    <span className="hidden xl:inline text-[11px] text-[var(--color-veronna-grafite)]/50 pl-0.5">
                      · {m.hint}
                    </span>
                  )}
                </button>

                {idx < visibleMovements.length - 1 && (
                  <span
                    aria-hidden="true"
                    className={`hidden lg:block flex-1 h-[1px] mx-1.5 min-w-[14px] ${
                      isDone ? 'bg-[#1F513F]/30' : 'bg-[var(--color-veronna-navy)]/10'
                    }`}
                  />
                )}
              </React.Fragment>
            );
          })}
        </nav>
      </section>

      <PresencaCycleRenewModal
        isOpen={renewOpen}
        cycleNumber={Number(cycle.cycle_number || 1)}
        onClose={() => setRenewOpen(false)}
        onConfirm={onRenewCycle}
      />
    </div>
  );
}
