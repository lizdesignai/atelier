'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Calendar, Check, FileText, FolderKanban, Image as ImageIcon,
  Loader2, RotateCcw, Send, UploadCloud, Video,
} from 'lucide-react';
import { deriveStatus, PIECE_STATUS, PILLARS } from '@/lib/presenca/constants';
import { extractApprovalNoteFromThread } from '@/lib/presenca/approvalCommentHelper';
import { AssigneeBadge } from '@/components/shared/AssigneeBadge';
import { normalizeImageUrl } from '@/lib/imageUtils';

interface PresencaPieceCardProps {
  piece: any;
  linkedPost: any | null;
  tesseraInfo: { id: string; status_id: string; owner_name?: string | null; owner_avatar?: string | null } | null;
  isExpanded: boolean;
  isBusy: boolean;
  isUploading: boolean;
  onToggleExpand: () => void;
  onOpenTesseraDrawer: (workItemId: string) => void;
  onUploadAsset: (taskId: string, file: File) => void;
  onSendForApproval: (taskId: string) => void;
  onMarkPublished: (taskId: string) => void;
  onResolveAdjustment: (taskId: string, note: string) => Promise<void>;
}

export function PresencaPieceCard({
  piece, linkedPost, tesseraInfo, isExpanded, isBusy, isUploading,
  onToggleExpand, onOpenTesseraDrawer, onUploadAsset, onSendForApproval, onMarkPublished, onResolveAdjustment,
}: PresencaPieceCardProps) {
  const [adjustReply, setAdjustReply] = useState('');
  const status = deriveStatus(piece);
  const statusInfo = PIECE_STATUS[status];
  const pillar = PILLARS.find(p => p.id === piece.ig_pillar);
  const isAdjust = status === 'adjust_requested' || piece.status === 'review';

  const rawMediaUrl =
    linkedPost?.media_assets?.[0]?.url || linkedPost?.image_url ||
    piece.attachment_url || piece.media_assets?.[0]?.url || null;
  const isPdf = Boolean(rawMediaUrl && /\.pdf(\?|$)/i.test(rawMediaUrl));
  const isVideo = Boolean(piece.task_type === 'video' || (rawMediaUrl && /\.(mp4|mov|webm)(\?|$)/i.test(rawMediaUrl)));
  const coverUrl = rawMediaUrl && !isPdf ? normalizeImageUrl(rawMediaUrl) : null;
  const slideCount = Array.isArray(linkedPost?.media_assets) ? linkedPost.media_assets.length : 0;

  const feedbackMessages: any[] = (() => {
    if (!piece.admin_feedback) return [];
    try {
      const parsed = typeof piece.admin_feedback === 'string' ? JSON.parse(piece.admin_feedback) : piece.admin_feedback;
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [{ content: String(piece.admin_feedback), authorName: 'Cliente', role: 'client' }];
    }
  })();

  const latestFeedback = feedbackMessages[feedbackMessages.length - 1] || null;
  const approvalNote =
    status === 'approved' || status === 'scheduled' || status === 'published'
      ? extractApprovalNoteFromThread(feedbackMessages)
      : null;
  const caption = linkedPost?.caption || piece.caption || null;

  return (
    <motion.article
      layout
      className={`rounded-2xl bg-white border transition-all overflow-hidden ${
        isExpanded ? 'sm:col-span-2 shadow-[0_18px_42px_rgba(20,44,72,0.08)]' : 'shadow-[0_8px_24px_rgba(20,44,72,0.03)]'
      } ${isAdjust ? 'border-[var(--color-veronna-bordo)]/40' : 'border-[var(--color-veronna-navy)]/10 hover:border-[var(--color-veronna-navy)]/25'}`}
    >
      <div onClick={onToggleExpand} className="group flex items-stretch cursor-pointer min-h-[118px]">
        <div className="w-24 sm:w-28 self-stretch bg-[#F4EFEA] overflow-hidden shrink-0 flex items-center justify-center relative">
          {isPdf ? (
            <FileText size={20} className="text-[var(--color-veronna-navy)]" />
          ) : coverUrl ? (
            isVideo ? (
              <video src={coverUrl} muted playsInline preload="metadata" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
            ) : (
              <img src={coverUrl} alt="" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" />
            )
          ) : isVideo ? (
            <Video size={20} className="text-[var(--color-veronna-navy)]/35" />
          ) : (
            <ImageIcon size={20} className="text-[var(--color-veronna-navy)]/35" />
          )}
          {slideCount > 1 && (
            <span className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded-md bg-[#0D1D30]/75 backdrop-blur-xs text-white text-[8.5px] font-bold tabular-nums">
              {slideCount}x
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0 p-4 sm:p-5 flex flex-col justify-center gap-2">
          {isAdjust && latestFeedback && (
            <div className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] text-[11px] text-[var(--color-veronna-bordo)] font-semibold flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 truncate">
                <RotateCcw size={11} className="shrink-0" />
                <span className="truncate">Ajuste: {latestFeedback.content || latestFeedback.text}</span>
              </span>
              <span className="text-[9px] uppercase tracking-wider shrink-0 opacity-75">{latestFeedback.authorName || 'Cliente'}</span>
            </div>
          )}

          {!isAdjust && approvalNote && (
            <div className="px-2.5 py-1 rounded-lg bg-[#1F513F]/[0.07] text-[11px] text-[#1F513F] font-medium flex items-center gap-1.5">
              <Check size={11} className="shrink-0" />
              <span className="truncate">“{approvalNote}”</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <span className={`text-[10px] font-bold uppercase tracking-[0.15em] ${isAdjust ? 'text-[var(--color-veronna-bordo)]' : status === 'approved' || status === 'published' ? 'text-[#1F513F]' : status === 'awaiting_approval' ? 'text-[var(--color-veronna-navy)]' : 'text-[var(--color-veronna-grafite)]/55'}`}>
              {statusInfo.label}
            </span>
            {piece.deadline && (
              <span className="text-[11px] text-[var(--color-veronna-grafite)]/55 tabular-nums inline-flex items-center gap-1">
                <Calendar size={11} className="text-[var(--color-veronna-navy)]" />
                {new Date(piece.deadline).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '')}
              </span>
            )}
          </div>

          <h4 className="font-elegant text-xl text-[var(--color-veronna-grafite)] leading-snug truncate group-hover:text-[var(--color-veronna-navy)] transition-colors">
            {piece.title}
          </h4>

          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {piece.ig_format && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/10 text-[9.5px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)]">{piece.ig_format}</span>
            )}
            {pillar && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#FAF7F2] text-[9.5px] font-semibold text-[var(--color-veronna-grafite)]/75 inline-flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: pillar.color }} />
                {pillar.label}
              </span>
            )}
            {tesseraInfo && (
              <button
                type="button"
                onClick={e => { e.stopPropagation(); onOpenTesseraDrawer(tesseraInfo.id); }}
                className="px-2 py-0.5 rounded-full bg-[var(--color-veronna-pale)]/70 hover:bg-[var(--color-veronna-pale)] text-[9.5px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)] inline-flex items-center gap-1 transition-colors cursor-pointer"
                title="Abrir ficha operacional completa no Tessera"
              >
                {tesseraInfo.owner_name ? (
                  <AssigneeBadge
                    name={tesseraInfo.owner_name}
                    avatarUrl={tesseraInfo.owner_avatar}
                    size="xs"
                    firstNameOnly
                  />
                ) : (
                  <>
                    <FolderKanban size={10} />
                    <span>Tessera</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            onClick={e => e.stopPropagation()}
            className="px-5 pb-5 pt-4 bg-[#FAF7F2]/75 border-t border-[var(--color-veronna-navy)]/10 space-y-4 text-xs"
          >
            {caption && (
              <div className="p-3.5 rounded-xl bg-white border border-[var(--color-veronna-navy)]/8 space-y-1">
                <span className="block text-[9.5px] font-bold uppercase tracking-[0.16em] text-[var(--color-veronna-grafite)]/50">Legenda Sincronizada com o Cockpit</span>
                <p className="text-[var(--color-veronna-grafite)]/85 whitespace-pre-wrap leading-relaxed line-clamp-5">{caption}</p>
              </div>
            )}

            {feedbackMessages.length > 0 && (
              <div className="space-y-2">
                <span className="block text-[9.5px] font-bold uppercase tracking-[0.16em] text-[var(--color-veronna-grafite)]/50">Diálogo & Revisões ({feedbackMessages.length})</span>
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1 custom-scrollbar">
                  {feedbackMessages.map((msg, idx) => {
                    const author = msg.authorName || msg.by || 'Cliente';
                    const isClient = msg.role === 'client' || msg.role === 'cliente';
                    return (
                      <div key={msg.id || idx} className="p-3 rounded-xl bg-white border border-[var(--color-veronna-navy)]/10 space-y-1">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className={`font-bold uppercase tracking-wider ${isClient ? 'text-[var(--color-veronna-bordo)]' : 'text-[var(--color-veronna-navy)]'}`}>{author}</span>
                          {(msg.createdAt || msg.date) && (
                            <span className="text-[var(--color-veronna-grafite)]/45 tabular-nums">
                              {new Date(msg.createdAt || msg.date).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                            </span>
                          )}
                        </div>
                        <p className="text-[var(--color-veronna-grafite)]/85 whitespace-pre-wrap leading-relaxed">{msg.content || msg.text}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {isAdjust && (
              <div className="p-3.5 rounded-xl bg-white border border-[var(--color-veronna-bordo)]/25 space-y-2.5">
                <input type="text" value={adjustReply} onChange={e => setAdjustReply(e.target.value)} placeholder="Nota da alteração realizada para o cliente..." className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 text-xs outline-none" />
                <button type="button" disabled={isBusy} onClick={async () => { await onResolveAdjustment(piece.id, adjustReply); setAdjustReply(''); }} className="px-4 py-2 rounded-full bg-[var(--color-veronna-navy)] text-white text-[10.5px] font-bold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50">
                  <Check size={12} />
                  <span>Concluir Ajuste & Reenviar ao Cockpit</span>
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <label className="px-3.5 py-2 rounded-full bg-white hover:bg-[var(--color-veronna-pedra)]/60 border border-[var(--color-veronna-navy)]/15 text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)] inline-flex items-center gap-1.5 cursor-pointer transition-colors">
                {isUploading ? <Loader2 size={12} className="animate-spin" /> : <UploadCloud size={12} />}
                <span>{rawMediaUrl ? 'Substituir Mídia' : 'Anexar & Enviar'}</span>
                <input type="file" accept="image/*,video/*,application/pdf" className="hidden" disabled={isUploading} onChange={e => { const f = e.target.files?.[0]; if (f) onUploadAsset(piece.id, f); }} />
              </label>

              {status === 'in_production' && rawMediaUrl && (
                <button type="button" disabled={isBusy} onClick={() => onSendForApproval(piece.id)} className="px-4 py-2 rounded-full bg-[var(--color-veronna-navy)] text-white text-[10.5px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50">
                  <Send size={11} /> <span>Liberar no Cockpit</span>
                </button>
              )}

              {(status === 'approved' || status === 'scheduled') && (
                <button type="button" disabled={isBusy} onClick={() => onMarkPublished(piece.id)} className="px-4 py-2 rounded-full bg-[#1F513F] text-white text-[10.5px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50">
                  <Check size={12} /> <span>Confirmar Publicação</span>
                </button>
              )}

              {tesseraInfo && (
                <button type="button" onClick={() => onOpenTesseraDrawer(tesseraInfo.id)} className="px-3.5 py-2 rounded-full bg-white border border-[var(--color-veronna-navy)]/15 text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)] inline-flex items-center gap-1.5 cursor-pointer ml-auto">
                  <FolderKanban size={12} /> <span>Abrir Ficha Tessera</span>
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}
