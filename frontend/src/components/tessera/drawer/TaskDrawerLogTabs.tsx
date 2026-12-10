// src/components/tessera/drawer/TaskDrawerLogTabs.tsx
'use client';

import React from 'react';
import { CANONICAL_STATUSES } from '@/lib/tessera/stateMachine';
import type { WorkItemStatus } from '@/lib/tessera/types';
import { formatDuration, type DrawerDetailResponse } from './drawerTypes';

export function TaskDrawerTimesheetTab({
  data,
  liveElapsed,
}: {
  data: DrawerDetailResponse;
  liveElapsed: number;
}) {
  const diff = data.sessions.total_minutes - data.item.estimate_minutes;
  const isOver = diff > 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3 tess-card">
          <div className="text-[11px] text-[var(--color-atelier-grafite)]/70">Tempo Executado</div>
          <div className="text-sm font-semibold text-[var(--color-atelier-grafite)] mt-0.5">
            {Math.floor(data.sessions.total_minutes / 60)}h {data.sessions.total_minutes % 60}m
          </div>
          <div className="text-[10px] text-[var(--color-atelier-grafite)]/55">
            {data.sessions.total_minutes} min total
          </div>
        </div>
        <div className="p-3 tess-card">
          <div className="text-[11px] text-[var(--color-atelier-grafite)]/70">Estimativa Inicial</div>
          <div className="text-sm font-semibold text-[var(--color-atelier-grafite)] mt-0.5">
            {Math.floor(data.item.estimate_minutes / 60)}h {data.item.estimate_minutes % 60}m
          </div>
          <div className="text-[10px] text-[var(--color-atelier-grafite)]/55">
            {data.item.estimate_minutes} min est.
          </div>
        </div>
        <div className="p-3 tess-card">
          <div className="text-[11px] text-[var(--color-atelier-grafite)]/70">Variação Real/Est.</div>
          <div className={`text-sm font-semibold mt-0.5 ${isOver ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'}`}>
            {isOver ? `+${Math.floor(diff / 60)}h ${diff % 60}m` : `${Math.floor(diff / 60)}h ${Math.abs(diff) % 60}m`}
          </div>
          <div className="text-[10px] text-[var(--color-atelier-grafite)]/55">
            {isOver ? 'Acima do estimado' : 'Dentro do estimado'}
          </div>
        </div>
        {typeof data.sessions.total_cost === 'number' ? (
          <div className="p-3 tess-card bg-emerald-500/[0.04] border-emerald-500/20">
            <div className="text-[11px] text-emerald-800 dark:text-emerald-400 font-medium">Custo da Demanda</div>
            <div className="text-sm font-bold text-emerald-900 dark:text-emerald-300 mt-0.5">
              R$ {data.sessions.total_cost.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div className="text-[10px] text-emerald-800/70 dark:text-emerald-400/70">
              {data.sessions.history?.length || 0} sessões apuradas
            </div>
          </div>
        ) : (
          <div className="p-3 tess-card">
            <div className="text-[11px] text-[var(--color-atelier-grafite)]/70">Sessões Concluídas</div>
            <div className="text-sm font-semibold text-[var(--color-atelier-grafite)] mt-0.5">
              {data.sessions.history?.length || 0}
            </div>
            <div className="text-[10px] text-[var(--color-atelier-grafite)]/55">Blocos de foco gravados</div>
          </div>
        )}
      </div>

      {typeof data.sessions.unattributed_minutes === 'number' && data.sessions.unattributed_minutes > 0 && (
        <div className="p-3 rounded-xl bg-amber-500/[0.08] border border-amber-500/25 text-xs text-amber-900 dark:text-amber-300 flex items-center justify-between gap-2">
          <span>
            Inclui <strong>{Math.floor(data.sessions.unattributed_minutes / 60)}h {data.sessions.unattributed_minutes % 60}m</strong> ({data.sessions.unattributed_minutes}m) de saldo histórico do Focus anterior ao vínculo de responsável.
          </span>
        </div>
      )}

      {data.sessions.open && (
        <div className="p-3.5 rounded-xl bg-[var(--tess-accent)]/10 border border-[var(--tess-accent)]/30 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--tess-accent)] animate-ping" />
            <div>
              <div className="text-xs font-semibold text-[var(--color-atelier-grafite)]">Sessão em andamento agora</div>
              <div className="text-[11px] text-[var(--color-atelier-grafite)]/70">
                Iniciada às {new Date(data.sessions.open.started_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          </div>
          <span className="text-sm font-bold font-roboto tabular-nums text-[var(--tess-accent-text)]">
            {formatDuration(liveElapsed)}
          </span>
        </div>
      )}

      <div className="space-y-2">
        <h4 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--color-atelier-grafite)]/60">
          Sessões Registradas ({data.sessions.history?.length || 0})
        </h4>
        {!data.sessions.history || data.sessions.history.length === 0 ? (
          <div className="py-8 text-center text-xs text-[var(--color-atelier-grafite)]/55 tess-card">
            Nenhuma sessão de trabalho concluída para esta demanda ainda.
          </div>
        ) : (
          data.sessions.history.map(s => {
            const startD = new Date(s.started_at);
            const endD = s.ended_at ? new Date(s.ended_at) : null;
            const dateLabel = startD.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });
            const startLabel = startD.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
            const endLabel = endD ? endD.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : 'em aberto';

            return (
              <div key={s.id} className="p-3 tess-card flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3">
                  {s.user_avatar ? (
                    <img src={s.user_avatar} alt={s.user_name} className="w-8 h-8 rounded-full object-cover border border-[var(--color-atelier-grafite)]/12" />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-[var(--tess-accent)]/15 text-[var(--tess-accent-text)] font-semibold flex items-center justify-center text-xs shrink-0">
                      {s.user_name.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <div className="font-semibold text-[var(--color-atelier-grafite)]">
                      {s.user_name}
                      <span className="text-[11px] font-normal text-[var(--color-atelier-grafite)]/55 ml-1.5">({s.user_role})</span>
                    </div>
                    <div className="text-[11px] text-[var(--color-atelier-grafite)]/70 flex items-center gap-1.5 flex-wrap">
                      <span>{dateLabel} • {startLabel} até {endLabel}</span>
                      {s.source && (
                        <span className="px-1.5 py-0.5 rounded bg-[var(--color-atelier-grafite)]/[0.06] text-[10px] text-[var(--color-atelier-grafite)]/65">
                          {s.source === 'tessera_focus' ? 'Tessera' : s.source === 'legacy_backfill' ? 'Focus (Histórico)' : 'Focus'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-bold font-roboto tabular-nums text-[var(--color-atelier-grafite)]">
                    {s.minutes >= 60 ? `${Math.floor(s.minutes / 60)}h ${s.minutes % 60}m` : `${s.minutes}m`}
                  </div>
                  {typeof s.session_cost === 'number' && (
                    <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                      R$ {s.session_cost.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export function TaskDrawerHistoryTab({ data }: { data: DrawerDetailResponse }) {
  return (
    <div className="space-y-2.5">
      {data.history.length === 0 ? (
        <div className="py-12 text-center text-xs text-[var(--color-atelier-grafite)]/55">
          Nenhuma transição registrada ainda.
        </div>
      ) : (
        data.history.map(h => (
          <div key={h.id} className="p-3 tess-card flex items-center justify-between gap-3 text-xs">
            <div className="space-y-0.5">
              <div className="text-[var(--color-atelier-grafite)]">
                {h.from_status ? (
                  <>
                    <span className="text-[var(--color-atelier-grafite)]/70">
                      {CANONICAL_STATUSES[h.from_status as WorkItemStatus]?.label || h.from_status}
                    </span>{' '}
                    →{' '}
                  </>
                ) : (
                  'Criado em '
                )}
                <strong className="text-[var(--tess-accent-text)]">
                  {CANONICAL_STATUSES[h.to_status as WorkItemStatus]?.label || h.to_status}
                </strong>
              </div>
              {h.reason && <p className="text-[11px] text-[var(--color-atelier-grafite)]/70">{h.reason}</p>}
            </div>
            <div className="text-right text-[11px] text-[var(--color-atelier-grafite)]/55 shrink-0">
              <div>{h.changed_by_name || 'Sistema'}</div>
              <div>{new Date(h.created_at).toLocaleString('pt-BR')}</div>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
