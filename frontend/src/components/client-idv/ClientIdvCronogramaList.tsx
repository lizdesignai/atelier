'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, ChevronDown, Clock } from 'lucide-react';
import { AssigneeBadge } from '@/components/shared/AssigneeBadge';
import {
  CLIENT_IDV_STAGES,
  formatUtcShortDate,
  getClientStageStatus,
  type ClientIdvStageId,
} from '@/lib/idv/clientIdvStages';
import { resolveItemStageId, type ClientWorkItemView } from './ClientIdvStageCanvas';

interface ClientIdvCronogramaListProps {
  workItems: ClientWorkItemView[];
  currentStageId: ClientIdvStageId;
  progress: { total: number; done: number; percent: number };
  onSelectStage: (stageId: ClientIdvStageId) => void;
  onClose: () => void;
}

const ITEM_STATUS_UI: Record<string, { label: string; dotCls: string; textCls: string }> = {
  done: { label: 'Concluída', dotCls: 'bg-[#1F513F]', textCls: 'text-[#1F513F]' },
  client_approval: {
    label: 'Aguardando você',
    dotCls: 'bg-[var(--color-veronna-bordo)]',
    textCls: 'text-[var(--color-veronna-bordo)]',
  },
  in_progress: {
    label: 'Em produção',
    dotCls: 'bg-[var(--color-veronna-navy)]',
    textCls: 'text-[var(--color-veronna-navy)]',
  },
  internal_review: {
    label: 'Em revisão',
    dotCls: 'bg-[var(--color-veronna-navy)]',
    textCls: 'text-[var(--color-veronna-navy)]',
  },
  ready: {
    label: 'Programada',
    dotCls: 'bg-[var(--color-veronna-grafite)]/30',
    textCls: 'text-[var(--color-veronna-grafite)]/55',
  },
  inbox: {
    label: 'Programada',
    dotCls: 'bg-[var(--color-veronna-grafite)]/30',
    textCls: 'text-[var(--color-veronna-grafite)]/55',
  },
  scheduled: {
    label: 'Agendada',
    dotCls: 'bg-[var(--color-veronna-grafite)]/30',
    textCls: 'text-[var(--color-veronna-grafite)]/55',
  },
};

