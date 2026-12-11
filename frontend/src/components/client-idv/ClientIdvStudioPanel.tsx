'use client';

import React, { useMemo, useState } from 'react';
import { Clock, Layers, Sparkles } from 'lucide-react';
import { AssigneeBadge } from '@/components/shared/AssigneeBadge';
import {
  CLIENT_IDV_STAGES,
  formatUtcShortDate,
  type ClientIdvStageId,
} from '@/lib/idv/clientIdvStages';
import { resolveItemStageId, type ClientWorkItemView } from './ClientIdvStageCanvas';

interface ClientIdvStudioPanelProps {
  workItems: ClientWorkItemView[];
  currentStageId: ClientIdvStageId;
  progress: { total: number; done: number; percent: number };
  onSelectStage: (stageId: ClientIdvStageId) => void;
  onOpenDocuments: () => void;
}

export function ClientIdvStudioPanel({
  workItems,
  currentStageId,
  progress,
  onSelectStage,
  onOpenDocuments,
}: ClientIdvStudioPanelProps) {
  const [tab, setTab] = useState<'focus' | 'trail'>('focus');

  const spotlightItem = useMemo(() => {
    return (
      workItems.find(i => i.status_id === 'client_approval') ||
      workItems.find(i => i.status_id === 'in_progress') ||
      workItems.find(i => i.status_id !== 'done') ||
      null
    );
  }, [workItems]);

  const upcomingItems = useMemo(() => {
    return workItems
      .filter(i => i.status_id !== 'done' && i.id !== spotlightItem?.id)
      .slice(0, 5);
  }, [workItems, spotlightItem]);

  const groupedByStage = useMemo(() => {
    return CLIENT_IDV_STAGES.map(stage => {
      const items = workItems.filter(i => resolveItemStageId(i) === stage.id);
      return { stage, items };
    }).filter(g => g.items.length > 0);
  }, [workItems]);

  const currentStageMeta = CLIENT_IDV_STAGES.find(s => s.id === currentStageId) || CLIENT_IDV_STAGES[0];
  const spotlightStageMeta = spotlightItem
    ? CLIENT_IDV_STAGES.find(s => s.id === resolveItemStageId(spotlightItem)) || currentStageMeta
    : currentStageMeta;

  return (
    <aside className="lg:col-span-5 flex flex-col min-h-0 bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 overflow-hidden">
      <div className="shrink-0 px-5 py-3.5 border-b border-[var(--color-veronna-navy)]/8 flex items-center justify-between gap-2">
        <div>
          <h3 className="font-elegant text-xl text-[var(--color-veronna-grafite)] leading-tight">
            Bancada do Estúdio
          </h3>
          <p className="text-[11px] text-[var(--color-veronna-grafite)]/55">
            Execução ao vivo da sua marca
          </p>
        </div>

        <div className="inline-flex items-center p-1 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/10">
          <button
            type="button"
            onClick={() => setTab('focus')}
            className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 transition-colors cursor-pointer ${
              tab === 'focus'
                ? 'bg-[var(--color-veronna-navy)] text-white'
                : 'text-[var(--color-veronna-grafite)]/65 hover:text-[var(--color-veronna-navy)]'
            }`}
          >
            <Sparkles size={10} />
            <span>Em Foco</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('trail')}
            className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 transition-colors cursor-pointer ${
              tab === 'trail'
                ? 'bg-[var(--color-veronna-navy)] text-white'
                : 'text-[var(--color-veronna-grafite)]/65 hover:text-[var(--color-veronna-navy)]'
            }`}
          >
            <Layers size={10} />
            <span>Trilha</span>
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-4 sm:p-5 space-y-4">
        {tab === 'focus' ? (
          <>
            {spotlightItem ? (
              <div className="rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/12 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-[0.16em] text-[var(--color-veronna-navy)]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-veronna-bordo)] animate-pulse" />
                    Em Produção Agora
                  </span>
                  <span className="text-[10px] font-semibold text-[var(--color-veronna-grafite)]/60">
                    {spotlightStageMeta.num} · {spotlightStageMeta.label}
                  </span>
                </div>

                <div>
                  <h4 className="font-elegant text-lg text-[var(--color-veronna-grafite)] leading-snug">
                    {spotlightItem.title}
                  </h4>
                  <p className="text-[11px] text-[var(--color-veronna-grafite)]/65 mt-0.5">
                    {spotlightStageMeta.editorialFocus}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-[var(--color-veronna-navy)]/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  {spotlightItem.owner_name ? (
                    <AssigneeBadge
                      name={spotlightItem.owner_name}
                      avatarUrl={spotlightItem.owner_avatar}
                      size="sm"
                      className="text-[var(--color-veronna-grafite)] font-medium"
                    />
                  ) : (
                    <span className="text-[var(--color-veronna-grafite)]/55">
                      Em alocação no estúdio
                    </span>
                  )}
                  {formatUtcShortDate(spotlightItem.due_at || spotlightItem.internal_due_at) && (
                    <span className="inline-flex items-center gap-1 text-[var(--color-veronna-grafite)]/65 tabular-nums">
                      <Clock size={11} />
                      {formatUtcShortDate(spotlightItem.due_at || spotlightItem.internal_due_at)}
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/10 p-4 space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#1F513F]">
                  {progress.total > 0 ? 'Ciclo Concluído' : 'Preparando Cronograma'}
                </span>
                <h4 className="font-elegant text-lg text-[var(--color-veronna-grafite)]">
                  {progress.total > 0
                    ? 'Todas as entregas mapeadas foram finalizadas.'
                    : 'Seu cronograma criativo está sendo iniciado.'}
                </h4>
              </div>
            )}

            {upcomingItems.length > 0 && (
              <div className="space-y-2">
                <span className="block text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--color-veronna-navy)]/65">
                  Próximas Entregas
                </span>
                <div className="divide-y divide-[var(--color-veronna-navy)]/8 rounded-xl border border-[var(--color-veronna-navy)]/10 overflow-hidden">
                  {upcomingItems.map(item => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectStage(resolveItemStageId(item))}
                      className="w-full px-3.5 py-2.5 bg-white hover:bg-[#FAF7F2]/80 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                    >
                      <span className="text-xs font-medium text-[var(--color-veronna-grafite)] truncate">
                        {item.title}
                      </span>
                      {item.owner_name && (
                        <AssigneeBadge
                          name={item.owner_name}
                          avatarUrl={item.owner_avatar}
                          size="xs"
                          firstNameOnly
                          className="shrink-0 text-[10.5px] text-[var(--color-veronna-grafite)]/70"
                        />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : groupedByStage.length === 0 ? (
          <p className="text-xs text-[var(--color-veronna-grafite)]/60 text-center py-8">
            Nenhuma entrega registrada na trilha até o momento.
          </p>
        ) : (
          <div className="space-y-3">
            {groupedByStage.map(({ stage, items }) => {
              const done = items.filter(i => i.status_id === 'done').length;
              return (
                <div
                  key={stage.id}
                  className="rounded-xl border border-[var(--color-veronna-navy)]/10 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => onSelectStage(stage.id)}
                    className="w-full px-3.5 py-2 bg-[#FAF7F2] flex items-center justify-between text-left cursor-pointer hover:bg-[#FAF7F2]/80"
                  >
                    <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-veronna-navy)]">
                      {stage.num} · {stage.label}
                    </span>
                    <span className="text-[10.5px] font-semibold text-[var(--color-veronna-grafite)]/65 tabular-nums">
                      {done}/{items.length}
                    </span>
                  </button>
                  <div className="divide-y divide-[var(--color-veronna-navy)]/6">
                    {items.map(item => (
                      <div
                        key={item.id}
                        className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <span
                          className={`truncate ${
                            item.status_id === 'done'
                              ? 'line-through text-[var(--color-veronna-grafite)]/50'
                              : 'text-[var(--color-veronna-grafite)]'
                          }`}
                        >
                          {item.title}
                        </span>
                        {item.owner_name && (
                          <AssigneeBadge
                            name={item.owner_name}
                            avatarUrl={item.owner_avatar}
                            size="xs"
                            firstNameOnly
                            className="shrink-0 text-[10.5px] text-[var(--color-veronna-grafite)]/70"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="shrink-0 px-5 py-3 border-t border-[var(--color-veronna-navy)]/8 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onOpenDocuments}
          className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-veronna-navy)] hover:underline cursor-pointer"
        >
          Documentos
        </button>
        <div className="flex items-center gap-2.5">
          <span className="text-[10.5px] font-semibold text-[var(--color-veronna-grafite)]/65 tabular-nums">
            {progress.done}/{progress.total}
          </span>
          <div className="w-24 h-1.5 rounded-full bg-[var(--color-veronna-navy)]/10 overflow-hidden">
            <div
              className="h-full bg-[var(--color-veronna-navy)] rounded-full transition-all duration-500"
              style={{ width: `${progress.percent}%` }}
            />
          </div>
        </div>
      </div>
    </aside>
  );
}
