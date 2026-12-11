'use client';

import React from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { WORK_ITEM_TYPE_LABELS, type WorkItemType } from '@/lib/tessera/types';
import type { IntelligencePayload } from '@/lib/tessera/tesseraIntelligence';
import { formatHoursFromMin } from './productivityFormatters';

interface ProductivityFlowTabProps {
  data: IntelligencePayload;
  onSelectItem: (id: string) => void;
}

export function ProductivityFlowTab({ data, onSelectItem }: ProductivityFlowTabProps) {
  return (
    <div className="space-y-6">
      {data.pulse.live_sessions.length > 0 && (
        <div className="p-4 rounded-2xl bg-[var(--tess-accent)]/10 border border-[var(--tess-accent)]/35 space-y-2.5">
          <div className="text-xs font-bold text-[var(--tess-accent-text)] flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            <span>Em Execução Agora ({data.pulse.live_sessions.length} cronômetro ativo)</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {data.pulse.live_sessions.map(ls => (
              <button
                key={ls.session_id}
                type="button"
                onClick={() => onSelectItem(ls.work_item_id)}
                className="p-3 rounded-xl tess-surface border border-[var(--color-atelier-grafite)]/12 flex items-center justify-between text-left hover:border-[var(--tess-accent)]/40 transition"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[var(--color-atelier-grafite)] truncate">
                    {ls.item_title}
                  </p>
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/65 truncate">
                    {ls.user_name} · {ls.project_title || 'Studio'}
                  </p>
                </div>
                <span className="text-xs font-roboto tabular-nums font-bold text-[var(--tess-accent-text)] shrink-0 ml-3">
                  {ls.elapsed_minutes}m
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="p-4 tess-card">
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">Horas Cronometradas</p>
          <p className="text-xl font-bold font-roboto tabular-nums text-[var(--color-atelier-grafite)] mt-1">
            {formatHoursFromMin(data.pulse.worked_today_minutes)}
          </p>
          <p className="text-[10px] text-[var(--color-atelier-grafite)]/55 mt-0.5">
            Hoje · {formatHoursFromMin(data.pulse.worked_week_minutes)} na semana
          </p>
        </div>

        <div className="p-4 tess-card">
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">Throughput (Entregas)</p>
          <p className="text-xl font-bold font-roboto tabular-nums text-[var(--tess-success)] mt-1">
            {data.pulse.completed_period}
          </p>
          <p className="text-[10px] text-[var(--color-atelier-grafite)]/55 mt-0.5">
            No período · {data.pulse.completed_today} hoje
          </p>
        </div>

        <div className="p-4 tess-card">
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">Pontualidade Real</p>
          <p
            className={`text-xl font-bold font-roboto tabular-nums mt-1 ${
              data.pulse.on_time_pct_period >= 75
                ? 'text-[var(--tess-success)]'
                : data.pulse.on_time_pct_period >= 50
                ? 'text-[var(--tess-warn)]'
                : 'text-[var(--tess-danger)]'
            }`}
          >
            {data.pulse.on_time_pct_period}%
          </p>
          <p className="text-[10px] text-[var(--color-atelier-grafite)]/55 mt-0.5">
            Entregues até o prazo (meta ≥80%)
          </p>
        </div>

        <div className="p-4 tess-card">
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">Lead Time P50 / P85</p>
          <p className="text-xl font-bold font-roboto tabular-nums text-[var(--color-atelier-grafite)] mt-1">
            {data.pulse.lead_time_days.p50}d{' '}
            <span className="text-sm font-normal text-[var(--color-atelier-grafite)]/60">
              / {data.pulse.lead_time_days.p85}d
            </span>
          </p>
          <p className="text-[10px] text-[var(--color-atelier-grafite)]/55 mt-0.5">
            Mediana vs. SLA confiável 85%
          </p>
        </div>

        <div className="p-4 tess-card">
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">WIP Ativo &amp; Lei de Little</p>
          <p className="text-xl font-bold font-roboto tabular-nums text-[var(--tess-accent-text)] mt-1">
            {data.pulse.active_wip}
          </p>
          <p className="text-[10px] text-[var(--color-atelier-grafite)]/55 mt-0.5">
            Giro implícito: {data.pulse.littles_law_implied_days ?? '—'}d
          </p>
        </div>

        <div className="p-4 tess-card">
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">Filas de Espera</p>
          <p className="text-xl font-bold font-roboto tabular-nums text-[var(--tess-review)] mt-1">
            {data.pulse.in_review_qa + data.pulse.waiting_client}
          </p>
          <p className="text-[10px] text-[var(--color-atelier-grafite)]/55 mt-0.5">
            {data.pulse.in_review_qa} QA · {data.pulse.waiting_client} Cliente · {data.pulse.triage_inbox} Triage
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 tess-card space-y-4">
          <div>
            <h3 className="font-elegant text-lg text-[var(--color-atelier-grafite)]">
              Cadência Semanal: Entregas Totais vs. No Prazo (8 Semanas)
            </h3>
            <p className="text-[11px] text-[var(--color-atelier-grafite)]/60">
              Base empírica usada pelo simulador Monte Carlo para prever datas de entrega.
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.weekly_flow} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '14px',
                    background: 'var(--color-atelier-creme)',
                    border: '1px solid rgba(20,44,72,0.12)',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="completed_count" name="Concluídas" fill="#142C48" radius={[6, 6, 0, 0]} />
                <Bar dataKey="on_time_count" name="No Prazo" fill="#1F7A55" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-5 tess-card space-y-4">
          <div>
            <h3 className="font-elegant text-lg text-[var(--color-atelier-grafite)]">
              Reference Class Forecasting (Estimado vs. Real por Tipo)
            </h3>
            <p className="text-[11px] text-[var(--color-atelier-grafite)]/60">
              Combate a Falácia do Planejamento (Kahneman) comparando estimativas fixas com o tempo real cronometrado.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-[10px] uppercase tracking-wider text-[var(--color-atelier-grafite)]/60 border-b border-[var(--color-atelier-grafite)]/12">
                <tr>
                  <th className="py-2 pr-2">Natureza</th>
                  <th className="py-2 px-2 text-right">Amostra</th>
                  <th className="py-2 px-2 text-right">Est. Média</th>
                  <th className="py-2 px-2 text-right">Real P50 / P85</th>
                  <th className="py-2 pl-2 text-right">Lead P50 / P85</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-atelier-grafite)]/10 font-roboto tabular-nums">
                {data.reference_classes.map(rc => (
                  <tr key={rc.type}>
                    <td className="py-2.5 pr-2 font-sans font-medium text-[var(--color-atelier-grafite)]">
                      {WORK_ITEM_TYPE_LABELS[rc.type as WorkItemType] || rc.type}
                    </td>
                    <td className="py-2.5 px-2 text-right text-[var(--color-atelier-grafite)]/70">
                      {rc.completed_count}
                    </td>
                    <td className="py-2.5 px-2 text-right text-[var(--color-atelier-grafite)]/70">
                      {rc.avg_estimated_minutes}m
                    </td>
                    <td className="py-2.5 px-2 text-right font-semibold text-[var(--tess-accent-text)]">
                      {rc.timed_count > 0 ? `${rc.p50_actual_minutes}m / ${rc.p85_actual_minutes}m` : '—'}
                    </td>
                    <td className="py-2.5 pl-2 text-right text-[var(--color-atelier-grafite)]/80">
                      {rc.p50_lead_days}d / {rc.p85_lead_days}d
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
