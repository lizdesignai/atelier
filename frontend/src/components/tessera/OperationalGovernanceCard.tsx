'use client';

import React, { useEffect, useState } from 'react';
import { BarChart3, Bell, CheckCircle2, RefreshCw, TrendingUp } from 'lucide-react';
import type { OperationalGovernancePayload } from '@/lib/tessera/operationalGovernance';

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

export function OperationalGovernanceCard() {
  const [data, setData] = useState<OperationalGovernancePayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/tessera/operations/governance?days=60');
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const acceptance = data?.acceptance;
  const trend = data?.calibration_trend;

  return (
    <section className="p-4 tess-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-elegant text-lg text-[var(--color-atelier-grafite)] flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[var(--tess-accent-text)]" />
            Governança e Evolução das Sugestões
          </h3>
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/65 mt-0.5">
            Acompanhamento dos últimos {data?.window_days ?? 60} dias no estúdio (sem ranking individual).
          </p>
        </div>

        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl tess-surface border border-[var(--color-atelier-grafite)]/12 text-xs"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Atualizar
        </button>
      </div>

      {loading && !data ? (
        <div className="py-4 text-xs text-[var(--color-atelier-grafite)]/60">
          Carregando histórico de decisões e calibração...
        </div>
      ) : null}

      {data && acceptance && trend && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="rounded-xl border border-[var(--color-atelier-grafite)]/10 p-3">
              <p className="text-[10px] text-[var(--color-atelier-grafite)]/60 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Taxa de aceitação
              </p>
              <p className="text-base font-bold mt-0.5">
                {acceptance.acceptance_rate_pct !== null ? `${acceptance.acceptance_rate_pct}%` : 'Sem decisões'}
              </p>
              <p className="text-[10px] text-[var(--color-atelier-grafite)]/60 mt-0.5">
                {acceptance.accepted_count} aceita(s) · {acceptance.rejected_count} recusada(s)
              </p>
            </div>

            <div className="rounded-xl border border-[var(--color-atelier-grafite)]/10 p-3">
              <p className="text-[10px] text-[var(--color-atelier-grafite)]/60 flex items-center gap-1">
                <Bell className="w-3 h-3 text-amber-600" /> Lembretes enviados
              </p>
              <p className="text-base font-bold mt-0.5">{acceptance.nudges_sent_count}</p>
              <p className="text-[10px] text-[var(--color-atelier-grafite)]/60 mt-0.5">
                com trava anti-spam de 12h
              </p>
            </div>

            <div className="rounded-xl border border-[var(--color-atelier-grafite)]/10 p-3">
              <p className="text-[10px] text-[var(--color-atelier-grafite)]/60 flex items-center gap-1">
                <TrendingUp className="w-3 h-3 text-[var(--tess-accent-text)]" /> Tendência das previsões
              </p>
              <p className="text-sm font-bold mt-0.5">{trend.trend_label}</p>
              <p className="text-[10px] text-[var(--color-atelier-grafite)]/60 mt-0.5">
                {trend.latest_mae_minutes !== null
                  ? `Erro atual ±${trend.latest_mae_minutes} min${
                      trend.mae_delta_minutes !== null
                        ? ` (${trend.mae_delta_minutes >= 0 ? '+' : ''}${trend.mae_delta_minutes} min)`
                        : ''
                    } · `
                  : ''}
                {trend.snapshots_count} registro(s)
              </p>
            </div>
          </div>

          {data.capture_quality && data.capture_quality.total_timed_done > 0 && (
            <div className={`rounded-xl border px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2 ${
              data.capture_quality.is_prompt_heavy
                ? 'border-amber-500/35 bg-amber-500/10 text-amber-800'
                : 'border-[var(--color-atelier-grafite)]/10 bg-[var(--color-atelier-grafite)]/[0.03] text-[var(--color-atelier-grafite)]/75'
            }`}>
              <span>
                Origem das amostras de tempo: <strong>{data.capture_quality.focus_timed_count}</strong> via cronômetro Focus ·{' '}
                <strong>{data.capture_quality.completion_prompt_count}</strong> via modal de conclusão ({data.capture_quality.prompt_ratio_pct ?? 0}%)
              </span>
              {data.capture_quality.is_prompt_heavy && (
                <span className="font-semibold">Atenção: excesso de estimativas retroativas pode enviesar o modelo Ridge.</span>
              )}
            </div>
          )}

          {acceptance.top_rejection_reasons.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-[var(--color-atelier-grafite)]/75">
                Motivos mais citados ao recusar
              </p>
              <div className="flex flex-wrap gap-1.5">
                {acceptance.top_rejection_reasons.map(item => (
                  <span
                    key={item.reason}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] border border-[var(--color-atelier-grafite)]/12 bg-[var(--color-atelier-grafite)]/[0.03]"
                  >
                    <span>{item.reason}</span>
                    <span className="font-bold text-[var(--tess-accent-text)]">{item.count}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {data.snapshots.length === 0 ? (
            <p className="text-[11px] text-[var(--color-atelier-grafite)]/60">
              Os registros diários de calibração passam a aparecer automaticamente conforme a previsão é consultada.
            </p>
          ) : (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-[var(--color-atelier-grafite)]/75">
                Evolução diária recente das previsões
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {data.snapshots.slice(-6).reverse().map(snap => (
                  <div
                    key={snap.id}
                    className="rounded-xl border border-[var(--color-atelier-grafite)]/10 p-2.5 text-[11px] flex items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-semibold">
                        {formatShortDate(snap.snapshot_date)} ·{' '}
                        <span className={snap.status === 'published' ? 'text-emerald-700' : 'text-amber-700'}>
                          {snap.status === 'published' ? 'Publicado' : 'Calibrando'}
                        </span>
                      </p>
                      <p className="text-[10px] text-[var(--color-atelier-grafite)]/60">
                        Prontidão {snap.readiness_score}/100 · {snap.train_size + snap.test_size} entregas
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold">
                        {snap.model_mae_minutes !== null ? `±${snap.model_mae_minutes} min` : '—'}
                      </p>
                      <p className="text-[10px] text-[var(--color-atelier-grafite)]/60">
                        {snap.p85_coverage_pct !== null ? `Seguro ${snap.p85_coverage_pct}%` : 'Sem base'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
