// src/components/sintonia/SintoniaMessageList.tsx
'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  Bookmark,
  CornerDownRight,
  ExternalLink,
  FileText,
  MessageCircle,
  Trash2,
} from 'lucide-react';
import {
  EMOJI_QUICK,
  isImageAttachmentUrl,
  type SintoniaChannel,
  type SintoniaMessage,
  type SintoniaProfile,
  type SintoniaReactionsMap,
} from '@/lib/sintonia/types';
import UserAvatar from '@/components/global/UserAvatar';

interface Props {
  activeChannel: SintoniaChannel | null;
  currentUser: SintoniaProfile | null;
  messages: SintoniaMessage[];
  reactions: SintoniaReactionsMap;
  filterText: string;
  onReact: (messageId: string, emoji: string) => void;
  onOpenThread: (postId: string) => void;
  onDelete: (messageId: string) => void;
  onLightbox: (url: string) => void;
}

function RichText({ text, isMe }: { text: string; isMe: boolean }) {
  if (!text) return null;
  const parts = text.split(/(@[a-zA-Z0-9_\u00C0-\u00FF]+)/g);
  return (
    <span className="whitespace-pre-wrap">
      {parts.map((part, i) =>
        part.startsWith('@') ? (
          <span
            key={i}
            className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[12px] font-semibold mx-0.5 ${
              isMe
                ? 'bg-[var(--tess-on-accent)]/20 text-[var(--tess-on-accent)]'
                : 'bg-[var(--tess-accent)]/12 text-[var(--tess-accent-text)]'
            }`}
          >
            {part}
          </span>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </span>
  );
}

function formatDayLabel(dStr: string): string {
  const d = new Date(dStr);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return 'Hoje';
  const yest = new Date(now);
  yest.setDate(yest.getDate() - 1);
  if (d.toDateString() === yest.toDateString()) return 'Ontem';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
}

export function SintoniaMessageList({
  activeChannel,
  currentUser,
  messages,
  reactions,
  filterText,
  onReact,
  onOpenThread,
  onDelete,
  onLightbox,
}: Props) {
  const scrollBoxRef = useRef<HTMLDivElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const prevChannelRef = useRef<string | null>(null);
  const prevCountRef = useRef(0);
  const [hasNewBelow, setHasNewBelow] = useState(false);

  const isManager = currentUser?.role === 'admin' || currentUser?.role === 'gestor';

  const topLevel = useMemo(() => {
    const parents = messages.filter((m) => !m.parent_id);
    if (!filterText.trim()) return parents;
    const q = filterText.trim().toLowerCase();
    return parents.filter(
      (m) => m.text_content?.toLowerCase().includes(q) || m.profiles?.nome?.toLowerCase().includes(q)
    );
  }, [messages, filterText]);

  const repliesCountByParent = useMemo(() => {
    const map: Record<string, number> = {};
    for (const m of messages) {
      if (m.parent_id) map[m.parent_id] = (map[m.parent_id] || 0) + 1;
    }
    return map;
  }, [messages]);

  useEffect(() => {
    const chId = activeChannel?.id || null;
    const box = scrollBoxRef.current;
    const changedChannel = chId !== prevChannelRef.current;
    prevChannelRef.current = chId;

    if (changedChannel) {
      prevCountRef.current = topLevel.length;
      setHasNewBelow(false);
      endRef.current?.scrollIntoView({ behavior: 'auto' });
      return;
    }

    if (topLevel.length > prevCountRef.current && box) {
      const lastMsg = topLevel[topLevel.length - 1];
      const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 140;
      const sentByMe = lastMsg?.sender_id === currentUser?.id;
      if (nearBottom || sentByMe) {
        setHasNewBelow(false);
        endRef.current?.scrollIntoView({ behavior: 'smooth' });
      } else {
        setHasNewBelow(true);
      }
    }
    prevCountRef.current = topLevel.length;
  }, [activeChannel?.id, topLevel, currentUser?.id]);

  return (
    <div className="relative flex-1 min-h-0 flex flex-col">
      <div
        ref={scrollBoxRef}
        onScroll={() => {
          const box = scrollBoxRef.current;
          if (box && box.scrollHeight - box.scrollTop - box.clientHeight < 80) setHasNewBelow(false);
        }}
        className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 py-4 space-y-2 custom-scrollbar"
      >
        {topLevel.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-10 px-4">
            <div className="w-12 h-12 rounded-2xl tess-surface flex items-center justify-center mb-3 text-[var(--tess-accent-text)]">
              {activeChannel?.is_self ? <Bookmark size={22} /> : <MessageCircle size={22} />}
            </div>
            <h3 className="font-elegant text-xl text-[var(--color-atelier-grafite)]">
              {filterText ? 'Nenhum resultado' : activeChannel?.is_self ? 'Suas notas privadas' : 'Nenhuma mensagem ainda'}
            </h3>
            <p className="text-[13px] text-[var(--color-atelier-grafite)]/60 mt-1 max-w-sm">
              {filterText
                ? 'Tente outro termo na busca.'
                : activeChannel?.is_self
                  ? 'Rascunhos, lembretes e links visíveis apenas para você.'
                  : 'Comece a conversa neste canal.'}
            </p>
          </div>
        ) : (
          topLevel.map((post, i) => {
            const prev = topLevel[i - 1];
            const isNewDay = !prev || new Date(post.created_at).toDateString() !== new Date(prev.created_at).toDateString();
            const withinFiveMin =
              prev &&
              prev.sender_id === post.sender_id &&
              new Date(post.created_at).getTime() - new Date(prev.created_at).getTime() < 5 * 60_000;
            const grouped = !isNewDay && Boolean(withinFiveMin);

            const isMe = currentUser?.id === post.sender_id;
            const canDelete = isMe || isManager;
            const replyCount = repliesCountByParent[post.id] || 0;
            const postReactions = Object.entries(reactions[post.id] || {});
            const timeLabel = new Date(post.created_at).toLocaleTimeString('pt-BR', {
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <React.Fragment key={post.id}>
                {isNewDay && (
                  <div className="flex items-center gap-3 py-3">
                    <span className="flex-1 h-px bg-[var(--color-atelier-grafite)]/10" />
                    <span className="tess-eyebrow">{formatDayLabel(post.created_at)}</span>
                    <span className="flex-1 h-px bg-[var(--color-atelier-grafite)]/10" />
                  </div>
                )}

                <div className={`group flex gap-3 ${isMe ? 'flex-row-reverse' : 'flex-row'} ${grouped ? 'mt-0.5' : 'mt-3'}`}>
                  {grouped ? (
                    <div className="w-8 shrink-0" />
                  ) : (
                    <UserAvatar profile={post.profiles || null} size="sm" className="!w-8 !h-8 !rounded-xl shrink-0 mt-0.5" />
                  )}

                  <div className={`flex flex-col ${isMe ? 'items-end' : 'items-start'} max-w-[85%] sm:max-w-[72%] min-w-0`}>
                    {!grouped && (
                      <div className={`flex items-baseline gap-2 mb-1 px-0.5 ${isMe ? 'flex-row-reverse' : 'flex-row'}`}>
                        <span className="text-[13px] font-semibold text-[var(--color-atelier-grafite)]">
                          {post.profiles?.nome?.split(' ')[0] || 'Equipe'}
                        </span>
                        <span className="text-[11px] tabular-nums text-[var(--color-atelier-grafite)]/45">
                          {timeLabel}
                        </span>
                      </div>
                    )}

                    <div
                      className={`px-3.5 py-2.5 rounded-2xl text-[14px] leading-relaxed break-words ${
                        isMe
                          ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] rounded-tr-sm'
                          : 'tess-surface text-[var(--color-atelier-grafite)] rounded-tl-sm'
                      }`}
                    >
                      <RichText text={post.text_content || ''} isMe={isMe} />

                      {post.attachment_url && (
                        <div className="mt-2">
                          {isImageAttachmentUrl(post.attachment_url) ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={post.attachment_url}
                              alt="Anexo"
                              onClick={() => onLightbox(post.attachment_url!)}
                              className="max-w-full max-h-[220px] rounded-xl object-cover cursor-pointer hover:opacity-95"
                            />
                          ) : (
                            <a
                              href={post.attachment_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-[12px] font-medium ${
                                isMe
                                  ? 'bg-[var(--tess-on-accent)]/15 text-[var(--tess-on-accent)]'
                                  : 'bg-[var(--color-atelier-grafite)]/[0.06] text-[var(--color-atelier-grafite)]'
                              }`}
                            >
                              <FileText size={14} />
                              <span>Abrir anexo</span>
                              <ExternalLink size={12} className="opacity-70" />
                            </a>
                          )}
                        </div>
                      )}
                    </div>

                    <div
                      className={`flex items-center gap-1 mt-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity ${
                        isMe ? 'flex-row-reverse' : 'flex-row'
                      }`}
                    >
                      <div className="flex items-center gap-0.5 tess-surface rounded-lg px-1 py-0.5">
                        {EMOJI_QUICK.slice(0, 5).map((em) => (
                          <button
                            key={em}
                            type="button"
                            onClick={() => onReact(post.id, em)}
                            className="w-6 h-6 rounded hover:bg-[var(--color-atelier-grafite)]/[0.08] text-xs cursor-pointer"
                          >
                            {em}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenThread(post.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg tess-surface text-[11px] font-medium text-[var(--color-atelier-grafite)]/75 hover:text-[var(--tess-accent-text)] cursor-pointer"
                      >
                        <MessageCircle size={12} />
                        <span>Responder</span>
                      </button>
                      {canDelete && !post.id.startsWith('temp-') && (
                        <button
                          type="button"
                          onClick={() => onDelete(post.id)}
                          title="Excluir mensagem"
                          className="p-1.5 rounded-lg tess-surface text-[var(--color-atelier-grafite)]/55 hover:text-[var(--tess-danger)] cursor-pointer"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>

                    {postReactions.length > 0 && (
                      <div className={`flex flex-wrap gap-1 mt-1 ${isMe ? 'justify-end' : 'justify-start'}`}>
                        {postReactions.map(([emoji, rData]) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => onReact(post.id, emoji)}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[12px] border cursor-pointer ${
                              rData.reacted
                                ? 'bg-[var(--tess-accent)]/12 border-[var(--tess-accent)]/40 text-[var(--tess-accent-text)] font-semibold'
                                : 'tess-surface text-[var(--color-atelier-grafite)]/75'
                            }`}
                          >
                            <span>{emoji}</span>
                            <span className="text-[11px] tabular-nums">{rData.count}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {replyCount > 0 && (
                      <button
                        type="button"
                        onClick={() => onOpenThread(post.id)}
                        className="inline-flex items-center gap-1.5 mt-1.5 text-[12px] font-semibold text-[var(--tess-accent-text)] hover:underline cursor-pointer"
                      >
                        <CornerDownRight size={12} />
                        <span>
                          {replyCount} {replyCount === 1 ? 'resposta' : 'respostas'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </React.Fragment>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {hasNewBelow && (
        <button
          type="button"
          onClick={() => {
            setHasNewBelow(false);
            endRef.current?.scrollIntoView({ behavior: 'smooth' });
          }}
          className="absolute bottom-3 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-[12px] font-semibold shadow-lg cursor-pointer"
        >
          <span>Novas mensagens</span>
          <ArrowDown size={13} />
        </button>
      )}
    </div>
  );
}
