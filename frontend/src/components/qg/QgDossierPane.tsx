// src/components/qg/QgDossierPane.tsx
'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Download,
  FolderPlus,
  Loader2,
  MessageCircle,
} from 'lucide-react';
import { QgBriefingContent, QgDataField } from './QgBriefingContent';
import { ConsultoriaBody, FormularioBody, MapaBody, PesquisaBody } from './QgInspectionBodies';
import { QgQuickTaskBar } from './QgQuickTaskBar';
import { getWhatsAppUrl } from './qgHelpers';
import type { QgAccountDossier, QgServiceType, QgTeamMember } from './qgTypes';

interface QgDossierPaneProps {
  account: QgAccountDossier | null;
  selectedTouchpointId: string;
  team: QgTeamMember[];
  viewerId?: string;
  isMutating: boolean;
  isGeneratingPDF: boolean;
  onSelectTouchpoint: (id: string) => void;
  onCreateProject: (account: QgAccountDossier, service?: QgServiceType) => void;
  onOpenMeeting: (account: QgAccountDossier) => void;
  onCreateTask: (payload: Record<string, unknown>) => Promise<boolean>;
  onDownloadFormularioPdf: (form: any) => void;
  onDownloadBriefingPdf: (brief: any) => void;
  onDownloadMapaPdf: (mapa: any) => void;
  onBackToRail?: () => void;
}

