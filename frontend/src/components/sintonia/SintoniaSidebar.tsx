// src/components/sintonia/SintoniaSidebar.tsx
'use client';

import React, { useMemo, useState } from 'react';
import { Bookmark, Hash, Plus, Search, X } from 'lucide-react';
import type { SintoniaChannel, SintoniaProfile } from '@/lib/sintonia/types';
import UserAvatar from '@/components/global/UserAvatar';

interface SintoniaSidebarProps {
  currentUser: SintoniaProfile | null;
  corporateChannels: SintoniaChannel[];
  dmChannels: SintoniaChannel[];
  clientChannels: SintoniaChannel[];
  activeChannelId: string | null;
  unreadCounts: Record<string, number>;
  onSelectChannel: (channelId: string) => void;
  onNewDm: () => void;
  onNewChannel: () => void;
}

function formatChannelLabel(ch: SintoniaChannel): string {
  if (ch.client_name) return ch.client_name;
  return ch.name
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function SintoniaSidebar({
  currentUser,
  corporateChannels,
  dmChannels,
  clientChannels,
  activeChannelId,
  unreadCounts,
  onSelectChannel,
  onNewDm,
  onNewChannel,
}: SintoniaSidebarProps) {
  const [query, setQuery] = useState('');
  const [showAllClients, setShowAllClients] = useState(false);

  const isManager = currentUser?.role === 'admin' || currentUser?.role === 'gestor';
  const q = query.trim().toLowerCase();

  const filteredCorp = useMemo(
    () => corporateChannels.filter((c) => !q || c.name.toLowerCase().includes(q)),
    [corporateChannels, q]
  );

  const filteredDms = useMemo(
    () =>
      dmChannels.filter(
        (d) => !q || d.name.toLowerCase().includes(q) || d.partner_profile?.nome?.toLowerCase().includes(q)
      ),
    [dmChannels, q]
  );

  const { visibleClients, hiddenClientsCount } = useMemo(() => {
    const matched = clientChannels.filter(
      (c) => !q || c.name.toLowerCase().includes(q) || c.client_name?.toLowerCase().includes(q)
    );
    if (q || showAllClients) return { visibleClients: matched, hiddenClientsCount: 0 };
    const prioritized = matched.filter(
      (c) =>
        !c.project_status ||
        c.project_status === 'active' ||
        (unreadCounts[c.id] ?? c.unread_count) > 0 ||
        Boolean(c.last_message_at)
    );
    return {
      visibleClients: prioritized,
      hiddenClientsCount: Math.max(0, matched.length - prioritized.length),
    };
  }, [clientChannels, q, showAllClients, unreadCounts]);

  const rowClass = (active: boolean) =>
    `w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors cursor-pointer ${
      active
        ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)]'
        : 'text-[var(--color-atelier-grafite)]/80 hover:bg-[var(--color-atelier-grafite)]/[0.05]'
    }`;

  const renderBadge = (ch: SintoniaChannel, active: boolean) => {
    const count = unreadCounts[ch.id] ?? ch.unread_count ?? 0;
    if (count <= 0) return null;
    return (
      <span
        className={`shrink-0 text-[11px] font-bold px-1.5 py-0.5 rounded-full tabular-nums leading-none ${
          active
            ? 'bg-[var(--tess-on-accent)]/20 text-[var(--tess-on-accent)]'
            : 'bg-[var(--color-veronna-bordo)] text-[#F5F2EE]'
        }`}
      >
        {count > 99 ? '99+' : count}
      </span>
    );
  };

  return (
    <aside className="tess-card w-full lg:w-[272px] shrink-0 flex flex-col min-h-0 overflow-hidden p-3 gap-3">
      <div className="relative shrink-0">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-atelier-grafite)]/45" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar canais ou pessoas..."
          className="w-full tess-surface rounded-xl py-2 pl-9 pr-8 text-[13px] text-[var(--color-atelier-grafite)] placeholder:text-[var(--color-atelier-grafite)]/45 outline-none focus:border-[var(--tess-accent)]"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Limpar busca"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--color-atelier-grafite)]/50 hover:text-[var(--color-atelier-grafite)] cursor-pointer"
          >
            <X size={13} />
          </button>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-5 pr-0.5">
        <div>
          <div className="px-2 mb-1.5 flex items-center justify-between">
            <span className="tess-eyebrow">Operação</span>
            {isManager && (
              <button
                type="button"
                onClick={onNewChannel}
                title="Criar canal"
                className="p-1 rounded-lg text-[var(--color-atelier-grafite)]/55 hover:text-[var(--tess-accent-text)] hover:bg-[var(--color-atelier-grafite)]/[0.06] cursor-pointer"
              >
                <Plus size={13} />
              </button>
            )}
          </div>
          <div className="space-y-0.5">
            {filteredCorp.map((ch) => {
              const active = activeChannelId === ch.id;
              return (
                <button key={ch.id} type="button" onClick={() => onSelectChannel(ch.id)} className={rowClass(active)}>
                  <Hash size={14} className={active ? 'opacity-80 shrink-0' : 'text-[var(--tess-accent-text)] shrink-0'} />
                  <div className="min-w-0 flex-1">
                    <span className={`block text-[13px] truncate ${active ? 'font-semibold' : 'font-medium'}`}>
                      {ch.name}
                    </span>
                    {ch.last_message_preview && (
                      <span className={`block text-[11px] truncate ${active ? 'opacity-75' : 'text-[var(--color-atelier-grafite)]/50'}`}>
                        {ch.last_message_preview}
                      </span>
                    )}
                  </div>
                  {renderBadge(ch, active)}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <div className="px-2 mb-1.5 flex items-center justify-between">
            <span className="tess-eyebrow">Mensagens Diretas</span>
            <button
              type="button"
              onClick={onNewDm}
              title="Iniciar conversa direta"
              className="p-1 rounded-lg text-[var(--color-atelier-grafite)]/55 hover:text-[var(--tess-accent-text)] hover:bg-[var(--color-atelier-grafite)]/[0.06] cursor-pointer"
            >
              <Plus size={13} />
            </button>
          </div>
          <div className="space-y-0.5">
            {filteredDms.map((dm) => {
              const active = activeChannelId === dm.id;
              const isSelf = dm.is_self || dm.partner_id === currentUser?.id;
              const partner = dm.partner_profile;
              return (
                <button key={dm.id} type="button" onClick={() => onSelectChannel(dm.id)} className={rowClass(active)}>
                  {isSelf ? (
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                        active ? 'bg-[var(--tess-on-accent)]/20' : 'bg-[var(--tess-warn)]/15 text-[var(--tess-warn)]'
                      }`}
                    >
                      <Bookmark size={13} />
                    </div>
                  ) : (
                    <UserAvatar profile={partner || null} size="sm" className="!w-7 !h-7 !text-[11px] shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <span className={`block text-[13px] truncate ${active ? 'font-semibold' : 'font-medium'}`}>
                      {isSelf ? 'Você · Notas' : partner?.nome || dm.name}
                    </span>
                    {dm.last_message_preview && (
                      <span className={`block text-[11px] truncate ${active ? 'opacity-75' : 'text-[var(--color-atelier-grafite)]/50'}`}>
                        {dm.last_message_preview}
                      </span>
                    )}
                  </div>
                  {renderBadge(dm, active)}
                </button>
              );
            })}
          </div>
        </div>

        {isManager && clientChannels.length > 0 && (
          <div>
            <div className="px-2 mb-1.5 flex items-center justify-between">
              <span className="tess-eyebrow">Clientes ({clientChannels.length})</span>
            </div>
            <div className="space-y-0.5">
              {visibleClients.map((ch) => {
                const active = activeChannelId === ch.id;
                const label = formatChannelLabel(ch);
                return (
                  <button key={ch.id} type="button" onClick={() => onSelectChannel(ch.id)} className={rowClass(active)}>
                    <UserAvatar
                      profile={{ nome: label, avatar_url: ch.client_avatar || null }}
                      size="sm"
                      className="!w-6 !h-6 !text-[10px] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <span className={`block text-[13px] truncate ${active ? 'font-semibold' : 'font-medium'}`}>
                        {label}
                      </span>
                      {ch.last_message_preview && (
                        <span className={`block text-[11px] truncate ${active ? 'opacity-75' : 'text-[var(--color-atelier-grafite)]/50'}`}>
                          {ch.last_message_preview}
                        </span>
                      )}
                    </div>
                    {renderBadge(ch, active)}
                  </button>
                );
              })}
              {hiddenClientsCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllClients(true)}
                  className="w-full text-left px-2.5 py-1.5 text-[12px] text-[var(--tess-accent-text)] hover:underline cursor-pointer"
                >
                  Mostrar +{hiddenClientsCount} concluídos
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
