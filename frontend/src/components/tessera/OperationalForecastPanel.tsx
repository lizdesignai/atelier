'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Clock, RefreshCw, ShieldCheck, TrendingUp } from 'lucide-react';
import type { OperationalForecastPayload } from '@/lib/tessera/operationalForecast';

const RISK_STYLE = {
  low: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  medium: 'bg-amber-100 text-amber-800 border-amber-200',
  high: 'bg-rose-100 text-rose-800 border-rose-200',
};

const RISK_LABEL = {
  low: 'Baixo',
  medium: 'Médio',
  high: 'Alto',
};

function formatMinutesLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export function OperationalForecastPanel() {
  const [data, setData] = useState<OperationalForecastPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async (forceRefresh = false) => {
    setLoading(true);
    try {
      const res = await fetch(forceRefresh ? '/api/tessera/operations/forecast?refresh=1' : '/api/tessera/operations/forecast');
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(false);
  }, []);

  return (
    <section className="p-4 tess-card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-elegant text-lg text-[var(--color-atelier-grafite)] flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[var(--tess-accent-text)]" />
            Previsão de Prazos e Risco de Atraso
          </h3>
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/65 mt-0.5">
            {data?.status_message || 'Analisando histórico real de entregas concluídas do estúdio.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {data && (
            <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${data.status === 'published' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
              {data.status === 'published' ? 'Publicado (validado no histórico)' : 'Calibrando histórico'}
            </span>
          )}
          <button type="button" onClick={() => load(true)} disabled={loading} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl tess-surface border border-[var(--color-atelier-grafite)]/12 text-xs">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Atualizar
          </button>
        </div>
      </div>

      {loading && !data ? (
        <div className="py-4 text-xs text-[var(--color-atelier-grafite)]/60">Calculando validação temporal...</div>
      ) : null}

      {data && data.status === 'calibrating' && (
        <div className="space-y-3">
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900">
            <p className="font-semibold">Previsões automáticas aguardando base mínima segura</p>
            <p className="mt-1 opacity-85">{data.backtest.gate_reason}</p>
            <p className="mt-1 text-[11px] opacity-75">
              Para proteger a equipe contra previsões artificiais, o painel só publica previsões individuais após atingir volume suficiente e comprovar erro menor ou igual à estimativa manual.
            </p>
          </div>

          {data.category_benchmarks.length > 0 && (
            <div className="space-y-2">
              <p className="text-[11px] font-semibold text-[var(--color-atelier-grafite)]/75">
                Observações iniciais já coletadas (apenas referência, ainda sem publicação individual):
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {data.category_benchmarks.slice(0, 6).map(b => (
                  <div key={b.work_type} className="rounded-xl border border-[var(--color-atelier-grafite)]/10 p-2.5 text-[11px]">
                    <div className="flex justify-between font-semibold">
                      <span className="truncate">{b.label}</span>
                      <span className="opacity-65">{b.sample_size} entregas</span>
                    </div>
                    <p className="text-[var(--color-atelier-grafite)]/70 mt-1">
                      Comum: {formatMinutesLabel(b.p50_minutes)} · Seguro: {formatMinutesLabel(b.p85_minutes)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {data && data.status === 'published' && (
        <div className="space-y-4">
          {/* Precisão comprovada no histórico */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-xl border border-[var(--color-atelier-grafite)]/10 p-3">
              <p className="text-[10px] text-[var(--color-atelier-grafite)]/60">Erro médio do modelo</p>
              <p className="text-base font-bold mt-0.5">±{data.backtest.model_mae_minutes ?? '—'} min</p>
            </div>
            <div className="rounded-xl border border-[var(--color-atelier-grafite)]/10 p-3">
              <p className="text-[10px] text-[var(--color-atelier-grafite)]/60">Erro estimativa manual</p>
              <p className="text-base font-bold mt-0.5">
                {data.backtest.human_mae_minutes !== null ? `±${data.backtest.human_mae_minutes} min` : 'Sem base'}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--color-atelier-grafite)]/10 p-3">
              <p className="text-[10px] text-[var(--color-atelier-grafite)]/60">Dentro do prazo seguro</p>
              <p className="text-base font-bold text-emerald-700 mt-0.5">{data.backtest.p85_coverage_pct ?? '—'}%</p>
            </div>
            <div className="rounded-xl border border-[var(--color-atelier-grafite)]/10 p-3">
              <p className="text-[10px] text-[var(--color-atelier-grafite)]/60">Entregas testadas</p>
              <p className="text-base font-bold mt-0.5">{data.backtest.test_size}</p>
            </div>
          </div>

          {/* Demandas em risco + Tempos típicos */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-4">
            <div className="space-y-2">
              <p className="text-xs font-bold text-[var(--color-atelier-grafite)] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--tess-accent-text)]" /> Demandas ativas com maior risco previsto
              </p>
              {data.item_forecasts.length === 0 ? (
                <p className="text-xs text-[var(--color-atelier-grafite)]/60">Nenhuma demanda ativa para analisar.</p>
              ) : (
                <div className="space-y-2">
                  {data.item_forecasts.slice(0, 6).map(item => (
                    <Link key={item.work_item_id} href={`/tessera/projects?project_id=${item.project_id || ''}&q=${encodeURIComponent(item.title)}`} className="block rounded-xl border border-[var(--color-atelier-grafite)]/10 p-3 hover:bg-[var(--color-atelier-grafite)]/[0.03] transition">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">{item.title}</p>
                          <p className="text-[11px] text-[var(--color-atelier-grafite)]/60 truncate">
                            {item.project_title} · {item.owner_name || 'Sem responsável'}
                          </p>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${RISK_STYLE[item.risk.risk_level]}`}>
                          Risco {RISK_LABEL[item.risk.risk_level]} ({item.risk.delay_probability_pct}%)
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--color-atelier-grafite)]/75 mt-1.5">
                        Previsão: <strong>{formatMinutesLabel(item.duration.predicted_minutes_p50)}</strong> (prazo seguro: {formatMinutesLabel(item.duration.predicted_minutes_p85)} · ~{item.duration.predicted_lead_days_p85}d)
                      </p>
                      <p className="text-[10px] text-[var(--color-atelier-grafite)]/60 mt-0.5">
                        {item.risk.factors.join(' · ')}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-[var(--color-atelier-grafite)] flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[var(--tess-accent-text)]" /> Tempo típico por tipo de entrega
              </p>
              <div className="space-y-1.5">
                {data.category_benchmarks.slice(0, 6).map(b => (
                  <div key={b.work_type} className="rounded-xl border border-[var(--color-atelier-grafite)]/10 p-2.5 text-[11px] flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{b.label}</p>
                      <p className="text-[10px] text-[var(--color-atelier-grafite)]/60">{b.sample_size} entregas · ~{b.p85_lead_days}d seguros</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold">{formatMinutesLabel(b.p50_minutes)}</p>
                      <p className="text-[10px] text-[var(--color-atelier-grafite)]/60">seguro {formatMinutesLabel(b.p85_minutes)}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
