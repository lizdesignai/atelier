'use client';

import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { WORK_ITEM_TYPE_LABELS, type WorkItemType } from '@/lib/tessera/types';
import type { TimesheetPayload } from '@/lib/tessera/tesseraIntelligence';

interface ProductivityTimesheetDetailsProps {
  timesheet: TimesheetPayload;
  subView: 'demands' | 'timeline';
  onSelectItem: (id: string) => void;
}

export function ProductivityTimesheetDetails({
  timesheet,
  subView,
  onSelectItem,
}: ProductivityTimesheetDetailsProps) {
  if (subView === 'demands') {
    return (
      <div className="tess-card overflow-hidden">
        {timesheet.by_demand.length === 0 ? (
          <div className="p-10 text-center text-xs text-[var(--color-atelier-grafite)]/60">
            Nenhuma demanda com tempo registrado em <strong>{timesheet.period_label}</strong>. Selecione outro período ou mês histórico acima.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 bg-[var(--color-atelier-creme)] border-b border-[var(--color-atelier-grafite)]/10 text-[11px] text-[var(--color-atelier-grafite)]/65">
                <tr>
                  <th className="px-4 py-3 font-semibold">Demanda</th>
                  <th className="px-4 py-3 font-semibold">Cliente / Projeto</th>
                  <th className="px-4 py-3 font-semibold">Colaborador(es)</th>
                  <th className="px-4 py-3 font-semibold text-right">Horas no Período</th>
                  <th className="px-4 py-3 font-semibold text-right">Total Real vs Est.</th>
                  {timesheet.is_manager && (
                    <th className="px-4 py-3 font-semibold text-right">Custo da Demanda</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-atelier-grafite)]/10">
                {timesheet.by_demand.map(d => {
                  const isOver = d.variance_hours > 0;
                  return (
                    <tr
                      key={d.work_item_id}
                      onClick={() => onSelectItem(d.work_item_id)}
                      className="hover:bg-[var(--color-atelier-grafite)]/[0.04] cursor-pointer transition"
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[var(--color-atelier-grafite)] flex items-center gap-1.5">
                          <span>{d.title}</span>
                          <ArrowUpRight className="w-3 h-3 opacity-50 shrink-0" />
                        </div>
                        <div className="text-[10px] text-[var(--color-atelier-grafite)]/55">
                          {WORK_ITEM_TYPE_LABELS[d.type as WorkItemType] || d.type} · {d.status_id}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[var(--color-atelier-grafite)]/80">
                        <div>{d.project_title}</div>
                        <div className="text-[10px] text-[var(--color-atelier-grafite)]/55">{d.client_name}</div>
                      </td>
                      <td className="px-4 py-3 text-[var(--color-atelier-grafite)]/80">
                        {d.collaborators.map(c => c.name.split(' ')[0]).join(', ')}
                      </td>
                      <td className="px-4 py-3 text-right font-roboto tabular-nums font-semibold">
                        {d.period_hours}h{' '}
                        <span className="text-[10px] font-normal text-[var(--color-atelier-grafite)]/55">
                          ({d.period_minutes}m)
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-roboto tabular-nums">
                        <div>
                          <strong>{d.actual_hours}h</strong> / {d.estimate_hours}h
                        </div>
                        <div className={`text-[10px] ${isOver ? 'text-amber-700' : 'text-emerald-700'}`}>
                          {isOver ? `+${d.variance_hours}h acima` : `${d.variance_hours}h dentro`}
                        </div>
                      </td>
                      {timesheet.is_manager && (
                        <td className="px-4 py-3 text-right font-roboto tabular-nums">
                          <div className="font-bold text-emerald-900 dark:text-emerald-300">
                            R$ {(d.total_cost || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </div>
                          {d.cost_basis_label && (
                            <div className="text-[10px] text-[var(--tess-accent-text)]/80 font-medium">
                              {d.cost_basis_label}
                            </div>
                          )}
                          {d.period_cost !== d.total_cost && (
                            <div className="text-[10px] text-[var(--color-atelier-grafite)]/55">
                              Período: R$ {(d.period_cost || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {timesheet.by_week.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/70">
            Fechamento por Semana ({timesheet.by_week.length})
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {timesheet.by_week.map(wk => (
              <div key={wk.week_start} className="p-3.5 tess-card space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--color-atelier-grafite)]">{wk.week_label}</span>
                  <span className="text-sm font-elegant font-bold text-[var(--tess-accent-text)]">
                    {wk.total_hours}h
                  </span>
                </div>
                <div className="text-[11px] text-[var(--color-atelier-grafite)]/65 flex items-center justify-between">
                  <span>{wk.demands_count} demandas · {wk.sessions_count} sess.</span>
                  {typeof wk.total_cost === 'number' && (
                    <strong className="text-emerald-800 dark:text-emerald-300">
                      R$ {wk.total_cost.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                    </strong>
                  )}
                </div>
                <div className="pt-1.5 border-t border-[var(--color-atelier-grafite)]/10 flex flex-wrap gap-1.5">
                  {Object.entries(wk.by_member_hours).map(([mName, mh]) => (
                    <span
                      key={mName}
                      className="px-2 py-0.5 rounded-md bg-[var(--color-atelier-grafite)]/[0.06] text-[10px] text-[var(--color-atelier-grafite)]/80"
                    >
                      {mName.split(' ')[0]}: <strong>{mh}h</strong>
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/70">
          Registro Diário de Sessões ({timesheet.by_day.length} dias)
        </h4>
        {timesheet.by_day.length === 0 ? (
          <div className="p-10 text-center text-xs text-[var(--color-atelier-grafite)]/60 tess-card">
            Nenhuma sessão encontrada para <strong>{timesheet.period_label}</strong>.
          </div>
        ) : (
          timesheet.by_day.map(day => (
            <div key={day.date} className="tess-card overflow-hidden">
              <div className="px-4 py-3 bg-[var(--color-atelier-grafite)]/[0.04] border-b border-[var(--color-atelier-grafite)]/10 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold capitalize text-[var(--color-atelier-grafite)]">
                    {day.date_label}
                  </span>
                  <span className="text-[11px] text-[var(--color-atelier-grafite)]/55">
                    ({day.sessions.length} sessões)
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className="font-semibold text-[var(--color-atelier-grafite)]">
                    Total do dia: <strong>{day.total_hours}h</strong> ({day.total_minutes}m)
                  </span>
                  {typeof day.total_cost === 'number' && (
                    <span className="px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 font-semibold">
                      R$ {day.total_cost.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  )}
                </div>
              </div>

              <div className="divide-y divide-[var(--color-atelier-grafite)]/10">
                {day.sessions.map(s => {
                  const st = new Date(s.started_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
                  const et = s.ended_at
                    ? new Date(s.ended_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
                    : 'ao vivo';
                  return (
                    <div
                      key={s.id}
                      onClick={() => onSelectItem(s.work_item_id)}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs hover:bg-[var(--color-atelier-grafite)]/[0.03] cursor-pointer transition"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-[var(--color-atelier-grafite)] truncate">
                          {s.task_title}{' '}
                          <span className="font-normal text-[var(--color-atelier-grafite)]/60">
                            · {s.project_title}
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--color-atelier-grafite)]/60">
                          <strong>{s.user_name.split(' ')[0]}</strong> · {st} → {et}
                        </div>
                      </div>
                      <div className="text-right shrink-0 font-roboto tabular-nums">
                        <div className="font-semibold text-[var(--color-atelier-grafite)]">
                          {Math.floor(s.duration_minutes / 60)}h {s.duration_minutes % 60}m
                        </div>
                        {typeof s.session_cost === 'number' && (
                          <div className="text-[11px] text-emerald-800 dark:text-emerald-400">
                            R$ {s.session_cost.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
