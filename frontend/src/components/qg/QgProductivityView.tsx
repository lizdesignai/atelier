// src/components/qg/QgProductivityView.tsx
'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowUpRight,
  Heart,
  Instagram,
  Layers,
  Loader2,
  MessageSquare,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { PulseBrandsPanel, PulseInsightsPanel, PulseMetric } from './QgProductivityPanels';
import type { ProductivitySortOption } from './useQgInstagramPulse';

interface QgProductivityViewProps {
  productivityData: any;
  filteredPosts: any[];
  isSyncing: boolean;
  syncingUsername: string | null;
  selectedClient: string;
  onChangeClient: (username: string) => void;
  sortBy: ProductivitySortOption;
  onChangeSort: (s: ProductivitySortOption) => void;
  viewMode: 'feed' | 'insights' | 'marcas';
  onChangeViewMode: (m: 'feed' | 'insights' | 'marcas') => void;
  onSyncApify: (username?: string) => void;
}

const FORMAT_TAG: Record<string, string> = {
  reel: 'Reel',
  carousel: 'Carrossel',
  image: 'Post IG',
};

export function QgProductivityView({
  productivityData,
  filteredPosts,
  isSyncing,
  syncingUsername,
  selectedClient,
  onChangeClient,
  sortBy,
  onChangeSort,
  viewMode,
  onChangeViewMode,
  onSyncApify,
}: QgProductivityViewProps) {
  const [sourceFilter, setSourceFilter] = useState<'all' | 'instagram' | 'atelier'>('all');

  const sourcePosts = useMemo(
    () => (sourceFilter === 'all' ? filteredPosts : filteredPosts.filter((p: any) => p.source === sourceFilter)),
    [filteredPosts, sourceFilter],
  );

  if (isSyncing && !productivityData) {
    return (
      <div className="flex flex-col h-72 items-center justify-center tess-card gap-3">
        <Loader2 size={28} className="animate-spin text-[var(--color-atelier-terracota)]" />
        <p className="text-xs text-[var(--color-atelier-grafite)]/65">
          Carregando marcas atendidas e entregas reais de Instagram...
        </p>
      </div>
    );
  }

  const clients = productivityData?.clients || [];
  const topPosts = productivityData?.topPosts || [];
  const insights = productivityData?.insights || {};
  const apifyConfigured = Boolean(productivityData?.apifyConfigured);
  const staleMediaCount = Number(productivityData?.staleMediaCount || 0);
  const lastSyncLabel = productivityData?.lastSync
    ? `Coleta ${new Date(productivityData.lastSync).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`
    : 'Nunca sincronizado';

  return (
    <div className="flex flex-col gap-4 pb-8">
      <div className="flex items-center gap-5 sm:gap-7 py-2.5 px-4 rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)] overflow-x-auto no-scrollbar">
        <PulseMetric label="Marcas Monitoradas" value={clients.length} sub={`${productivityData?.syncedClientsCount || 0} sincronizadas`} />
        <span className="text-[var(--color-atelier-grafite)]/20">/</span>
        <PulseMetric label="Mural Consolidado" value={productivityData?.totalPostsMonth || 0} sub={`${productivityData?.totalAtelierPieces || 0} peças Atelier`} />
        <span className="text-[var(--color-atelier-grafite)]/20">/</span>
        <PulseMetric label="Base de Seguidores" value={(productivityData?.totalFollowers || 0).toLocaleString('pt-BR')} sub={`${productivityData?.totalFollowersDelta >= 0 ? '+' : ''}${productivityData?.totalFollowersDelta || 0} delta`} />
        <span className="text-[var(--color-atelier-grafite)]/20">/</span>
        <PulseMetric label="Interações" value={((productivityData?.totalLikesMonth || 0) + (productivityData?.totalCommentsMonth || 0)).toLocaleString('pt-BR')} sub={`${productivityData?.totalCommentsMonth || 0} coments`} />
        <span className="text-[var(--color-atelier-grafite)]/20">/</span>
        <PulseMetric label="Engajamento Médio" value={`${productivityData?.avgEngagementRate || 0}%`} sub={lastSyncLabel} />
      </div>

      {productivityData && !apifyConfigured && (
        <div className="px-4 py-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-[11.5px] text-amber-900 dark:text-amber-200 flex items-center gap-2">
          <AlertCircle size={14} className="shrink-0" />
          <span>
            Exibindo dados reais do banco e peças do Atelier. Configure <code>APIFY_API_TOKEN</code> no ambiente para habilitar coleta ao vivo do Instagram.
          </span>
        </div>
      )}

      {productivityData && apifyConfigured && staleMediaCount > 0 && (
        <div className="px-4 py-2.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-[11.5px] text-amber-900 dark:text-amber-200 flex items-center justify-between gap-3 flex-wrap">
          <span className="flex items-center gap-2">
            <AlertCircle size={14} className="shrink-0" />
            <span>
              {staleMediaCount} post(s) antigos possuem miniaturas expiradas da CDN do Instagram. Sincronize via Apify para gravar as fotos reais permanentemente.
            </span>
          </span>
          <button
            type="button"
            disabled={isSyncing}
            onClick={() => onSyncApify(selectedClient !== 'all' ? selectedClient : undefined)}
            className="px-3 py-1 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-[10.5px] font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            Atualizar Mídias Agora
          </button>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)]">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 p-0.5 rounded-full bg-[var(--color-atelier-grafite)]/6 text-[11px] font-semibold">
            <ModeBtn active={viewMode === 'feed'} onClick={() => onChangeViewMode('feed')} icon={<Layers size={12} />} label={`Mural (${sourcePosts.length})`} />
            <ModeBtn active={viewMode === 'insights'} onClick={() => onChangeViewMode('insights')} icon={<Sparkles size={12} />} label="Insights" />
            <ModeBtn active={viewMode === 'marcas'} onClick={() => onChangeViewMode('marcas')} icon={<Instagram size={12} />} label={`Marcas (${clients.length})`} />
          </div>

          {viewMode === 'feed' && (
            <div className="flex items-center gap-1 p-0.5 rounded-full bg-[var(--color-atelier-grafite)]/6 text-[10.5px] font-semibold">
              {(['all', 'instagram', 'atelier'] as const).map(src => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setSourceFilter(src)}
                  className={`px-2.5 py-1 rounded-full transition cursor-pointer ${
                    sourceFilter === src ? 'bg-[var(--color-atelier-grafite)] text-[#FAF7F2]' : 'text-[var(--color-atelier-grafite)]/65'
                  }`}
                >
                  {src === 'all' ? 'Tudo' : src === 'instagram' ? 'Instagram' : 'Atelier'}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select value={selectedClient} onChange={e => onChangeClient(e.target.value)} className="px-3 py-1.5 rounded-full bg-white/80 dark:bg-white/[0.06] border border-[var(--panel-border)] text-xs text-[var(--color-atelier-grafite)] outline-none">
            <option value="all">Todas as Marcas ({clients.length})</option>
            {clients.map((c: any) => (
              <option key={c.username} value={c.username}>@{c.username} — {c.name}</option>
            ))}
          </select>

          {viewMode === 'feed' && (
            <select value={sortBy} onChange={e => onChangeSort(e.target.value as ProductivitySortOption)} className="px-3 py-1.5 rounded-full bg-white/80 dark:bg-white/[0.06] border border-[var(--panel-border)] text-xs text-[var(--color-atelier-grafite)] outline-none">
              <option value="recent">Mais Recentes</option>
              <option value="engagement">Mais Engajados</option>
              <option value="likes">Mais Curtidos</option>
            </select>
          )}

          <button
            type="button"
            onClick={() => onSyncApify(selectedClient !== 'all' ? selectedClient : undefined)}
            disabled={isSyncing}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition cursor-pointer"
          >
            <RefreshCw size={12} className={isSyncing && !syncingUsername ? 'animate-spin' : ''} />
            <span>{isSyncing && !syncingUsername ? 'Coletando...' : selectedClient !== 'all' ? `Sincronizar @${selectedClient}` : 'Sincronizar Apify'}</span>
          </button>
        </div>
      </div>

      {viewMode === 'feed' && (
        sourcePosts.length === 0 ? (
          <div className="text-center p-12 tess-card text-xs text-[var(--color-atelier-grafite)]/60 space-y-2">
            <p>Nenhuma publicação ou peça encontrada para este filtro.</p>
            <p className="text-[11px] opacity-75">Cadastre o @instagram dos clientes e clique em &quot;Sincronizar Apify&quot; ou produza peças em Gestão de Marca.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {sourcePosts.map((post: any) => (
              <PulseFeedCard key={post.id} post={post} />
            ))}
          </div>
        )
      )}

      {viewMode === 'insights' && <PulseInsightsPanel topPosts={topPosts} insights={insights} />}
      {viewMode === 'marcas' && <PulseBrandsPanel clients={clients} isSyncing={isSyncing} syncingUsername={syncingUsername} onSyncApify={onSyncApify} />}
    </div>
  );
}

function PulseFeedCard({ post }: { post: any }) {
  const hasDirectPostLink = typeof post.url === 'string' && post.url.includes('/p/');
  const typeLabel = post.source === 'atelier' ? 'Atelier' : FORMAT_TAG[post.type] || 'Post IG';

  return (
    <div className="group rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)] overflow-hidden flex flex-col justify-between">
      {post.imageUrl ? (
        <div className="relative aspect-[4/5] bg-black/5 overflow-hidden">
          <img src={post.imageUrl} alt={post.caption || 'Post'} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" />
          <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1.5">
            <span className="px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-md text-white text-[10px] font-semibold truncate">@{post.clientUsername}</span>
            <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase text-[#FAF7F2] ${post.source === 'atelier' ? 'bg-[var(--color-atelier-terracota)]' : 'bg-[var(--color-veronna-navy)]/90'}`}>
              {typeLabel}
            </span>
          </div>
          <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 to-transparent p-3 pt-6 text-white flex items-center justify-between text-xs">
            {post.source === 'instagram' ? (
              <>
                <div className="flex items-center gap-3 font-semibold">
                  <span className="flex items-center gap-1" title={post.likesHidden && post.likes === 0 ? 'Curtidas ocultas pelo perfil' : undefined}>
                    <Heart size={12} className="text-rose-400 fill-rose-400" />
                    {post.likesHidden && post.likes === 0 ? 'Ocultas' : post.likes}
                  </span>
                  <span className="flex items-center gap-1"><MessageSquare size={12} /> {post.comments}</span>
                </div>
                <span className="text-[10px] font-semibold text-white/80">{FORMAT_TAG[post.type] || 'Post'}</span>
              </>
            ) : (
              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-white/90">{post.statusLabel || 'Em produção'}</span>
            )}
          </div>
        </div>
      ) : (
        <div className="aspect-[4/5] p-4 bg-gradient-to-br from-[#FAF7F2] to-[#EFE6DC] dark:from-white/[0.04] dark:to-white/[0.02] flex flex-col justify-between border-b border-[var(--panel-border)]">
          <div className="flex items-center justify-between gap-1.5">
            <span className="px-2 py-0.5 rounded-full bg-[var(--color-atelier-grafite)]/10 text-[var(--color-atelier-grafite)] text-[10px] font-semibold truncate">@{post.clientUsername}</span>
            <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase text-[#FAF7F2] bg-[var(--color-atelier-terracota)]">{typeLabel}</span>
          </div>
          <p className="font-elegant text-base text-[var(--color-atelier-grafite)] line-clamp-5 leading-snug">
            {post.caption || 'Peça editorial sem miniatura anexada.'}
          </p>
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-atelier-terracota)]">
            {post.statusLabel || 'Peça de Gestão'}
          </span>
        </div>
      )}

      <div className="p-3.5 flex flex-col justify-between flex-1 gap-2">
        <p className="text-xs text-[var(--color-atelier-grafite)] line-clamp-3 leading-relaxed">
          {post.caption || 'Publicação sem legenda.'}
        </p>
        <div className="flex items-center justify-between pt-2 border-t border-[var(--color-atelier-grafite)]/10 text-[11px] text-[var(--color-atelier-grafite)]/55">
          <span>{new Date(post.date).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}</span>
          {String(post.url).startsWith('/') ? (
            <Link href={post.url} className="inline-flex items-center gap-1 text-[var(--color-atelier-terracota)] font-semibold hover:underline">Abrir Gestão <ArrowUpRight size={12} /></Link>
          ) : (
            <a href={post.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[var(--color-atelier-terracota)] font-semibold hover:underline">
              {hasDirectPostLink ? 'Ver no IG' : 'Abrir Perfil'} <ArrowUpRight size={12} />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

function ModeBtn({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button type="button" onClick={onClick} className={`px-3 py-1 rounded-full transition flex items-center gap-1.5 cursor-pointer ${active ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2]' : 'text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-atelier-grafite)]'}`}>
      {icon}
      <span>{label}</span>
    </button>
  );
}
