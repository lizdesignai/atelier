// src/components/sintonia/SintoniaComposer.tsx
'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AtSign, CornerDownRight, FileText, Loader2, Paperclip, Send, X } from 'lucide-react';
import type { SintoniaChannel, SintoniaMessage, SintoniaProfile } from '@/lib/sintonia/types';
import UserAvatar from '@/components/global/UserAvatar';

interface Props {
  activeChannel: SintoniaChannel | null;
  teamMembers: SintoniaProfile[];
  text: string;
  isSending: boolean;
  isUploading: boolean;
  replyingTo: SintoniaMessage | null;
  pendingAttachment: { url: string; name: string } | null;
  onChangeText: (val: string) => void;
  onClearReply: () => void;
  onClearAttachment: () => void;
  onUploadFile: (file: File) => void;
  onSend: () => Promise<boolean>;
}

export function SintoniaComposer({
  activeChannel,
  teamMembers,
  text,
  isSending,
  isUploading,
  replyingTo,
  pendingAttachment,
  onChangeText,
  onClearReply,
  onClearAttachment,
  onUploadFile,
  onSend,
}: Props) {
  const [showMentions, setShowMentions] = useState(false);
  const [mentionFilter, setMentionFilter] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 136)}px`;
  }, [text]);

  const handleTextChange = (val: string) => {
    onChangeText(val);
    const lastAt = val.lastIndexOf('@');
    if (lastAt >= 0) {
      const after = val.slice(lastAt + 1);
      if (!after.includes(' ') && !after.includes('\n')) {
        setShowMentions(true);
        setMentionFilter(after.toLowerCase());
        return;
      }
    }
    setShowMentions(false);
  };

  const insertMention = (firstName: string) => {
    const lastAt = text.lastIndexOf('@');
    const before = lastAt >= 0 ? text.slice(0, lastAt) : text;
    onChangeText(`${before}@${firstName} `);
    setShowMentions(false);
    textareaRef.current?.focus();
  };

  const submit = async () => {
    if ((!text.trim() && !pendingAttachment) || isSending) return;
    await onSend();
    textareaRef.current?.focus();
  };

  const filteredMentions = teamMembers
    .filter((m) => m.nome?.toLowerCase().includes(mentionFilter))
    .slice(0, 6);

  return (
    <div className="shrink-0 p-3 sm:px-5 sm:pb-4 border-t border-[var(--color-atelier-grafite)]/10">
      {replyingTo && (
        <div className="mb-2 flex items-center justify-between gap-2 tess-surface rounded-xl px-3 py-1.5 text-[12px]">
          <div className="flex items-center gap-1.5 min-w-0 text-[var(--color-atelier-grafite)]/80">
            <CornerDownRight size={13} className="text-[var(--tess-accent-text)] shrink-0" />
            <span className="font-semibold truncate">Respondendo a {replyingTo.profiles?.nome?.split(' ')[0] || 'mensagem'}</span>
            {replyingTo.text_content && (
              <span className="truncate opacity-60">{replyingTo.text_content}</span>
            )}
          </div>
          <button type="button" onClick={onClearReply} className="text-[var(--color-atelier-grafite)]/55 hover:text-[var(--tess-danger)] cursor-pointer">
            <X size={14} />
          </button>
        </div>
      )}

      {pendingAttachment && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-[var(--tess-success)]/30 bg-[var(--tess-success)]/10 px-3 py-1.5 text-[12px] text-[var(--tess-success)]">
          <div className="flex items-center gap-1.5 min-w-0">
            <FileText size={13} className="shrink-0" />
            <span className="font-semibold truncate">Anexo pronto: {pendingAttachment.name}</span>
          </div>
          <button type="button" onClick={onClearAttachment} className="hover:opacity-75 cursor-pointer">
            <X size={14} />
          </button>
        </div>
      )}

      <div className="relative tess-surface rounded-2xl focus-within:border-[var(--tess-accent)] transition-colors">
        <textarea
          ref={textareaRef}
          rows={1}
          value={text}
          onChange={(e) => handleTextChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void submit();
            }
          }}
          placeholder={
            activeChannel?.is_self
              ? 'Anote uma ideia, tarefa ou lembrete privado...'
              : `Escreva em ${activeChannel?.type === 'dm' ? activeChannel.partner_profile?.nome || activeChannel.name : `#${activeChannel?.name || 'sintonia'}`}...`
          }
          className="w-full bg-transparent px-4 pt-3 pb-2 text-[14px] text-[var(--color-atelier-grafite)] placeholder:text-[var(--color-atelier-grafite)]/45 outline-none resize-none"
        />

        <div className="px-3 pb-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <input
              ref={fileRef}
              type="file"
              className="hidden"
              accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onUploadFile(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={isUploading}
              title="Anexar arquivo ou imagem"
              className="p-1.5 rounded-lg text-[var(--color-atelier-grafite)]/55 hover:text-[var(--tess-accent-text)] hover:bg-[var(--color-atelier-grafite)]/[0.06] disabled:opacity-40 cursor-pointer"
            >
              {isUploading ? <Loader2 size={16} className="animate-spin" /> : <Paperclip size={16} />}
            </button>
            <button
              type="button"
              onClick={() => handleTextChange(`${text}@`)}
              title="Mencionar colega"
              className="p-1.5 rounded-lg text-[var(--color-atelier-grafite)]/55 hover:text-[var(--tess-accent-text)] hover:bg-[var(--color-atelier-grafite)]/[0.06] cursor-pointer"
            >
              <AtSign size={16} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => void submit()}
            disabled={(!text.trim() && !pendingAttachment) || isSending}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[var(--tess-accent)] text-[var(--tess-on-accent)] hover:bg-[var(--tess-accent-hover)] text-[12px] font-semibold disabled:opacity-35 cursor-pointer transition-colors"
          >
            {isSending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
            <span>Enviar</span>
          </button>
        </div>

        {showMentions && filteredMentions.length > 0 && (
          <div className="absolute bottom-full left-2 mb-2 w-64 tess-card p-1.5 shadow-xl z-40 max-h-52 overflow-y-auto custom-scrollbar">
            <span className="tess-eyebrow block px-2 py-1">Mencionar</span>
            {filteredMentions.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => insertMention(m.nome.split(' ')[0])}
                className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded-xl text-left hover:bg-[var(--color-atelier-grafite)]/[0.06] cursor-pointer"
              >
                <UserAvatar profile={m} size="sm" className="!w-6 !h-6" />
                <div className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium text-[var(--color-atelier-grafite)] truncate">{m.nome}</span>
                  <span className="block text-[11px] text-[var(--color-atelier-grafite)]/55 capitalize">{m.role}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
