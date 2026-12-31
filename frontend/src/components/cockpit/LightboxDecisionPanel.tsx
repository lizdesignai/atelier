'use client';

import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  ExternalLink,
  Loader2,
  MessageSquare,
  RotateCcw,
  Send,
} from 'lucide-react';
import {
  getRevisionOptionsForCategory,
  type CockpitCurationItem,
} from './cockpitTypes';

interface LightboxDecisionPanelProps {
  item: CockpitCurationItem;
  areFoundationalApproved: boolean;
  isBusy: boolean;
  onApprove: (itemId: string, optionalComment?: string) => void;
  onRequestAdjust: (itemId: string, comment: string, adjustType: string) => void;
  onComment: (itemId: string, comment: string) => void;
}

export function LightboxDecisionPanel({
  item,
  areFoundationalApproved,
  isBusy,
  onApprove,
  onRequestAdjust,
  onComment,
}: LightboxDecisionPanelProps) {
  const [mode, setMode] = useState<'idle' | 'adjust' | 'comment'>('idle');
  const [adjustType, setAdjustType] = useState('visual');
  const [textDraft, setTextDraft] = useState('');
  const [approvalNote, setApprovalNote] = useState('');

  useEffect(() => {
    setMode('idle');
    setTextDraft('');
    setApprovalNote('');
    const opts = getRevisionOptionsForCategory(item.meta.category);
    setAdjustType(opts[0]?.id || 'visual');
  }, [item.id, item.meta.category]);

  const revisionOptions = getRevisionOptionsForCategory(item.meta.category);
  const dateFormatted = item.clientDate.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const submitDraft = () => {
    if (!textDraft.trim()) return;
    if (mode === 'adjust') onRequestAdjust(item.id, textDraft.trim(), adjustType);
    if (mode === 'comment') onComment(item.id, textDraft.trim());
    setTextDraft('');
    setMode('idle');
  };

  return (
    <div className="lg:col-span-5 bg-white border-l border-[var(--color-veronna-navy)]/10 flex flex-col min-h-0">
      <div className="flex-1 overflow-y-auto p-6 sm:p-7 space-y-6 custom-scrollbar">
        <div className="space-y-2 pb-5 border-b border-[var(--color-veronna-navy)]/10">
          <div className="flex items-center justify-between text-[10.5px] font-bold uppercase tracking-[0.16em]">
            <span className="inline-flex items-center gap-1.5 text-[var(--color-veronna-grafite)]/60">
              <Calendar size={12} className="text-[var(--color-veronna-navy)]" />
              <span>{item.meta.dateLabel}: {dateFormatted}</span>
            </span>
            <span
              className={
                item.bucket === 'approved'
                  ? 'text-[#1F513F]'
                  : item.bucket === 'pending'
                    ? 'text-[var(--color-veronna-bordo)]'
                    : 'text-[var(--color-veronna-grafite)]/55'
              }
            >
              {item.statusLabel}
            </span>
          </div>
          <h2 className="font-elegant text-3xl text-[var(--color-veronna-grafite)] leading-tight">
            {item.title}
          </h2>
        </div>

        {(item.caption || item.description) && (
          <div className="space-y-2">
            <span className="block text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--color-veronna-grafite)]/50">
              {item.caption ? 'Legenda & Copy Proposta' : 'Escopo da Entrega'}
            </span>
            <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/8 text-[13px] text-[var(--color-veronna-grafite)]/85 whitespace-pre-wrap leading-relaxed">
              {item.caption || item.description}
            </div>
          </div>
        )}

        {item.externalLinks.length > 0 && (
          <div className="space-y-2">
            <span className="block text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--color-veronna-grafite)]/50">
              Referências & Materiais Externos
            </span>
            <div className="flex flex-col gap-2">
              {item.externalLinks.map((lk, idx) => (
                <a
                  key={idx}
                  href={lk.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3 rounded-xl bg-[#FAF7F2] hover:bg-[var(--color-veronna-pedra)] border border-[var(--color-veronna-navy)]/10 flex items-center justify-between gap-2 text-xs font-semibold text-[var(--color-veronna-navy)] transition-colors"
                >
                  <span className="truncate">{lk.title}</span>
                  <ExternalLink size={13} className="shrink-0" />
                </a>
              ))}
            </div>
          </div>
        )}

        {item.thread.length > 0 && (
          <div className="space-y-2.5 pt-2 border-t border-[var(--color-veronna-navy)]/10">
            <span className="block text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--color-veronna-grafite)]/50">
              Diálogo com a Equipe ({item.thread.length})
            </span>
            <div className="space-y-2">
              {item.thread.map(msg => {
                const isClient = msg.role === 'client' || msg.role === 'cliente';
                return (
                  <div
                    key={msg.id}
                    className={`p-3 rounded-xl text-xs space-y-1 border ${
                      isClient
                        ? 'bg-[#FAF7F2] border-[var(--color-veronna-navy)]/15 ml-3'
                        : 'bg-white border-[var(--color-veronna-navy)]/10 mr-3'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-bold uppercase tracking-wider text-[var(--color-veronna-navy)]">
                        {isClient ? 'Você' : msg.authorName || 'Studio Veronna'}
                      </span>
                      {msg.createdAt && (
                        <span className="text-[var(--color-veronna-grafite)]/45 tabular-nums">
                          {new Date(msg.createdAt).toLocaleDateString('pt-BR', {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                    </div>
                    {msg.adjustType && (
                      <span className="inline-block text-[9.5px] font-bold uppercase tracking-wider text-[var(--color-veronna-bordo)]">
                        Ajuste · {msg.adjustType}
                      </span>
                    )}
                    <p className="text-[var(--color-veronna-grafite)]/85 whitespace-pre-wrap leading-relaxed">
                      {msg.content}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Rodapé Fixo de Decisão */}
      <div className="p-5 sm:p-6 bg-[#FAF7F2] border-t border-[var(--color-veronna-navy)]/10 space-y-3 shrink-0">
        {!areFoundationalApproved && !item.meta.isFoundational && item.bucket === 'pending' && (
          <p className="text-[11px] text-[var(--color-veronna-bordo)] font-medium">
            Recomendação: valide as diretrizes fundacionais do ciclo antes das publicações.
          </p>
        )}

        {mode !== 'idle' ? (
          <div className="space-y-2.5">
            {mode === 'adjust' && (
              <div className="flex flex-wrap gap-1.5">
                {revisionOptions.map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAdjustType(opt.id)}
                    className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                      adjustType === opt.id
                        ? 'bg-[var(--color-veronna-bordo)] text-white'
                        : 'bg-white border border-[var(--color-veronna-navy)]/15 text-[var(--color-veronna-grafite)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
            <textarea
              rows={3}
              value={textDraft}
              onChange={e => setTextDraft(e.target.value)}
              placeholder={
                mode === 'adjust'
                  ? 'Descreva com clareza o ajuste desejado...'
                  : 'Escreva sua consideração para a direção de arte...'
              }
              className="w-full p-3 rounded-xl bg-white border border-[var(--color-veronna-navy)]/20 text-xs text-[var(--color-veronna-grafite)] outline-none focus:border-[var(--color-veronna-navy)] resize-none"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setMode('idle');
                  setTextDraft('');
                }}
                className="px-4 py-2 rounded-full text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)]/65 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isBusy || !textDraft.trim()}
                onClick={submitDraft}
                className={`px-5 py-2 rounded-full text-white text-[10.5px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                  mode === 'adjust' ? 'bg-[var(--color-veronna-bordo)]' : 'bg-[var(--color-veronna-navy)]'
                }`}
              >
                {isBusy ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
                <span>{mode === 'adjust' ? 'Solicitar Ajuste' : 'Enviar'}</span>
              </button>
            </div>
          </div>
        ) : item.bucket === 'approved' ? (
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1F513F]">
              <Check size={15} /> Entrega Validada & Aprovada
            </span>
            <button type="button" onClick={() => setMode('comment')} className="px-4 py-2 rounded-full bg-white border border-[var(--color-veronna-navy)]/15 text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)] cursor-pointer">
              Comentar
            </button>
          </div>
        ) : item.isRevisionRequested ? (
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--color-veronna-bordo)]">
              <RotateCcw size={14} /> Em Revisão pela Direção
            </span>
            <button type="button" onClick={() => setMode('comment')} className="px-4 py-2 rounded-full bg-white border border-[var(--color-veronna-navy)]/15 text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)] cursor-pointer">
              Complementar
            </button>
          </div>
        ) : item.isCuratingInternally ? (
          <button type="button" onClick={() => setMode('comment')} className="w-full py-3 rounded-full bg-white border border-[var(--color-veronna-navy)]/15 text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)] inline-flex items-center justify-center gap-1.5 cursor-pointer">
            <MessageSquare size={13} /> Deixar Consideração Antecipada
          </button>
        ) : (
          <div className="space-y-2.5">
            {item.requiresClientApproval && (
              <>
                <input
                  type="text"
                  value={approvalNote}
                  onChange={e => setApprovalNote(e.target.value)}
                  maxLength={280}
                  placeholder="Deixar uma observação opcional..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[var(--color-veronna-navy)]/15 text-base sm:text-xs text-[var(--color-veronna-grafite)] placeholder:text-[var(--color-veronna-grafite)]/45 outline-none focus:border-[var(--color-veronna-navy)]/40"
                />
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    const clean = approvalNote.trim();
                    onApprove(item.id, clean || undefined);
                    setApprovalNote('');
                  }}
                  className="w-full py-3.5 rounded-full bg-[var(--color-veronna-navy)] hover:bg-[var(--color-veronna-royal)] text-white text-[11px] font-bold uppercase tracking-[0.16em] transition-all active:scale-[0.99] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isBusy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />}
                  <span>{item.meta.category === 'briefing' ? 'Confirmar Reunião Realizada' : `Aprovar ${item.meta.typeLabel}`}</span>
                </button>
              </>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              {item.requiresClientApproval && item.meta.category !== 'briefing' && (
                <button type="button" onClick={() => setMode('adjust')} className="py-2.5 rounded-full bg-white hover:bg-[#FAF7F2] border border-[var(--color-veronna-bordo)]/25 text-[var(--color-veronna-bordo)] text-[10.5px] font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer">
                  <RotateCcw size={12} /> Solicitar Ajuste
                </button>
              )}
              <button
                type="button"
                onClick={() => setMode('comment')}
                className={`py-2.5 rounded-full bg-white hover:bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 text-[var(--color-veronna-grafite)] text-[10.5px] font-bold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  !item.requiresClientApproval || item.meta.category === 'briefing' ? 'col-span-2' : ''
                }`}
              >
                <MessageSquare size={12} /> Comentar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
