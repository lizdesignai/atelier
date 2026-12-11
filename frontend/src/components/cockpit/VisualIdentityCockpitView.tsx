'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import {
  ArrowRight,
  ArrowUpRight,
  Camera,
  Check,
  ChevronRight,
  FileText,
  Palette,
} from 'lucide-react';
import { CockpitCreativeLightbox } from './CockpitCreativeLightbox';
import type { useCockpitController } from './useCockpitController';

const MissionsVaultModal = dynamic(() => import('../MissionsVaultModal'), { ssr: false });

type CockpitController = ReturnType<typeof useCockpitController>;

export function VisualIdentityCockpitView({ ctrl }: { ctrl: CockpitController }) {
  const pendingDeliverables = ctrl.items.filter(i => i.bucket === 'pending');
  const approvedCount = ctrl.items.filter(i => i.bucket === 'approved').length;
  const activeIdx = ctrl.activeLightboxId
    ? ctrl.items.findIndex(i => i.id === ctrl.activeLightboxId)
    : -1;
  const activeItem = activeIdx >= 0 ? ctrl.items[activeIdx] : null;

  return (
    <div className="w-full max-w-[1220px] mx-auto px-4 sm:px-8 pt-4 pb-28 space-y-12">
      {/* Masthead Editorial — Studio Veronna Identidade Visual */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-[var(--color-veronna-navy)]/12">
        <div className="space-y-2.5">
          <div className="flex items-center gap-3 text-[10px] font-roboto font-bold uppercase tracking-[0.24em] text-[var(--color-veronna-navy)]/75">
            <span className="w-6 h-[1px] bg-[var(--color-veronna-bordo)]" />
            <span>Studio Veronna · Identidade Visual</span>
          </div>
          <h1 className="font-elegant text-4xl sm:text-5xl lg:text-[3.5rem] text-[var(--color-veronna-grafite)] leading-[1.02] tracking-[-0.02em]">
            {ctrl.greeting},{' '}
            <span className="italic text-[var(--color-veronna-navy)]">{ctrl.clientName}.</span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[var(--color-veronna-grafite)]/70">
          {ctrl.project?.contract_end && (
            <span className="tabular-nums">
              Vigência até {new Date(ctrl.project.contract_end).toLocaleDateString('pt-BR')}
            </span>
          )}
          <span className="tabular-nums font-medium text-[var(--color-veronna-navy)]">
            {approvedCount} de {ctrl.items.length || 1} marcos validados
          </span>
          {ctrl.project?.contract_url && (
            <>
              <span className="text-[var(--color-veronna-navy)]/25">·</span>
              <a
                href={ctrl.project.contract_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[var(--color-veronna-grafite)] hover:text-[var(--color-veronna-navy)] underline underline-offset-4"
              >
                <span>Contrato Assinado</span>
                <ArrowUpRight size={12} />
              </a>
            </>
          )}
        </div>
      </header>

      {/* Pulso da Direção de Arte + Cofre de Referências */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-7 sm:p-8 shadow-[0_12px_36px_rgba(20,44,72,0.04)] flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]">
              <Palette size={13} className="text-[var(--color-veronna-bordo)]" />
              <span>Ateliê em Movimento · Direção de Arte</span>
            </div>
            <h2 className="font-elegant text-2xl sm:text-3xl text-[var(--color-veronna-grafite)] leading-snug">
              {ctrl.currentFocus}
            </h2>
            <p className="text-xs text-[var(--color-veronna-grafite)]/65 leading-relaxed max-w-2xl">
              Acompanhe abaixo as apresentações conceituais, pranchas visuais e manuais técnicos liberados para validação da sua marca.
            </p>
          </div>

          {pendingDeliverables.length > 0 ? (
            <div className="pt-4 border-t border-[var(--color-veronna-navy)]/10 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold text-[var(--color-veronna-bordo)]">
                {pendingDeliverables.length} entrega{pendingDeliverables.length > 1 ? 's' : ''} aguardando sua aprovação
              </span>
              <button
                type="button"
                onClick={() => ctrl.setActiveLightboxId(pendingDeliverables[0].id)}
                className="px-5 py-2.5 rounded-full bg-[var(--color-veronna-navy)] hover:bg-[var(--color-veronna-royal)] text-white text-[10.5px] font-bold uppercase tracking-[0.15em] inline-flex items-center gap-2 cursor-pointer"
              >
                <span>Abrir Apresentação</span>
                <ArrowRight size={13} />
              </button>
            </div>
          ) : (
            <div className="pt-4 border-t border-[var(--color-veronna-navy)]/10 flex items-center gap-2 text-xs font-semibold text-[#1F513F]">
              <Check size={14} />
              <span>Nenhuma pendência aguardando sua validação neste momento.</span>
            </div>
          )}
        </div>

        <div
          onClick={() => ctrl.setIsMissionsModalOpen(true)}
          className="lg:col-span-4 group bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-7 shadow-[0_12px_36px_rgba(20,44,72,0.04)] hover:border-[var(--color-veronna-navy)]/30 transition-all cursor-pointer flex flex-col justify-between gap-6"
        >
          <div className="space-y-3">
            <div className="w-10 h-10 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/12 flex items-center justify-center text-[var(--color-veronna-navy)]">
              <Camera size={18} />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--color-veronna-navy)]/70">
                {ctrl.pendingMissions > 0 ? `${ctrl.pendingMissions} Envio Pendente` : 'Acervo da Marca'}
              </span>
              <h3 className="font-elegant text-2xl text-[var(--color-veronna-grafite)] mt-0.5">
                Cofre de Ativos & Referências
              </h3>
            </div>
            <p className="text-xs text-[var(--color-veronna-grafite)]/65 leading-relaxed">
              Compartilhe referências estéticas, logotipos anteriores e arquivos solicitados pela direção criativa.
            </p>
          </div>

          <span className="text-[10.5px] font-bold uppercase tracking-[0.15em] text-[var(--color-veronna-navy)] inline-flex items-center gap-1.5 group-hover:translate-x-0.5 transition-transform">
            <span>Acessar Cofre</span>
            <ArrowRight size={12} />
          </span>
        </div>
      </section>

      {/* Índice Monográfico de Marcos & Entregáveis */}
      {ctrl.items.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-end justify-between pb-3 border-b border-[var(--color-veronna-navy)]/12">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]/70">
                Caderno de Construção
              </span>
              <h2 className="font-elegant text-3xl text-[var(--color-veronna-grafite)]">
                Marcos & Entregáveis do Projeto
              </h2>
            </div>
          </div>

          <div className="rounded-2xl bg-white border border-[var(--color-veronna-navy)]/10 divide-y divide-[var(--color-veronna-navy)]/8 overflow-hidden shadow-[0_8px_28px_rgba(20,44,72,0.03)]">
            {ctrl.items.map(item => (
              <button
                key={item.id}
                type="button"
                onClick={() => ctrl.setActiveLightboxId(item.id)}
                className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-[#FAF7F2] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/10 flex items-center justify-center text-[var(--color-veronna-navy)] shrink-0">
                    <FileText size={16} />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-veronna-grafite)]/55">
                      {item.meta.typeLabel} · {item.clientDate.toLocaleDateString('pt-BR')}
                    </span>
                    <p className="font-elegant text-2xl text-[var(--color-veronna-grafite)] truncate">
                      {item.title}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0 text-xs">
                  <span
                    className={`font-semibold ${
                      item.bucket === 'approved'
                        ? 'text-[#1F513F]'
                        : item.bucket === 'pending'
                          ? 'text-[var(--color-veronna-bordo)]'
                          : 'text-[var(--color-veronna-grafite)]/55'
                    }`}
                  >
                    {item.statusLabel}
                  </span>
                  <ChevronRight size={15} className="text-[var(--color-veronna-grafite)]/40" />
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      <CockpitCreativeLightbox
        item={activeItem}
        itemIndex={Math.max(0, activeIdx)}
        totalItems={ctrl.items.length}
        areFoundationalApproved={true}
        isBusy={Boolean(activeItem && ctrl.busyItemId === activeItem.id)}
        onClose={() => ctrl.setActiveLightboxId(null)}
        onPrevItem={() => {
          if (!ctrl.items.length) return;
          const prev = activeIdx > 0 ? activeIdx - 1 : ctrl.items.length - 1;
          ctrl.setActiveLightboxId(ctrl.items[prev].id);
        }}
        onNextItem={() => {
          if (!ctrl.items.length) return;
          const next = activeIdx < ctrl.items.length - 1 ? activeIdx + 1 : 0;
          ctrl.setActiveLightboxId(ctrl.items[next].id);
        }}
        onApprove={id => ctrl.mutateItemDecision({ itemId: id, action: 'approve' })}
        onRequestAdjust={(id, comment, adjustType) =>
          ctrl.mutateItemDecision({ itemId: id, action: 'request_adjust', comment, adjustType })
        }
        onComment={(id, comment) =>
          ctrl.mutateItemDecision({ itemId: id, action: 'comment', comment })
        }
      />

      <MissionsVaultModal
        isOpen={ctrl.isMissionsModalOpen}
        onClose={() => ctrl.setIsMissionsModalOpen(false)}
        projectId={ctrl.project?.id}
        clientId={ctrl.clientId}
        clientName={ctrl.clientName}
      />
    </div>
  );
}
