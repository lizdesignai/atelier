'use client';

import React, { useState } from 'react';
import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import type { LaunchDossierPayload } from './useLaunchWorkspace';

const fmtBrl = (v: number | null) =>
  v === null ? 'Sem base' : v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const fmtPct = (v: number | null) => (v === null ? 'Sem base' : `${v.toFixed(1)}%`);

export function LaunchKpisTab({
  dossier,
  isSaving,
  onCreateSnapshot,
  onDeleteSnapshot,
}: {
  dossier: LaunchDossierPayload;
  isSaving: boolean;
  onCreateSnapshot: (payload: Record<string, any>) => Promise<boolean>;
  onDeleteSnapshot: (snapshotId: string) => Promise<void>;
}) {
  const [cycleLabel, setCycleLabel] = useState('Ciclo 01');
  const [adSpend, setAdSpend] = useState('');
  const [variableCosts, setVariableCosts] = useState('');
  const [leadsCaptured, setLeadsCaptured] = useState('');
  const [leadsQualified, setLeadsQualified] = useState('');
  const [activated, setActivated] = useState('');
  const [buyersCount, setBuyersCount] = useState('');
  const [ordersCount, setOrdersCount] = useState('');
  const [grossRevenue, setGrossRevenue] = useState('');
  const [refundsCount, setRefundsCount] = useState('');
  const [refundsValue, setRefundsValue] = useState('');
  const [notes, setNotes] = useState('');

  const latest = dossier.kpiSnapshots[0] || null;
  const isManager = dossier.viewer.isManager;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onCreateSnapshot({
      cycle_label: cycleLabel,
      ad_spend: adSpend || 0,
      variable_costs: variableCosts || 0,
      leads_captured: leadsCaptured || 0,
      leads_qualified: leadsQualified || 0,
      activated_participants: activated || 0,
      buyers_count: buyersCount || 0,
      orders_count: ordersCount || buyersCount || 0,
      gross_revenue: grossRevenue || 0,
      refunds_count: refundsCount || 0,
      refunds_value: refundsValue || 0,
      notes,
    });
    if (ok) {
      setNotes('');
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3 overflow-hidden">
      {isManager && (
        <form
          onSubmit={handleSubmit}
          className="lg:w-[360px] shrink-0 rounded-[1.5rem] bg-[var(--panel-bg)] backdrop-blur-2xl border border-[var(--panel-border)] p-4 overflow-y-auto custom-scrollbar space-y-2.5 text-xs"
        >
          <h2 className="font-elegant text-xl text-[var(--color-atelier-grafite)]">Registrar Ciclo Real</h2>
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">
            Fórmula do Blueprint: ROAS positivo sem margem de contribuição positiva destrói caixa.
          </p>

          <label className="block space-y-1">
            <span className="text-[10px] font-bold uppercase text-gray-500">Ciclo / Edição *</span>
            <input required value={cycleLabel} onChange={(e) => setCycleLabel(e.target.value)} className="w-full bg-white/85 dark:bg-white/[0.06] border border-black/10 rounded-xl px-2.5 py-1.5" />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1"><span className="text-[10px] font-bold uppercase text-gray-500">Gasto Mídia (R$)</span><input type="number" step="0.01" min="0" value={adSpend} onChange={(e) => setAdSpend(e.target.value)} className="w-full bg-white/85 dark:bg-white/[0.06] border border-black/10 dark:border-white/12 rounded-xl px-2.5 py-1.5" /></label>
            <label className="space-y-1"><span className="text-[10px] font-bold uppercase text-gray-500">Custos Variáveis (R$)</span><input type="number" step="0.01" min="0" value={variableCosts} onChange={(e) => setVariableCosts(e.target.value)} className="w-full bg-white/85 dark:bg-white/[0.06] border border-black/10 dark:border-white/12 rounded-xl px-2.5 py-1.5" /></label>
            <label className="space-y-1"><span className="text-[10px] font-bold uppercase text-gray-500">Leads Captados</span><input type="number" min="0" value={leadsCaptured} onChange={(e) => setLeadsCaptured(e.target.value)} className="w-full bg-white/85 dark:bg-white/[0.06] border border-black/10 dark:border-white/12 rounded-xl px-2.5 py-1.5" /></label>
            <label className="space-y-1"><span className="text-[10px] font-bold uppercase text-gray-500">Leads Qualificados</span><input type="number" min="0" value={leadsQualified} onChange={(e) => setLeadsQualified(e.target.value)} className="w-full bg-white/85 dark:bg-white/[0.06] border border-black/10 dark:border-white/12 rounded-xl px-2.5 py-1.5" /></label>
            <label className="space-y-1"><span className="text-[10px] font-bold uppercase text-gray-500">Comparecimento/Ativados</span><input type="number" min="0" value={activated} onChange={(e) => setActivated(e.target.value)} className="w-full bg-white/85 dark:bg-white/[0.06] border border-black/10 dark:border-white/12 rounded-xl px-2.5 py-1.5" /></label>
            <label className="space-y-1"><span className="text-[10px] font-bold uppercase text-gray-500">Compradores</span><input type="number" min="0" value={buyersCount} onChange={(e) => setBuyersCount(e.target.value)} className="w-full bg-white/85 dark:bg-white/[0.06] border border-black/10 dark:border-white/12 rounded-xl px-2.5 py-1.5" /></label>
            <label className="space-y-1"><span className="text-[10px] font-bold uppercase text-gray-500">Pedidos</span><input type="number" min="0" value={ordersCount} onChange={(e) => setOrdersCount(e.target.value)} className="w-full bg-white/85 dark:bg-white/[0.06] border border-black/10 dark:border-white/12 rounded-xl px-2.5 py-1.5" /></label>
            <label className="space-y-1"><span className="text-[10px] font-bold uppercase text-gray-500">Receita Bruta (R$)</span><input type="number" step="0.01" min="0" value={grossRevenue} onChange={(e) => setGrossRevenue(e.target.value)} className="w-full bg-white/85 dark:bg-white/[0.06] border border-black/10 dark:border-white/12 rounded-xl px-2.5 py-1.5" /></label>
            <label className="space-y-1"><span className="text-[10px] font-bold uppercase text-gray-500">Qtd Reembolsos</span><input type="number" min="0" value={refundsCount} onChange={(e) => setRefundsCount(e.target.value)} className="w-full bg-white/85 dark:bg-white/[0.06] border border-black/10 dark:border-white/12 rounded-xl px-2.5 py-1.5" /></label>
            <label className="space-y-1"><span className="text-[10px] font-bold uppercase text-gray-500">Valor Reembolsos (R$)</span><input type="number" step="0.01" min="0" value={refundsValue} onChange={(e) => setRefundsValue(e.target.value)} className="w-full bg-white/85 dark:bg-white/[0.06] border border-black/10 dark:border-white/12 rounded-xl px-2.5 py-1.5" /></label>
          </div>

          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Aprendizados, gargalos e hipótese para o próximo ciclo..."
            className="w-full bg-white/85 border border-black/10 rounded-xl px-2.5 py-1.5 resize-none"
          />

          <button
            type="submit"
            disabled={isSaving}
            className="w-full py-2 rounded-xl bg-[var(--color-veronna-navy)] text-[#FAF7F2] font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <Plus size={13} /> Registrar Indicadores Reais
          </button>
        </form>
      )}

      <section className="flex-1 min-w-0 min-h-0 flex flex-col rounded-[1.5rem] bg-[var(--panel-bg)] backdrop-blur-2xl border border-[var(--panel-border)] p-4 overflow-y-auto custom-scrollbar space-y-4">
        {!latest ? (
          <div className="flex-1 flex items-center justify-center text-xs italic text-[var(--color-atelier-grafite)]/55 p-8 text-center">
            Nenhum ciclo de indicadores registrado ainda. Preencha os números observados para apurar CPL, CAC, ROAS e Margem de Contribuição.
          </div>
        ) : (
          <>
            {latest.computed.roasMarginWarning && (
              <div className="p-3 rounded-xl bg-rose-500/12 border border-rose-500/35 flex items-start gap-2 text-xs text-rose-800 dark:text-rose-200">
                <AlertTriangle size={15} className="shrink-0 mt-0.5" />
                <div>
                  <strong>Alerta de Margem (Regra Inegociável):</strong> ROAS de{' '}
                  <strong>{latest.computed.roas?.toFixed(2)}x</strong>, porém a Margem de Contribuição está em{' '}
                  <strong>{fmtBrl(latest.computed.contributionMarginValue)}</strong> após custos variáveis e reembolsos.
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { label: 'CPL', value: fmtBrl(latest.computed.cpl) },
                { label: 'Qualificação', value: fmtPct(latest.computed.qualificationRate) },
                { label: 'Conversão', value: fmtPct(latest.computed.conversionRate) },
                { label: 'Ticket Médio', value: fmtBrl(latest.computed.avgTicket) },
                { label: 'CAC', value: fmtBrl(latest.computed.cac) },
                { label: 'ROAS', value: latest.computed.roas === null ? 'Sem base' : `${latest.computed.roas.toFixed(2)}x` },
                { label: 'Margem Contrib.', value: `${fmtBrl(latest.computed.contributionMarginValue)} (${fmtPct(latest.computed.contributionMarginPct)})` },
                { label: 'Reembolso', value: fmtPct(latest.computed.refundRate) },
              ].map((m) => (
                <div key={m.label} className="p-3 rounded-xl bg-white/80 dark:bg-white/[0.04] border border-black/[0.06]">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/55 block">
                    {m.label}
                  </span>
                  <span className="font-elegant text-lg text-[var(--color-atelier-grafite)] tabular-nums block mt-0.5">
                    {m.value}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <h3 className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--color-atelier-grafite)]/55">
                Histórico de Ciclos Registrados ({dossier.kpiSnapshots.length})
              </h3>
              <div className="space-y-2">
                {dossier.kpiSnapshots.map((s) => (
                  <div key={s.id} className="p-3 rounded-xl bg-white/75 dark:bg-white/[0.04] border border-black/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-bold text-[var(--color-atelier-grafite)]">
                        {s.cycle_label} · <span className="font-normal text-gray-500">{s.recorded_at}</span>
                      </div>
                      <div className="text-[11px] text-[var(--color-atelier-grafite)]/70 tabular-nums">
                        Mídia: {fmtBrl(s.ad_spend)} · Leads: {s.leads_captured} · Vendas: {s.buyers_count} · Receita Líq.: {fmtBrl(s.computed.netRevenue)} · Margem: {fmtBrl(s.computed.contributionMarginValue)}
                      </div>
                      {s.notes && <p className="text-[11px] italic text-gray-500 mt-0.5">{s.notes}</p>}
                    </div>
                    {isManager && (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => onDeleteSnapshot(s.id)}
                        className="p-1.5 rounded-lg text-rose-700 hover:bg-rose-500/10 cursor-pointer"
                        title="Remover ciclo"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
