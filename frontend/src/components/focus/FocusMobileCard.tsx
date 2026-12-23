// src/components/focus/FocusMobileCard.tsx
'use client';

import React, { useState } from 'react';
import { ArrowUpRight, Check, CheckCircle2, Play, Square } from 'lucide-react';
import { ClientAvatar } from '@/components/clientes/ClientAvatar';
import { resolveClientCardVisual } from '@/lib/tessera/clientVisualMeta';
import { resolveWorkItemCover } from '@/lib/tessera/coverMedia';
import { WORK_ITEM_TYPE_LABELS } from '@/lib/tessera/types';
import { formatHm, formatTimer, type FocusKanbanCardEntry } from './focusTypes';

interface FocusMobileCardProps {
  entry: FocusKanbanCardEntry;
  isActiveSession: boolean;
  liveSeconds: number;
  isViewingSelf: boolean;
  isManager: boolean;
  onOpenDetail: (itemId: string) => void;
  onStartSession: (itemId: string) => void;
  onStopSession: () => void;
  onSendToReview: (entry: FocusKanbanCardEntry) => void;
  onApproveToClient: (entry: FocusKanbanCardEntry) => void;
  onCompleteItem: (entry: FocusKanbanCardEntry) => void;
  onQuickActions: (entry: FocusKanbanCardEntry) => void;
}

