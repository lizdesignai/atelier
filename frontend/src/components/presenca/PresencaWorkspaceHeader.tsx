'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Archive, ArrowUpRight, BarChart3, Calendar, Check, ChevronDown,
  Compass, FolderKanban, PauseCircle, Play, Search, Target, X,
} from 'lucide-react';

export type PresencaTabId = 'presenca' | 'planejamento' | 'identidade' | 'missoes' | 'desempenho';

interface PresencaWorkspaceHeaderProps {
  projects: any[];
  currentProject: any;
  activeProjectId: string;
  activeTab: PresencaTabId;
  hasSynthesisData: boolean;
  isTogglingStatus: boolean;
  onSelectProject: (projectId: string) => void;
  onSelectTab: (tab: PresencaTabId) => void;
  onToggleContractPause: (projectId: string, currentStatus: string) => Promise<void>;
}

const getSafeAvatarUrl = (url?: string | null) => {
  if (!url) return null;
  if (url.includes('cdninstagram.com') || url.includes('fbcdn.net') || url.includes('instagram.f')) {
    return `/api/storage/instagram-photo?url=${encodeURIComponent(url)}`;
  }
  return url;
};

const WORKSPACE_TABS: Array<{ id: PresencaTabId; label: string; icon: React.ReactNode }> = [
  { id: 'presenca', label: 'Ciclo & Curadoria', icon: <Compass size={13} /> },
  { id: 'planejamento', label: 'Pauta & Calendário', icon: <Calendar size={13} /> },
  { id: 'identidade', label: 'Dossiê da Marca', icon: <Target size={13} /> },
  { id: 'missoes', label: 'Cofre & Captação', icon: <Archive size={13} /> },
  { id: 'desempenho', label: 'Síntese & Aprendizado', icon: <BarChart3 size={13} /> },
];

