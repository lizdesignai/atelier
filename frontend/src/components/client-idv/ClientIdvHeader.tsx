'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Calendar,
  ChevronDown,
  Clock,
  Compass,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  Palette,
} from 'lucide-react';
import { formatUtcEditorialDate } from '@/lib/idv/clientIdvStages';

interface ClientIdvHeaderProps {
  greeting: string;
  clientFirstName: string;
  isPreview: boolean;
  project: any;
  progress: { total: number; done: number; percent: number };
  pendingCount: number;
  latestDirecionamento: any;
  isDirecionamentoPending: boolean;
  onOpenDirecionar: (tab: 'curadoria' | 'territorios' | 'direcionamento') => void;
}

export function ClientIdvHeader({
  greeting,
  clientFirstName,
  isPreview,
  project,
  progress,
  pendingCount,
  latestDirecionamento,
  isDirecionamentoPending,
  onOpenDirecionar,
}: ClientIdvHeaderProps) {
  const [filesOpen, setFilesOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutsideClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setFilesOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const deliveryIso =
    project?.delivery_target_date || project?.data_limite || project?.deadline || null;
  const formattedDelivery = formatUtcEditorialDate(deliveryIso);
  const projectLabel = project?.profiles?.empresa || project?.profiles?.nome || project?.type || 'Identidade Visual';

  return (
    <header className="shrink-0 relative z-30 flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3 border-b border-[var(--color-veronna-navy)]/12">
      <div className="space-y-1.5 min-w-0">
        <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--color-veronna-navy)]">
          <span className="w-5 h-[1px] bg-[var(--color-veronna-bordo)]" />
          <span>Studio Veronna · Identidade Visual</span>
          {isPreview && (
            <>
              <span className="text-[var(--color-veronna-navy)]/25">·</span>
              <span className="px-2 py-0.5 rounded-full bg-[var(--color-veronna-navy)]/10 text-[var(--color-veronna-navy)] tracking-[0.14em]">
                Prévia do Cliente ({projectLabel})
              </span>
            </>
          )}
        </div>

        <h1 className="font-elegant text-3xl sm:text-4xl text-[var(--color-veronna-grafite)] leading-none tracking-[-0.02em]">
          {greeting}, <span className="italic text-[var(--color-veronna-navy)]">{clientFirstName}.</span>
        </h1>

        <div className="flex flex-wrap items-center gap-2 pt-0.5 text-[11px] text-[var(--color-veronna-grafite)]/75">
          {formattedDelivery && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/85 border border-[var(--color-veronna-navy)]/12">
              <Calendar size={12} className="text-[var(--color-veronna-navy)]" />
              <span>Previsão:</span>
              <strong className="text-[var(--color-veronna-grafite)]">{formattedDelivery}</strong>
            </span>
          )}

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/85 border border-[var(--color-veronna-navy)]/12 tabular-nums">
            <strong className="text-[var(--color-veronna-navy)]">{progress.done}/{progress.total}</strong>
            <span>entregas ({progress.percent}%)</span>
          </span>

          {pendingCount > 0 && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--color-veronna-bordo)] text-white text-[10px] font-bold uppercase tracking-[0.14em]">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              <span>Ação Aguardando Você ({pendingCount})</span>
            </span>
          )}
        </div>
      </div>

      {/* Menu Meus Arquivos */}
      <div className="relative shrink-0" ref={menuRef}>
        <button
          type="button"
          onClick={() => setFilesOpen(o => !o)}
          className="px-4 py-2 rounded-full bg-white hover:bg-[#FAF7F2] text-[var(--color-veronna-navy)] border border-[var(--color-veronna-navy)]/15 shadow-2xs transition-colors inline-flex items-center gap-2 cursor-pointer"
        >
          <FolderOpen size={14} />
          <span className="text-[10.5px] font-bold uppercase tracking-[0.15em]">Meus Arquivos</span>
          {isDirecionamentoPending && (
            <span className="w-2 h-2 rounded-full bg-[var(--color-veronna-bordo)] animate-pulse" />
          )}
          <ChevronDown
            size={13}
            className={`text-[var(--color-veronna-navy)]/55 transition-transform ${filesOpen ? 'rotate-180' : ''}`}
          />
        </button>

        <AnimatePresence>
          {filesOpen && (
            <motion.div
              initial={{ opacity: 0, y: 6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.98 }}
              transition={{ duration: 0.16 }}
              className="absolute right-0 top-full mt-2 w-72 bg-white border border-[var(--color-veronna-navy)]/15 rounded-2xl shadow-[0_24px_64px_rgba(13,29,48,0.18)] p-1.5 z-50 flex flex-col gap-0.5"
            >
              <div className="px-3 py-2 border-b border-[var(--color-veronna-navy)]/10 flex items-center justify-between">
                <span className="text-[9.5px] font-bold uppercase tracking-[0.18em] text-[var(--color-veronna-navy)]/60">
                  Documentação Oficial
                </span>
                <span className="text-[9.5px] font-semibold text-[var(--color-veronna-bordo)] truncate max-w-[120px]">
                  {projectLabel}
                </span>
              </div>

              {project?.contract_url ? (
                <a
                  href={project.contract_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setFilesOpen(false)}
                  className="p-2.5 rounded-xl hover:bg-[#FAF7F2] transition-colors flex items-center justify-between group"
                >
                  <div className="flex items-center gap-2.5">
                    <FileText size={14} className="text-[var(--color-veronna-navy)]" />
                    <div className="flex flex-col">
                      <span className="text-xs font-semibold text-[var(--color-veronna-grafite)]">Contrato Assinado</span>
                      <span className="text-[10px] text-[var(--color-veronna-grafite)]/55">PDF Oficial</span>
                    </div>
                  </div>
                  <ExternalLink size={12} className="text-[var(--color-veronna-navy)]/40 group-hover:text-[var(--color-veronna-navy)]" />
                </a>
              ) : (
                <div className="p-2.5 rounded-xl opacity-55 flex items-center gap-2.5">
                  <FileText size={14} className="text-[var(--color-veronna-grafite)]/50" />
                  <span className="text-xs text-[var(--color-veronna-grafite)]/70">Contrato em formalização</span>
                </div>
              )}

              {latestDirecionamento?.planning_file_url ? (
                <div className="p-2.5 rounded-xl hover:bg-[#FAF7F2] transition-colors flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFilesOpen(false);
                      onOpenDirecionar('direcionamento');
                    }}
                    className="flex items-center gap-2.5 flex-1 text-left cursor-pointer min-w-0"
                  >
                    <FileText size={14} className="text-[var(--color-veronna-navy)] shrink-0" />
                    <div className="flex flex-col min-w-0">
                      <span className="text-xs font-semibold text-[var(--color-veronna-grafite)] truncate">
                        Direcionamento Criativo
                      </span>
                      <span className="text-[10px] text-[var(--color-veronna-grafite)]/55">
                        {latestDirecionamento.status === 'approved' ? 'Aprovado' : 'Aguardando aprovação'}
                      </span>
                    </div>
                  </button>
                  <a
                    href={latestDirecionamento.planning_file_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Baixar PDF"
                    className="p-1.5 rounded-lg hover:bg-[var(--color-veronna-navy)]/10 text-[var(--color-veronna-navy)] shrink-0"
                  >
                    <Download size={12} />
                  </a>
                </div>
              ) : (
                <div className="p-2.5 rounded-xl opacity-55 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <FileText size={14} className="text-[var(--color-veronna-grafite)]/50" />
                    <span className="text-xs text-[var(--color-veronna-grafite)]/70">Direcionamento em elaboração</span>
                  </div>
                  <Clock size={12} className="text-[var(--color-veronna-grafite)]/40" />
                </div>
              )}

              <button
                type="button"
                onClick={() => { setFilesOpen(false); onOpenDirecionar('territorios'); }}
                className="p-2.5 rounded-xl hover:bg-[#FAF7F2] transition-colors flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Compass size={14} className="text-[var(--color-veronna-navy)]" />
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-[var(--color-veronna-grafite)]">Territórios Visuais</span>
                    <span className="text-[10px] text-[var(--color-veronna-grafite)]/55">Diretrizes conceituais</span>
                  </div>
                </div>
                <ArrowRight size={12} className="text-[var(--color-veronna-navy)]/45" />
              </button>

              <button
                type="button"
                onClick={() => { setFilesOpen(false); onOpenDirecionar('curadoria'); }}
                className="p-2.5 rounded-xl hover:bg-[#FAF7F2] transition-colors flex items-center justify-between text-left cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Palette size={14} className="text-[var(--color-veronna-navy)]" />
                  <div className="flex flex-col">
                    <span className="text-xs font-semibold text-[var(--color-veronna-grafite)]">Curadoria Visual</span>
                    <span className="text-[10px] text-[var(--color-veronna-grafite)]/55">Referências estéticas</span>
                  </div>
                </div>
                <ArrowRight size={12} className="text-[var(--color-veronna-navy)]/45" />
              </button>

              {project?.brand_os_url && (
                <a
                  href={project.brand_os_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setFilesOpen(false)}
                  className="p-2.5 rounded-xl hover:bg-[#FAF7F2] transition-colors flex items-center justify-between group"
                >
                  <div className="flex items-center gap-2.5">
                    <Download size={14} className="text-[#1F513F]" />
                    <div className="flex flex-col">
                      <span className="text-xs font-semibold text-[var(--color-veronna-grafite)]">Brand Starter Kit</span>
                      <span className="text-[10px] text-[var(--color-veronna-grafite)]/55">Vetores e ativos finais</span>
                    </div>
                  </div>
                  <ExternalLink size={12} className="text-[#1F513F]/70" />
                </a>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
