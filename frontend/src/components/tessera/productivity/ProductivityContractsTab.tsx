'use client';

import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { IntelligencePayload } from '@/lib/tessera/tesseraIntelligence';
import { formatBRL, toneBadgeClass } from './productivityFormatters';

export function ProductivityRetainersTab({ data }: { data: IntelligencePayload }) {
  return (
    <div className="h-full min-h-0 flex flex-col gap-3 overflow-hidden">
      <div className="shrink-0 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="p-4 tess-card">
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">MRR Ativo (Retainers + WL)</p>
          <p className="text-xl font-bold font-roboto tabular-nums text-[var(--color-atelier-grafite)] mt-1">
            {formatBRL(data.retainers.total_mrr)}
          </p>
        </div>
        <div className="p-4 tess-card">
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">Custo Operacional Apurado</p>
          <p className="text-xl font-bold font-roboto tabular-nums text-[var(--tess-accent-text)] mt-1">
            {formatBRL(data.retainers.total_cost)}
          </p>
        </div>
        <div className="p-4 tess-card">
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">Margem Bruta Consolidada</p>
          <p className="text-xl font-bold font-roboto tabular-nums text-[var(--tess-success)] mt-1">
            {data.retainers.blended_margin_pct}%
          </p>
        </div>
        <div className="p-4 tess-card">
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">Contas Recorrentes</p>
          <p className="text-xl font-bold font-roboto tabular-nums text-[var(--color-atelier-grafite)] mt-1">
            {data.retainers.accounts.length}
          </p>
        </div>
      </div>

      <div className="tess-card flex-1 min-h-0 flex flex-col overflow-hidden">
        <div className="flex-1 min-h-0 overflow-auto custom-scrollbar">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 z-10 bg-[var(--color-atelier-creme)] text-[10px] uppercase tracking-wider text-[var(--color-atelier-grafite)]/65 border-b border-[var(--color-atelier-grafite)]/12">
              <tr>
                <th className="py-3 px-4">Conta / Agência</th>
                <th className="py-3 px-3 text-right">Fee Mensal</th>
                <th className="py-3 px-3">Burn vs. Appetite (55% Margem)</th>
                <th className="py-3 px-3 text-right">Custo Real</th>
                <th className="py-3 px-3 text-right">Margem</th>
                <th className="py-3 px-3 text-right">EHR (R$/h)</th>
                <th className="py-3 px-3 text-center">Entregas (Concl./Ab./Atr.)</th>
                <th className="py-3 px-4">Diagnóstico Real</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-atelier-grafite)]/10">
              {data.retainers.accounts.map(acc => (
                <tr key={`${acc.kind}-${acc.id}`} className="hover:bg-[var(--color-atelier-grafite)]/[0.04] transition">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[var(--color-atelier-grafite)] flex items-center gap-2">
                      <span>{acc.name}</span>
                      {acc.kind === 'agency_wl' && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded bg-[var(--tess-info)]/12 text-[var(--tess-info)] uppercase font-bold">
                          WL
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[var(--color-atelier-grafite)]/55">{acc.package_label}</div>
                  </td>
                  <td className="py-3 px-3 text-right font-roboto tabular-nums font-medium">
                    {acc.monthly_fee > 0 ? formatBRL(acc.monthly_fee) : '—'}
                  </td>
                  <td className="py-3 px-3 min-w-[170px]">
                    <div className="flex justify-between text-[11px] font-roboto tabular-nums mb-1">
                      <span>
                        <strong>{acc.hours_worked}h</strong> / {acc.appetite_hours > 0 ? `${acc.appetite_hours}h` : '—'}
                      </span>
                      <span>{acc.appetite_hours > 0 ? `${acc.burn_pct}%` : ''}</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[var(--color-atelier-grafite)]/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          acc.burn_pct > 100
                            ? 'bg-rose-500'
                            : acc.burn_pct > 80
                            ? 'bg-amber-500'
                            : 'bg-emerald-600'
                        }`}
                        style={{ width: `${Math.min(acc.burn_pct, 100)}%` }}
                      />
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right font-roboto tabular-nums">
                    {formatBRL(acc.operational_cost)}
                  </td>
                  <td className="py-3 px-3 text-right font-roboto tabular-nums font-semibold">
                    {acc.monthly_fee > 0 ? `${formatBRL(acc.gross_margin)} (${acc.margin_pct}%)` : '—'}
                  </td>
                  <td className="py-3 px-3 text-right font-roboto tabular-nums">
                    {acc.effective_hourly_rate ? `${formatBRL(acc.effective_hourly_rate)}/h` : '—'}
                  </td>
                  <td className="py-3 px-3 text-center font-roboto tabular-nums">
                    <span className="text-emerald-700 font-semibold">{acc.completed_period}</span>
                    {' / '}
                    <span>{acc.open_items}</span>
                    {' / '}
                    <span className={acc.overdue_items > 0 ? 'text-rose-600 font-bold' : ''}>
                      {acc.overdue_items}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[11px] font-medium ${toneBadgeClass(
                        acc.tone,
                      )}`}
                    >
                      {acc.diagnosis}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function ProductivityFixedProjectsTab({
  data,
  onOpenProject,
}: {
  data: IntelligencePayload;
  onOpenProject: (projectId: string) => void;
}) {
  return (
    <div className="tess-card h-full min-h-0 flex flex-col overflow-hidden">
      <div className="flex-1 min-h-0 overflow-auto custom-scrollbar">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 z-10 bg-[var(--color-atelier-creme)] text-[10px] uppercase tracking-wider text-[var(--color-atelier-grafite)]/65 border-b border-[var(--color-atelier-grafite)]/12">
            <tr>
              <th className="py-3 px-4">Marca / Projeto</th>
              <th className="py-3 px-3">Fase Atual</th>
              <th className="py-3 px-3 text-right">Contrato Total</th>
              <th className="py-3 px-3 text-right">Horas Acum. / Custo</th>
              <th className="py-3 px-3 text-right">Margem Acum.</th>
              <th className="py-3 px-3 text-center">Escopo</th>
              <th className="py-3 px-3">Saúde Empírica (0–100)</th>
              <th className="py-3 px-4 text-right">Previsão Monte Carlo (P50/P85)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-atelier-grafite)]/10">
            {data.fixed_projects.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-[var(--color-atelier-grafite)]/55">
                  Nenhum projeto ativo de escopo fechado no momento.
                </td>
              </tr>
            ) : (
              data.fixed_projects.map(fp => (
                <tr
                  key={fp.id}
                  onClick={() => onOpenProject(fp.id)}
                  className="hover:bg-[var(--color-atelier-grafite)]/[0.04] cursor-pointer transition"
                >
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[var(--color-atelier-grafite)] flex items-center gap-1">
                      <span>{fp.name}</span>
                      <ArrowUpRight className="w-3 h-3 text-[var(--color-atelier-grafite)]/40" />
                    </div>
                    <div className="text-[11px] text-[var(--color-atelier-grafite)]/55">{fp.service_type}</div>
                  </td>
                  <td className="py-3 px-3">
                    <span className="px-2 py-0.5 rounded-full bg-[var(--color-atelier-grafite)]/[0.07] text-[11px]">
                      {fp.stage_label}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-right font-roboto tabular-nums font-medium">
                    {fp.contract_fee > 0 ? formatBRL(fp.contract_fee) : '—'}
                  </td>
                  <td className="py-3 px-3 text-right font-roboto tabular-nums">
                    {fp.total_hours_logged}h · {formatBRL(fp.accumulated_cost)}
                  </td>
                  <td className="py-3 px-3 text-right font-roboto tabular-nums font-semibold">
                    {fp.contract_fee > 0 ? `${formatBRL(fp.accumulated_margin)} (${fp.margin_pct}%)` : '—'}
                  </td>
                  <td className="py-3 px-3 text-center font-roboto tabular-nums">
                    {fp.completed_items}/{fp.completed_items + fp.open_items} ({fp.progress_pct}%)
                  </td>
                  <td className="py-3 px-3 max-w-xs">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold font-roboto tabular-nums ${
                          fp.health === 'green'
                            ? 'bg-emerald-500/15 text-emerald-700'
                            : fp.health === 'yellow'
                            ? 'bg-amber-500/15 text-amber-700'
                            : 'bg-rose-500/15 text-rose-700'
                        }`}
                      >
                        {fp.health_score}/100
                      </span>
                      <span className="text-[11px] text-[var(--color-atelier-grafite)]/70 truncate">
                        {fp.health_summary}
                      </span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right font-roboto tabular-nums">
                    {fp.open_items > 0 ? (
                      <div>
                        <span className="font-semibold text-[var(--tess-accent-text)]">
                          +{fp.forecast_p50_days}d a +{fp.forecast_p85_days}d
                        </span>
                        {fp.target_due_date && (
                          <div className="text-[10px] text-[var(--color-atelier-grafite)]/55">
                            Alvo: {new Date(fp.target_due_date).toLocaleDateString('pt-BR')}
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="text-emerald-700 font-medium">Pronto p/ Entrega</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