export function PresencaWorkspaceHeader({
  projects,
  currentProject,
  activeProjectId,
  activeTab,
  hasSynthesisData,
  isTogglingStatus,
  onSelectProject,
  onSelectTab,
  onToggleContractPause,
}: PresencaWorkspaceHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [confirmPause, setConfirmPause] = useState(false);

  const clientDisplayName =
    currentProject.profiles?.nome || currentProject.profiles?.empresa || 'Cliente Gestão de Marca';
  const clientCompany = currentProject.profiles?.empresa;
  const clientInstagram = currentProject.profiles?.instagram;
  const avatarUrl = getSafeAvatarUrl(currentProject.profiles?.avatar_url || currentProject.igProfile?.avatar_url);
  const initial = (clientDisplayName.trim().charAt(0) || 'C').toUpperCase();
  const billingDay = currentProject.billing_date ? new Date(currentProject.billing_date).getUTCDate() : null;
  const isPaused = currentProject.status === 'paused';

  const filteredProjects = useMemo(() => {
    if (!searchTerm.trim()) return projects;
    const t = searchTerm.toLowerCase();
    return projects.filter((p: any) =>
      [p.profiles?.nome, p.profiles?.empresa, p.type, p.profiles?.instagram]
        .filter(Boolean)
        .some(v => String(v).toLowerCase().includes(t)),
    );
  }, [projects, searchTerm]);

  return (
    <header className="space-y-6 relative z-30">
      {/* Masthead Editorial & Pontes com Cockpit e Tessera */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-6 pb-6 border-b border-[var(--color-veronna-navy)]/12">
        <div className="flex items-start sm:items-center gap-4 min-w-0 relative">
          <div className="w-14 h-14 rounded-full bg-white border border-[var(--color-veronna-navy)]/15 flex items-center justify-center text-[var(--color-veronna-navy)] font-elegant text-2xl overflow-hidden shrink-0 shadow-xs relative">
            <span className="select-none">{initial}</span>
            {avatarUrl && (
              <img
                src={avatarUrl}
                alt={clientDisplayName}
                referrerPolicy="no-referrer"
                onError={e => { (e.currentTarget as HTMLElement).style.display = 'none'; }}
                className="w-full h-full object-cover absolute inset-0"
              />
            )}
          </div>

          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5 text-[10px] font-roboto font-bold uppercase tracking-[0.22em]">
              <span className="w-5 h-[1px] bg-[var(--color-veronna-bordo)]" />
              <span className="text-[var(--color-veronna-navy)]">Direção de Gestão de Marca</span>
              <span className="text-[var(--color-veronna-navy)]/25">·</span>
              <span className={isPaused ? 'text-[var(--color-veronna-bordo)]' : 'text-[#1F513F]'}>
                {isPaused ? 'Contrato Pausado' : 'Contrato Ativo'}
              </span>
              {currentProject.type && (
                <>
                  <span className="text-[var(--color-veronna-navy)]/25">·</span>
                  <span className="text-[var(--color-veronna-grafite)]/60">{currentProject.type}</span>
                </>
              )}
              {billingDay && (
                <>
                  <span className="text-[var(--color-veronna-navy)]/25">·</span>
                  <span className="text-[var(--color-veronna-grafite)]/60 tabular-nums">Dia {billingDay}</span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMenuOpen(o => !o)}
              className="group text-left inline-flex items-center gap-2.5 max-w-full cursor-pointer"
            >
              <h1 className="font-elegant text-3xl sm:text-4xl lg:text-[2.85rem] text-[var(--color-veronna-grafite)] leading-none tracking-[-0.02em] truncate group-hover:text-[var(--color-veronna-navy)] transition-colors">
                {clientDisplayName}
              </h1>
              <ChevronDown
                size={20}
                className={`text-[var(--color-veronna-navy)]/50 transition-transform shrink-0 ${menuOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {(clientCompany || clientInstagram || (Array.isArray(currentProject.client_tags) && currentProject.client_tags.length > 0)) && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-veronna-grafite)]/60">
                {clientCompany && <span>{clientCompany}</span>}
                {clientCompany && clientInstagram && <span>·</span>}
                {clientInstagram && (
                  <span className="font-medium text-[var(--color-veronna-navy)]">
                    @{String(clientInstagram).replace(/^@/, '')}
                  </span>
                )}
                {Array.isArray(currentProject.client_tags) &&
                  currentProject.client_tags.map((tag: any) => (
                    <span
                      key={tag.id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border"
                      style={{
                        backgroundColor: `${tag.color || '#142C48'}14`,
                        borderColor: `${tag.color || '#142C48'}35`,
                        color: tag.color || '#142C48',
                      }}
                    >
                      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: tag.color || '#142C48' }} />
                      {tag.name}
                    </span>
                  ))}
              </div>
            )}
          </div>

          {/* Seletor Editorial de Clientes */}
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
                    placeholder={`Buscar entre ${projects.length} contas...`}
                    autoFocus
                    className="w-full bg-transparent text-xs text-[var(--color-veronna-grafite)] outline-none"
                  />
                  {searchTerm && (
                    <button type="button" onClick={() => setSearchTerm('')} className="text-[var(--color-veronna-grafite)]/45 cursor-pointer">
                      <X size={13} />
                    </button>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-[var(--color-veronna-navy)]/6 custom-scrollbar">
                  {filteredProjects.map((p: any) => {
                    const selected = p.id === activeProjectId;
                    const pName = p.profiles?.nome || p.profiles?.empresa || 'Conta sem nome';
                    const pIg = p.profiles?.instagram ? `@${String(p.profiles.instagram).replace(/^@/, '')}` : p.type || 'Instagram';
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
                          selected ? 'bg-[#FAF7F2]' : 'hover:bg-[#FAF7F2]/60'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-elegant text-lg text-[var(--color-veronna-grafite)] truncate leading-snug">
                            {pName}
                          </p>
                          <p className="text-[11px] text-[var(--color-veronna-grafite)]/55 truncate">
                            {pIg}
                            {p.current_cycle?.cycle_number ? ` · Ciclo ${String(p.current_cycle.cycle_number).padStart(2, '0')}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className={`text-[9.5px] font-bold uppercase tracking-wider ${p.status === 'paused' ? 'text-[var(--color-veronna-bordo)]' : 'text-[#1F513F]'}`}>
                            {p.status === 'paused' ? 'Pausado' : 'Ativo'}
                          </span>
                          {selected && <Check size={14} className="text-[var(--color-veronna-navy)]" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Pontes de Ecossistema (Cockpit do Cliente + Esteira Tessera + Controle de Contrato) */}
        <div className="flex flex-wrap items-center gap-2.5">
          {confirmPause ? (
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[var(--color-veronna-bordo)]/30 text-xs">
              <span className="font-semibold text-[var(--color-veronna-grafite)]">
                {isPaused ? 'Reativar conta?' : 'Pausar contrato?'}
              </span>
              <button
                type="button"
                disabled={isTogglingStatus}
                onClick={async () => {
                  await onToggleContractPause(currentProject.id, currentProject.status);
                  setConfirmPause(false);
                }}
                className="px-2.5 py-1 rounded-full bg-[var(--color-veronna-bordo)] text-white text-[10px] font-bold uppercase tracking-wider cursor-pointer"
              >
                Confirmar
              </button>
              <button type="button" onClick={() => setConfirmPause(false)} className="text-[10px] font-bold uppercase text-[var(--color-veronna-grafite)]/55 cursor-pointer">
                Cancelar
              </button>
            </div>
          ) : (
            (currentProject.status === 'active' || isPaused) && (
              <button
                type="button"
                onClick={() => setConfirmPause(true)}
                className="px-3.5 py-2 rounded-full bg-white hover:bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/12 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-veronna-grafite)]/75 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {isPaused ? <Play size={11} className="text-[#1F513F]" /> : <PauseCircle size={11} />}
                <span>{isPaused ? 'Reativar Conta' : 'Pausar Conta'}</span>
              </button>
            )
          )}

          <a
            href={`/cockpit?projectId=${activeProjectId}`}
            target="_blank"
            rel="noreferrer"
            className="px-4 py-2 rounded-full bg-white hover:bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[var(--color-veronna-navy)] inline-flex items-center gap-1.5 transition-colors"
            title="Visualizar exatamente o que o cliente vê no Cockpit"
          >
            <span>Espelhar Cockpit</span>
            <ArrowUpRight size={12} />
          </a>

          <Link
            href={`/tessera/projects?project_id=${activeProjectId}`}
            className="px-4 py-2 rounded-full bg-[var(--color-veronna-navy)] hover:bg-[var(--color-veronna-royal)] text-white text-[10.5px] font-bold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors"
            title="Abrir diretamente o projeto deste cliente no Tessera"
          >
            <FolderKanban size={12} />
            <span>Esteira Tessera</span>
          </Link>
        </div>
      </div>

      {/* Navegação Segmentada (Síntese & Aprendizado exibida apenas com dados coletados) */}
      <nav aria-label="Áreas de Gestão de Marca" className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-full bg-white border border-[var(--color-veronna-navy)]/10 w-fit shadow-[0_6px_20px_rgba(20,44,72,0.03)]">
        {WORKSPACE_TABS.filter(tab => (tab.id === 'desempenho' ? hasSynthesisData : true)).map(tab => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`px-4 py-2 rounded-full text-xs transition-all inline-flex items-center gap-2 cursor-pointer ${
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
