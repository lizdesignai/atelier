'use client';

import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Clock,
  Compass,
  Download,
  ExternalLink,
  FileText,
  Layers,
  Palette,
  X,
} from 'lucide-react';
import { AssigneeBadge } from '@/components/shared/AssigneeBadge';
import {
  CLIENT_IDV_STAGES,
  formatUtcShortDate,
  type ClientIdvStageId,
} from '@/lib/idv/clientIdvStages';
import { resolveItemStageId, type ClientWorkItemView } from './ClientIdvStageCanvas';

export type MobileSheetTab = 'cronograma' | 'documentos';

interface ClientIdvMobileSheetsProps {
  open: boolean;
  activeTab: MobileSheetTab;
  onChangeTab: (tab: MobileSheetTab) => void;
  onClose: () => void;
  workItems: ClientWorkItemView[];
  project: any;
  latestDirecionamento: any;
  onSelectStage: (stageId: ClientIdvStageId) => void;
  onOpenDirecionar: (tab: 'curadoria' | 'territorios' | 'direcionamento') => void;
}

export function ClientIdvMobileSheets({
  open,
  activeTab,
  onChangeTab,
  onClose,
  workItems,
  project,
  latestDirecionamento,
  onSelectStage,
  onOpenDirecionar,
}: ClientIdvMobileSheetsProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const groups = CLIENT_IDV_STAGES.map(stage => ({
    stage,
    items: workItems.filter(w => resolveItemStageId(w) === stage.id),
  })).filter(g => g.items.length > 0);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[190] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs sm:p-6"
          onClick={onClose}
        >
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={e => e.stopPropagation()}
            className="w-full sm:max-w-xl h-[82vh] sm:h-[76vh] bg-white rounded-t-3xl sm:rounded-2xl border border-[var(--color-veronna-navy)]/15 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="shrink-0 px-5 pt-3 pb-3 border-b border-[var(--color-veronna-navy)]/10 space-y-3">
              <div className="w-10 h-1 rounded-full bg-[var(--color-veronna-navy)]/15 mx-auto sm:hidden" />

              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex p-1 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/10">
                  <button
                    type="button"
                    onClick={() => onChangeTab('cronograma')}
                    className={`px-3.5 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer ${
                      activeTab === 'cronograma'
                        ? 'bg-[var(--color-veronna-navy)] text-white'
                        : 'text-[var(--color-veronna-grafite)]/70'
                    }`}
                  >
                    <Layers size={11} />
                    <span>Cronograma</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeTab('documentos')}
                    className={`px-3.5 py-1.5 rounded-full text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer ${
                      activeTab === 'documentos'
                        ? 'bg-[var(--color-veronna-navy)] text-white'
                        : 'text-[var(--color-veronna-grafite)]/70'
                    }`}
                  >
                    <FileText size={11} />
                    <span>Documentos</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fechar"
                  className="p-2 rounded-full text-[var(--color-veronna-grafite)]/60 hover:bg-[#FAF7F2] cursor-pointer"
                >
                  <X size={17} />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-5 space-y-4">
              {activeTab === 'cronograma' ? (
                groups.length === 0 ? (
                  <p className="text-xs text-center text-[var(--color-veronna-grafite)]/60 py-10">
                    Cronograma detalhado sendo preparado pelo estúdio.
                  </p>
                ) : (
                  groups.map(({ stage, items }) => {
                    const done = items.filter(i => i.status_id === 'done').length;
                    return (
                      <div
                        key={stage.id}
                        className="rounded-xl border border-[var(--color-veronna-navy)]/10 overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectStage(stage.id);
                            onClose();
                          }}
                          className="w-full px-4 py-2.5 bg-[#FAF7F2] flex items-center justify-between text-left cursor-pointer"
                        >
                          <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[var(--color-veronna-navy)]">
                            {stage.num} · {stage.label}
                          </span>
                          <span className="text-[10.5px] font-semibold text-[var(--color-veronna-grafite)]/65 tabular-nums">
                            {done}/{items.length}
                          </span>
                        </button>
                        <div className="divide-y divide-[var(--color-veronna-navy)]/8">
                          {items.map(item => {
                            const due = formatUtcShortDate(item.due_at || item.internal_due_at);
                            return (
                              <div
                                key={item.id}
                                className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs"
                              >
                                <span
                                  className={`truncate ${
                                    item.status_id === 'done'
                                      ? 'line-through text-[var(--color-veronna-grafite)]/50'
                                      : 'text-[var(--color-veronna-grafite)]'
                                  }`}
                                >
                                  {item.title}
                                </span>
                                <div className="flex items-center gap-2.5 shrink-0 text-[10.5px]">
                                  {item.owner_name && (
                                    <AssigneeBadge
                                      name={item.owner_name}
                                      avatarUrl={item.owner_avatar}
                                      size="xs"
                                      firstNameOnly
                                    />
                                  )}
                                  {due && (
                                    <span className="inline-flex items-center gap-1 text-[var(--color-veronna-grafite)]/55 tabular-nums">
                                      <Clock size={10} />
                                      {due}
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })
                )
              ) : (
                <div className="space-y-2.5">
                  {project?.contract_url ? (
                    <a
                      href={project.contract_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-3.5 rounded-xl border border-[var(--color-veronna-navy)]/12 hover:bg-[#FAF7F2] flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <FileText size={16} className="text-[var(--color-veronna-navy)]" />
                        <div>
                          <p className="text-xs font-semibold text-[var(--color-veronna-grafite)]">Contrato Assinado</p>
                          <p className="text-[10px] text-[var(--color-veronna-grafite)]/55">Documento PDF Oficial</p>
                        </div>
                      </div>
                      <ExternalLink size={14} className="text-[var(--color-veronna-navy)]/55" />
                    </a>
                  ) : (
                    <div className="p-3.5 rounded-xl border border-[var(--color-veronna-navy)]/10 opacity-60 flex items-center gap-3">
                      <FileText size={16} className="text-[var(--color-veronna-grafite)]/50" />
                      <span className="text-xs text-[var(--color-veronna-grafite)]/70">Contrato em formalização</span>
                    </div>
                  )}

                  {latestDirecionamento?.planning_file_url && (
                    <div className="p-3.5 rounded-xl border border-[var(--color-veronna-navy)]/12 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenDirecionar('direcionamento');
                        }}
                        className="flex items-center gap-3 text-left flex-1 cursor-pointer"
                      >
                        <FileText size={16} className="text-[var(--color-veronna-navy)]" />
                        <div>
                          <p className="text-xs font-semibold text-[var(--color-veronna-grafite)]">Direcionamento Criativo</p>
                          <p className="text-[10px] text-[var(--color-veronna-grafite)]/55">
                            {latestDirecionamento.status === 'approved' ? 'Aprovado' : 'Disponível para revisão'}
                          </p>
                        </div>
                      </button>
                      <a
                        href={latestDirecionamento.planning_file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-full bg-[#FAF7F2] text-[var(--color-veronna-navy)]"
                      >
                        <Download size={13} />
                      </a>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => { onClose(); onOpenDirecionar('territorios'); }}
                    className="w-full p-3.5 rounded-xl border border-[var(--color-veronna-navy)]/12 hover:bg-[#FAF7F2] flex items-center justify-between text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <Compass size={16} className="text-[var(--color-veronna-navy)]" />
                      <div>
                        <p className="text-xs font-semibold text-[var(--color-veronna-grafite)]">Territórios Visuais</p>
                        <p className="text-[10px] text-[var(--color-veronna-grafite)]/55">Caminhos conceituais</p>
                      </div>
                    </div>
                    <ArrowRight size={14} className="text-[var(--color-veronna-navy)]/55" />
                  </button>

                  <button
                    type="button"
                    onClick={() => { onClose(); onOpenDirecionar('curadoria'); }}
                    className="w-full p-3.5 rounded-xl border border-[var(--color-veronna-navy)]/12 hover:bg-[#FAF7F2] flex items-center justify-between text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <Palette size={16} className="text-[var(--color-veronna-navy)]" />
                      <div>
                        <p className="text-xs font-semibold text-[var(--color-veronna-grafite)]">Curadoria Visual</p>
                        <p className="text-[10px] text-[var(--color-veronna-grafite)]/55">Referências estéticas</p>
                      </div>
                    </div>
                    <ArrowRight size={14} className="text-[var(--color-veronna-navy)]/55" />
                  </button>

                  {project?.brand_os_url && (
                    <a
                      href={project.brand_os_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-3.5 rounded-xl border border-[#1F513F]/25 bg-[#1F513F]/5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <Download size={16} className="text-[#1F513F]" />
                        <div>
                          <p className="text-xs font-semibold text-[#1F513F]">Brand Starter Kit</p>
                          <p className="text-[10px] text-[#1F513F]/75">Vetores e ativos finais</p>
                        </div>
                      </div>
                      <ExternalLink size={14} className="text-[#1F513F]" />
                    </a>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
