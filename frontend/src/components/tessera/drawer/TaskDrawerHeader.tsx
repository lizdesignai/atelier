// src/components/tessera/drawer/TaskDrawerHeader.tsx
'use client';

import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  DollarSign,
  Lock,
  Play,
  RotateCcw,
  Square,
  Unlock,
} from 'lucide-react';
import { CANONICAL_STATUSES } from '@/lib/tessera/stateMachine';
import { BLOCK_REASON_CHIPS } from '@/lib/mobile/mobileBehavior';
import type { WorkItemStatus } from '@/lib/tessera/types';
import {
  formatDuration,
  REASON_LABELS,
  type DrawerDetailResponse,
} from './drawerTypes';

interface TaskDrawerHeaderProps {
  data: DrawerDetailResponse;
  liveElapsed: number;
  showBlockInput: boolean;
  setShowBlockInput: React.Dispatch<React.SetStateAction<boolean>>;
  blockReason: string;
  setBlockReason: (v: string) => void;
  showRejectForm: boolean;
  setShowRejectForm: React.Dispatch<React.SetStateAction<boolean>>;
  rejectCategory: string;
  setRejectCategory: (v: string) => void;
  rejectComment: string;
  setRejectComment: (v: string) => void;
  allowedNextStatuses: WorkItemStatus[];
  onSessionToggle: (action: 'start' | 'stop') => void;
  onToggleBlock: (blocked: boolean) => void;
  onReviewDecision: (decision: 'approved' | 'request_changes') => void;
  onTransition: (toStatus: WorkItemStatus) => void;
}

