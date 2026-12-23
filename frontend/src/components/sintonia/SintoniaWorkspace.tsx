// src/components/sintonia/SintoniaWorkspace.tsx
'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Hash,
  Headphones,
  Loader2,
  MessageCircle,
  Music,
  Search,
  X,
} from 'lucide-react';
import { MOOD_OPTIONS, type SintoniaProfile } from '@/lib/sintonia/types';
import UserAvatar from '@/components/global/UserAvatar';
import { useSintoniaState } from './useSintoniaState';
import { SintoniaSidebar } from './SintoniaSidebar';
import { SintoniaMessageList } from './SintoniaMessageList';
import { SintoniaComposer } from './SintoniaComposer';
import { SintoniaThreadPanel } from './SintoniaThreadPanel';
import { DailyJamModal, MemberVibeModal, NewChannelModal, NewDmModal } from './SintoniaModals';

export function SintoniaWorkspace() {
  const s = useSintoniaState();
  const [mobilePane, setMobilePane] = useState<'list' | 'chat'>('list');
  const [showSearch, setShowSearch] = useState(false);
  const [chatFilter, setChatFilter] = useState('');
  const [jamOpen, setJamOpen] = useState(false);
  const [dmOpen, setDmOpen] = useState(false);
  const [newChannelOpen, setNewChannelOpen] = useState(false);
  const [vibeMember, setVibeMember] = useState<SintoniaProfile | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const activeVibes = useMemo(
    () => s.teamMembers.filter((m) => m.current_mood || (m.current_song_id && m.current_song_id !== 'undefined')),
    [s.teamMembers]
  );

  const threadReplies = useMemo(
    () => (s.activeThreadPost ? s.messages.filter((m) => m.parent_id === s.activeThreadPost!.id) : []),
    [s.messages, s.activeThreadPost]
  );

  if (s.isLoading) {
    return (
      <div className="flex-1 h-full grid place-items-center">
        <Loader2 className="animate-spin text-[var(--tess-accent-text)]" size={24} />
      </div>
    );
  }

  const ch = s.activeChannel;
  const headerTitle = ch?.is_self
    ? 'Você · Notas'
    : ch?.type === 'dm'
      ? ch.partner_profile?.nome || ch.name
      : ch?.client_name || ch?.name || 'Sintonia';
  const headerSubtitle = ch?.is_self
    ? 'Espaço privado para rascunhos e lembretes'
    : ch?.type === 'dm'
      ? `Conversa direta · ${ch.partner_profile?.role || 'Equipe'}`
      : ch?.type === 'fio_cliente'
        ? 'Canal do cliente'
        : ch?.description || 'Canal da operação';

  return (
    <div className="w-full max-w-[1480px] mx-auto flex-1 h-full min-h-0 flex flex-col gap-3 overflow-hidden pb-dock-safe lg:pb-16 font-roboto">
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 pr-12 md:pr-28 pt-0.5">
        <div className="min-w-0">
          <h1 className="font-elegant text-2xl sm:text-3xl leading-none text-[var(--color-atelier-grafite)]">
            Sintonia
          </h1>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto max-w-full py-0.5">
          {activeVibes.map((m) => {
            const mood = MOOD_OPTIONS.find((opt) => opt.id === m.current_mood);
            const hasSong = Boolean(m.current_song_id && m.current_song_id !== 'undefined');
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setVibeMember(m)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full tess-surface text-[12px] hover:border-[var(--tess-accent)] shrink-0 cursor-pointer"
              >
                <UserAvatar profile={m} size="sm" className="!w-5 !h-5 !text-[9px]" />
                <span className="font-medium text-[var(--color-atelier-grafite)]">{m.nome.split(' ')[0]}</span>
                {mood && <span>{mood.icon}</span>}
                {hasSong && <Music size={11} className="text-[var(--tess-accent-text)]" />}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setJamOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full tess-surface text-[12px] font-medium text-[var(--tess-accent-text)] hover:border-[var(--tess-accent)] shrink-0 cursor-pointer"
          >
            <Headphones size={13} />
            <span>Minha Vibe</span>
          </button>
        </div>
      </header>

      {s.errorBanner && (
        <div className="shrink-0 flex items-center justify-between gap-2 rounded-xl border border-[var(--tess-danger)]/35 bg-[var(--tess-danger)]/10 px-4 py-2 text-[13px] text-[var(--tess-danger)]">
          <span>{s.errorBanner}</span>
          <button type="button" onClick={() => s.setErrorBanner(null)} className="cursor-pointer">
            <X size={14} />
          </button>
        </div>
      )}

      <div className="flex-1 min-h-0 flex gap-3 overflow-hidden">
        <div className={`${mobilePane === 'list' ? 'flex' : 'hidden'} lg:flex w-full lg:w-auto min-h-0`}>
          <SintoniaSidebar
            currentUser={s.currentUser}
            corporateChannels={s.corporateChannels}
            dmChannels={s.dmChannels}
            clientChannels={s.clientChannels}
            activeChannelId={s.activeChannelId}
            unreadCounts={s.unreadCounts}
            onSelectChannel={(id) => {
              s.setActiveChannelId(id);
              setChatFilter('');
              setMobilePane('chat');
            }}
            onNewDm={() => setDmOpen(true)}
            onNewChannel={() => setNewChannelOpen(true)}
          />
        </div>

        <main className={`${mobilePane === 'chat' ? 'flex' : 'hidden'} lg:flex flex-1 min-w-0 min-h-0 tess-card flex-col overflow-hidden`}>
          <div className="shrink-0 px-4 sm:px-5 py-3 border-b border-[var(--color-atelier-grafite)]/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobilePane('list')}
                className="lg:hidden p-1.5 -ml-1 rounded-lg hover:bg-[var(--color-atelier-grafite)]/[0.06] cursor-pointer"
                aria-label="Voltar para canais"
              >
                <ArrowLeft size={17} />
              </button>
              <div className="w-8 h-8 rounded-xl tess-surface flex items-center justify-center shrink-0 text-[var(--tess-accent-text)]">
                {ch?.is_self ? <Bookmark size={16} /> : ch?.type === 'dm' ? <MessageCircle size={16} /> : <Hash size={16} />}
              </div>
              <div className="min-w-0">
                <h2 className="font-elegant text-xl text-[var(--color-atelier-grafite)] leading-none truncate">{headerTitle}</h2>
                <p className="text-[12px] text-[var(--color-atelier-grafite)]/55 truncate mt-0.5 capitalize">{headerSubtitle}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowSearch((v) => !v)}
              title="Buscar neste canal"
              className={`p-2 rounded-xl transition-colors cursor-pointer ${
                showSearch || chatFilter
                  ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)]'
                  : 'text-[var(--color-atelier-grafite)]/55 hover:bg-[var(--color-atelier-grafite)]/[0.06]'
              }`}
            >
              <Search size={16} />
            </button>
          </div>

          {showSearch && (
            <div className="shrink-0 px-4 py-2 border-b border-[var(--color-atelier-grafite)]/10 flex items-center gap-2">
              <Search size={14} className="text-[var(--color-atelier-grafite)]/45" />
              <input
                autoFocus
                value={chatFilter}
                onChange={(e) => setChatFilter(e.target.value)}
                placeholder="Filtrar mensagens por texto ou pessoa..."
                className="flex-1 bg-transparent text-[13px] text-[var(--color-atelier-grafite)] outline-none placeholder:text-[var(--color-atelier-grafite)]/45"
              />
              {chatFilter && (
                <button type="button" onClick={() => setChatFilter('')} className="cursor-pointer opacity-60 hover:opacity-100">
                  <X size={14} />
                </button>
              )}
            </div>
          )}

          {s.isFetchingMessages ? (
            <div className="flex-1 grid place-items-center">
              <Loader2 className="animate-spin text-[var(--tess-accent-text)]" size={22} />
            </div>
          ) : (
            <SintoniaMessageList
              activeChannel={ch}
              currentUser={s.currentUser}
              messages={s.messages}
              reactions={s.reactions}
              filterText={chatFilter}
              onReact={s.toggleReaction}
              onOpenThread={(postId) => s.setActiveThreadId(postId)}
              onDelete={s.deleteMessage}
              onLightbox={setLightboxUrl}
            />
          )}

          <SintoniaComposer
            activeChannel={ch}
            teamMembers={s.teamMembers}
            text={s.composerText}
            isSending={s.isSending}
            isUploading={s.isUploading}
            replyingTo={s.replyingTo}
            pendingAttachment={s.pendingAttachment}
            onChangeText={s.setComposerText}
            onClearReply={() => s.setReplyingTo(null)}
            onClearAttachment={() => s.setPendingAttachment(null)}
            onUploadFile={s.uploadAttachment}
            onSend={() => s.sendMessage()}
          />
        </main>

        {s.activeThreadPost && (
          <SintoniaThreadPanel
            rootPost={s.activeThreadPost}
            replies={threadReplies}
            currentUser={s.currentUser}
            sending={s.isSendingThread}
            onSendReply={(text) => s.sendMessage({ text, parentId: s.activeThreadPost!.id })}
            onDelete={s.deleteMessage}
            onClose={() => s.setActiveThreadId(null)}
          />
        )}
      </div>

      <DailyJamModal open={jamOpen} currentUser={s.currentUser} onClose={() => setJamOpen(false)} onSave={s.saveVibe} />
      <MemberVibeModal member={vibeMember} onClose={() => setVibeMember(null)} />
      <NewDmModal open={dmOpen} teamMembers={s.teamMembers} currentUserId={s.currentUser?.id} onClose={() => setDmOpen(false)} onPick={async (id) => { await s.openDm(id); setMobilePane('chat'); }} />
      <NewChannelModal open={newChannelOpen} onClose={() => setNewChannelOpen(false)} onCreate={async (n, d) => { await s.createChannel(n, d); setMobilePane('chat'); }} />

      {lightboxUrl && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[150] flex items-center justify-center p-4" onClick={() => setLightboxUrl(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lightboxUrl} alt="Visualização" className="max-w-full max-h-[88vh] rounded-2xl object-contain" />
        </div>
      )}
    </div>
  );
}
