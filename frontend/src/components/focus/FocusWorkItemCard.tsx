// src/components/focus/FocusWorkItemCard.tsx
'use client';

import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  FileText,
  Flame,
  Lock,
  Paperclip,
  Play,
  Send,
  Square,
  Unlock,
} from 'lucide-react';
import { ClientAvatar } from '@/components/clientes/ClientAvatar';
import { PriorityBadge } from '@/components/tessera/PriorityBadge';
import { resolveClientCardVisual } from '@/lib/tessera/clientVisualMeta';
import { resolveWorkItemCover } from '@/lib/tessera/coverMedia';
import { WORK_ITEM_TYPE_LABELS } from '@/lib/tessera/types';
import { formatHm, formatTimer, type FocusKanbanCardEntry } from './focusTypes';

interface FocusWorkItemCardProps {
  entry: FocusKanbanCardEntry;
  isActiveSession: boolean;
  liveSeconds?: number;
  isViewingSelf: boolean;
  isManager: boolean;
  onOpenDetail: (itemId: string) => void;
  onStartSession: (itemId: string) => void;
  onStopSession: () => void;
  onSendToReview: (entry: FocusKanbanCardEntry) => void;
  onApproveToClient?: (entry: FocusKanbanCardEntry) => void;
  onCompleteItem?: (entry: FocusKanbanCardEntry) => void;
  onForceToday: (id: string, title: string) => void;
  onClearForce: (id: string) => void;
  draggable?: boolean;
  onDragStart?: (e: React.DragEvent, itemId: string) => void;
  onQuickActions?: (entry: FocusKanbanCardEntry) => void;
}