function formatDueShort(iso?: string | null): string | null {
  if (!iso) return null;
  const parts = String(iso).slice(0, 10).split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}` : null;
}

function resolveStatusTag(
  entry: FocusKanbanCardEntry,
  isActiveSession: boolean,
  liveSeconds: number,
): { label: string; colorClass: string } | null {
  const { item } = entry;
  if (isActiveSession) return { label: `EM FOCO · ${formatTimer(liveSeconds)}`, colorClass: 'text-emerald-200' };
  if (item.blocked_at) return { label: 'BLOQUEADO', colorClass: 'text-[var(--tess-danger)]' };
  if (item.status_id === 'done') return { label: 'ENTREGUE', colorClass: 'text-[var(--tess-success)]' };
  if (entry.forced) return { label: 'FORÇADO', colorClass: 'text-[var(--tess-bordo)]' };
  if (entry.isToday) return { label: 'HOJE', colorClass: 'text-[var(--tess-accent-text)]' };
  if (item.status_id === 'client_approval' || item.status_id === 'scheduled') {
    return { label: item.status_id === 'scheduled' ? 'AGENDADO' : 'CLIENTE', colorClass: 'text-[var(--tess-bordo)]' };
  }
  if (item.status_id === 'in_progress') return { label: 'EM CURSO', colorClass: 'text-[var(--tess-accent-text)]' };
  return null;
}

export const FocusMobileCard: React.FC<FocusMobileCardProps> = ({
  entry,
  isActiveSession,
  liveSeconds,
  isViewingSelf,
  isManager,
  onOpenDetail,
  onStartSession,
  onStopSession,
  onSendToReview,
  onApproveToClient,
  onCompleteItem,
  onQuickActions,
}) => {
  const { item } = entry;
  const [imgFailed, setImgFailed] = useState(false);
  const cover = resolveWorkItemCover(item);
  const dueStr = formatDueShort(item.internal_due_at || item.due_at);
  const isBlocked = Boolean(item.blocked_at);
  const isPlannable = ['inbox', 'ready', 'in_progress'].includes(item.status_id);
  const isClientStage = item.status_id === 'client_approval' || item.status_id === 'scheduled';
  const clientLabel = item.subclient_name || item.project_title || item.client_name || 'Studio Veronna';
  const visual = resolveClientCardVisual(item.client_tags, item.project_service_type);
  const productColor = visual.product?.color || '#142C48';
  const typeLabel = WORK_ITEM_TYPE_LABELS[item.type] || item.type;
  const tag = resolveStatusTag(entry, isActiveSession, liveSeconds);

  return (
    <article
      onClick={() => onOpenDetail(item.id)}
      className={`rounded-2xl overflow-hidden border transition-opacity active:opacity-90 cursor-pointer ${
        isActiveSession
          ? 'focus-active-card text-[#FAF7F2] border-emerald-300/40'
          : isBlocked
            ? 'bg-[var(--panel-bg)] border-[var(--color-veronna-bordo)]/35'
            : 'bg-[var(--panel-bg)] border-[var(--color-atelier-grafite)]/14'
      }`}
    >
      {cover && !cover.isPdf && !imgFailed && (
        <div className={`relative z-10 w-full h-28 overflow-hidden border-b ${isActiveSession ? 'border-white/15' : 'border-[var(--color-atelier-grafite)]/10'}`}>
          <img
            src={cover.url}
            alt={item.title}
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        </div>
      )}

      <div className="relative z-10 p-3.5 space-y-2.5">
        {/* Linha 1: identidade do cliente + marcador editorial único */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ClientAvatar
              name={clientLabel}
              avatarUrl={item.client_avatar}
              size="compact"
              shape="circle"
            />
            <span
              className={`inline-flex items-center gap-1.5 font-awesome text-[12px] tracking-[0.06em] truncate ${
                isActiveSession ? 'text-white/90' : 'text-[var(--color-atelier-grafite)]'
              }`}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: isActiveSession ? '#B9D1E3' : productColor }}
              />
              <span className="truncate">{clientLabel}</span>
            </span>
          </div>

          {tag && (
            <span className={`shrink-0 text-[9.5px] font-semibold uppercase tracking-[0.14em] tabular-nums ${tag.colorClass}`}>
              {tag.label}
            </span>
          )}
        </div>

        {/* Linha 2: título editorial */}
        <h3
          className={`font-roboto font-semibold text-[14.5px] leading-snug line-clamp-2 ${
            isActiveSession ? 'text-white' : 'text-[var(--color-atelier-grafite)]'
          }`}
        >
          {item.title}
        </h3>

        {/* Linha 3: motivo de bloqueio enxuto */}
        {isBlocked && item.blocked_reason && (
          <p className="border-l-2 border-[var(--color-veronna-bordo)] pl-2.5 text-[11.5px] leading-snug text-[var(--color-atelier-grafite)]/78 line-clamp-1">
            {item.blocked_reason}
          </p>
        )}

        {/* Rodapé com filete superior */}
        <div
          className={`pt-2.5 border-t flex items-center justify-between gap-2 ${
            isActiveSession ? 'border-white/15' : 'border-[var(--color-atelier-grafite)]/10'
          }`}
        >
          <div
            className={`text-[11px] tabular-nums truncate ${
              isActiveSession ? 'text-white/75' : 'text-[var(--color-atelier-grafite)]/58'
            }`}
          >
            {formatHm(item.actual_minutes)}/{formatHm(item.estimate_minutes)}
            {dueStr ? ` · ${dueStr}` : ''}
            {` · ${typeLabel}`}
          </div>

          <div className="flex items-center gap-2.5 shrink-0" onClick={(e) => e.stopPropagation()}>
            {isPlannable && !isBlocked && isViewingSelf && (
              isActiveSession ? (
                <button
                  type="button"
                  onClick={onStopSession}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FAF7F2] text-[#0D1D30] text-[11px] font-bold touch-press cursor-pointer"
                >
                  <Square className="w-2.5 h-2.5 fill-current" /> Pausar
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onStartSession(item.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--color-veronna-navy)] dark:bg-[var(--tess-accent)] text-[#FAF7F2] dark:text-[var(--tess-on-accent)] text-[11px] font-semibold touch-press cursor-pointer"
                >
                  <Play className="w-2.5 h-2.5 fill-current" /> Focar
                </button>
              )
            )}

            {item.status_id === 'internal_review' && isManager && (
              <button
                type="button"
                onClick={() => onApproveToClient(entry)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--color-veronna-navy)] dark:bg-[var(--tess-accent)] text-[#FAF7F2] dark:text-[var(--tess-on-accent)] text-[11px] font-semibold touch-press cursor-pointer"
              >
                <Check className="w-3 h-3" /> Aprovar
              </button>
            )}

            {isClientStage && isManager && (
              <button
                type="button"
                onClick={() => onCompleteItem(entry)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--color-veronna-navy)] dark:bg-[var(--tess-accent)] text-[#FAF7F2] dark:text-[var(--tess-on-accent)] text-[11px] font-semibold touch-press cursor-pointer"
              >
                <CheckCircle2 className="w-3 h-3" /> Concluir
              </button>
            )}

            {(isActiveSession || item.status_id === 'in_progress') && !isBlocked ? (
              <button
                type="button"
                onClick={() => onSendToReview(entry)}
                className={`inline-flex items-center gap-0.5 text-[11px] font-medium border-b pb-0.5 cursor-pointer ${
                  isActiveSession ? 'text-white/90 border-white/35' : 'text-[var(--tess-accent-text)] border-current/40'
                }`}
              >
                Revisão
                <ArrowUpRight className="w-3 h-3" />
              </button>
            ) : !['done', 'canceled'].includes(item.status_id) ? (
              <button
                type="button"
                onClick={() => onQuickActions(entry)}
                className={`inline-flex items-center gap-0.5 text-[11px] font-medium border-b pb-0.5 cursor-pointer ${
                  isBlocked ? 'text-[var(--tess-bordo)] border-current/45' : 'text-[var(--tess-accent-text)] border-current/35'
                }`}
              >
                {isBlocked ? 'Destravar' : 'Resolver'}
                <ArrowUpRight className="w-3 h-3" />
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
};
