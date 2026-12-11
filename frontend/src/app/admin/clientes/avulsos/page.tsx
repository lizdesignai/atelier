"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { PackagePlus } from "lucide-react";
import type { AdhocDemandItem, ClientPortfolioRow, ProjectEconomicsDetail } from "@/lib/clients/types";
import { NewAdhocDemandModal } from "@/components/clientes/NewAdhocDemandModal";
import { TaskDrawer } from "@/components/tessera/TaskDrawer";

const formatBRL = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function ClientesAvulsosPage() {
  const [items, setItems] = useState<AdhocDemandItem[]>([]);
  const [clients, setClients] = useState<ClientPortfolioRow[]>([]);
  const [projects, setProjects] = useState<ProjectEconomicsDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [isNewOpen, setIsNewOpen] = useState(false);
  const [drawerItemId, setDrawerItemId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [adhocRes, ovRes] = await Promise.all([
        fetch("/api/clients/adhoc"),
        fetch("/api/clients/overview?period=90d"),
      ]);
      if (adhocRes.ok) {
        const j = await adhocRes.json();
        setItems(j.items || []);
      }
      if (ovRes.ok) {
        const j = await ovRes.json();
        setClients(j.data?.clients || []);
        setProjects(j.data?.projectsMatrix || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="flex flex-col gap-3 flex-1 min-h-0 overflow-hidden w-full">
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 text-xs text-gray-600">
          <PackagePlus size={15} className="text-[var(--color-veronna-bordo)]" />
          <span className="font-semibold text-[var(--color-veronna-navy)]">Demandas Avulsas</span>
        </div>

        <button
          type="button"
          onClick={() => setIsNewOpen(true)}
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[var(--color-veronna-navy)] text-white text-xs font-semibold"
        >
          <PackagePlus size={14} /> Nova Demanda Avulsa
        </button>
      </div>

      <div className="flex-1 min-h-0 rounded-2xl bg-white/75 backdrop-blur-xs border border-black/[0.06] overflow-y-auto custom-scrollbar shadow-2xs">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 z-10 bg-white/95 backdrop-blur-md border-b border-black/[0.06] text-[10px] uppercase tracking-wider text-gray-500">
            <tr>
              <th className="py-2.5 px-4">Entrega Avulsa</th>
              <th className="py-2.5 px-4">Cliente</th>
              <th className="py-2.5 px-4">Produção</th>
              <th className="py-2.5 px-4">Horas</th>
              <th className="py-2.5 px-4">Valor</th>
              <th className="py-2.5 px-4">Vencimento / Pagamento</th>
              <th className="py-2.5 px-4 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/[0.04]">
            {loading ? (
              <tr><td colSpan={7} className="py-12 text-center text-gray-400">Carregando demandas avulsas...</td></tr>
            ) : items.length === 0 ? (
              <tr><td colSpan={7} className="py-12 text-center text-gray-400">Nenhuma demanda avulsa registrada ainda.</td></tr>
            ) : (
              items.map((it) => (
                <tr key={it.id} className="hover:bg-white/90 transition">
                  <td className="py-2.5 px-4">
                    <div className="font-semibold text-[var(--color-veronna-navy)]">{it.title}</div>
                    {it.projectTitle && <div className="text-[10px] text-gray-500">{it.projectTitle}</div>}
                  </td>
                  <td className="py-2.5 px-4">
                    {it.clientId ? (
                      <Link href={`/admin/clientes/${it.clientId}`} className="font-medium hover:underline text-[var(--color-veronna-navy)]">
                        {it.clientEmpresa || it.clientName}
                      </Link>
                    ) : it.clientName}
                  </td>
                  <td className="py-2.5 px-4">
                    <span className="px-2 py-0.5 rounded-full bg-gray-100 text-[10px] font-bold uppercase text-gray-700">
                      {it.operationalStatus || "—"}
                    </span>
                    {it.assigneeName && <div className="text-[10px] text-gray-400 mt-0.5">{it.assigneeName}</div>}
                  </td>
                  <td className="py-2.5 px-4 tabular-nums">{it.realHours > 0 ? `${it.realHours}h` : "—"}</td>
                  <td className="py-2.5 px-4 font-bold tabular-nums text-[var(--color-veronna-navy)]">{formatBRL(it.amount)}</td>
                  <td className="py-2.5 px-4 tabular-nums">
                    <div>{it.dueDate.split("-").reverse().join("/")}</div>
                    <div className="text-[10px] uppercase font-bold text-gray-500">{it.financialStatus}</div>
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    {it.workItemId && (
                      <button
                        type="button"
                        onClick={() => setDrawerItemId(it.workItemId)}
                        className="px-2.5 py-1 rounded-lg bg-[var(--color-veronna-navy)]/10 text-[var(--color-veronna-navy)] text-[10px] font-bold"
                      >
                        Abrir Entrega
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <NewAdhocDemandModal
        isOpen={isNewOpen}
        clients={clients}
        projects={projects}
        onClose={() => setIsNewOpen(false)}
        onCreated={loadData}
      />

      <TaskDrawer itemId={drawerItemId} onClose={() => setDrawerItemId(null)} onUpdated={loadData} />
    </div>
  );
}
