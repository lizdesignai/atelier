'use client';

import React, { useState } from 'react';
import { CheckCircle2, MessageSquare, Calendar, Image as ImageIcon, Loader2 } from 'lucide-react';

export interface ReadyArtItem {
  id: string;
  title: string;
  caption?: string | null;
  attachment_url?: string | null;
  media_assets?: Array<{ type?: string; url?: string; name?: string }>;
  ig_scheduled_for?: string | null;
  due_date?: string | null;
  ig_format?: string | null;
}

interface ClientReadyArtsWidgetProps {
  arts: ReadyArtItem[];
  onApprove: (taskId: string) => Promise<void>;
  onRequestAdjust: (taskId: string, comment: string) => Promise<void>;
}

export function ClientReadyArtsWidget({
  arts,
  onApprove,
  onRequestAdjust,
}: ClientReadyArtsWidgetProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [adjustingId, setAdjustingId] = useState<string | null>(null);
  const [comment, setComment] = useState('');

  if (arts.length === 0) return null;

  const handleApproveClick = async (id: string) => {
    setBusyId(id);
    try {
      await onApprove(id);
    } finally {
      setBusyId(null);
    }
  };

  const handleAdjustSubmit = async (id: string) => {
    if (!comment.trim()) return;
    setBusyId(id);
    try {
      await onRequestAdjust(id, comment.trim());
      setAdjustingId(null);
      setComment('');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="bg-white/95 border border-[var(--color-atelier-terracota)]/25 rounded-2xl p-5 shadow-[0_10px_28px_rgba(20,44,72,0.04)] space-y-4">
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--color-atelier-grafite)]/10">
        <div>
          <span className="font-roboto text-[9.5px] font-bold uppercase tracking-[0.18em] text-[var(--color-atelier-terracota)]">
            Aprovação Solicitada
          </span>
          <h3 className="font-elegant text-xl text-[var(--color-atelier-grafite)] mt-0.5">
            Artes Prontas ({arts.length})
          </h3>
        </div>
      </div>

      <div className="space-y-3 max-h-[440px] overflow-y-auto pr-1">
        {arts.map(art => {
          const thumbUrl = art.media_assets?.[0]?.url || art.attachment_url || null;
          const pubDate = (art.ig_scheduled_for || art.due_date || '').slice(0, 10);
          const isBusy = busyId === art.id;
          return (
            <div key={art.id} className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[var(--color-atelier-grafite)]/10 space-y-2.5 text-xs">
              <div className="flex gap-3">
                <div className="w-16 h-16 rounded-xl overflow-hidden bg-white border border-black/10 shrink-0 flex items-center justify-center">
                  {thumbUrl ? (
                    <img src={thumbUrl} alt={art.title} className="w-full h-full object-cover" />
                  ) : (
                    <ImageIcon className="w-5 h-5 text-gray-400" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5 text-[10px] text-[var(--color-atelier-grafite)]/60">
                    <Calendar className="w-3 h-3 text-[var(--color-atelier-terracota)]" />
                    <span>Publicação: <strong>{pubDate || 'A definir'}</strong></span>
                  </div>
                  <h4 className="font-bold text-sm text-[var(--color-atelier-grafite)] line-clamp-1">{art.title}</h4>
                  {art.caption && (
                    <p className="text-[11px] text-[var(--color-atelier-grafite)]/75 line-clamp-2">{art.caption}</p>
                  )}
                </div>
              </div>

              {adjustingId === art.id ? (
                <div className="space-y-2 pt-1">
                  <textarea
                    rows={2}
                    value={comment}
                    onChange={e => setComment(e.target.value)}
                    placeholder="O que deseja ajustar nesta arte?"
                    className="w-full px-2.5 py-1.5 rounded-xl bg-white border border-black/15"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setAdjustingId(null)}
                      className="flex-1 py-1.5 rounded-xl border border-black/15 font-semibold"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={isBusy || !comment.trim()}
                      onClick={() => handleAdjustSubmit(art.id)}
                      className="flex-1 py-1.5 rounded-xl bg-amber-600 text-white font-semibold disabled:opacity-50"
                    >
                      Enviar Ajuste
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleApproveClick(art.id)}
                    className="flex-1 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold inline-flex items-center justify-center gap-1"
                  >
                    {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                    <span>Aprovar</span>
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => setAdjustingId(art.id)}
                    className="flex-1 py-2 rounded-xl border border-black/15 font-semibold inline-flex items-center justify-center gap-1 hover:bg-black/5"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Ajustar</span>
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
