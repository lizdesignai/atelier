'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Archive, ArrowUpRight, BarChart3, Calendar, Check, ChevronDown,
  Compass, PauseCircle, Play, Search, Target, X,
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
    <header className="space-y-3.5 sm:space-y-5 relative z-30">
      {/* Masthead Editorial enxuto — sem "Direção de Gestão de Marca" e sem "Esteira Tessera" */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-3.5 sm:gap-5 pb-3.5 sm:pb-5 border-b border-[var(--color-veronna-navy)]/12">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0 relative pr-12 xl:pr-0">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-[var(--panel-bg)] border border-[var(--panel-border)] flex items-center justify-center text-[var(--color-veronna-navy)] font-elegant text-xl sm:text-2xl overflow-hidden shrink-0 shadow-xs relative">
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

          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-roboto font-bold uppercase tracking-[0.2em]">
              <span className={isPaused ? 'text-[var(--color-veronna-bordo)]' : 'text-[#1F513F]'}>
                {isPaused ? 'Contrato Pausado' : 'Contrato Ativo'}
              </span>
              {currentProject.type && (
                <>
                  <span className="text-[var(--color-veronna-navy)]/25">·</span>
                  <span className="text-[var(--color-atelier-grafite)]/60">{currentProject.type}</span>
                </>
              )}
              {billingDay && (
                <>
                  <span className="text-[var(--color-veronna-navy)]/25">·</span>
                  <span className="text-[var(--color-atelier-grafite)]/60 tabular-nums">Dia {billingDay}</span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMenuOpen(o => !o)}
              className="group text-left inline-flex items-center gap-2 max-w-full cursor-pointer"
            >
              <h1 className="font-elegant text-2xl sm:text-4xl lg:text-[2.7rem] text-[var(--color-veronna-grafite)] leading-none tracking-[-0.02em] truncate group-hover:text-[var(--color-veronna-navy)] transition-colors">
                {clientDisplayName}
              </h1>
              <ChevronDown
                size={18}
                className={`text-[var(--color-veronna-navy)]/50 transition-transform shrink-0 ${menuOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {(clientCompany || clientInstagram || (Array.isArray(currentProject.client_tags) && currentProject.client_tags.length > 0)) && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-atelier-grafite)]/60">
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

          <AnimatePresence>
            {menuOpen && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 8, scale: 0.98 }}
                transition={{ type: 'spring', stiffness: 400, damping: 36 }}
                className="absolute top-full left-0 mt-3 w-[calc(100vw-2rem)] max-w-md rounded-2xl bg-[var(--panel-bg)] backdrop-blur-2xl border border-[var(--panel-border)] shadow-[0_24px_64px_rgba(13,29,48,0.2)] overflow-hidden z-50"
              >
                <div className="p-3.5 bg-[var(--color-atelier-creme)]/75 border-b border-[var(--panel-border)] flex items-center gap-2.5">
                  <Search size={14} className="text-[var(--color-veronna-navy)]/50 shrink-0" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={e => setSearchTerm(e.target.value)}
                    placeholder={`Buscar entre ${projects.length} contas...`}
                    autoFocus
                    className="w-full bg-transparent text-base sm:text-xs text-[var(--color-atelier-grafite)] outline-none"
                  />
                  {searchTerm && (
                    <button type="button" onClick={() => setSearchTerm('')} className="text-[var(--color-atelier-grafite)]/45 cursor-pointer">
                      <X size={13} />
                    </button>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-[var(--color-veronna-navy)]/8 custom-scrollbar">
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
                          selected ? 'bg-[var(--color-atelier-creme)]/80' : 'hover:bg-[var(--color-atelier-creme)]/50'
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-elegant text-lg text-[var(--color-atelier-grafite)] truncate leading-snug">
                            {pName}
                          </p>
                          <p className="text-[11px] text-[var(--color-atelier-grafite)]/55 truncate">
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

        {/* Ações compactas (sem Esteira Tessera) */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
          {confirmPause ? (
            <div className="shrink-0 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[var(--panel-bg)] border border-[var(--color-veronna-bordo)]/35 text-xs">
              <span className="font-semibold text-[var(--color-atelier-grafite)] whitespace-nowrap">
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
              <button type="button" onClick={() => setConfirmPause(false)} className="text-[10px] font-bold uppercase text-[var(--color-atelier-grafite)]/55 cursor-pointer">
                Cancelar
              </button>
            </div>
          ) : (
            (currentProject.status === 'active' || isPaused) && (
              <button
                type="button"
                onClick={() => setConfirmPause(true)}
                className="shrink-0 whitespace-nowrap px-3.5 py-2 rounded-full bg-[var(--panel-bg)] border border-[var(--panel-border)] text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-atelier-grafite)]/80 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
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
            className="shrink-0 whitespace-nowrap px-4 py-2 rounded-full bg-[var(--panel-bg)] border border-[var(--panel-border)] text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-veronna-navy)] hover:bg-[var(--tess-accent)] hover:text-[var(--tess-on-accent)] inline-flex items-center gap-1.5 transition-colors"
            title="Visualizar exatamente o que o cliente vê no Cockpit"
          >
            <span>Espelhar Cockpit</span>
            <ArrowUpRight size={12} />
          </a>
        </div>
      </div>

      {/* Trilho horizontal único de navegação — zero caixa de 3 linhas no mobile */}
      <nav
        aria-label="Áreas de Gestão de Marca"
        className="flex items-center gap-1 p-1 rounded-full bg-[var(--panel-bg)] border border-[var(--panel-border)] w-full sm:w-fit overflow-x-auto no-scrollbar flex-nowrap"
      >
        {WORKSPACE_TABS.filter(tab => (tab.id === 'desempenho' ? hasSynthesisData : true)).map(tab => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`shrink-0 whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs transition-all inline-flex items-center gap-1.5 cursor-pointer ${
                active
                  ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] font-semibold shadow-2xs'
                  : 'text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]'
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
