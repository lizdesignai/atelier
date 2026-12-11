'use client';

import React, { useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Check,
  Edit3,
  ExternalLink,
  Instagram,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';
import type { CycleMonthInfo } from './cockpitTypes';

interface CockpitEditorialHeaderProps {
  greeting: string;
  clientName: string;
  project: any;
  cycleMonthInfo: CycleMonthInfo;
  currentUsername: string;
  currentAvatarUrl: string | null;
  instagramAnalytics: any;
  isSyncingInstagram: boolean;
  isSavingUsername: boolean;
  onSaveUsername: (username: string) => Promise<boolean>;
  onManualSync: () => void;
  onOpenTelemetry: () => void;
  onOpenCycleGovernance: () => void;
}

export function CockpitEditorialHeader({
  greeting,
  clientName,
  project,
  cycleMonthInfo,
  currentUsername,
  currentAvatarUrl,
  instagramAnalytics,
  isSyncingInstagram,
  isSavingUsername,
  onSaveUsername,
  onManualSync,
  onOpenTelemetry,
  onOpenCycleGovernance,
}: CockpitEditorialHeaderProps) {
  const [isEditingHandle, setIsEditingHandle] = useState(false);
  const [handleDraft, setHandleDraft] = useState('');

  const hasRealMetrics = Boolean(instagramAnalytics?.hasRealData && instagramAnalytics?.metrics);
  const metrics = hasRealMetrics ? instagramAnalytics.metrics : null;
  const followersCount = metrics ? Number(metrics.followersCount ?? 0) : null;
  const followerGain = metrics && typeof metrics.followerGain === 'number' ? metrics.followerGain : null;
  const engagementRate = metrics && typeof metrics.avgEngagementRate === 'number' ? metrics.avgEngagementRate : null;
  const postsCount = metrics ? Number(metrics.postsCount ?? 0) : null;

  const startEdit = () => {
    setHandleDraft(currentUsername || '');
    setIsEditingHandle(true);
  };

  const confirmEdit = async () => {
    const ok = await onSaveUsername(handleDraft);
    if (ok) setIsEditingHandle(false);
  };

  return (
    <header className="space-y-6">
      {/* Masthead Editorial — Escala Monumental & Respiro de Revista */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-[var(--color-veronna-navy)]/12">
        <div className="space-y-2.5">
          <div className="flex items-center gap-3 text-[10px] font-roboto font-bold uppercase tracking-[0.24em] text-[var(--color-veronna-navy)]/75">
            <span className="w-6 h-[1px] bg-[var(--color-veronna-bordo)]" />
            <span>Studio Veronna · Presença</span>
            <span className="text-[var(--color-veronna-navy)]/30">/</span>
            <span>Ciclo {String(cycleMonthInfo.cycleNumber).padStart(2, '0')}</span>
          </div>

          <h1 className="font-elegant text-4xl sm:text-5xl lg:text-[3.6rem] text-[var(--color-veronna-grafite)] leading-[1.02] tracking-[-0.02em]">
            {greeting},{' '}
            <span className="italic text-[var(--color-veronna-navy)]">{clientName}.</span>
          </h1>
        </div>

        {/* Metadados Arquiteturais (Sem caixas redundantes) */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-roboto text-[var(--color-veronna-grafite)]/70">
          {cycleMonthInfo.periodLabel && (
            <span className="tabular-nums font-medium text-[var(--color-veronna-grafite)]">
              {cycleMonthInfo.periodLabel}
            </span>
          )}
          {(project?.posts_quantity > 0 || project?.videos_quantity > 0) && (
            <>
              <span className="text-[var(--color-veronna-navy)]/25">·</span>
              <span className="tabular-nums">
                {[
                  project?.posts_quantity > 0 ? `${project.posts_quantity} posts` : null,
                  project?.videos_quantity > 0 ? `${project.videos_quantity} vídeos` : null,
                ]
                  .filter(Boolean)
                  .join(' e ')}
                /mês
              </span>
            </>
          )}
          <span className="text-[var(--color-veronna-navy)]/25">·</span>
          <button
            type="button"
            onClick={onOpenCycleGovernance}
            className="font-medium text-[var(--color-veronna-navy)] hover:text-[var(--color-veronna-bordo)] transition-colors cursor-pointer underline underline-offset-4 decoration-[var(--color-veronna-navy)]/30"
          >
            Pilares do Ciclo
          </button>
          {project?.contract_url && (
            <>
              <span className="text-[var(--color-veronna-navy)]/25">·</span>
              <a
                href={project.contract_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[var(--color-veronna-grafite)] hover:text-[var(--color-veronna-navy)] transition-colors underline underline-offset-4 decoration-black/20"
              >
                <span>Contrato</span>
                <ArrowUpRight size={12} />
              </a>
            </>
          )}
        </div>
      </div>

      {/* Faixa Executiva Discreta de Pulso do @perfil */}
      <div className="bg-white/92 rounded-2xl border border-[var(--color-veronna-navy)]/10 px-5 py-4 shadow-[0_10px_32px_rgba(20,44,72,0.035)] flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-full overflow-hidden bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 flex items-center justify-center shrink-0">
            {currentAvatarUrl ? (
              <img
                src={currentAvatarUrl}
                alt={`@${currentUsername}`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <Instagram size={18} className="text-[var(--color-veronna-navy)]" />
            )}
          </div>

          <div className="min-w-0">
            {isEditingHandle ? (
              <div className="flex items-center gap-2 flex-wrap">
                <div className="inline-flex items-center bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/30 rounded-full px-3 py-1">
                  <span className="text-xs font-semibold text-[var(--color-veronna-grafite)]/50">@</span>
                  <input
                    type="text"
                    value={handleDraft}
                    onChange={e => setHandleDraft(e.target.value)}
                    placeholder="seu.perfil"
                    autoFocus
                    onKeyDown={e => {
                      if (e.key === 'Enter') confirmEdit();
                      if (e.key === 'Escape') setIsEditingHandle(false);
                    }}
                    className="bg-transparent outline-none text-xs font-semibold text-[var(--color-veronna-grafite)] px-1 w-36"
                  />
                </div>
                <button
                  type="button"
                  onClick={confirmEdit}
                  disabled={isSavingUsername}
                  className="px-3 py-1 rounded-full bg-[var(--color-veronna-navy)] text-white text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  {isSavingUsername ? <Loader2 size={11} className="animate-spin" /> : <Check size={11} />}
                  <span>Salvar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingHandle(false)}
                  className="p-1 text-[var(--color-veronna-grafite)]/50 hover:text-[var(--color-veronna-grafite)] cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-elegant text-xl sm:text-2xl text-[var(--color-veronna-grafite)] leading-none">
                  @{currentUsername || 'conectar.instagram'}
                </span>
                {currentUsername && (
                  <a
                    href={`https://instagram.com/${currentUsername}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[var(--color-veronna-grafite)]/40 hover:text-[var(--color-veronna-navy)] transition-colors"
                    title="Abrir perfil no Instagram"
                  >
                    <ExternalLink size={13} />
                  </a>
                )}
                <button
                  type="button"
                  onClick={startEdit}
                  className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)]/45 hover:text-[var(--color-veronna-navy)] inline-flex items-center gap-1 transition-colors cursor-pointer ml-1"
                >
                  <Edit3 size={10} />
                  <span>{currentUsername ? 'Editar' : 'Vincular'}</span>
                </button>
              </div>
            )}
            <p className="text-[11px] text-[var(--color-veronna-grafite)]/60 truncate max-w-md mt-0.5">
              {instagramAnalytics?.profile?.full_name || 'Pulso contínuo de audiência e resposta editorial'}
            </p>
          </div>
        </div>

        {/* KPIs Executivos em Linha + Gatilho de Telemetria Sob Demanda */}
        <div className="flex flex-wrap items-center justify-between xl:justify-end gap-5 pt-3 xl:pt-0 border-t xl:border-t-0 border-[var(--color-veronna-navy)]/8">
          {hasRealMetrics && followersCount !== null ? (
            <div className="flex items-center gap-5 sm:gap-7">
              <div>
                <span className="block text-[9.5px] font-bold uppercase tracking-[0.16em] text-[var(--color-veronna-grafite)]/50">
                  Seguidores
                </span>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="font-elegant text-2xl font-bold text-[var(--color-veronna-grafite)] tabular-nums leading-none">
                    {followersCount.toLocaleString('pt-BR')}
                  </span>
                  {followerGain !== null && followerGain !== 0 && (
                    <span className={`text-[10px] font-semibold tabular-nums ${followerGain > 0 ? 'text-[#1F513F]' : 'text-[var(--color-veronna-bordo)]'}`}>
                      {followerGain > 0 ? `+${followerGain}` : followerGain}
                    </span>
                  )}
                </div>
              </div>

              {engagementRate !== null && (
                <>
                  <div className="h-7 w-[1px] bg-[var(--color-veronna-navy)]/10" />
                  <div>
                    <span className="block text-[9.5px] font-bold uppercase tracking-[0.16em] text-[var(--color-veronna-grafite)]/50">
                      Engajamento
                    </span>
                    <span className="block font-elegant text-2xl font-bold text-[var(--color-veronna-grafite)] tabular-nums leading-none mt-0.5">
                      {engagementRate}%
                    </span>
                  </div>
                </>
              )}

              {postsCount !== null && postsCount > 0 && (
                <>
                  <div className="hidden sm:block h-7 w-[1px] bg-[var(--color-veronna-navy)]/10" />
                  <div className="hidden sm:block">
                    <span className="block text-[9.5px] font-bold uppercase tracking-[0.16em] text-[var(--color-veronna-grafite)]/50">
                      Publicações
                    </span>
                    <span className="block font-elegant text-2xl font-bold text-[var(--color-veronna-grafite)] tabular-nums leading-none mt-0.5">
                      {postsCount.toLocaleString('pt-BR')}
                    </span>
                  </div>
                </>
              )}
            </div>
          ) : (
            <span className="text-xs italic text-[var(--color-veronna-grafite)]/55">
              Aguardando primeira sincronização real
            </span>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onManualSync}
              disabled={isSyncingInstagram}
              title="Sincronizar com Instagram"
              className="p-2.5 rounded-full bg-[#FAF7F2] hover:bg-[var(--color-veronna-pale)] border border-[var(--color-veronna-navy)]/12 text-[var(--color-veronna-grafite)] transition-all active:scale-95 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={13} className={isSyncingInstagram ? 'animate-spin text-[var(--color-veronna-navy)]' : ''} />
            </button>

            {hasRealMetrics && (
              <button
                type="button"
                onClick={onOpenTelemetry}
                className="px-4 py-2 rounded-full bg-[var(--color-veronna-navy)] hover:bg-[var(--color-veronna-royal)] text-white text-[10.5px] font-bold uppercase tracking-[0.14em] transition-all active:scale-[0.98] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Activity size={12} />
                <span>Telemetria</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
