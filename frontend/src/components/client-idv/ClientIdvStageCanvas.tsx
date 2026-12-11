'use client';

import React from 'react';
import { ArrowRight, Calendar, CheckCircle2, Clock, Lock } from 'lucide-react';
import { AssigneeBadge } from '@/components/shared/AssigneeBadge';
import {
  CLIENT_IDV_STAGES,
  formatUtcShortDate,
  getClientStageStatus,
  normalizeClientIdvPhase,
  type ClientIdvStageDef,
  type ClientIdvStageId,
  type PresentationMilestone,
} from '@/lib/idv/clientIdvStages';

export interface ClientPendingAction {
  id: string;
  stageId: ClientIdvStageId;
  badge: string;
  title: string;
  description: string;
  guidance: string;
  buttonLabel: string;
  onTrigger: () => void;
}

export interface ClientWorkItemView {
  id: string;
  title: string;
  status_id: string;
  stage_id?: string | null;
  due_at?: string | null;
  internal_due_at?: string | null;
  owner_name?: string | null;
  owner_avatar?: string | null;
  metadata?: Record<string, any> | null;
}

interface ClientIdvStageCanvasProps {
  currentStageId: ClientIdvStageId;
  selectedStage: ClientIdvStageDef;
  stageItems: ClientWorkItemView[];
  pendingActions: ClientPendingAction[];
  presentationMilestone: PresentationMilestone | null;
  onTriggerStageAction: (stage: ClientIdvStageDef) => void;
}

const CLIENT_STATUS_LABELS: Record<string, { label: string; cls: string }> = {
  done: { label: 'Concluída', cls: 'bg-[#1F513F]/10 text-[#1F513F] border-[#1F513F]/20' },
  in_progress: { label: 'Em Produção', cls: 'bg-[var(--color-veronna-navy)]/10 text-[var(--color-veronna-navy)] border-[var(--color-veronna-navy)]/20' },
  internal_review: { label: 'Em Revisão QA', cls: 'bg-[var(--color-veronna-navy)]/10 text-[var(--color-veronna-navy)] border-[var(--color-veronna-navy)]/20' },
  client_approval: { label: 'Aguardando Você', cls: 'bg-[var(--color-veronna-bordo)]/12 text-[var(--color-veronna-bordo)] border-[var(--color-veronna-bordo)]/25' },
  ready: { label: 'Programada', cls: 'bg-[#FAF7F2] text-[var(--color-veronna-grafite)]/70 border-[var(--color-veronna-navy)]/12' },
  inbox: { label: 'Programada', cls: 'bg-[#FAF7F2] text-[var(--color-veronna-grafite)]/70 border-[var(--color-veronna-navy)]/12' },
  scheduled: { label: 'Agendada', cls: 'bg-[#FAF7F2] text-[var(--color-veronna-grafite)]/70 border-[var(--color-veronna-navy)]/12' },
};

export function resolveItemStageId(item: ClientWorkItemView): ClientIdvStageId {
  return normalizeClientIdvPhase(item.metadata?.idv_phase || item.stage_id);
}

