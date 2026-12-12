'use client';

import React, { useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { summarizeTypeReferenceRow, type ReferenceVerdict } from '@/lib/tessera/mlInsightBridge';
import type { IntelligencePayload } from '@/lib/tessera/tesseraIntelligence';
import { formatHoursFromMin } from './productivityFormatters';

interface ProductivityFlowTabProps {
  data: IntelligencePayload;
  onSelectItem: (id: string) => void;
}

const VERDICT_BADGE: Record<ReferenceVerdict, string> = {
  on_track: 'bg-emerald-500/15 text-emerald-700',
  overestimated: 'bg-sky-500/15 text-sky-700',
  underestimated: 'bg-rose-500/15 text-rose-700',
  queue_bottleneck: 'bg-amber-500/15 text-amber-800',
  calibrating: 'bg-[var(--color-atelier-grafite)]/10 text-[var(--color-atelier-grafite)]/75',
};

export function ProductivityFlowTab({ data, onSelectItem }: ProductivityFlowTabProps) {
  const simplifiedTypes = useMemo(
    () => data.reference_classes.map(summarizeTypeReferenceRow),
    [data.reference_classes],
  );

  return (
    <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden">
      {data.pulse.live_sessions.length > 0 && (
        <div className="shrink-0 p-3 rounded-2xl bg-[var(--tess-accent)]/10 border border-[var(--tess-accent)]/35 space-y-2">
          <div className="text-xs font-bold text-[var(--tess-accent-text)] flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            <span>Em Execução Agora ({data.pulse.live_sessions.length} cronômetro ativo)</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-24 overflow-y-auto custom-scrollbar pr-1">
            {data.pulse.live_sessions.map(ls => (
              <button
                key={ls.session_id}
                type="button"
                onClick={() => onSelectItem(ls.work_item_id)}
                className="p-2.5 rounded-xl tess-surface border border-[var(--color-atelier-grafite)]/12 flex items-center justify-between text-left hover:border-[var(--tess-accent)]/40 transition"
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

      <div className="shrink-0 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <div className="p-3.5 tess-card">
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">Horas Cronometradas</p>
          <p className="text-xl font-bold font-roboto tabular-nums text-[var(--color-atelier-grafite)] mt-1">
            {formatHoursFromMin(data.pulse.worked_today_minutes)}
          </p>
          <p className="text-[10px] text-[var(--color-atelier-grafite)]/55 mt-0.5">
            Hoje · {formatHoursFromMin(data.pulse.worked_week_minutes)} na semana
          </p>
        </div>

        <div className="p-3.5 tess-card">
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">Entregas Concluídas</p>
          <p className="text-xl font-bold font-roboto tabular-nums text-[var(--tess-success)] mt-1">
            {data.pulse.completed_period}
          </p>
          <p className="text-[10px] text-[var(--color-atelier-grafite)]/55 mt-0.5">
            No período · {data.pulse.completed_today} hoje
          </p>
        </div>

        <div className="p-3.5 tess-card">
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
            Meta de entrega no prazo ≥ 80%
          </p>
        </div>

        <div className="p-3.5 tess-card">
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">Prazo Médio / Seguro</p>
          <p className="text-xl font-bold font-roboto tabular-nums text-[var(--color-atelier-grafite)] mt-1">
            {data.pulse.lead_time_days.p50}d{' '}
            <span className="text-sm font-normal text-[var(--color-atelier-grafite)]/60">
              / {data.pulse.lead_time_days.p85}d
            </span>
          </p>
          <p className="text-[10px] text-[var(--color-atelier-grafite)]/55 mt-0.5">
            Mediana vs. margem 85%
          </p>
        </div>

        <div className="p-3.5 tess-card">
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">Demandas em Curso</p>
          <p className="text-xl font-bold font-roboto tabular-nums text-[var(--tess-accent-text)] mt-1">
            {data.pulse.active_wip}
          </p>
          <p className="text-[10px] text-[var(--color-atelier-grafite)]/55 mt-0.5">
            Giro atual: {data.pulse.littles_law_implied_days ?? '—'}d
          </p>
        </div>

        <div className="p-3.5 tess-card">
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">Aguardando Aprovação</p>
          <p className="text-xl font-bold font-roboto tabular-nums text-[var(--tess-review)] mt-1">
            {data.pulse.in_review_qa + data.pulse.waiting_client}
          </p>
          <p className="text-[10px] text-[var(--color-atelier-grafite)]/55 mt-0.5">
            {data.pulse.in_review_qa} QA · {data.pulse.waiting_client} Cliente · {data.pulse.triage_inbox} Entrada
          </p>
        </div>
      </div>

      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[0.9fr_1.1fr] gap-3.5 overflow-hidden">
        <div className="p-4 tess-card flex flex-col h-full min-h-0 overflow-hidden gap-2">
          <div className="shrink-0">
            <h3 className="font-elegant text-lg leading-none text-[var(--color-atelier-grafite)]">
              Cadência Semanal: Concluídas vs. No Prazo
            </h3>
            <p className="text-[11px] text-[var(--color-atelier-grafite)]/60 mt-1">
              Últimas 8 semanas usadas pelo modelo contínuo de prazos.
            </p>
          </div>
          <div className="flex-1 min-h-[160px] w-full">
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

        {/* Tabela simplificada em 4 colunas humanas com scroll interno */}
        <div className="p-4 tess-card flex flex-col h-full min-h-0 overflow-hidden gap-2">
          <div className="shrink-0">
            <h3 className="font-elegant text-lg leading-none text-[var(--color-atelier-grafite)]">
              Tempos &amp; Prazos por Tipo de Entrega
            </h3>
            <p className="text-[11px] text-[var(--color-atelier-grafite)]/60 mt-1">
              Comparativo direto entre esforço cronometrado, espera total e diagnóstico do Machine Learning.
            </p>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto custom-scrollbar pr-1">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 bg-[var(--color-atelier-creme)] text-[10px] uppercase tracking-wider text-[var(--color-atelier-grafite)]/60 border-b border-[var(--color-atelier-grafite)]/12">
                <tr>
                  <th className="py-2 pr-2">Tipo de Entrega</th>
                  <th className="py-2 px-2">Execução Real vs. Estimada</th>
                  <th className="py-2 px-2">Prazo Médio até Entregar</th>
                  <th className="py-2 pl-2 text-right">Veredito do ML</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-atelier-grafite)]/10">
                {simplifiedTypes.map(row => (
                  <tr key={row.type}>
                    <td className="py-2.5 pr-2">
                      <p className="font-semibold text-[var(--color-atelier-grafite)]">{row.label}</p>
                      <p className="text-[10px] text-[var(--color-atelier-grafite)]/55 font-roboto tabular-nums">
                        {row.sampleCount} entregas analisadas
                      </p>
                    </td>
                    <td className="py-2.5 px-2 font-roboto tabular-nums">
                      <p className="font-medium text-[var(--color-atelier-grafite)]">{row.executionText}</p>
                      <p className="text-[10px] text-[var(--color-atelier-grafite)]/60">{row.estimatedText}</p>
                    </td>
                    <td className="py-2.5 px-2 font-roboto tabular-nums">
                      <p className="font-medium text-[var(--color-atelier-grafite)]">{row.leadText}</p>
                      <p className="text-[10px] text-[var(--color-atelier-grafite)]/60">{row.leadSubtext}</p>
                    </td>
                    <td className="py-2.5 pl-2 text-right" title={row.actionHint}>
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${VERDICT_BADGE[row.verdict]}`}>
                        {row.verdictLabel}
                      </span>
                      <p className="text-[10px] text-[var(--color-atelier-grafite)]/60 mt-0.5 max-w-[200px] ml-auto truncate">
                        {row.actionHint}
                      </p>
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