export function QgDossierPane({
  account,
  selectedTouchpointId,
  team,
  viewerId,
  isMutating,
  isGeneratingPDF,
  onSelectTouchpoint,
  onCreateProject,
  onOpenMeeting,
  onCreateTask,
  onDownloadFormularioPdf,
  onDownloadBriefingPdf,
  onDownloadMapaPdf,
  onBackToRail,
}: QgDossierPaneProps) {
  const [showTaskComposer, setShowTaskComposer] = useState(false);

  if (!account) {
    return (
      <div className="flex-1 flex items-center justify-center rounded-[1.75rem] bg-[var(--panel-bg)] backdrop-blur-2xl border border-[var(--panel-border)] p-8 text-xs italic text-[var(--color-atelier-grafite)]/55">
        Selecione um contato na carteira comercial para abrir o dossiê unificado.
      </div>
    );
  }

  const activeTp = account.touchpoints.find(t => t.id === selectedTouchpointId) || account.touchpoints[0] || null;
  const waUrl = getWhatsAppUrl(account.whatsapp, account.nome);
  const canExportPdf =
    activeTp && (activeTp.kind === 'briefing' || activeTp.kind === 'orcamento' || activeTp.kind === 'mapa');

  const handleExportPdf = () => {
    if (!activeTp) return;
    if (activeTp.kind === 'briefing') onDownloadBriefingPdf(activeTp.raw);
    else if (activeTp.kind === 'orcamento') onDownloadFormularioPdf(activeTp.raw);
    else if (activeTp.kind === 'mapa') onDownloadMapaPdf(activeTp.raw);
  };

  return (
    <section className="flex-1 min-w-0 lg:min-h-0 flex flex-col rounded-[1.75rem] bg-[var(--panel-bg)] backdrop-blur-2xl border border-[var(--panel-border)] shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_14px_38px_-16px_rgba(13,29,48,0.12)] overflow-hidden">
      <div className="shrink-0 p-4 sm:p-5 border-b border-[var(--color-atelier-grafite)]/10 space-y-3">
        {onBackToRail && (
          <button
            type="button"
            onClick={onBackToRail}
            className="lg:hidden inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--tess-accent-text)] cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>Carteira comercial</span>
          </button>
        )}
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-start justify-between gap-3">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[var(--color-veronna-navy)] text-[#FAF7F2] flex items-center justify-center font-elegant text-2xl shrink-0">
              {account.nome.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                {account.activeProjects.length > 0 ? (
                  <span className="text-[10px] font-bold uppercase tracking-[0.16em] px-2.5 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
                    <CheckCircle2 size={11} /> Cliente Ativo ({account.activeProjects.length})
                  </span>
                ) : account.missingBriefingService ? (
                  <span className="text-[10px] font-bold uppercase tracking-[0.16em] px-2.5 py-0.5 rounded-full bg-[var(--color-veronna-bordo)]/12 text-[var(--color-veronna-bordo)]">
                    Briefing Offline · Criar Projeto
                  </span>
                ) : (
                  <span className="text-[10px] font-bold uppercase tracking-[0.16em] px-2.5 py-0.5 rounded-full bg-[var(--color-atelier-terracota)]/12 text-[var(--color-atelier-terracota)]">
                    Prospect Comercial
                  </span>
                )}
                {account.instagram && (
                  <span className="text-[10.5px] font-medium text-[var(--color-atelier-grafite)]/60">
                    @{account.instagram.replace('@', '')}
                  </span>
                )}
              </div>

              <h2 className="font-elegant text-2xl sm:text-[1.8rem] text-[var(--color-atelier-grafite)] leading-tight mt-0.5 truncate">
                {account.nome}
                {account.empresa && account.empresa !== account.nome ? (
                  <span className="text-base font-sans font-normal text-[var(--color-atelier-grafite)]/55 ml-2">
                    · {account.empresa}
                  </span>
                ) : null}
              </h2>

              <p className="text-[11px] text-[var(--color-atelier-grafite)]/60 font-mono truncate">
                {[account.email, account.whatsapp, account.nicho].filter(Boolean).join(' · ') || 'Sem contato complementar'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar flex-nowrap sm:flex-wrap max-w-full pb-0.5 sm:pb-0">
            <button
              type="button"
              onClick={() => onCreateProject(account)}
              className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-[11px] font-semibold hover:opacity-90 transition cursor-pointer"
            >
              <FolderPlus size={12} />
              <span>{account.activeProjects.length > 0 && !account.missingBriefingService ? 'Novo Projeto' : 'Criar Projeto'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowTaskComposer(v => !v)}
              className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-semibold transition cursor-pointer ${
                showTaskComposer
                  ? 'bg-[var(--color-atelier-grafite)] text-[#FAF7F2] border-[var(--color-atelier-grafite)]'
                  : 'bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.06] border-[var(--panel-border)] text-[var(--color-atelier-grafite)]'
              }`}
            >
              <CheckSquare size={12} />
              <span>Tarefa Focus</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenMeeting(account)}
              className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.06] border border-[var(--panel-border)] text-[11px] font-semibold text-[var(--color-atelier-grafite)] hover:border-[var(--color-atelier-terracota)]/50 transition cursor-pointer"
            >
              <Calendar size={12} />
              <span>Reunião</span>
            </button>

            {waUrl && (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-600 text-white text-[11px] font-semibold hover:opacity-90 transition"
              >
                <MessageCircle size={12} />
                <span>WhatsApp</span>
              </a>
            )}
          </div>
        </div>

        {(account.matchedClient || account.activeProjects.length > 0 || account.openTasks.length > 0) && (
          <div className="flex flex-wrap items-center gap-2 text-[11px] pt-1">
            {account.matchedClient && !account.isLeadOnly && (
              <Link
                href={`/admin/clientes/${account.matchedClient.id}`}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/70 dark:bg-white/[0.06] border border-[var(--panel-border)] font-semibold text-[var(--color-atelier-grafite)] hover:border-[var(--color-atelier-terracota)]/50"
              >
                Dossiê CRM <ArrowUpRight size={11} />
              </Link>
            )}
            {account.activeProjects.map(proj => {
              const isIdv = proj.serviceType.toLowerCase().includes('identidade');
              return (
                <Link
                  key={proj.projectId}
                  href={isIdv ? `/admin/projetos?projectId=${proj.projectId}` : `/admin/gerenciamento?projectId=${proj.projectId}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 font-semibold text-emerald-700 dark:text-emerald-300"
                >
                  {proj.serviceType} <ArrowUpRight size={11} />
                </Link>
              );
            })}
            <Link
              href="/admin/analytics"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/70 dark:bg-white/[0.06] border border-[var(--panel-border)] font-semibold text-[var(--color-atelier-terracota)]"
            >
              Analytics <ArrowUpRight size={11} />
            </Link>
            {account.openTasks.length > 0 && (
              <Link
                href="/admin/jtbd"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--color-veronna-navy)]/10 text-[var(--color-veronna-navy)] dark:text-sky-200 font-semibold"
              >
                {account.openTasks.length} demanda(s) no Focus <ArrowUpRight size={11} />
              </Link>
            )}
          </div>
        )}

        {showTaskComposer && (
          <QgQuickTaskBar
            account={account}
            team={team}
            defaultOwnerId={viewerId}
            isMutating={isMutating}
            onSubmit={onCreateTask}
            onClose={() => setShowTaskComposer(false)}
          />
        )}

        {/* Histórico da pessoa */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {account.touchpoints.map(tp => {
              const active = activeTp?.id === tp.id;
              return (
                <button
                  key={tp.id}
                  type="button"
                  onClick={() => onSelectTouchpoint(tp.id)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-semibold shrink-0 transition cursor-pointer flex items-center gap-1.5 ${
                    active
                      ? 'bg-[var(--color-atelier-grafite)] text-[#FAF7F2]'
                      : 'bg-white/65 dark:bg-white/[0.05] border border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/75 hover:border-[var(--color-atelier-terracota)]/45'
                  }`}
                >
                  <span>{tp.label}</span>
                  <span className="text-[9.5px] opacity-65 font-mono">
                    {new Date(tp.createdAt).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
                  </span>
                </button>
              );
            })}
          </div>

          {canExportPdf && (
            <button
              type="button"
              disabled={isGeneratingPDF}
              onClick={handleExportPdf}
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--color-atelier-terracota)] text-white text-[11px] font-semibold hover:opacity-90 cursor-pointer"
            >
              {isGeneratingPDF ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
              <span>PDF</span>
            </button>
          )}
        </div>
      </div>

      <div className="p-4 sm:p-5 lg:flex-1 lg:overflow-y-auto custom-scrollbar">
        {!activeTp ? (
          <p className="py-10 text-center text-xs italic text-[var(--color-atelier-grafite)]/55">
            Nenhum documento detalhado selecionado.
          </p>
        ) : activeTp.kind === 'briefing' ? (
          <QgBriefingContent
            brief={activeTp.raw}
            isLegacyInsta={Boolean(activeTp.isLegacyInstaBriefing)}
            hideContactStrip
            match={{
              contact: {
                nome: account.nome,
                email: account.email,
                empresa: account.empresa,
                whatsapp: account.whatsapp,
                instagram: account.instagram,
                clientId: account.matchedClient?.id || null,
                isInstagramOrOnboarding: activeTp.serviceType === 'Gestão de Instagram',
                serviceType: activeTp.serviceType,
              },
              matchedClient: account.matchedClient,
              isLeadMatch: account.isLeadOnly,
              activeProjectsCount: account.activeProjects.length,
              matchingActiveProject: account.activeProjects.find(p => p.serviceType === activeTp.serviceType) || null,
            }}
            onCreateProject={() => onCreateProject(account, activeTp.serviceType)}
          />
        ) : activeTp.kind === 'orcamento' ? (
          <FormularioBody form={activeTp.raw} />
        ) : activeTp.kind === 'consultoria' ? (
          <ConsultoriaBody lead={activeTp.raw} onSchedule={() => onOpenMeeting(account)} />
        ) : activeTp.kind === 'pesquisa' ? (
          <PesquisaBody p={activeTp.raw} />
        ) : activeTp.kind === 'mapa' ? (
          <MapaBody mapa={activeTp.raw} />
        ) : (
          <div className="space-y-3">
            <QgDataField label="Reunião Comercial" value={activeTp.raw.title} />
            <QgDataField
              label="Data / Horário"
              value={new Date(activeTp.createdAt).toLocaleString('pt-BR')}
            />
            <QgDataField label="Observações" value={activeTp.raw.notes} />
          </div>
        )}
      </div>
    </section>
  );
}
