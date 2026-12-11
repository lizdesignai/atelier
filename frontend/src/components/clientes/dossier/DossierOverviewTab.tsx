"use client";

import { AlertTriangle, Calendar, CheckCircle2, Clock, DollarSign, TrendingUp } from "lucide-react";
import type { ClientDossier } from "@/lib/clients/types";

const formatBRL = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function DossierOverviewTab({ dossier }: { dossier: ClientDossier }) {
  const { summary, healthReasons, bookings, projects } = dossier;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-white/80 border border-black/[0.06]">
          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1">
            <DollarSign size={12} className="text-[var(--color-veronna-navy)]" /> Receita &amp; MRR
          </span>
          <div className="mt-1.5 text-xl font-bold text-[var(--color-veronna-navy)] tabular-nums">
            {formatBRL(summary.totalRevenue)}
          </div>
          <div className="text-[10px] text-gray-500">MRR ativo: {formatBRL(summary.mrr)}</div>
        </div>

        <div className="p-4 rounded-2xl bg-white/80 border border-black/[0.06]">
          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1">
            <Clock size={12} className="text-[#1F513F]" /> Horas &amp; EHR
          </span>
          <div className="mt-1.5 text-xl font-bold text-[#1F513F] tabular-nums">
            {summary.effectiveHourlyRate !== null ? `${formatBRL(summary.effectiveHourlyRate)}/h` : "Sem apontamento"}
          </div>
          <div className="text-[10px] text-gray-500">
            {summary.realHours}h reais / {summary.estimatedHours}h estimadas
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white/80 border border-black/[0.06]">
          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1">
            <TrendingUp size={12} className="text-[var(--color-veronna-bordo)]" /> Margem Operacional
          </span>
          <div className="mt-1.5 text-xl font-bold text-[var(--color-veronna-navy)] tabular-nums">
            {summary.marginPct !== null ? `${summary.marginPct}%` : "—"}
          </div>
          <div className="text-[10px] text-gray-500">
            Custo equipe: {formatBRL(summary.operationalCost)}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white/80 border border-black/[0.06]">
          <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1">
            <CheckCircle2 size={12} className="text-[#1F513F]" /> Valor por Demanda
          </span>
          <div className="mt-1.5 text-xl font-bold text-[var(--color-veronna-navy)] tabular-nums">
            {summary.valuePerDemand !== null ? formatBRL(summary.valuePerDemand) : "—"}
          </div>
          <div className="text-[10px] text-gray-500">
            {summary.deliveredCount} entregues · {summary.openCount} abertas
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 p-5 rounded-2xl bg-white/80 border border-black/[0.06] space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--color-veronna-navy)] flex items-center gap-1.5">
            <AlertTriangle size={13} className="text-[var(--color-veronna-bordo)]" /> Diagnóstico de Saúde
          </h3>
          {healthReasons.length === 0 ? (
            <p className="text-xs text-[#1F513F] bg-[#1F513F]/8 px-3 py-2.5 rounded-xl border border-[#1F513F]/20">
              Operação saudável: entregas em dia, sem bloqueios e sem pendências financeiras.
            </p>
          ) : (
            <ul className="space-y-2">
              {healthReasons.map((reason, idx) => (
                <li key={idx} className="text-xs text-[#640606] bg-[#640606]/8 px-3 py-2 rounded-xl border border-[#640606]/15">
                  • {reason}
                </li>
              ))}
            </ul>
          )}

          {dossier.activeCycle && (
            <div className="pt-2 border-t border-black/[0.05] text-xs space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                Ciclo Presença #{dossier.activeCycle.cycleNumber}
              </span>
              <p className="text-gray-700">
                {dossier.activeCycle.objective || "Objetivo editorial ainda não definido neste ciclo."}
              </p>
            </div>
          )}
        </div>

        <div className="lg:col-span-6 p-5 rounded-2xl bg-white/80 border border-black/[0.06] space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--color-veronna-navy)] flex items-center gap-1.5">
            <Calendar size={13} /> Próximas Reuniões &amp; Captações ({bookings.length})
          </h3>
          {bookings.length === 0 ? (
            <p className="text-xs text-gray-400">Nenhum agendamento encontrado na Agenda ou Analytics.</p>
          ) : (
            <div className="space-y-2">
              {bookings.slice(0, 4).map((b) => (
                <div key={b.id} className="flex items-center justify-between text-xs bg-[#FAF7F2] px-3 py-2 rounded-xl border border-black/[0.04]">
                  <div>
                    <span className="font-semibold text-[var(--color-veronna-navy)]">{b.title}</span>
                    <div className="text-[10px] text-gray-500">
                      {b.kind === "captacao" ? "Captação" : "Reunião"} · {b.assigneeName || "Equipe"}
                    </div>
                  </div>
                  <span className="text-[11px] font-medium text-gray-600 tabular-nums">
                    {new Date(b.startsAt).toLocaleDateString("pt-BR")}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-black/[0.05] text-[11px] text-gray-500">
            {projects.length} projeto(s) vinculado(s) · {dossier.adhocDemands.length} demanda(s) avulsa(s)
          </div>
        </div>
      </div>
    </div>
  );
}
