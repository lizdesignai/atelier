'use client';

import React from 'react';
import { RefreshCw, Loader2, Calendar, TrendingUp, ChevronRight } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import type { TimesheetPayload, TimesheetPeriod } from '@/lib/tessera/tesseraIntelligence';
import { formatBRL } from './productivityFormatters';
import { ProductivityTimesheetDetails } from './ProductivityTimesheetDetails';

interface ProductivityTimesheetTabProps {
  timesheet: TimesheetPayload | null;
  tsPeriod: TimesheetPeriod;
  tsMemberId: string;
  tsSubView: 'collaborators' | 'demands' | 'timeline';
  isTsLoading: boolean;
  onChangePeriod: (p: TimesheetPeriod) => void;
  onChangeMember: (id: string) => void;
  onChangeSubView: (v: 'collaborators' | 'demands' | 'timeline') => void;
  onRefresh: () => void;
  onSelectItem: (id: string) => void;
}

export function ProductivityTimesheetTab({
  timesheet,
  tsPeriod,
  tsMemberId,
  tsSubView,
  isTsLoading,
  onChangePeriod,
  onChangeMember,
  onChangeSubView,
  onRefresh,
  onSelectItem,
}: ProductivityTimesheetTabProps) {
  return (
    <div className="space-y-6">
      <div className="p-4 tess-card flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['today', 'Hoje'],
              ['week', 'Esta Semana'],
              ['month', 'Mês Atual'],
              ['prev_month', 'Mês Anterior'],
              ['30d', 'Últimos 30d'],
              ['90d', 'Últimos 90d'],
            ] as const
          ).map(([pk, plabel]) => (
            <button
              key={pk}
              type="button"
              onClick={() => onChangePeriod(pk)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                tsPeriod === pk
                  ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] shadow-xs'
                  : 'tess-surface text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]'
              }`}
            >
              {plabel}
            </button>
          ))}

          {timesheet && timesheet.available_months.length > 0 && (
            <select
              aria-label="Selecionar mês específico"
              value={/^\d{4}-\d{2}$/.test(String(tsPeriod)) ? String(tsPeriod) : ''}
              onChange={e => {
                if (e.target.value) onChangePeriod(e.target.value);
              }}
              className="px-3 py-1.5 rounded-xl tess-surface border border-[var(--color-atelier-grafite)]/15 text-xs font-medium text-[var(--color-atelier-grafite)]"
            >
              <option value="">Mês específico...</option>
              {timesheet.available_months.map(mo => (
                <option key={mo.ym} value={mo.ym}>
                  {mo.label} ({mo.total_hours}h · {mo.sessions_count} sess.)
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrar por colaborador"
            value={tsMemberId}
            onChange={e => onChangeMember(e.target.value)}
            className="px-3 py-1.5 rounded-xl tess-surface border border-[var(--color-atelier-grafite)]/15 text-xs font-medium text-[var(--color-atelier-grafite)]"
          >
            <option value="all">Todos os Colaboradores</option>
            {(timesheet?.team_options || []).map(tm => (
              <option key={tm.id} value={tm.id}>
                {tm.name} ({tm.role})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isTsLoading}
            className="px-3 py-1.5 rounded-xl tess-surface border border-[var(--color-atelier-grafite)]/15 text-xs font-medium text-[var(--color-atelier-grafite)]/80 hover:text-[var(--color-atelier-grafite)] inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isTsLoading ? 'animate-spin' : ''}`} />
            <span>Atualizar</span>
          </button>
        </div>
      </div>

      {isTsLoading && !timesheet ? (
        <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-[var(--color-atelier-grafite)]/60">
          <Loader2 className="w-6 h-6 animate-spin text-[var(--color-atelier-terracota)]" />
          <span>Consolidando sessões do Focus + Tessera e custo por demanda...</span>
        </div>
      ) : timesheet ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="p-4 tess-card">
              <div className="text-[11px] text-[var(--color-atelier-grafite)]/65">Horas Trabalhadas ({timesheet.period_label})</div>
              <div className="text-2xl font-elegant text-[var(--color-atelier-grafite)] mt-1">
                {timesheet.totals.total_hours}h
              </div>
              <div className="text-[11px] text-[var(--color-atelier-grafite)]/55 mt-0.5">
                {timesheet.totals.total_minutes} min em {timesheet.totals.total_sessions} sessões
              </div>
            </div>

            {typeof timesheet.totals.total_cost === 'number' && (
              <div className="p-4 tess-card bg-emerald-500/[0.04] border-emerald-500/20">
                <div className="text-[11px] text-emerald-800 dark:text-emerald-400 font-semibold">Custo Operacional Apurado</div>
                <div className="text-2xl font-elegant text-emerald-900 dark:text-emerald-300 mt-1">
                  R$ {timesheet.totals.total_cost.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div className="text-[11px] text-emerald-800/70 dark:text-emerald-400/70 mt-0.5">
                  Horas reais × taxa-hora da equipe
                </div>
              </div>
            )}

            {typeof timesheet.totals.avg_cost_per_demand === 'number' && (
              <div className="p-4 tess-card">
                <div className="text-[11px] text-[var(--color-atelier-grafite)]/65">Custo Médio / Demanda</div>
                <div className="text-2xl font-elegant text-[var(--color-atelier-grafite)] mt-1">
                  R$ {timesheet.totals.avg_cost_per_demand.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </div>
                <div className="text-[11px] text-[var(--color-atelier-grafite)]/55 mt-0.5">
                  Sobre {timesheet.totals.demands_worked_count} demandas atuadas
                </div>
              </div>
            )}

            <div className="p-4 tess-card">
              <div className="text-[11px] text-[var(--color-atelier-grafite)]/65">Demandas Trabalhadas</div>
              <div className="text-2xl font-elegant text-[var(--color-atelier-grafite)] mt-1">
                {timesheet.totals.demands_worked_count}
              </div>
              <div className="text-[11px] text-[var(--color-atelier-grafite)]/55 mt-0.5">
                Com tempo contabilizado no período
              </div>
            </div>

            <div className="p-4 tess-card">
              <div className="text-[11px] text-[var(--color-atelier-grafite)]/65">Colaboradores Ativos</div>
              <div className="text-2xl font-elegant text-[var(--color-atelier-grafite)] mt-1">
                {timesheet.totals.active_collaborators} / {timesheet.team_options.length}
              </div>
              <div className="text-[11px] text-[var(--color-atelier-grafite)]/55 mt-0.5">
                Paridade Focus ↔ Tessera ativa
              </div>
            </div>
          </div>

          {(timesheet.by_day.length > 0 || timesheet.by_week.length > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-5 tess-card space-y-3">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/80 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[var(--tess-accent-text)]" />
                    <span>Horas por Semana ao Longo do Período</span>
                  </h3>
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/60">
                    Consolidação semanal de horas registradas pela equipe
                  </p>
                </div>
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={timesheet.by_week}>
                      <XAxis dataKey="week_label" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} unit="h" />
                      <Tooltip formatter={(value: any) => [`${value}h`, 'Horas Trabalhadas']} contentStyle={{ borderRadius: '12px', fontSize: '12px' }} />
                      <Bar dataKey="total_hours" name="Horas na Semana" fill="#8C2D19" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="p-5 tess-card space-y-3">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/80 flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-[var(--tess-accent-text)]" />
                    <span>Ritmo Diário de Horas Trabalhadas</span>
                  </h3>
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/60">
                    Distribuição diária dos blocos cronometrados ({timesheet.by_day.length} dias com atividade)
                  </p>
                </div>
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={[...timesheet.by_day].reverse()}>
                      <XAxis dataKey="date_label" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 11 }} unit="h" />
                      <Tooltip formatter={(value: any) => [`${value}h`, 'Horas no Dia']} contentStyle={{ borderRadius: '12px', fontSize: '12px' }} />
                      <Bar dataKey="total_hours" name="Horas no Dia" fill="#3D5A45" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-atelier-grafite)]/12 pb-3">
            <div className="inline-flex rounded-xl tess-surface p-1 border border-[var(--color-atelier-grafite)]/12 text-xs">
              <button
                type="button"
                onClick={() => onChangeSubView('collaborators')}
                className={`px-3.5 py-1.5 rounded-lg font-semibold transition ${
                  tsSubView === 'collaborators'
                    ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)]'
                    : 'text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]'
                }`}
              >
                Por Colaborador ({timesheet.by_member.length})
              </button>
              <button
                type="button"
                onClick={() => onChangeSubView('demands')}
                className={`px-3.5 py-1.5 rounded-lg font-semibold transition ${
                  tsSubView === 'demands'
                    ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)]'
                    : 'text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]'
                }`}
              >
                Custo por Demanda ({timesheet.by_demand.length})
              </button>
              <button
                type="button"
                onClick={() => onChangeSubView('timeline')}
                className={`px-3.5 py-1.5 rounded-lg font-semibold transition ${
                  tsSubView === 'timeline'
                    ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)]'
                    : 'text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]'
                }`}
              >
                Por Semana &amp; Dia ({timesheet.by_day.length} dias)
              </button>
            </div>

            {tsMemberId !== 'all' && (
              <button type="button" onClick={() => onChangeMember('all')} className="text-xs text-[var(--tess-accent-text)] hover:underline">
                Limpar filtro de colaborador ×
              </button>
            )}
          </div>

          {tsSubView === 'collaborators' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {timesheet.by_member.map(m => (
                <div key={m.user_id} className="p-5 tess-card space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {m.user_avatar ? (
                        <img src={m.user_avatar} alt={m.user_name} className="w-10 h-10 rounded-full object-cover border border-[var(--color-atelier-grafite)]/15" />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-[var(--tess-accent)]/15 text-[var(--tess-accent-text)] font-bold flex items-center justify-center text-xs">
                          {m.user_name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <div className="text-sm font-bold text-[var(--color-atelier-grafite)]">{m.user_name}</div>
                        <div className="text-[11px] text-[var(--color-atelier-grafite)]/60">
                          {m.user_role} · Cap. {m.weekly_capacity_hours}h/sem
                          {typeof m.hourly_rate === 'number' ? ` · R$ ${m.hourly_rate.toFixed(2)}/h` : ''}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xl font-elegant text-[var(--color-atelier-grafite)]">{m.total_hours}h</div>
                      <div className="text-[10px] text-[var(--color-atelier-grafite)]/55">
                        {m.total_minutes}m em {timesheet.period_label}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-[var(--color-atelier-grafite)]/10 text-xs">
                    <div>
                      <span className="block text-[10px] text-[var(--color-atelier-grafite)]/55">Hoje</span>
                      <strong className="font-roboto tabular-nums">{m.hours_today}h</strong>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[var(--color-atelier-grafite)]/55">Esta Semana</span>
                      <strong className="font-roboto tabular-nums">{m.hours_week}h</strong>
                    </div>
                    <div>
                      <span className="block text-[10px] text-[var(--color-atelier-grafite)]/55">Demandas / Sessões</span>
                      <strong className="font-roboto tabular-nums">{m.tasks_count} / {m.sessions_count}</strong>
                    </div>
                    {typeof m.total_cost === 'number' ? (
                      <div>
                        <span className="block text-[10px] text-emerald-800 dark:text-emerald-400">Custo / Méd. Demanda</span>
                        <strong className="font-roboto tabular-nums text-emerald-900 dark:text-emerald-300">
                          {formatBRL(m.total_cost)} / {formatBRL(m.avg_cost_per_demand || 0)}
                        </strong>
                      </div>
                    ) : (
                      <div>
                        <span className="block text-[10px] text-[var(--color-atelier-grafite)]/55">Média / Demanda</span>
                        <strong className="font-roboto tabular-nums">
                          {m.tasks_count > 0 ? `${(m.total_hours / m.tasks_count).toFixed(1)}h` : '0h'}
                        </strong>
                      </div>
                    )}
                  </div>

                  <div className="pt-1 flex items-center justify-between text-xs">
                    <button
                      type="button"
                      onClick={() => { onChangeMember(m.user_id); onChangeSubView('demands'); }}
                      className="font-medium text-[var(--tess-accent-text)] hover:underline inline-flex items-center gap-1"
                    >
                      <span>Ver demandas e sessões de {m.user_name.split(' ')[0]}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => { onChangeMember(m.user_id); onChangeSubView('timeline'); }}
                      className="text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-atelier-grafite)]"
                    >
                      Linha do tempo diária
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <ProductivityTimesheetDetails timesheet={timesheet} subView={tsSubView} onSelectItem={onSelectItem} />
          )}
        </>
      ) : null}
    </div>
  );
}
