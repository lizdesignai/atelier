'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Archive, ArrowUpRight, CheckCircle2, ChevronDown, Compass,
  FileText, FolderKanban, Layers, PackageOpen, RotateCcw, Search, X,
} from 'lucide-react';
import { ClientAvatar } from '@/components/clientes/ClientAvatar';
import { ClientTagsPills } from '@/components/shared/ClientTagsPills';

export type IdvTabId = 'trilha' | 'briefing' | 'direcionar' | 'entrega';

interface IdvWorkspaceHeaderProps {
  projects: any[];
  currentProject: any;
  activeProjectId: string;
  activeTab: IdvTabId;
  isTogglingStatus: boolean;
  onSelectProject: (projectId: string) => void;
  onSelectTab: (tab: IdvTabId) => void;
  onMarkDelivered: () => void;
  onArchiveProject: () => void;
  onReactivateProject: () => void;
}

const WORKSPACE_TABS: Array<{ id: IdvTabId; label: string; icon: React.ReactNode }> = [
  { id: 'trilha', label: 'Visão & Trilha', icon: <Layers size={13} /> },
  { id: 'briefing', label: 'Briefing & IA', icon: <FileText size={13} /> },
  { id: 'direcionar', label: 'Direcionar', icon: <Compass size={13} /> },
  { id: 'entrega', label: 'Revelação & Cofre', icon: <PackageOpen size={13} /> },
];

function utcDaysUntil(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  const iso = String(dateStr).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const targetMs = Date.parse(`${iso}T00:00:00Z`);
  if (Number.isNaN(targetMs)) return null;
  const now = new Date();
  const todayUtcMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.ceil((targetMs - todayUtcMs) / 86_400_000);
}