export function ClientIdvStageCanvas({
  currentStageId,
  selectedStage,
  stageItems,
  pendingActions,
  presentationMilestone,
  onTriggerStageAction,
}: ClientIdvStageCanvasProps) {
  const stageStatus = getClientStageStatus(selectedStage.id, currentStageId);
  const primaryPending =
    pendingActions.find(a => a.stageId === selectedStage.id) || pendingActions[0] || null;
  const stageDoneCount = stageItems.filter(i => i.status_id === 'done').length;

  return (
    <div className="lg:col-span-7 flex flex-col gap-3 min-h-0 overflow-hidden">
      {/* Cartão editorial calmo para decisão pendente do cliente */}
      {primaryPending && (
        <div className="shrink-0 bg-white rounded-2xl border border-[var(--color-veronna-navy)]/12 border-l-4 border-l-[var(--color-veronna-bordo)] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_8px_28px_rgba(20,44,72,0.04)]">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--color-veronna-bordo)]">
                {primaryPending.badge}
              </span>
              {pendingActions.length > 1 && (
                <span className="text-[10px] font-semibold text-[var(--color-veronna-grafite)]/55">
                  +{pendingActions.length - 1} pendente(s)
                </span>
              )}
            </div>
            <h2 className="font-elegant text-xl text-[var(--color-veronna-grafite)] leading-snug">
              {primaryPending.title}
            </h2>
            <p className="text-xs text-[var(--color-veronna-grafite)]/70 leading-relaxed line-clamp-2">
              {primaryPending.description} {primaryPending.guidance}
            </p>
          </div>

          <button
            type="button"
            onClick={primaryPending.onTrigger}
            className="shrink-0 px-4 py-2.5 rounded-full bg-[var(--color-veronna-navy)] hover:bg-[var(--color-veronna-bordo)] text-white text-[10.5px] font-bold uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <span>{primaryPending.buttonLabel}</span>
            <ArrowRight size={13} />
          </button>
        </div>
      )}

      {/* Monografia da etapa selecionada + entregas com scroll interno */}
      <section className="flex-1 min-h-0 flex flex-col bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 overflow-hidden">
        <div className="shrink-0 px-5 py-4 border-b border-[var(--color-veronna-navy)]/8 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]">
                  Etapa {selectedStage.num} · {selectedStage.subtitle}
                </span>
                {stageStatus === 'completed' ? (
                  <span className="px-2 py-0.5 rounded-full bg-[#1F513F]/10 text-[#1F513F] text-[9px] font-bold uppercase tracking-wider inline-flex items-center gap-1">
                    <CheckCircle2 size={10} /> Concluída
                  </span>
                ) : stageStatus === 'current' ? (
                  <span className="px-2 py-0.5 rounded-full bg-[var(--color-veronna-navy)] text-white text-[9px] font-bold uppercase tracking-wider">
                    Etapa Atual
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full bg-[#FAF7F2] text-[var(--color-veronna-grafite)]/55 text-[9px] font-bold uppercase tracking-wider inline-flex items-center gap-1">
                    <Lock size={9} /> Próxima
                  </span>
                )}
              </div>

              <h2 className="font-elegant text-2xl sm:text-3xl text-[var(--color-veronna-grafite)] leading-tight">
                {selectedStage.label}
              </h2>
            </div>

            {selectedStage.actionLabel && selectedStage.actionKind && (
              <button
                type="button"
                onClick={() => onTriggerStageAction(selectedStage)}
                className="px-4 py-2 rounded-full bg-[#FAF7F2] hover:bg-[var(--color-veronna-navy)] hover:text-white border border-[var(--color-veronna-navy)]/15 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-veronna-navy)] inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                <span>{selectedStage.actionLabel}</span>
                <ArrowRight size={12} />
              </button>
            )}
          </div>

          <p className="text-xs text-[var(--color-veronna-grafite)]/75 leading-relaxed">
            {selectedStage.description}
          </p>

          {presentationMilestone && (
            <div className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-2 min-w-0">
                <Calendar size={12} className="text-[var(--color-veronna-navy)] shrink-0" />
                <span className="font-semibold text-[var(--color-veronna-navy)]">Apresentação:</span>
                <span className="text-[var(--color-veronna-grafite)] tabular-nums">
                  {presentationMilestone.dateFormatted || 'A agendar'}
                </span>
              </div>
              {presentationMilestone.ownerName && (
                <AssigneeBadge
                  name={presentationMilestone.ownerName}
                  avatarUrl={presentationMilestone.ownerAvatar}
                  size="xs"
                  className="text-[var(--color-veronna-grafite)] font-medium"
                />
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {selectedStage.deliverables.map(tag => (
                <span
                  key={tag}
                  className="px-2.5 py-0.5 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/10 text-[10px] font-medium text-[var(--color-veronna-grafite)]/75"
                >
                  {tag}
                </span>
              ))}
            </div>
            {stageItems.length > 0 && (
              <span className="text-[11px] font-semibold text-[var(--color-veronna-grafite)]/60 tabular-nums">
                {stageDoneCount}/{stageItems.length} entregas concluídas
              </span>
            )}
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar divide-y divide-[var(--color-veronna-navy)]/8">
          {stageItems.length === 0 ? (
            <div className="p-8 text-center space-y-1.5">
              <p className="font-elegant text-xl text-[var(--color-veronna-grafite)]">
                {CLIENT_IDV_STAGES.find(s => s.id === selectedStage.id)?.editorialFocus}
              </p>
              <p className="text-xs text-[var(--color-veronna-grafite)]/60 max-w-md mx-auto">
                As entregas específicas desta etapa serão exibidas automaticamente aqui conforme a condução do estúdio.
              </p>
            </div>
          ) : (
            stageItems.map(item => {
              const statusMeta = CLIENT_STATUS_LABELS[item.status_id] || CLIENT_STATUS_LABELS.ready;
              const dueLabel = formatUtcShortDate(item.due_at || item.internal_due_at);
              return (
                <div
                  key={item.id}
                  className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[#FAF7F2]/60 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        item.status_id === 'done'
                          ? 'bg-[#1F513F]'
                          : item.status_id === 'client_approval'
                            ? 'bg-[var(--color-veronna-bordo)]'
                            : item.status_id === 'in_progress'
                              ? 'bg-[var(--color-veronna-navy)]'
                              : 'bg-[var(--color-veronna-navy)]/25'
                      }`}
                    />
                    <span className="text-xs font-semibold text-[var(--color-veronna-grafite)] truncate">
                      {item.title}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0 text-[11px]">
                    <span className={`px-2 py-0.5 rounded-full border text-[9.5px] font-bold uppercase tracking-wider ${statusMeta.cls}`}>
                      {statusMeta.label}
                    </span>
                    {item.owner_name ? (
                      <AssigneeBadge
                        name={item.owner_name}
                        avatarUrl={item.owner_avatar}
                        size="xs"
                        className="max-w-[150px] text-[var(--color-veronna-grafite)]/80"
                      />
                    ) : (
                      <span className="text-[var(--color-veronna-grafite)]/45">Estúdio</span>
                    )}
                    {dueLabel && (
                      <span className="inline-flex items-center gap-1 text-[var(--color-veronna-grafite)]/60 tabular-nums">
                        <Clock size={11} />
                        {dueLabel}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