export function ClientIdvCronogramaList({
  workItems,
  currentStageId,
  progress,
  onSelectStage,
  onClose,
}: ClientIdvCronogramaListProps) {
  const currentStage = CLIENT_IDV_STAGES.find(s => s.id === currentStageId) || CLIENT_IDV_STAGES[0];
  const groups = CLIENT_IDV_STAGES.map(stage => ({
    stage,
    items: workItems.filter(w => resolveItemStageId(w) === stage.id),
  })).filter(g => g.items.length > 0);

  const [openStages, setOpenStages] = useState<Record<string, boolean>>(() => {
    const hasCurrent = groups.some(g => g.stage.id === currentStageId);
    const initialId = hasCurrent ? currentStageId : groups[0]?.stage.id;
    return initialId ? { [initialId]: true } : {};
  });

  const toggleStage = (stageId: ClientIdvStageId) => {
    setOpenStages(prev => ({ ...prev, [stageId]: !prev[stageId] }));
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[var(--color-veronna-navy)]/12 bg-[#FAF7F2] p-4 space-y-2.5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="block text-[9.5px] font-bold uppercase tracking-[0.18em] text-[var(--color-veronna-navy)]/65">
              Andamento do Projeto
            </span>
            <p className="text-sm font-semibold text-[var(--color-veronna-grafite)] mt-0.5">
              Etapa atual: {currentStage.num} · {currentStage.label}
            </p>
          </div>
          <span className="font-elegant text-2xl leading-none text-[var(--color-veronna-navy)] tabular-nums">
            {progress.percent}%
          </span>
        </div>

        <div className="w-full h-1.5 rounded-full bg-[var(--color-veronna-navy)]/10 overflow-hidden">
          <div
            className="h-full rounded-full bg-[var(--color-veronna-navy)] transition-all duration-300"
            style={{ width: `${Math.min(100, Math.max(0, progress.percent))}%` }}
          />
        </div>

        <p className="text-[11px] text-[var(--color-veronna-grafite)]/65 tabular-nums">
          {progress.done} de {progress.total} entregas concluídas
        </p>
      </div>

      {groups.length === 0 ? (
        <p className="text-xs text-center text-[var(--color-veronna-grafite)]/60 py-10">
          Cronograma detalhado sendo preparado pelo estúdio.
        </p>
      ) : (
        groups.map(({ stage, items }) => {
          const done = items.filter(i => i.status_id === 'done').length;
          const stageStatus = getClientStageStatus(stage.id, currentStageId);
          const stagePill =
            stageStatus === 'completed'
              ? { label: 'Concluída', cls: 'bg-[#1F513F]/10 text-[#1F513F]' }
              : stageStatus === 'current'
                ? { label: 'Atual', cls: 'bg-[var(--color-veronna-navy)] text-white' }
                : { label: 'Próxima', cls: 'bg-white text-[var(--color-veronna-grafite)]/60 border border-[var(--color-veronna-navy)]/10' };

          const isOpen = Boolean(openStages[stage.id]);

          return (
            <div
              key={stage.id}
              className={`rounded-xl border overflow-hidden ${
                stageStatus === 'current'
                  ? 'border-[var(--color-veronna-navy)]/30 shadow-xs'
                  : 'border-[var(--color-veronna-navy)]/10'
              }`}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleStage(stage.id)}
                className="w-full px-4 py-2.5 bg-[#FAF7F2] flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[#F3EEE6] transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[var(--color-veronna-navy)] truncate">
                    {stage.num} · {stage.label}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider shrink-0 ${stagePill.cls}`}>
                    {stagePill.label}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0 text-[var(--color-veronna-grafite)]/65">
                  <span className="text-[10.5px] font-semibold tabular-nums">
                    {done}/{items.length}
                  </span>
                  <ChevronDown
                    size={14}
                    className={`transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
                  />
                </div>
              </button>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden border-t border-[var(--color-veronna-navy)]/8"
                  >
                    <div className="divide-y divide-[var(--color-veronna-navy)]/8">
                      {items.map(item => {
                        const due = formatUtcShortDate(item.due_at || item.internal_due_at);
                        const st = ITEM_STATUS_UI[item.status_id] || ITEM_STATUS_UI.ready;
                        const isDone = item.status_id === 'done';

                        return (
                          <div
                            key={item.id}
                            className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              {isDone ? (
                                <CheckCircle2 size={14} className="text-[#1F513F] shrink-0" />
                              ) : (
                                <span className={`w-2 h-2 rounded-full shrink-0 ${st.dotCls}`} />
                              )}
                              <div className="min-w-0">
                                <span
                                  className={`block truncate ${
                                    isDone
                                      ? 'line-through text-[var(--color-veronna-grafite)]/50'
                                      : 'text-[var(--color-veronna-grafite)] font-medium'
                                  }`}
                                >
                                  {item.title}
                                </span>
                                <span className={`block text-[9.5px] font-semibold uppercase tracking-wider ${st.textCls}`}>
                                  {st.label}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2.5 shrink-0 text-[10.5px]">
                              {item.owner_name && (
                                <AssigneeBadge
                                  name={item.owner_name}
                                  avatarUrl={item.owner_avatar}
                                  size="xs"
                                  firstNameOnly
                                />
                              )}
                              {due && (
                                <span className="inline-flex items-center gap-1 text-[var(--color-veronna-grafite)]/55 tabular-nums">
                                  <Clock size={10} />
                                  {due}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="px-4 py-2 bg-[#FAF7F2]/60 border-t border-[var(--color-veronna-navy)]/8 flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectStage(stage.id);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-veronna-navy)] hover:underline underline-offset-4 cursor-pointer"
                      >
                        <span>Abrir capa do capítulo</span>
                        <ArrowRight size={11} />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })
      )}
    </div>
  );
}