export function TaskDrawerHeader({
  data,
  liveElapsed,
  showBlockInput,
  setShowBlockInput,
  blockReason,
  setBlockReason,
  showRejectForm,
  setShowRejectForm,
  rejectCategory,
  setRejectCategory,
  rejectComment,
  setRejectComment,
  allowedNextStatuses,
  onSessionToggle,
  onToggleBlock,
  onReviewDecision,
  onTransition,
}: TaskDrawerHeaderProps) {
  return (
    <>
      {/* Barra de Sessão / Cronômetro Autoritativo & Ações Rápidas */}
      <div className="px-4 md:px-6 py-3 tess-surface border-b border-[var(--color-atelier-grafite)]/12 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-[var(--color-atelier-grafite)]/85">
            <Clock className="w-4 h-4 text-[var(--tess-accent-text)]" />
            <span>
              Executado:{' '}
              <strong>
                {Math.floor(data.sessions.total_minutes / 60)}h {data.sessions.total_minutes % 60}m
              </strong>{' '}
              ({data.sessions.total_minutes}m) / Est.{' '}
              <strong>{data.item.estimate_minutes}m</strong>
            </span>
          </div>
          {typeof data.sessions.total_cost === 'number' && data.sessions.total_cost > 0 && (
            <div
              className="flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 border border-emerald-500/20"
              title="Custo Real Acumulado da Demanda"
            >
              <DollarSign className="w-3.5 h-3.5" />
              <span>
                R$ {data.sessions.total_cost.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
          )}
          {data.sessions.open && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[var(--tess-accent)]/15 border border-[var(--tess-accent)]/40 text-[var(--tess-accent-text)] text-xs font-roboto tabular-nums">
              <span className="w-2 h-2 rounded-full bg-[var(--tess-accent)] animate-ping" />
              {formatDuration(liveElapsed)}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {data.sessions.open ? (
            <button
              onClick={() => onSessionToggle('stop')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-700 hover:bg-rose-600 text-white font-semibold text-xs transition"
            >
              <Square className="w-3.5 h-3.5" />
              <span>Parar Cronômetro</span>
            </button>
          ) : (
            ['ready', 'in_progress'].includes(data.item.status_id) &&
            !data.item.blocked_at && (
              <button
                onClick={() => onSessionToggle('start')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--tess-accent)] hover:bg-[var(--tess-accent-hover)] text-[var(--tess-on-accent)] font-semibold text-xs transition"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Iniciar Foco</span>
              </button>
            )
          )}

          {data.permissions.canEdit && !['done', 'canceled'].includes(data.item.status_id) && (
            <button
              onClick={() =>
                data.item.blocked_at ? onToggleBlock(false) : setShowBlockInput(prev => !prev)
              }
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border transition ${
                data.item.blocked_at
                  ? 'bg-[var(--tess-success)]/10 border-[var(--tess-success)]/30 text-[var(--tess-success)] hover:bg-[var(--tess-success)]/20'
                  : 'tess-surface border-[var(--color-atelier-grafite)]/12 text-[var(--color-atelier-grafite)]/85 hover:bg-[var(--color-atelier-grafite)]/[0.10]'
              }`}
            >
              {data.item.blocked_at ? (
                <>
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Desbloquear</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  <span>Bloquear</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Banner de Bloqueio Ativo ou Formulário de Bloqueio */}
      {data.item.blocked_at && (
        <div className="px-6 py-3 bg-[var(--tess-danger)]/10 border-b border-[var(--tess-danger)]/30 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-[var(--tess-danger)] shrink-0 mt-0.5" />
          <div className="text-xs text-[var(--tess-danger)]">
            <strong>Item Bloqueado:</strong> {data.item.blocked_reason || 'Sem motivo detalhado.'}
          </div>
        </div>
      )}

      {showBlockInput && !data.item.blocked_at && (
        <div className="px-4 md:px-6 py-3 tess-surface border-b border-[var(--color-atelier-grafite)]/12 space-y-2.5">
          <label className="block text-xs font-medium text-[var(--color-atelier-grafite)]/85">
            Qual o motivo do bloqueio? (escolha um atalho ou descreva)
          </label>
          <div className="flex flex-wrap gap-1.5">
            {BLOCK_REASON_CHIPS.map(chip => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setBlockReason(chip.reason)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition cursor-pointer ${
                  blockReason === chip.reason
                    ? 'bg-[var(--tess-danger)] text-white border-[var(--tess-danger)]'
                    : 'bg-[var(--color-atelier-creme)] border-[var(--color-atelier-grafite)]/15 text-[var(--color-atelier-grafite)]/80 hover:border-[var(--tess-danger)]/40'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={blockReason}
              onChange={e => setBlockReason(e.target.value)}
              placeholder="Ex: Aguardando envio de logo vetorizada pelo cliente"
              className="flex-1 px-3 py-1.5 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--color-atelier-grafite)]/12 text-xs text-[var(--color-atelier-grafite)]"
            />
            <button
              onClick={() => onToggleBlock(true)}
              className="px-3 py-1.5 rounded-xl bg-rose-700 hover:bg-rose-600 text-white font-semibold text-xs shrink-0"
            >
              Confirmar
            </button>
          </div>
        </div>
      )}

      {/* Painel de Decisão de Revisão QA */}
      {data.permissions.canReview && (
        <div className="px-6 py-3.5 bg-[var(--tess-review)]/10 border-b border-[var(--tess-review)]/30 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-xs font-semibold text-[var(--tess-review)]">
                Decisão de Qualidade (QA Interno)
              </span>
              <p className="text-[11px] text-[var(--tess-review)]">
                Destino ao aprovar:{' '}
                <strong>{data.item.client_visible ? 'Aprovação do Cliente' : 'Concluído'}</strong>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => onReviewDecision('approved')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-semibold text-xs transition"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Aprovar QA</span>
              </button>
              <button
                onClick={() => setShowRejectForm(prev => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--tess-accent)]/20 border border-[var(--tess-accent)]/50 text-[var(--tess-accent-text)] hover:bg-[var(--tess-accent)]/30 font-medium text-xs transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Pedir Ajustes</span>
              </button>
            </div>
          </div>

          {showRejectForm && (
            <div className="p-3 rounded-xl bg-[var(--color-atelier-creme)]/90 border border-[var(--tess-review)]/30 space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-[var(--color-atelier-grafite)]/70 mb-1">
                    Categoria do Ajuste
                  </label>
                  <select
                    value={rejectCategory}
                    onChange={e => setRejectCategory(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg tess-surface border border-[var(--color-atelier-grafite)]/12 text-xs text-[var(--color-atelier-grafite)]"
                  >
                    {Object.entries(REASON_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-[var(--color-atelier-grafite)]/70 mb-1">
                  Orientação clara para o responsável
                </label>
                <textarea
                  rows={2}
                  value={rejectComment}
                  onChange={e => setRejectComment(e.target.value)}
                  placeholder="Descreva o que precisa ser corrigido antes de liberar..."
                  className="w-full px-3 py-2 rounded-lg tess-surface border border-[var(--color-atelier-grafite)]/12 text-xs text-[var(--color-atelier-grafite)]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRejectForm(false)}
                  className="px-3 py-1 rounded-lg text-xs text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => onReviewDecision('request_changes')}
                  className="px-3.5 py-1.5 rounded-lg bg-[var(--tess-accent)] hover:bg-[var(--tess-accent-hover)] text-[var(--tess-on-accent)] font-semibold text-xs"
                >
                  Enviar para Ajuste
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Transições de Status Disponíveis */}
      {data.permissions.canTransition && allowedNextStatuses.length > 0 && (
        <div className="px-6 py-2.5 bg-[var(--color-atelier-creme)] border-b border-[var(--color-atelier-grafite)]/12 flex items-center gap-2 flex-wrap">
          <span className="text-[11px] text-[var(--color-atelier-grafite)]/55 mr-1">Mover para:</span>
          {allowedNextStatuses.map(st => (
            <button
              key={st}
              onClick={() => onTransition(st)}
              className="px-2.5 py-1 rounded-lg tess-surface hover:bg-[var(--color-atelier-grafite)]/[0.10] border border-[var(--color-atelier-grafite)]/12 text-xs text-[var(--color-atelier-grafite)] transition"
            >
              {CANONICAL_STATUSES[st]?.label || st}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
