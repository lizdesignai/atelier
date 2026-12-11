'use client';

import React, { useState } from 'react';
import { Heart, Loader2, MessageSquare, Sparkles } from 'lucide-react';
import { AssigneeBadge } from '@/components/shared/AssigneeBadge';
import { CLIENT_IDV_STAGES } from '@/lib/idv/clientIdvStages';

export interface StudioUpdateItem {
  id: string;
  stage_id: string;
  caption: string;
  image_url: string | null;
  client_reaction: string | null;
  client_note: string | null;
  created_at: string;
  author_name: string | null;
  author_avatar: string | null;
}

export function ClientIdvSneakPeekCard({
  update,
  onReact,
}: {
  update: StudioUpdateItem;
  onReact: (updateId: string, reaction: 'loved' | 'surprised' | 'discuss', note?: string) => Promise<void>;
}) {
  const [showNote, setShowNote] = useState(false);
  const [note, setNote] = useState(update.client_note || '');
  const [busy, setBusy] = useState(false);

  const stageLabel = CLIENT_IDV_STAGES.find(s => s.id === update.stage_id)?.label || 'Bastidor';

  const triggerReaction = async (reaction: 'loved' | 'surprised' | 'discuss', customNote?: string) => {
    setBusy(true);
    try {
      await onReact(update.id, reaction, customNote);
      setShowNote(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="w-full aspect-[9/16] rounded-[1.85rem] overflow-hidden relative flex flex-col justify-between p-5 bg-[#0D1D30] text-white shadow-[0_24px_60px_rgba(13,29,48,0.2)] border border-white/15">
      {update.image_url ? (
        <>
          <img
            src={update.image_url}
            alt={update.caption}
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#08121E] via-[#08121E]/35 to-[#08121E]/45" />
        </>
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-[#142C48] to-[#0A1727]" />
      )}

      <div className="relative z-10 flex items-center justify-between gap-2">
        <span className="px-2.5 py-1 rounded-full bg-black/35 backdrop-blur-xs text-[9px] font-bold uppercase tracking-[0.2em] text-white">
          Bastidor · {stageLabel}
        </span>
        {update.author_name && (
          <AssigneeBadge
            name={update.author_name}
            avatarUrl={update.author_avatar}
            size="xs"
            firstNameOnly
            className="px-2 py-0.5 rounded-full bg-black/35 backdrop-blur-xs text-[10px]"
            nameClassName="text-white"
          />
        )}
      </div>

      <div className="relative z-10 space-y-3 mt-auto">
        <p className="font-elegant text-xl sm:text-2xl leading-snug text-white drop-shadow-xs">
          “{update.caption}”
        </p>

        {showNote && (
          <div className="flex items-center gap-1.5 bg-white/95 rounded-full p-1 pl-3 text-[var(--color-veronna-grafite)]">
            <input
              type="text"
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="Sua impressão rápida..."
              className="flex-1 bg-transparent text-xs outline-none min-w-0"
            />
            <button
              type="button"
              disabled={busy || !note.trim()}
              onClick={() => triggerReaction('discuss', note.trim())}
              className="px-3 py-1.5 rounded-full bg-[var(--color-veronna-navy)] text-white text-[10px] font-bold uppercase tracking-wider disabled:opacity-50 cursor-pointer"
            >
              Enviar
            </button>
          </div>
        )}

        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => triggerReaction('loved')}
            className={`py-2 px-2 rounded-full text-[10px] font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
              update.client_reaction === 'loved'
                ? 'bg-[var(--color-veronna-bordo)] text-white'
                : 'bg-white/15 hover:bg-white/25 text-white backdrop-blur-xs'
            }`}
          >
            {busy ? <Loader2 size={11} className="animate-spin" /> : <Heart size={11} />}
            <span>Amei</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => triggerReaction('surprised')}
            className={`py-2 px-2 rounded-full text-[10px] font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
              update.client_reaction === 'surprised'
                ? 'bg-[#1F513F] text-white'
                : 'bg-white/15 hover:bg-white/25 text-white backdrop-blur-xs'
            }`}
          >
            <Sparkles size={11} />
            <span>Uau</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => setShowNote(s => !s)}
            className={`py-2 px-2 rounded-full text-[10px] font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
              update.client_reaction === 'discuss' || showNote
                ? 'bg-white text-[var(--color-veronna-navy)]'
                : 'bg-white/15 hover:bg-white/25 text-white backdrop-blur-xs'
            }`}
          >
            <MessageSquare size={11} />
            <span>Nota</span>
          </button>
        </div>
      </div>
    </article>
  );
}
