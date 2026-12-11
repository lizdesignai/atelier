'use client';

import React, { useState } from 'react';
import {
  Instagram,
  ExternalLink,
  Edit3,
  Check,
  X,
  RefreshCw,
  Activity,
  Heart,
  MessageCircle,
  Loader2,
  ArrowUpRight,
} from 'lucide-react';
import { normalizeImageUrl } from '@/lib/imageUtils';

interface InstagramProfileWidgetProps {
  currentUsername: string;
  currentAvatarUrl: string | null;
  instagramAnalytics: any;
  isEditingUsername: boolean;
  usernameInput: string;
  isSavingUsername: boolean;
  isSyncingInstagram: boolean;
  onChangeUsernameInput: (val: string) => void;
  onStartEditUsername: () => void;
  onCancelEditUsername: () => void;
  onSaveUsername: () => void;
  onManualSync: () => void;
  onOpenAdvancedMetrics: () => void;
}

type MetricFocus = 'followers' | 'engagement' | 'interactions' | 'posts';

export function InstagramProfileWidget({
  currentUsername,
  currentAvatarUrl,
  instagramAnalytics,
  isEditingUsername,
  usernameInput,
  isSavingUsername,
  isSyncingInstagram,
  onChangeUsernameInput,
  onStartEditUsername,
  onCancelEditUsername,
  onSaveUsername,
  onManualSync,
  onOpenAdvancedMetrics,
}: InstagramProfileWidgetProps) {
  const [activeMetric, setActiveMetric] = useState<MetricFocus>('followers');
  const [selectedPostIdx, setSelectedPostIdx] = useState<number | null>(null);

  const metrics = instagramAnalytics?.metrics || {};
  const followersCount = Number(metrics.followersCount || 0);
  const followerGain = Number(metrics.followerGain || 0);
  const avgEngagementRate = metrics.avgEngagementRate ?? 0;
  const totalInteractions = Number(metrics.totalInteractions || 0);
  const totalLikes = Number(metrics.totalLikes || 0);
  const totalComments = Number(metrics.totalComments || 0);
  const postsCount = Number(metrics.postsCount || 0);
  const posts: any[] = Array.isArray(instagramAnalytics?.posts) ? instagramAnalytics.posts.slice(0, 6) : [];
  const selectedPost = selectedPostIdx !== null ? posts[selectedPostIdx] ?? null : null;

  const metricInsight: Record<MetricFocus, string> = {
    followers: metrics.previousFollowersCount
      ? `Base anterior registrada: ${Number(metrics.previousFollowersCount).toLocaleString('pt-BR')} seguidores.`
      : 'Acompanhamento contínuo da evolução da base de seguidores.',
    engagement: 'Taxa média de interações em relação ao alcance da audiência nas últimas publicações.',
    interactions: `${totalLikes.toLocaleString('pt-BR')} curtidas e ${totalComments.toLocaleString('pt-BR')} comentários somados na amostra.`,
    posts: 'Publicações recentes analisadas para calibrar formato, horário e retenção.',
  };

  return (
    <div className="bg-[#FAF7F2]/95 border border-[var(--color-atelier-grafite)]/10 rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6 h-full shadow-[0_10px_28px_rgba(20,44,72,0.04)]">
      {/* Cabeçalho Editorial do Perfil */}
      <div className="flex flex-col 2xl:flex-row 2xl:items-center justify-between gap-4 pb-5 border-b border-[var(--color-atelier-grafite)]/10">
        <div className="flex items-center gap-4 min-w-0 flex-1">
          <div className="relative shrink-0">
            <div className="w-14 h-14 rounded-full overflow-hidden border border-[var(--color-atelier-grafite)]/15 bg-white flex items-center justify-center">
              {currentAvatarUrl ? (
                <img
                  src={currentAvatarUrl}
                  alt={`@${currentUsername}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Instagram size={22} className="text-[var(--color-atelier-terracota)]" />
              )}
            </div>
          </div>

          <div className="flex flex-col min-w-0">
            <span className="font-roboto text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--color-atelier-terracota)]">
              {instagramAnalytics?.profile?.full_name || 'Presença Digital · Instagram'}
            </span>

            {isEditingUsername ? (
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                <div className="flex items-center bg-white border border-[var(--color-atelier-terracota)]/50 rounded-xl px-2.5 py-1">
                  <span className="text-gray-400 font-bold text-sm">@</span>
                  <input
                    type="text"
                    value={usernameInput}
                    onChange={e => onChangeUsernameInput(e.target.value)}
                    placeholder="usuario.instagram"
                    autoFocus
                    onKeyDown={e => {
                      if (e.key === 'Enter') onSaveUsername();
                      if (e.key === 'Escape') onCancelEditUsername();
                    }}
                    className="bg-transparent border-none outline-none font-roboto text-sm font-semibold text-[var(--color-atelier-grafite)] px-1 py-0.5 w-40"
                  />
                </div>
                <button
                  type="button"
                  onClick={onSaveUsername}
                  disabled={isSavingUsername}
                  className="px-3 py-1.5 bg-[var(--color-atelier-terracota)] text-white rounded-xl text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  {isSavingUsername ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                  <span>Salvar</span>
                </button>
                <button
                  type="button"
                  onClick={onCancelEditUsername}
                  className="p-1.5 bg-white border border-black/10 text-gray-500 rounded-xl cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2.5 mt-0.5 flex-wrap">
                <h2 className="font-elegant text-2xl md:text-3xl text-[var(--color-atelier-grafite)] leading-tight flex items-center gap-2">
                  @{currentUsername || 'perfil.instagram'}
                  {currentUsername && (
                    <a
                      href={`https://instagram.com/${currentUsername}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[var(--color-atelier-grafite)]/40 hover:text-[var(--color-atelier-terracota)] transition-colors"
                      title="Abrir no Instagram"
                    >
                      <ExternalLink size={14} />
                    </a>
                  )}
                </h2>
                <button
                  type="button"
                  onClick={onStartEditUsername}
                  className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/55 hover:text-[var(--color-atelier-terracota)] inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <Edit3 size={11} />
                  <span>Alterar</span>
                </button>
              </div>
            )}

            <p className="font-roboto text-xs text-[var(--color-atelier-grafite)]/65 truncate max-w-xl mt-0.5">
              {instagramAnalytics?.profile?.biography || 'Monitoramento editorial de audiência, retenção e desempenho.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={onManualSync}
            disabled={isSyncingInstagram}
            className="px-3.5 py-2 bg-white hover:bg-white/80 border border-[var(--color-atelier-grafite)]/15 text-[var(--color-atelier-grafite)] rounded-xl text-[10px] font-bold uppercase tracking-wider transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={12} className={isSyncingInstagram ? 'animate-spin text-[var(--color-atelier-terracota)]' : ''} />
            <span>{isSyncingInstagram ? 'Sincronizando...' : 'Atualizar'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenAdvancedMetrics}
            className="px-3.5 py-2 bg-[var(--color-atelier-grafite)] hover:bg-[var(--color-atelier-terracota)] text-white rounded-xl text-[10px] font-bold uppercase tracking-wider transition flex items-center gap-1.5 cursor-pointer"
          >
            <Activity size={12} />
            <span>Análise Completa</span>
          </button>
        </div>
      </div>

      {/* Faixa Tipográfica Interativa de KPIs */}
      <div className="space-y-3">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[var(--color-atelier-grafite)]/10 bg-white/85 rounded-2xl border border-[var(--color-atelier-grafite)]/10 overflow-hidden">
          {(
            [
              {
                key: 'followers' as const,
                label: 'Seguidores',
                value: followersCount.toLocaleString('pt-BR'),
                sub: `${followerGain >= 0 ? '+' : ''}${followerGain.toLocaleString('pt-BR')} no período`,
              },
              {
                key: 'engagement' as const,
                label: 'Engajamento',
                value: `${avgEngagementRate}%`,
                sub: 'Média por publicação',
              },
              {
                key: 'interactions' as const,
                label: 'Interações',
                value: totalInteractions.toLocaleString('pt-BR'),
                sub: `${totalLikes.toLocaleString('pt-BR')} curtidas · ${totalComments.toLocaleString('pt-BR')} com.`,
              },
              {
                key: 'posts' as const,
                label: 'Publicações',
                value: postsCount.toLocaleString('pt-BR'),
                sub: 'Acervo auditado',
              },
            ]
          ).map(kpi => {
            const isActive = activeMetric === kpi.key;
            return (
              <button
                key={kpi.key}
                type="button"
                onClick={() => setActiveMetric(kpi.key)}
                className={`p-4 text-left transition cursor-pointer ${
                  isActive ? 'bg-[#FAF7F2]' : 'hover:bg-[#FAF7F2]/60'
                }`}
              >
                <span className={`block text-[10px] font-bold uppercase tracking-[0.14em] ${
                  isActive ? 'text-[var(--color-atelier-terracota)]' : 'text-[var(--color-atelier-grafite)]/55'
                }`}>
                  {kpi.label}
                </span>
                <span className="block font-elegant text-3xl text-[var(--color-atelier-grafite)] font-bold mt-1">
                  {kpi.value}
                </span>
                <span className="block text-[11px] text-[var(--color-atelier-grafite)]/60 mt-0.5 truncate">
                  {kpi.sub}
                </span>
              </button>
            );
          })}
        </div>

        <p className="text-[11px] text-[var(--color-atelier-grafite)]/70 px-1">
          {metricInsight[activeMetric]}
        </p>
      </div>

      {/* Galeria Interativa das Últimas Publicações */}
      {posts.length > 0 && (
        <div className="space-y-3 pt-2 border-t border-[var(--color-atelier-grafite)]/10">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-atelier-grafite)]/55">
            <span>Publicações Recentes</span>
            <span>Clique para inspecionar</span>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
            {posts.map((p, idx) => {
              const isSelected = selectedPostIdx === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedPostIdx(isSelected ? null : idx)}
                  className={`group relative rounded-xl overflow-hidden bg-white aspect-square border transition-all cursor-pointer ${
                    isSelected
                      ? 'ring-2 ring-[var(--color-atelier-terracota)] border-transparent'
                      : 'border-[var(--color-atelier-grafite)]/10 hover:border-[var(--color-atelier-terracota)]/40'
                  }`}
                >
                  <img
                    src={normalizeImageUrl(p.image_url, `Post ${idx + 1}`)}
                    alt="Post Instagram"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 text-white text-[11px] font-bold">
                    <span className="flex items-center gap-0.5"><Heart size={11} fill="white" /> {p.likes_count || 0}</span>
                    <span className="flex items-center gap-0.5"><MessageCircle size={11} fill="white" /> {p.comments_count || 0}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {selectedPost && (
            <div className="p-3.5 rounded-2xl bg-white border border-[var(--color-atelier-grafite)]/12 flex items-start justify-between gap-3 text-xs">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-3 font-semibold text-[var(--color-atelier-grafite)]">
                  <span className="inline-flex items-center gap-1"><Heart size={12} className="text-[var(--color-atelier-terracota)]" /> {selectedPost.likes_count || 0} curtidas</span>
                  <span className="inline-flex items-center gap-1"><MessageCircle size={12} className="text-[var(--color-atelier-terracota)]" /> {selectedPost.comments_count || 0} comentários</span>
                </div>
                <p className="text-[11px] text-[var(--color-atelier-grafite)]/75 line-clamp-2">
                  {selectedPost.caption || 'Sem legenda registrada.'}
                </p>
              </div>
              {selectedPost.post_id_external && (
                <a
                  href={`https://instagram.com/p/${selectedPost.post_id_external}`}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-black/10 text-[10px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)] hover:text-[var(--color-atelier-terracota)]"
                >
                  <span>Abrir</span>
                  <ArrowUpRight size={12} />
                </a>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
