"use client";

import { PlusCircle, Receipt } from "lucide-react";
import type { ClientDossier } from "@/lib/clients/types";

const formatBRL = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function DossierFinanceTab({
  dossier,
  onNewAdhoc,
  onOpenTesseraItem,
}: {
  dossier: ClientDossier;
  onNewAdhoc: () => void;
  onOpenTesseraItem: (id: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white/80 p-4 rounded-2xl border border-black/[0.06]">
        <div>
          <h3 className="font-elegant text-lg text-[var(--color-veronna-navy)] flex items-center gap-2">
            <Receipt size={17} className="text-[var(--color-veronna-bordo)]" /> Lançamentos &amp; Recebíveis
          </h3>
          <p className="text-xs text-gray-500">
            Contratos recorrentes, demandas avulsas e histórico de pagamentos.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewAdhoc}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--color-veronna-navy)] text-white text-xs font-semibold"
        >
          <PlusCircle size={14} /> Nova Demanda Avulsa
        </button>
      </div>

      {/* Demandas Avulsas */}
      {dossier.adhocDemands.length > 0 && (
        <div className="p-4 rounded-2xl bg-white/85 border border-black/[0.06] space-y-2.5">
          <h4 className="text-[11px] font-bold uppercase tracking-wider text-[var(--color-veronna-bordo)]">
            Demandas Avulsas Vinculadas ({dossier.adhocDemands.length})
          </h4>
          <div className="divide-y divide-black/[0.04]">
            {dossier.adhocDemands.map((a) => (
              <div key={a.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-semibold text-[var(--color-veronna-navy)]">{a.title}</div>
                  <div className="text-[10px] text-gray-500">
                    Vencimento: {a.dueDate.split("-").reverse().join("/")} · B&amp;P: {a.financialStatus}
                    {a.operationalStatus ? ` · Tessera: ${a.operationalStatus}` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold tabular-nums">{formatBRL(a.amount)}</span>
                  {a.workItemId && (
                    <button
                      type="button"
                      onClick={() => onOpenTesseraItem(a.workItemId!)}
                      className="px-2.5 py-1 rounded-lg bg-[var(--color-veronna-navy)]/10 text-[var(--color-veronna-navy)] text-[10px] font-bold"
                    >
                      Abrir Entrega
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Lançamentos financeiros gerais */}
      <div className="rounded-2xl bg-white/85 border border-black/[0.06] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF7F2] border-b border-black/[0.05] text-[10px] uppercase tracking-wider text-gray-500">
              <tr>
                <th className="py-3 px-4">Título</th>
                <th className="py-3 px-4">Origem</th>
                <th className="py-3 px-4">Vencimento</th>
                <th className="py-3 px-4">Valor</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.04]">
              {dossier.financialEntries.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-gray-400">
                    Nenhum lançamento financeiro no B&amp;P para este período.
                  </td>
                </tr>
              ) : (
                dossier.financialEntries.map((fe) => (
                  <tr key={fe.id} className="hover:bg-[#FAF7F2]/60">
                    <td className="py-3 px-4 font-medium text-[var(--color-veronna-navy)]">{fe.title}</td>
                    <td className="py-3 px-4 uppercase text-[10px] text-gray-500">{fe.source}</td>
                    <td className="py-3 px-4 tabular-nums">{fe.dueDate.split("-").reverse().join("/")}</td>
                    <td className="py-3 px-4 font-semibold tabular-nums">{formatBRL(fe.amount)}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${fe.status === "paid" ? "bg-[#1F513F]/10 text-[#1F513F]" : "bg-amber-500/10 text-amber-800"}`}>
                        {fe.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
