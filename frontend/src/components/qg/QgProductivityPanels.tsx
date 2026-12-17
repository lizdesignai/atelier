// src/components/qg/QgProductivityPanels.tsx
'use client';

import Link from 'next/link';
import { ArrowUpRight, Flame, Instagram, RefreshCw } from 'lucide-react';

export function PulseMetric({ label, value, sub }: { label: string; value: string | number; sub: string }) {
  return (
    <div className="shrink-0">
      <span className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-[var(--color-atelier-terracota)] block">{label}</span>
      <span className="font-elegant text-xl sm:text-2xl font-bold text-[var(--color-atelier-grafite)] tabular-nums">{value}</span>
      <span className="text-[10.5px] text-[var(--color-atelier-grafite)]/60 block">{sub}</span>
    </div>
  );
}

export function PulseInsightsPanel({ topPosts, insights }: { topPosts: any[]; insights: any }) {
  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Flame size={15} className="text-[var(--color-atelier-terracota)]" />
          <h4 className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--color-atelier-grafite)]">
            Top 3 Posts do Instagram
          </h4>
        </div>
        {topPosts.length === 0 ? (
          <div className="p-8 text-center rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)] text-xs text-[var(--color-atelier-grafite)]/60">
            Sincronize os perfis via Apify para ranquear os posts com maior engajamento real.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {topPosts.map((post: any, idx: number) => (
              <a
                key={post.id}
                href={post.url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-4 rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)] hover:border-[var(--color-atelier-terracota)]/50 transition flex items-center gap-3"
              >
                {post.imageUrl ? (
                  <img
                    src={post.imageUrl}
                    alt={post.caption || 'Post'}
                    className="w-14 h-14 rounded-xl object-cover shrink-0 border border-[var(--panel-border)]"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-xl shrink-0 border border-[var(--panel-border)] bg-black/5 flex items-center justify-center">
                    <Instagram size={18} className="text-[var(--color-atelier-terracota)]" />
                  </div>
                )}
                <div className="min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-atelier-terracota)] block">
                    #{idx + 1} · @{post.clientUsername}
                  </span>
                  <h5 className="text-xs font-semibold text-[var(--color-atelier-grafite)] truncate">
                    {post.caption || 'Publicação sem legenda'}
                  </h5>
                  <div className="flex items-center gap-2 mt-1 text-[11px] text-[var(--color-atelier-grafite)]/60">
                    <span>{post.likesHidden && post.likes === 0 ? 'Curtidas ocultas' : `${post.likes} curtidas`}</span>
                    <span>· {post.comments} coments</span>
                  </div>
                </div>
              </a>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <InsightBox title="Melhor Formato Real" value={insights.melhorFormato || 'Sem dados'} sub="Média de interações por formato" />
        <InsightBox title="Marca Destaque" value={insights.marcaDestaque || 'Sem dados'} sub="Maior tração média por post" />
        <InsightBox title="Variação de Seguidores" value={insights.variacaoSeguidores || 'Sem dados'} sub="Saldo entre coletas reais" />
        <InsightBox title="Cobertura & Coleta" value={insights.coberturaSync || 'Sem dados'} sub="Base ativa monitorada" />
      </div>
    </div>
  );
}

export function PulseBrandsPanel({
  clients,
  isSyncing,
  syncingUsername,
  onSyncApify,
}: {
  clients: any[];
  isSyncing: boolean;
  syncingUsername: string | null;
  onSyncApify: (username?: string) => void;
}) {
  if (clients.length === 0) {
    return (
      <div className="text-center p-12 tess-card text-xs text-[var(--color-atelier-grafite)]/60">
        Nenhum cliente com @instagram cadastrado nos projetos ativos.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {clients.map((c: any) => {
        const syncingThis = syncingUsername === c.username;
        return (
          <div key={c.username} className="p-4 rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-full bg-[var(--color-atelier-terracota)]/15 flex items-center justify-center overflow-hidden shrink-0">
                {c.avatarUrl ? <img src={c.avatarUrl} alt={c.name} className="w-full h-full object-cover" /> : <Instagram size={18} className="text-[var(--color-atelier-terracota)]" />}
              </div>
              <div className="min-w-0">
                <h5 className="text-sm font-semibold text-[var(--color-atelier-grafite)] truncate">{c.name}</h5>
                <span className="text-xs text-[var(--color-atelier-grafite)]/60 block truncate">
                  @{c.username} {c.atelierPiecesCount > 0 ? `· ${c.atelierPiecesCount} peça(s) Atelier` : ''}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 text-right">
              <div>
                <span className="text-xs font-bold text-[var(--color-atelier-grafite)] block tabular-nums">
                  {c.hasSyncedInstagram && c.followersCount !== null ? c.followersCount.toLocaleString('pt-BR') : 'Não sincronizado'}
                </span>
                <span className="text-[10px] text-[var(--color-atelier-grafite)]/55 block">
                  {c.lastSyncedAt ? `Sync ${new Date(c.lastSyncedAt).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}` : c.company}
                </span>
              </div>
              <button
                type="button"
                disabled={isSyncing}
                onClick={() => onSyncApify(c.username)}
                title={`Sincronizar @${c.username}`}
                className="px-2.5 py-1.5 rounded-full border border-[var(--panel-border)] bg-white/75 dark:bg-white/[0.06] text-[10.5px] font-semibold text-[var(--color-atelier-grafite)] hover:border-[var(--color-veronna-navy)] flex items-center gap-1 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw size={11} className={syncingThis ? 'animate-spin text-[var(--color-atelier-terracota)]' : ''} />
                <span>{syncingThis ? '...' : 'Sync'}</span>
              </button>
              {c.projectId && (
                <Link href={`/admin/gerenciamento?projectId=${c.projectId}`} className="w-8 h-8 rounded-full border border-[var(--panel-border)] flex items-center justify-center text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-atelier-terracota)]" title="Gestão de Marca">
                  <ArrowUpRight size={13} />
                </Link>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function InsightBox({ title, value, sub }: { title: string; value: string; sub: string }) {
  return (
    <div className="p-4 rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)] flex flex-col justify-between">
      <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-atelier-terracota)]">{title}</span>
      <p className="text-sm font-semibold text-[var(--color-atelier-grafite)] mt-2">{value}</p>
      <span className="text-[11px] text-[var(--color-atelier-grafite)]/55 mt-1">{sub}</span>
    </div>
  );
}