export function IdvWorkspaceHeader({
  projects,
  currentProject,
  activeProjectId,
  activeTab,
  isTogglingStatus,
  onSelectProject,
  onSelectTab,
  onMarkDelivered,
  onArchiveProject,
  onReactivateProject,
}: IdvWorkspaceHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const clientDisplayName =
    currentProject.profiles?.nome || currentProject.profiles?.empresa || 'Projeto IDV';
  const rawCompany = String(currentProject.profiles?.empresa || '').trim();
  const clientCompany =
    rawCompany &&
    rawCompany.toLowerCase() !== 'identidade visual' &&
    rawCompany.toLowerCase() !== clientDisplayName.trim().toLowerCase()
      ? rawCompany
      : '';
  const rawProductLabel = String(currentProject.idv_product || currentProject.type || '').trim();
  const extraProductLabel =
    rawProductLabel && rawProductLabel.toLowerCase() !== 'identidade visual' ? rawProductLabel : '';
  const clientId = currentProject.client_id || currentProject.profiles?.id;
  const contractDaysLeft = utcDaysUntil(currentProject.contract_end);
  const status = currentProject.status || 'active';

  const statusMeta =
    status === 'archived'
      ? { label: 'Arquivado', cls: 'text-[var(--color-veronna-grafite)]/55' }
      : status === 'delivered'
        ? { label: 'Entregue · 15d', cls: 'text-amber-700' }
        : { label: 'Ativo', cls: 'text-[#1F513F]' };

  const filteredProjects = useMemo(() => {
    if (!searchTerm.trim()) return projects;
    const t = searchTerm.toLowerCase();
    return projects.filter((p: any) =>
      [p.profiles?.nome, p.profiles?.empresa, p.type, p.idv_product]
        .filter(Boolean)
        .some(v => String(v).toLowerCase().includes(t)),
    );
  }, [projects, searchTerm]);

  return (
    <header className="space-y-3 relative z-30 shrink-0">
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-3 pb-3.5 border-b border-[var(--color-veronna-navy)]/12">
        <div className="flex items-start sm:items-center gap-4 min-w-0 relative">
          <ClientAvatar
            name={clientDisplayName}
            avatarUrl={currentProject.profiles?.avatar_url}
            size="md"
          />

          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5 text-[10px] font-roboto font-bold uppercase tracking-[0.22em]">
              <span className="w-5 h-[1px] bg-[var(--color-veronna-bordo)]" />
              <span className="text-[var(--color-veronna-navy)]">Studio Veronna · Identidade Visual</span>
              <span className="text-[var(--color-veronna-navy)]/25">·</span>
              <span className={statusMeta.cls}>{statusMeta.label}</span>
              {extraProductLabel && (
                <>
                  <span className="text-[var(--color-veronna-navy)]/25">·</span>
                  <span className="text-[var(--color-veronna-grafite)]/60">
                    {extraProductLabel}
                  </span>
                </>
              )}
              {contractDaysLeft !== null && contractDaysLeft <= 30 && (
                <>
                  <span className="text-[var(--color-veronna-navy)]/25">·</span>
                  <span className="text-[var(--color-veronna-bordo)]">
                    {contractDaysLeft < 0 ? 'Contrato vencido' : `Contrato vence em ${contractDaysLeft}d`}
                  </span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMenuOpen(o => !o)}
              className="group text-left inline-flex items-center gap-2.5 max-w-full cursor-pointer"
            >
              <h1 className="font-elegant text-2xl sm:text-3xl lg:text-[2.2rem] text-[var(--color-veronna-grafite)] leading-none tracking-[-0.02em] truncate group-hover:text-[var(--color-veronna-navy)] transition-colors">
                {clientDisplayName}
              </h1>
              <ChevronDown
                size={20}
                className={`text-[var(--color-veronna-navy)]/50 transition-transform shrink-0 ${menuOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {(clientCompany || (Array.isArray(currentProject.client_tags) && currentProject.client_tags.length > 0)) && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-veronna-grafite)]/60">
                {clientCompany && <span>{clientCompany}</span>}
                <ClientTagsPills tags={currentProject.client_tags} mode="all" size="xs" />
              </div>
            )}
          </div>

          <AnimatePresence>
            {menuOpen && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.98 }}
                transition={{ type: 'spring', stiffness: 400, damping: 36 }}
                className="absolute top-full left-0 mt-3 w-[calc(100vw-2rem)] max-w-md rounded-2xl bg-white border border-[var(--color-veronna-navy)]/15 shadow-[0_24px_64px_rgba(13,29,48,0.18)] overflow-hidden z-50"
              >
                <div className="p-3.5 bg-[#FAF7F2] border-b border-[var(--color-veronna-navy)]/10 flex items-center gap-2.5">
                  <Search size={14} className="text-[var(--color-veronna-navy)]/50 shrink-0" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    placeholder={`Buscar entre ${projects.length} projetos IDV...`}
                    autoFocus
                    className="w-full bg-transparent text-xs text-[var(--color-veronna-grafite)] outline-none"
                  />
                  {searchTerm && (
                    <button type="button" onClick={() => setSearchTerm('')} className="text-[var(--color-veronna-grafite)]/45 cursor-pointer">
                      <X size={13} />
                    </button>
                  )}
                </div>

                <div className="max-h-72 overflow-y-auto divide-y divide-[var(--color-veronna-navy)]/6">
                  {filteredProjects.map((p: any) => {
                    const pName = p.profiles?.nome || p.profiles?.empresa || 'Projeto IDV';
                    const active = p.id === activeProjectId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          onSelectProject(p.id);
                          setMenuOpen(false);
                          setSearchTerm('');
                        }}
                        className={`w-full px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                          active ? 'bg-[#FAF7F2]' : 'hover:bg-[#FAF7F2]/60'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <ClientAvatar name={pName} avatarUrl={p.profiles?.avatar_url} size="sm" />
                          <div className="min-w-0">
                            <p className={`text-xs font-semibold truncate ${active ? 'text-[var(--color-veronna-navy)]' : 'text-[var(--color-veronna-grafite)]'}`}>
                              {pName}
                            </p>
                            <p className="text-[10px] text-[var(--color-veronna-grafite)]/55 truncate">
                              {p.idv_product || p.type || 'Identidade Visual'} · {p.trail_done ?? 0}/{p.trail_total ?? 0} etapas
                            </p>
                          </div>
                        </div>
                        <span className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)]/60 shrink-0">
                          {p.idv_phase || p.fase || 'onboarding'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {clientId && (
            <Link
              href={`/admin/clientes/${clientId}`}
              className="px-3.5 py-2 rounded-full bg-white border border-[var(--color-veronna-navy)]/15 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-veronna-navy)] hover:bg-[var(--color-veronna-navy)] hover:text-white transition-colors inline-flex items-center gap-1.5"
            >
              <span>Dossiê CRM</span>
              <ArrowUpRight size={12} />
            </Link>
          )}
          <Link
            href={`/tessera/projects?project_id=${activeProjectId}`}
            className="px-3.5 py-2 rounded-full bg-white border border-[var(--color-veronna-navy)]/15 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-veronna-grafite)] hover:border-[var(--color-veronna-navy)] transition-colors inline-flex items-center gap-1.5"
          >
            <FolderKanban size={12} />
            <span>Abrir no Tessera</span>
          </Link>

          {status === 'archived' ? (
            <button
              type="button"
              disabled={isTogglingStatus}
              onClick={onReactivateProject}
              className="px-3.5 py-2 rounded-full bg-[var(--color-veronna-navy)] text-white text-[10px] font-bold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw size={12} />
              <span>Reativar</span>
            </button>
          ) : status === 'delivered' ? (
            <button
              type="button"
              disabled={isTogglingStatus}
              onClick={onArchiveProject}
              className="px-3.5 py-2 rounded-full bg-[var(--color-veronna-bordo)] text-white text-[10px] font-bold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Archive size={12} />
              <span>Arquivar</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={isTogglingStatus}
              onClick={onMarkDelivered}
              className="px-3.5 py-2 rounded-full bg-[#1F513F] text-white text-[10px] font-bold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 size={12} />
              <span>Entregar</span>
            </button>
          )}
        </div>
      </div>

      <nav aria-label="Áreas de Identidade Visual" className="flex flex-wrap items-center gap-1.5 p-1 rounded-full bg-white border border-[var(--color-veronna-navy)]/10 w-fit shadow-[0_6px_20px_rgba(20,44,72,0.03)]">
        {WORKSPACE_TABS.map(tab => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs transition-all inline-flex items-center gap-2 cursor-pointer ${
                active
                  ? 'bg-[var(--color-veronna-navy)] text-white font-semibold shadow-2xs'
                  : 'text-[var(--color-veronna-grafite)]/70 hover:text-[var(--color-veronna-grafite)] hover:bg-[#FAF7F2]'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}
