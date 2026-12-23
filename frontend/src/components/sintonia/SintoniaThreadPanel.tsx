// src/components/sintonia/SintoniaThreadPanel.tsx
'use client';

import React, { useState } from 'react';
import { Loader2, MessageCircle, Send, Trash2, X } from 'lucide-react';
import type { SintoniaMessage, SintoniaProfile } from '@/lib/sintonia/types';
import UserAvatar from '@/components/global/UserAvatar';

interface Props {
  rootPost: SintoniaMessage;
  replies: SintoniaMessage[];
  currentUser: SintoniaProfile | null;
  sending: boolean;
  onSendReply: (text: string) => Promise<boolean>;
  onDelete: (messageId: string) => void;
  onClose: () => void;
}

export function SintoniaThreadPanel({
  rootPost,
  replies,
  currentUser,
  sending,
  onSendReply,
  onDelete,
  onClose,
}: Props) {
  const [replyText, setReplyText] = useState('');
  const isManager = currentUser?.role === 'admin' || currentUser?.role === 'gestor';

  const submit = async () => {
    const clean = replyText.trim();
    if (!clean || sending) return;
    setReplyText('');
    const ok = await onSendReply(clean);
    if (!ok) setReplyText(clean);
  };

  const panelContent = (
    <div className="tess-card h-full flex flex-col min-h-0 overflow-hidden">
      <div className="shrink-0 px-4 py-3 border-b border-[var(--color-atelier-grafite)]/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageCircle size={16} className="text-[var(--tess-accent-text)]" />
          <h3 className="font-elegant text-lg text-[var(--color-atelier-grafite)] leading-none">Respostas</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar respostas"
          className="p-1.5 rounded-full hover:bg-[var(--color-atelier-grafite)]/[0.08] text-[var(--color-atelier-grafite)]/60 cursor-pointer"
        >
          <X size={15} />
        </button>
      </div>

      <div className="shrink-0 p-4 border-b border-[var(--color-atelier-grafite)]/10 bg-[var(--color-atelier-grafite)]/[0.03]">
        <div className="flex items-center gap-2 mb-1.5">
          <UserAvatar profile={rootPost.profiles || null} size="sm" className="!w-6 !h-6" />
          <span className="text-[13px] font-semibold text-[var(--color-atelier-grafite)]">
            {rootPost.profiles?.nome?.split(' ')[0] || 'Equipe'}
          </span>
          <span className="text-[11px] tabular-nums text-[var(--color-atelier-grafite)]/45">
            {new Date(rootPost.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
        <p className="text-[13px] text-[var(--color-atelier-grafite)]/85 leading-relaxed whitespace-pre-wrap">
          {rootPost.text_content || 'Anexo compartilhado'}
        </p>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3 custom-scrollbar">
        {replies.length === 0 ? (
          <p className="py-8 text-center text-[13px] text-[var(--color-atelier-grafite)]/55">
            Nenhuma resposta ainda.
          </p>
        ) : (
          replies.map((reply) => {
            const canDelete = currentUser?.id === reply.sender_id || isManager;
            return (
              <div key={reply.id} className="group flex gap-2.5 items-start">
                <UserAvatar profile={reply.profiles || null} size="sm" className="!w-6 !h-6 mt-0.5 shrink-0" />
                <div className="flex-1 min-w-0 tess-surface rounded-xl p-2.5">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-[12px] font-semibold text-[var(--color-atelier-grafite)] truncate">
                      {reply.profiles?.nome?.split(' ')[0] || 'Equipe'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] tabular-nums text-[var(--color-atelier-grafite)]/45">
                        {new Date(reply.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      {canDelete && !reply.id.startsWith('temp-') && (
                        <button
                          type="button"
                          onClick={() => onDelete(reply.id)}
                          className="opacity-0 group-hover:opacity-100 text-[var(--color-atelier-grafite)]/50 hover:text-[var(--tess-danger)] cursor-pointer"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-[13px] text-[var(--color-atelier-grafite)]/90 leading-relaxed whitespace-pre-wrap break-words">
                    {reply.text_content}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="shrink-0 p-3 border-t border-[var(--color-atelier-grafite)]/10 flex items-center gap-2">
        <input
          type="text"
          value={replyText}
          onChange={(e) => setReplyText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              void submit();
            }
          }}
          placeholder="Responder nesta conversa..."
          className="flex-1 tess-surface rounded-xl px-3 py-2 text-[13px] text-[var(--color-atelier-grafite)] placeholder:text-[var(--color-atelier-grafite)]/45 outline-none focus:border-[var(--tess-accent)]"
        />
        <button
          type="button"
          onClick={() => void submit()}
          disabled={!replyText.trim() || sending}
          className="p-2 rounded-xl bg-[var(--tess-accent)] text-[var(--tess-on-accent)] disabled:opacity-35 cursor-pointer"
        >
          {sending ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <div className="hidden lg:block w-[330px] shrink-0 min-h-0">{panelContent}</div>
      <div className="lg:hidden fixed inset-0 z-[120] bg-black/45 backdrop-blur-xs flex items-end justify-center" onClick={onClose}>
        <div className="w-full h-[86dvh] rounded-t-3xl overflow-hidden pb-safe bg-[var(--color-atelier-creme)]" onClick={(e) => e.stopPropagation()}>
          {panelContent}
        </div>
      </div>
    </>
  );
}
