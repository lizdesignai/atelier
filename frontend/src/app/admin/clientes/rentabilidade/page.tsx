"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock, TrendingUp } from "lucide-react";
import type { ClientsPortfolioOverview } from "@/lib/clients/types";
import { useClientsPeriod } from "@/components/clientes/ClientsPeriodContext";
import { ClientAvatar } from "@/components/clientes/ClientAvatar";

const formatBRL = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function RentabilidadeProjetosPage() {
  const { period } = useClientsPeriod();
  const [overview, setOverview] = useState<ClientsPortfolioOverview | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/clients/overview?period=${period}`)
      .then((r) => r.json())
      .then((j) => setOverview(j.data || null))
      .finally(() => setLoading(false));
  }, [period]);

  const rows = [...(overview?.projectsMatrix || [])].sort(
    (a, b) => b.realHours - a.realHours || b.recognizedRevenue - a.recognizedRevenue,
  );

  return (
    <div className="flex flex-col gap-3 flex-1 min-h-0 overflow-hidden w-full">
      <div className="flex items-center gap-2 text-xs text-gray-600 shrink-0">
        <TrendingUp size={14} className="text-[var(--color-veronna-bordo)]" />
        <span className="font-semibold text-[var(--color-veronna-navy)]">
          Horas Trabalhadas &amp; Lucro por Projeto
        </span>
      </div>

      <div className="flex-1 min-h-0 rounded-2xl bg-white/75 backdrop-blur-xs border border-black/[0.06] overflow-y-auto custom-scrollbar shadow-2xs">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 z-10 bg-white/95 backdrop-blur-md border-b border-black/[0.06] text-[10px] uppercase tracking-wider text-gray-500">
            <tr>
              <th className="py-2.5 px-4">Projeto / Cliente</th>
              <th className="py-2.5 px-4">Responsável</th>
              <th className="py-2.5 px-4">Andamento</th>
              <th className="py-2.5 px-4">Horas</th>
              <th className="py-2.5 px-4">Receita</th>
              <th className="py-2.5 px-4">Valor / Entrega</th>
              <th className="py-2.5 px-4">Valor / Hora</th>
              <th className="py-2.5 px-4">Margem</th>
              <th className="py-2.5 px-4 text-right">Conta</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/[0.04]">
            {loading ? (
              <tr><td colSpan={9} className="py-12 text-center text-gray-400">Calculando horas e lucro...</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={9} className="py-12 text-center text-gray-400">Nenhum projeto encontrado.</td></tr>
            ) : (
              rows.map((p) => (
                <tr key={p.projectId} className="hover:bg-white/90 transition">
                  <td className="py-2.5 px-4">
                    <div className="font-semibold text-[var(--color-veronna-navy)]">{p.title}</div>
                    <div className="text-[10px] text-gray-500 uppercase">{p.packageLabel} · {p.status}</div>
                  </td>
                  <td className="py-2.5 px-4 text-gray-700">
                    {p.leadCollaborator ? (
                      <div className="inline-flex items-center gap-2">
                        <ClientAvatar name={p.leadCollaborator.name} avatarUrl={p.leadCollaborator.avatarUrl} size="xs" />
                        <span>{p.leadCollaborator.name} ({p.leadCollaborator.hours}h)</span>
                      </div>
                    ) : (
                      <span className="text-gray-400">Sem apontamento</span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 tabular-nums">
                    <div className="font-semibold">{p.progressPct}%</div>
                    <div className="text-[10px] text-gray-400">{p.deliveredCount}/{p.totalDemandsCount} entregas</div>
                  </td>
                  <td className="py-2.5 px-4 tabular-nums">
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Clock size={11} className="text-gray-400" /> {p.realHours}h
                    </span>
                    <div className="text-[10px] text-gray-400">Est: {p.estimatedHours}h</div>
                  </td>
                  <td className="py-2.5 px-4 font-semibold tabular-nums">{formatBRL(p.recognizedRevenue)}</td>
                  <td className="py-2.5 px-4 tabular-nums">
                    {p.valuePerDemand !== null ? formatBRL(p.valuePerDemand) : <span className="text-gray-400 italic">—</span>}
                  </td>
                  <td className="py-2.5 px-4 tabular-nums font-semibold text-[#1F513F]">
                    {p.effectiveHourlyRate !== null ? `${formatBRL(p.effectiveHourlyRate)}/h` : <span className="text-gray-400 font-normal italic">—</span>}
                  </td>
                  <td className="py-2.5 px-4 tabular-nums">
                    {p.marginPct !== null ? (
                      <span className={`font-bold ${p.marginPct < 0 ? "text-[#640606]" : p.marginPct < 30 ? "text-amber-700" : "text-[#1F513F]"}`}>
                        {p.marginPct}% ({formatBRL(p.marginValue)})
                      </span>
                    ) : "—"}
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    {p.clientId && (
                      <Link href={`/admin/clientes/${p.clientId}`} className="inline-flex items-center gap-1 text-[var(--color-veronna-navy)] font-semibold hover:underline">
                        Abrir <ArrowRight size={12} />
                      </Link>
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