function formatDueShort(iso?: string | null): string | null {
  if (!iso) return null;
  const parts = String(iso).slice(0, 10).split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}` : null;
}

export const FocusWorkItemCard: React.FC<FocusWorkItemCardProps> = ({
  entry,
  isActiveSession,
  liveSeconds = 0,
  isViewingSelf,
  isManager,
  onOpenDetail,
  onStartSession,
  onStopSession,
  onSendToReview,
  onApproveToClient,
  onCompleteItem,
  onForceToday,
  onClearForce,
  draggable = true,
  onDragStart,
  onQuickActions,
}) => {
  const { item } = entry;
  const [imgFailed, setImgFailed] = useState(false);
  const cover = resolveWorkItemCover(item);
  const dueStr = formatDueShort(item.internal_due_at || item.due_at);
  const isBlocked = Boolean(item.blocked_at);
  const isPlannable = item.status_id === 'inbox' || item.status_id === 'ready' || item.status_id === 'in_progress';
  const isClientStage = item.status_id === 'client_approval' || item.status_id === 'scheduled';
  const typeLabel = WORK_ITEM_TYPE_LABELS[item.type] || item.type;
  const clientLabel = item.subclient_name || item.project_title || item.client_name || 'Studio Veronna';
  const visual = resolveClientCardVisual(item.client_tags, item.project_service_type);
  const productColor = visual.product?.color || '#142C48';
  const projectMarkerLabel = visual.product?.label || item.project_service_type?.trim() || null;

  return (
    <article
      draggable={draggable && !isBlocked}
      onDragStart={e => onDragStart?.(e, item.id)}
      onClick={() => onOpenDetail(item.id)}
      className={`group rounded-2xl border overflow-hidden cursor-pointer transition-all duration-300 ${
        isActiveSession
          ? 'focus-active-card text-[#FAF7F2]'
          : isBlocked
          ? 'bg-[var(--color-veronna-bordo)]/[0.06] border-[var(--color-veronna-bordo)]/30'
          : 'bg-white/80 dark:bg-white/[0.045] [.theme-veronna_&]:bg-white/[0.055] border-[var(--color-atelier-grafite)]/10 hover:border-[var(--color-atelier-terracota)]/35 hover:shadow-[0_12px_28px_-10px_rgba(13,29,48,0.16)]'
      }`}
    >
      {cover && !cover.isPdf && !imgFailed && (
        <div className={`relative z-10 w-full h-32 bg-black/5 overflow-hidden border-b ${isActiveSession ? 'border-white/15' : 'border-[var(--color-atelier-grafite)]/10'}`}>
          <img src={cover.url} alt={item.title} onError={() => setImgFailed(true)} className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
          <div className="absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/45 backdrop-blur-md text-[10px] font-medium text-white border border-white/15">
              <Paperclip className="w-2.5 h-2.5" /> {cover.count} anexo{cover.count > 1 ? 's' : ''}
            </span>
          </div>
        </div>
      )}

      <div className="relative z-10 p-3.5">
        {isActiveSession && (
          <div className="mb-2 flex items-center justify-between gap-2 px-2.5 py-1 rounded-full bg-black/30 backdrop-blur-md border border-white/15">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-300">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Em execução
            </span>
            <span className="text-[11px] font-bold tabular-nums text-white">{formatTimer(liveSeconds)}</span>
          </div>
        )}

        {/* Cabeçalho com Foto Circular + Aro de Situação + Cliente em Awesome + Marcador Sutil do Projeto + Prioridade */}
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div
              title={visual.situation ? `Situação: ${visual.situation.label}` : clientLabel}
              className={`relative flex items-center justify-center rounded-full p-[2px] shrink-0 transition-shadow ${
                visual.situation?.pulse ? 'shadow-[0_0_0_2px_rgba(185,28,28,0.22)]' : ''
              }`}
              style={{
                border: visual.situation
                  ? `2px solid ${visual.situation.ringColor}`
                  : isActiveSession
                  ? '1.5px solid rgba(255,255,255,0.28)'
                  : '1.5px solid rgba(20,44,72,0.14)',
              }}
            >
              <ClientAvatar
                name={clientLabel}
                avatarUrl={item.client_avatar}
                size="compact"
                shape="circle"
              />
              {visual.situation?.pulse && (
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#B91C1C] ring-2 ring-white dark:ring-[#0D1D30]" />
              )}
            </div>

            <div className="min-w-0 flex-1 flex flex-col justify-center">
              <span
                title={clientLabel}
                className={`font-awesome text-[12px] leading-tight tracking-[0.04em] truncate ${
                  isActiveSession ? 'text-[#FAF7F2]' : 'text-[var(--color-atelier-grafite)]'
                }`}
              >
                {clientLabel}
              </span>

              {projectMarkerLabel && (
                <span
                  title={`Projeto: ${projectMarkerLabel}`}
                  className={`mt-0.5 inline-flex items-center gap-1.5 text-[10px] leading-none font-medium truncate ${
                    isActiveSession ? 'text-white/70' : 'text-[var(--color-atelier-grafite)]/60'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      isActiveSession ? 'ring-1 ring-white/35' : ''
                    }`}
                    style={{ backgroundColor: productColor }}
                  />
                  <span className="truncate">{projectMarkerLabel}</span>
                </span>
              )}
            </div>
          </div>

          <PriorityBadge priority={item.priority} size="sm" />
        </div>

        <h4
          className={`font-roboto font-semibold text-[13px] leading-snug transition-colors line-clamp-2 ${
            isActiveSession ? 'text-white' : 'text-[var(--color-atelier-grafite)] group-hover:text-[var(--color-atelier-terracota)]'
          }`}
        >
          {item.title}
        </h4>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span
            className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
              isActiveSession ? 'bg-white/15 text-white/90 border border-white/15' : 'bg-[var(--color-atelier-grafite)]/[0.06] text-[var(--color-atelier-grafite)]/75'
            }`}
          >
            {typeLabel}
          </span>
          {!isActiveSession && item.status_id === 'in_progress' && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300">Em andamento</span>
          )}
          {entry.forced && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--color-veronna-bordo)] text-[#FAF7F2]">
              <Flame className="w-2.5 h-2.5" /> Forçado
            </span>
          )}
          {entry.isToday && !entry.forced && !isActiveSession && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2]">HOJE</span>
          )}
          {isBlocked && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--color-veronna-bordo)]/15 text-[var(--color-veronna-bordo)]">
              <Lock className="w-2.5 h-2.5" /> Bloqueado
            </span>
          )}
          {isClientStage && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--color-veronna-bordo)]/12 text-[var(--color-veronna-bordo)]">
              {item.status_id === 'scheduled' ? 'Agendado' : 'Aguardando Cliente'}
            </span>
          )}
          {item.status_id === 'done' && (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="w-2.5 h-2.5" /> Entregue
            </span>
          )}
          {cover?.isPdf && (
            <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${isActiveSession ? 'bg-white/15 text-white' : 'bg-sky-500/15 text-sky-700 dark:text-sky-300'}`}>
              <FileText className="w-2.5 h-2.5" /> PDF
            </span>
          )}
        </div>

        <div className={`mt-3 pt-2.5 border-t flex items-center justify-between gap-2 ${isActiveSession ? 'border-white/15' : 'border-[var(--color-atelier-grafite)]/10'}`}>
          <div className={`flex items-center gap-2 text-[11px] tabular-nums ${isActiveSession ? 'text-white/80' : 'text-[var(--color-atelier-grafite)]/60'}`}>
            <span className="inline-flex items-center gap-1" title="Realizado / Estimado">
              <Clock className="w-3 h-3" />
              {formatHm(item.actual_minutes)}/{formatHm(item.estimate_minutes)}
            </span>
            {dueStr && <span>{dueStr}</span>}
          </div>

          <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
            {isPlannable && !isBlocked && isViewingSelf && (
              isActiveSession ? (
                <button type="button" onClick={onStopSession} className="inline-flex items-center gap-1 px-3 py-1.5 lg:px-2.5 lg:py-1 rounded-full bg-[#FAF7F2] text-[#0D1D30] text-[11px] lg:text-[10px] font-bold hover:opacity-90">
                  <Square className="w-2.5 h-2.5 fill-current" /> Pausar
                </button>
              ) : (
                <button type="button" onClick={() => onStartSession(item.id)} className="inline-flex items-center gap-1 px-3 py-1.5 lg:px-2.5 lg:py-1 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-[11px] lg:text-[10px] font-semibold hover:opacity-90">
                  <Play className="w-2.5 h-2.5 fill-current" /> Focar
                </button>
              )
            )}
            {(isActiveSession || item.status_id === 'in_progress') && !isBlocked && (
              <button
                type="button"
                onClick={() => onSendToReview(entry)}
                className={`inline-flex items-center gap-1 px-3 py-1.5 lg:px-2.5 lg:py-1 rounded-full border text-[11px] lg:text-[10px] font-semibold transition ${
                  isActiveSession ? 'border-white/25 bg-white/15 text-white hover:bg-white/25' : 'border-[var(--color-atelier-grafite)]/15 bg-white/60 dark:bg-white/10 text-[var(--color-atelier-grafite)] hover:border-[var(--color-atelier-terracota)]/40'
                }`}
              >
                <Send className="w-2.5 h-2.5" /> Revisão
              </button>
            )}
            {onQuickActions && !['done', 'canceled'].includes(item.status_id) && (
              <button
                type="button"
                onClick={() => onQuickActions(entry)}
                title={isBlocked ? 'Desbloquear / Ações' : 'Bloquear / Ações'}
                className={`lg:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-semibold border transition ${
                  isBlocked
                    ? 'border-[var(--tess-danger)]/40 bg-[var(--tess-danger)]/12 text-[var(--tess-danger)]'
                    : isActiveSession
                      ? 'border-white/25 bg-white/10 text-white'
                      : 'border-[var(--color-atelier-grafite)]/15 text-[var(--color-atelier-grafite)]/75'
                }`}
              >
                {isBlocked ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                <span>{isBlocked ? 'Destravar' : 'Ações'}</span>
              </button>
            )}
            {item.status_id === 'internal_review' && isManager && onApproveToClient && (
              <button type="button" onClick={() => onApproveToClient(entry)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-semibold hover:opacity-90">
                <Check className="w-2.5 h-2.5" /> Aprovar → Cliente
              </button>
            )}
            {isClientStage && isManager && onCompleteItem && (
              <button type="button" onClick={() => onCompleteItem(entry)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-[10px] font-semibold hover:opacity-90">
                <CheckCircle2 className="w-2.5 h-2.5" /> Concluir
              </button>
            )}
            {isManager && isPlannable && !isBlocked && (
              entry.forced ? (
                <button type="button" onClick={() => onClearForce(item.id)} title="Remover destaque de hoje" className={`p-1.5 rounded-full ${isActiveSession ? 'text-white/85 hover:bg-white/15' : 'text-[var(--color-veronna-bordo)] hover:bg-[var(--color-veronna-bordo)]/10'}`}>
                  <Unlock className="w-3 h-3" />
                </button>
              ) : (
                <button type="button" onClick={() => onForceToday(item.id, item.title)} title="Forçar para Hoje" className={`p-1.5 rounded-full ${isActiveSession ? 'text-white/75 hover:text-white hover:bg-white/15' : 'text-[var(--color-atelier-grafite)]/45 hover:text-[var(--color-veronna-bordo)] hover:bg-[var(--color-veronna-bordo)]/10'}`}>
                  <Flame className="w-3 h-3" />
                </button>
              )
            )}
          </div>
        </div>
      </div>
    </article>
  );
};
