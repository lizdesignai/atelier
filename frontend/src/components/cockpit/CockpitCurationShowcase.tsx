'use client';

import React from 'react';
import { ArrowRight, Camera, Compass, Download, Loader2 } from 'lucide-react';
import type { EditorialPlanRecord } from '@/lib/presenca/editorialPlanTypes';
import type { CockpitCurationItem } from './cockpitTypes';
import { CurationMediaCard } from './CurationMediaCard';

interface CockpitCurationShowcaseProps {
  items: CockpitCurationItem[];
  editorialPlan: EditorialPlanRecord | null;
  monthlyPlan: any[];
  currentFocus: string;
  busyItemId: string | null;
  pulseAnswered: boolean;
  pulseObjective?: string | null;
  isDownloadingPdf: boolean;
  pendingMissions: number;
  onOpenCalendar: () => void;
  onInspectItem: (itemId: string) => void;
  onQuickApprove: (itemId: string) => void;
  onOpenPulse: () => void;
  onDownloadPulsePdf: () => void;
  onOpenMissions: () => void;
  onOpenLegacyPdf: (url: string) => void;
  onApproveLegacyPlan: (planId: string) => void;
}

export function CockpitCurationShowcase({
  items,
  editorialPlan,
  monthlyPlan,
  currentFocus,
  busyItemId,
  pulseAnswered,
  pulseObjective,
  isDownloadingPdf,
  pendingMissions,
  onOpenCalendar,
  onInspectItem,
  onQuickApprove,
  onOpenPulse,
  onDownloadPulsePdf,
  onOpenMissions,
  onOpenLegacyPdf,
  onApproveLegacyPlan,
}: CockpitCurationShowcaseProps) {
  const actionableItems = items.filter(
    i => i.bucket === 'pending' && !i.isLocked && !i.isCuratingInternally,
  );
  const nextScheduled = items.find(i => i.bucket !== 'approved') || items[0] || null;
  const showEditorialPlan = editorialPlan && editorialPlan.status !== 'draft';

  return (
    <section className="space-y-8">
      {/* 1. Pauta / Calendário Editorial Integrado */}
      {showEditorialPlan && (
        <div
          onClick={onOpenCalendar}
          className="group bg-white rounded-2xl border border-[var(--color-veronna-navy)]/15 p-6 sm:p-7 shadow-[0_14px_40px_rgba(20,44,72,0.05)] hover:border-[var(--color-veronna-navy)]/35 transition-all cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-5"
        >
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em]">
              <span
                className={`w-2 h-2 rounded-full ${
                  editorialPlan.status === 'awaiting_approval' ? 'bg-[var(--color-veronna-bordo)]' : 'bg-[#1F513F]'
                }`}
              />
              <span className="text-[var(--color-veronna-navy)]">
                {editorialPlan.status === 'awaiting_approval'
                  ? 'Planejamento Editorial Aguardando Aprovação'
                  : editorialPlan.status === 'adjust_requested'
                    ? 'Planejamento em Revisão pela Equipe'
                    : 'Calendário Editorial Aprovado'}
              </span>
            </div>
            <h2 className="font-elegant text-2xl sm:text-3xl text-[var(--color-veronna-grafite)]">
              {editorialPlan.title}
            </h2>
            <p className="text-xs text-[var(--color-veronna-grafite)]/65">
              {editorialPlan.items.length} publicações estruturadas dia a dia com formatos, legendas e referências.
            </p>
          </div>

          <button
            type="button"
            className={`px-6 py-3 rounded-full text-[11px] font-bold uppercase tracking-[0.15em] inline-flex items-center gap-2 shrink-0 transition-all active:scale-[0.98] cursor-pointer ${
              editorialPlan.status === 'awaiting_approval'
                ? 'bg-[var(--color-veronna-navy)] text-white group-hover:bg-[var(--color-veronna-royal)]'
                : 'bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 text-[var(--color-veronna-grafite)]'
            }`}
          >
            <span>{editorialPlan.status === 'awaiting_approval' ? 'Folhear & Aprovar' : 'Abrir Calendário'}</span>
            <ArrowRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>
      )}

      {monthlyPlan.map(plan => (
        <div
          key={plan.id}
          className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/15 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-bordo)]">
              Caderno Estratégico · PDF
            </span>
            <h3 className="font-elegant text-2xl text-[var(--color-veronna-grafite)]">
              {plan.hook || 'Planejamento Estratégico do Mês'}
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {plan.planning_file_url && (
              <button
                type="button"
                onClick={() => onOpenLegacyPdf(plan.planning_file_url)}
                className="px-4 py-2.5 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 text-xs font-semibold text-[var(--color-veronna-grafite)] cursor-pointer"
              >
                Ler Documento
              </button>
            )}
            <button
              type="button"
              onClick={() => onApproveLegacyPlan(plan.id)}
              className="px-5 py-2.5 rounded-full bg-[var(--color-veronna-navy)] text-white text-[11px] font-bold uppercase tracking-[0.14em] cursor-pointer"
            >
              Aprovar Estratégia
            </button>
          </div>
        </div>
      ))}

      {/* 2. Galeria Heroica de Curadoria */}
      {actionableItems.length > 0 ? (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--color-veronna-bordo)]">
                  Em Curadoria para Você
                </span>
                <span className="px-2 py-0.5 rounded-full bg-[var(--color-veronna-bordo)] text-white text-[10px] font-bold tabular-nums">
                  {actionableItems.length}
                </span>
              </div>
              <h2 className="font-elegant text-3xl sm:text-4xl text-[var(--color-veronna-grafite)] mt-1">
                Peças Prontas para Validação
              </h2>
            </div>
            <p className="text-xs text-[var(--color-veronna-grafite)]/60">
              Clique na peça para ampliar a arte, ler a legenda completa ou solicitar ajustes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {actionableItems.map(item => (
              <CurationMediaCard
                key={item.id}
                item={item}
                isBusy={busyItemId === item.id}
                onInspect={() => onInspectItem(item.id)}
                onQuickApprove={() => onQuickApprove(item.id)}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="bg-white/85 rounded-2xl border border-[var(--color-veronna-navy)]/10 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#1F513F]">Curadoria em Dia</span>
            <h2 className="font-elegant text-2xl sm:text-3xl text-[var(--color-veronna-grafite)]">
              Nenhuma aprovação pendente no momento.
            </h2>
            <p className="text-xs text-[var(--color-veronna-grafite)]/65 leading-relaxed">{currentFocus}</p>
          </div>
          {nextScheduled && (
            <button
              type="button"
              onClick={() => onInspectItem(nextScheduled.id)}
              className="px-5 py-2.5 rounded-full bg-[#FAF7F2] hover:bg-[var(--color-veronna-pedra)] border border-[var(--color-veronna-navy)]/12 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--color-veronna-navy)] inline-flex items-center gap-2 shrink-0 cursor-pointer"
            >
              <span>Próximo marco: {nextScheduled.clientDate.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')}</span>
              <ArrowRight size={13} />
            </button>
          )}
        </div>
      )}

      {/* 3. Faixa Dupla de Rituais do Ciclo */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div
          onClick={onOpenPulse}
          className="group bg-white/92 rounded-2xl border border-[var(--color-veronna-navy)]/10 p-6 shadow-[0_10px_30px_rgba(20,44,72,0.03)] hover:border-[var(--color-veronna-navy)]/30 transition-all cursor-pointer flex flex-col justify-between gap-4"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/12 flex items-center justify-center text-[var(--color-veronna-navy)] shrink-0">
                <Compass size={18} />
              </div>
              <div>
                <span className={`text-[9.5px] font-bold uppercase tracking-[0.18em] ${pulseAnswered ? 'text-[#1F513F]' : 'text-[var(--color-veronna-bordo)]'}`}>
                  {pulseAnswered ? 'Diretrizes Ativas' : 'Ritual de Início de Ciclo'}
                </span>
                <h3 className="font-elegant text-2xl text-[var(--color-veronna-grafite)] leading-tight">
                  Direcionamento Estratégico
                </h3>
              </div>
            </div>
            {pulseAnswered && (
              <button
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  onDownloadPulsePdf();
                }}
                disabled={isDownloadingPdf}
                title="Baixar PDF do Direcionamento"
                className="p-2 rounded-full bg-[#FAF7F2] hover:bg-[var(--color-veronna-pedra)] text-[var(--color-veronna-navy)] transition-colors cursor-pointer"
              >
                {isDownloadingPdf ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
              </button>
            )}
          </div>
          <div className="flex items-end justify-between gap-4 pt-3 border-t border-[var(--color-veronna-navy)]/8">
            <p className="text-xs text-[var(--color-veronna-grafite)]/65 line-clamp-2 leading-relaxed">
              {pulseAnswered
                ? pulseObjective || 'Prioridades comerciais, campanhas e tom de voz calibrados para o ciclo.'
                : 'Compartilhe em 3 minutos suas prioridades comerciais e novidades do mês para orientar a pauta.'}
            </p>
            <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[var(--color-veronna-navy)] shrink-0 group-hover:translate-x-0.5 transition-transform inline-flex items-center gap-1">
              <span>{pulseAnswered ? 'Revisar' : 'Responder'}</span>
              <ArrowRight size={12} />
            </span>
          </div>
        </div>

        <div
          onClick={onOpenMissions}
          className="group bg-white/92 rounded-2xl border border-[var(--color-veronna-navy)]/10 p-6 shadow-[0_10px_30px_rgba(20,44,72,0.03)] hover:border-[var(--color-veronna-navy)]/30 transition-all cursor-pointer flex flex-col justify-between gap-4"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/12 flex items-center justify-center text-[var(--color-veronna-navy)] shrink-0">
              <Camera size={18} />
            </div>
            <div>
              <span className={`text-[9.5px] font-bold uppercase tracking-[0.18em] ${pendingMissions > 0 ? 'text-[var(--color-veronna-bordo)]' : 'text-[var(--color-veronna-grafite)]/55'}`}>
                {pendingMissions > 0 ? `${pendingMissions} Captação Solicitada` : 'Acervo Privado'}
              </span>
              <h3 className="font-elegant text-2xl text-[var(--color-veronna-grafite)] leading-tight">
                Cofre de Ativos & Mídia
              </h3>
            </div>
          </div>
          <div className="flex items-end justify-between gap-4 pt-3 border-t border-[var(--color-veronna-navy)]/8">
            <p className="text-xs text-[var(--color-veronna-grafite)]/65 line-clamp-2 leading-relaxed">
              {pendingMissions > 0
                ? 'A direção de arte solicitou vídeos ou registros específicos para produzir as próximas peças.'
                : 'Envie fotos brutas, vídeos para Reels e materiais de referência da sua marca em alta resolução.'}
            </p>
            <span className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[var(--color-veronna-navy)] shrink-0 group-hover:translate-x-0.5 transition-transform inline-flex items-center gap-1">
              <span>Abrir Cofre</span>
              <ArrowRight size={12} />
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
