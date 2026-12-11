'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ArrowUpRight,
  Heart,
  MessageCircle,
  RefreshCw,
  X,
} from 'lucide-react';
import { normalizeImageUrl } from '@/lib/imageUtils';

interface InstagramTelemetryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentUsername: string;
  instagramAnalytics: any;
  isSyncing: boolean;
  onSync: () => void;
  onOpenAdvancedMetrics: () => void;
}

type MetricTab = 'followers' | 'engagement' | 'interactions' | 'posts';

export function InstagramTelemetryDrawer({
  isOpen,
  onClose,
  currentUsername,
  instagramAnalytics,
  isSyncing,
  onSync,
  onOpenAdvancedMetrics,
}: InstagramTelemetryDrawerProps) {
  const [activeMetric, setActiveMetric] = useState<MetricTab>('followers');
  const [selectedIdx, setSelectedIdx] = useState<number | null>(0);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const hasRealMetrics = Boolean(instagramAnalytics?.hasRealData && instagramAnalytics?.metrics);
  const metrics = hasRealMetrics ? instagramAnalytics.metrics : null;
  const followersCount = metrics ? Number(metrics.followersCount ?? 0) : 0;
  const followerGain = metrics && typeof metrics.followerGain === 'number' ? metrics.followerGain : null;
  const avgEngagementRate = metrics && typeof metrics.avgEngagementRate === 'number' ? metrics.avgEngagementRate : null;
  const totalInteractions = metrics ? Number(metrics.totalInteractions ?? 0) : 0;
  const totalLikes = metrics ? Number(metrics.totalLikes ?? 0) : 0;
  const totalComments = metrics ? Number(metrics.totalComments ?? 0) : 0;
  const postsCount = metrics ? Number(metrics.postsCount ?? 0) : 0;
  const posts: any[] = hasRealMetrics && Array.isArray(instagramAnalytics?.posts)
    ? instagramAnalytics.posts.slice(0, 6)
    : [];
  const selectedPost = selectedIdx !== null ? posts[selectedIdx] ?? null : null;

  const metricCopy: Record<MetricTab, string> = {
    followers: metrics.previousFollowersCount
      ? `Base anterior auditada: ${Number(metrics.previousFollowersCount).toLocaleString('pt-BR')} seguidores.`
      : 'Evolução consolidada da comunidade em torno da sua marca.',
    engagement: 'Proporção média de interações orgânicas por alcance nas publicações recentes.',
    interactions: `${totalLikes.toLocaleString('pt-BR')} curtidas e ${totalComments.toLocaleString('pt-BR')} comentários somados na amostra.`,
    posts: 'Acervo publicado e monitorado pela direção de estratégia do Studio Veronna.',
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[260] flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#0D1D30]/55 backdrop-blur-xs cursor-pointer"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 36 }}
            className="relative z-10 w-full max-w-xl h-full bg-[#FAF7F2] border-l border-[var(--color-veronna-navy)]/12 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Cabeçalho */}
            <div className="px-6 py-5 bg-white border-b border-[var(--color-veronna-navy)]/10 flex items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]">
                  Telemetria Editorial · Instagram
                </span>
                <h2 className="font-elegant text-2xl sm:text-3xl text-[var(--color-veronna-grafite)] mt-0.5">
                  @{currentUsername || 'instagram'}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onSync}
                  disabled={isSyncing}
                  className="px-3.5 py-2 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw size={12} className={isSyncing ? 'animate-spin' : ''} />
                  <span>{isSyncing ? 'Atualizando' : 'Sincronizar'}</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-9 h-9 rounded-full bg-[#FAF7F2] hover:bg-[var(--color-veronna-pedra)] flex items-center justify-center text-[var(--color-veronna-grafite)] cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Corpo Rolável */}
            {!hasRealMetrics ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-5">
                <div className="w-14 h-14 rounded-full bg-white border border-[var(--color-veronna-navy)]/15 flex items-center justify-center text-[var(--color-veronna-navy)]">
                  <Activity size={22} />
                </div>
                <div className="space-y-2 max-w-sm">
                  <h3 className="font-elegant text-2xl text-[var(--color-veronna-grafite)]">
                    Telemetria aguardando coleta real
                  </h3>
                  <p className="text-xs text-[var(--color-veronna-grafite)]/70 leading-relaxed">
                    Este perfil ainda não passou por uma auditoria ao vivo do Instagram. Sincronize agora para registrar seguidores, interações e postagens reais.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onSync}
                  disabled={isSyncing}
                  className="px-5 py-2.5 rounded-full bg-[var(--color-veronna-navy)] hover:bg-[var(--color-veronna-royal)] text-white text-[11px] font-bold uppercase tracking-[0.15em] inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw size={13} className={isSyncing ? 'animate-spin' : ''} />
                  <span>{isSyncing ? 'Sincronizando...' : 'Sincronizar perfil agora'}</span>
                </button>
              </div>
            ) : (
              <>
            <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
              {/* Grade 2x2 de KPIs */}
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-3">
                  {(
                    [
                      {
                        key: 'followers' as const,
                        label: 'Seguidores',
                        value: followersCount.toLocaleString('pt-BR'),
                        sub: followerGain !== null
                          ? `${followerGain >= 0 ? '+' : ''}${followerGain} no ciclo`
                          : 'Base inicial auditada',
                      },
                      ...(avgEngagementRate !== null
                        ? [{
                            key: 'engagement' as const,
                            label: 'Engajamento',
                            value: `${avgEngagementRate}%`,
                            sub: 'Média por publicação',
                          }]
                        : []),
                      {
                        key: 'interactions' as const,
                        label: 'Interações',
                        value: totalInteractions.toLocaleString('pt-BR'),
                        sub: `${totalLikes} curt. · ${totalComments} com.`,
                      },
                      {
                        key: 'posts' as const,
                        label: 'Publicações',
                        value: postsCount.toLocaleString('pt-BR'),
                        sub: 'Acervo auditado',
                      },
                    ]
                  ).map(kpi => {
                    const active = activeMetric === kpi.key;
                    return (
                      <button
                        key={kpi.key}
                        type="button"
                        onClick={() => setActiveMetric(kpi.key)}
                        className={`p-4 rounded-2xl text-left border transition-all cursor-pointer ${
                          active
                            ? 'bg-white border-[var(--color-veronna-navy)] shadow-xs'
                            : 'bg-white/70 border-[var(--color-veronna-navy)]/10 hover:bg-white'
                        }`}
                      >
                        <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-veronna-grafite)]/55">
                          {kpi.label}
                        </span>
                        <span className="block font-elegant text-3xl font-bold text-[var(--color-veronna-grafite)] tabular-nums mt-1">
                          {kpi.value}
                        </span>
                        <span className="block text-[11px] text-[var(--color-veronna-grafite)]/60 mt-0.5">
                          {kpi.sub}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-[var(--color-veronna-grafite)]/70 px-1">
                  {metricCopy[activeMetric]}
                </p>
              </div>

              {/* Últimas Publicações Capturadas */}
              {posts.length > 0 && (
                <div className="space-y-3 pt-4 border-t border-[var(--color-veronna-navy)]/10">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-veronna-grafite)]/60">
                    <span>Últimas Publicações no Feed</span>
                    <span>Selecione para ler</span>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    {posts.map((p, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setSelectedIdx(idx)}
                        className={`group relative aspect-square rounded-2xl overflow-hidden bg-white border transition-all cursor-pointer ${
                          selectedIdx === idx
                            ? 'ring-2 ring-[var(--color-veronna-navy)] border-transparent'
                            : 'border-[var(--color-veronna-navy)]/10'
                        }`}
                      >
                        <img
                          src={normalizeImageUrl(p.image_url, `Post ${idx + 1}`)}
                          alt={`Post ${idx + 1}`}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-[#0D1D30]/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2.5 text-white text-[11px] font-semibold">
                          <span className="inline-flex items-center gap-1"><Heart size={11} fill="white" /> {p.likes_count || 0}</span>
                          <span className="inline-flex items-center gap-1"><MessageCircle size={11} fill="white" /> {p.comments_count || 0}</span>
                        </div>
                      </button>
                    ))}
                  </div>

                  {selectedPost && (
                    <div className="p-4 rounded-2xl bg-white border border-[var(--color-veronna-navy)]/10 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3 font-semibold text-[var(--color-veronna-grafite)]">
                          <span className="inline-flex items-center gap-1"><Heart size={12} className="text-[var(--color-veronna-bordo)]" /> {selectedPost.likes_count || 0} curtidas</span>
                          <span className="inline-flex items-center gap-1"><MessageCircle size={12} className="text-[var(--color-veronna-navy)]" /> {selectedPost.comments_count || 0} comentários</span>
                        </div>
                        {selectedPost.post_id_external && (
                          <a
                            href={`https://instagram.com/p/${selectedPost.post_id_external}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--color-veronna-navy)] hover:underline"
                          >
                            <span>Ver no Instagram</span>
                            <ArrowUpRight size={12} />
                          </a>
                        )}
                      </div>
                      <p className="text-[var(--color-veronna-grafite)]/75 leading-relaxed line-clamp-3">
                        {selectedPost.caption || 'Sem legenda registrada.'}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Parecer Consultivo */}
              <div className="p-5 rounded-2xl bg-white border border-[var(--color-veronna-navy)]/10 space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--color-veronna-navy)]">
                  Leitura Estratégica · Studio Veronna
                </span>
                <p className="text-xs text-[var(--color-veronna-grafite)]/75 leading-relaxed">
                  A cadência editorial equilibra descoberta de audiência e construção de autoridade para converter atenção qualificada em relacionamento e demanda comercial.
                </p>
              </div>
            </div>

            {/* Rodapé */}
            <div className="p-5 bg-white border-t border-[var(--color-veronna-navy)]/10">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAdvancedMetrics();
                }}
                className="w-full py-3 rounded-full bg-[var(--color-veronna-navy)] hover:bg-[var(--color-veronna-royal)] text-white text-[11px] font-bold uppercase tracking-[0.15em] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Activity size={14} />
                <span>Abrir Relatório Analítico Completo</span>
              </button>
            </div>
              </>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
