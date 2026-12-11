"use client";

import { useState } from "react";
import { Check, FileText, Link2, Loader2, Save, Trello } from "lucide-react";
import type { ProjectEconomicsDetail } from "@/lib/clients/types";
import type { ManagedServiceType } from "@/lib/clients/clientAccountMutations";

const MANAGED_PRODUCTS: Array<{ key: ManagedServiceType; label: string; desc: string }> = [
  { key: "Identidade Visual", label: "Identidade Visual", desc: "Projeto de marca e sistema visual" },
  { key: "Gestão de Instagram", label: "Gerenciamento (Instagram)", desc: "Ciclos mensais, pauta e conteúdos" },
  { key: "O Mapa", label: "O Mapa", desc: "Consultoria e posicionamento" },
];

function matchesService(p: ProjectEconomicsDetail, svc: ManagedServiceType): boolean {
  const s = `${p.serviceType} ${p.packageLabel}`.toLowerCase();
  if (svc === "Identidade Visual") return s.includes("identidade");
  if (svc === "Gestão de Instagram") return s.includes("instagram") || s.includes("gestão") || s.includes("pacote");
  return s.includes("mapa");
}

export function SettingsContractsTab({
  clientId,
  projects,
  onReload,
  toast,
}: {
  clientId: string;
  projects: ProjectEconomicsDetail[];
  onReload: () => void;
  toast: (m: string) => void;
}) {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [edits, setEdits] = useState<Record<string, Record<string, string>>>({});

  const getField = (p: ProjectEconomicsDetail, field: string, fallback: string) =>
    edits[p.projectId]?.[field] ?? fallback;

  const setField = (projectId: string, field: string, value: string) =>
    setEdits((prev) => ({
      ...prev,
      [projectId]: { ...(prev[projectId] || {}), [field]: value },
    }));

  const handleToggleProduct = async (svc: ManagedServiceType, currentlyActive: boolean) => {
    setBusyKey(`svc:${svc}`);
    try {
      const res = await fetch(`/api/clients/${clientId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ toggleService: { serviceType: svc, enabled: !currentlyActive } }),
      });
      if (!res.ok) throw new Error("Erro ao alterar serviço.");
      toast(!currentlyActive ? `${svc} ativado para este cliente!` : `${svc} pausado com histórico preservado.`);
      onReload();
    } catch (e: any) {
      toast(e.message || "Falha ao alterar serviço.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveContract = async (p: ProjectEconomicsDetail) => {
    setBusyKey(`proj:${p.projectId}`);
    try {
      const res = await fetch(`/api/clients/${clientId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectUpdate: {
            projectId: p.projectId,
            financial_value: getField(p, "revenue", String(p.revenue)),
            status: getField(p, "status", p.status),
            payment_recurrence: getField(p, "recurrence", p.paymentRecurrence || "Único"),
            payment_method: getField(p, "method", p.paymentMethod || "Transferência Bancária"),
            billing_date: getField(p, "billingDate", p.billingDate || ""),
            contract_start: getField(p, "contractStart", p.contractStart || ""),
            contract_end: getField(p, "contractEnd", p.contractEnd || ""),
            posts_quantity: getField(p, "posts", String(p.postsQuantity ?? 0)),
            videos_quantity: getField(p, "videos", String(p.videosQuantity ?? 0)),
            trello_url: getField(p, "trelloUrl", p.trelloUrl || ""),
            contract_url: getField(p, "contractUrl", p.contractUrl || ""),
          },
        }),
      });
      if (!res.ok) throw new Error("Erro ao salvar contrato.");
      toast(`Contrato "${p.serviceType}" atualizado!`);
      onReload();
    } catch (e: any) {
      toast(e.message || "Erro ao salvar contrato.");
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-4 text-xs">
      {/* PRODUTOS ATIVOS (IDV + GERENCIAMENTO + MAPA) */}
      <div className="p-4 rounded-2xl bg-white/85 border border-black/[0.06] space-y-2.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)] block">
          Serviços Contratados (ative um ou ambos)
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {MANAGED_PRODUCTS.map((prod) => {
            const active = projects.some((p) => matchesService(p, prod.key) && p.status === "active");
            const loading = busyKey === `svc:${prod.key}`;
            return (
              <button
                key={prod.key}
                type="button"
                disabled={Boolean(busyKey)}
                onClick={() => handleToggleProduct(prod.key, active)}
                className={`p-3 rounded-xl border text-left transition flex items-start justify-between gap-2 ${
                  active
                    ? "bg-[var(--color-veronna-navy)] text-white border-[var(--color-veronna-navy)]"
                    : "bg-white text-gray-700 border-black/10 hover:border-[var(--color-veronna-navy)]/40"
                }`}
              >
                <div>
                  <div className="font-semibold text-xs">{prod.label}</div>
                  <div className={`text-[10px] mt-0.5 ${active ? "text-white/75" : "text-gray-400"}`}>
                    {prod.desc}
                  </div>
                </div>
                <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${active ? "bg-white/20" : "bg-gray-100"}`}>
                  {loading ? <Loader2 size={11} className="animate-spin" /> : active ? <Check size={11} /> : null}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* EDITOR INDIVIDUAL DE CADA CONTRATO/PROJETO */}
      {projects.length === 0 ? (
        <div className="p-6 text-center rounded-2xl bg-white/70 border border-black/[0.06] text-gray-500">
          Ative um serviço acima para configurar valores e vigência.
        </div>
      ) : (
        projects.map((p) => {
          const isSaving = busyKey === `proj:${p.projectId}`;
          const isIg = matchesService(p, "Gestão de Instagram");
          return (
            <div key={p.projectId} className="p-4 rounded-2xl bg-white/85 border border-black/[0.06] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.05] pb-2.5">
                <div>
                  <h4 className="font-semibold text-sm text-[var(--color-veronna-navy)]">{p.serviceType}</h4>
                  <span className="text-[10px] text-gray-500">{p.packageLabel}</span>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={getField(p, "status", p.status)}
                    onChange={(e) => setField(p.projectId, "status", e.target.value)}
                    className="bg-[#FAF7F2] border border-black/10 rounded-xl px-2.5 py-1.5 text-[11px] font-bold"
                  >
                    <option value="active">Ativo</option>
                    <option value="paused">Pausado</option>
                    <option value="completed">Concluído</option>
                    <option value="archived">Arquivado</option>
                  </select>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleSaveContract(p)}
                    className="px-3 py-1.5 rounded-xl bg-[var(--color-veronna-navy)] text-white text-[11px] font-bold flex items-center gap-1"
                  >
                    {isSaving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                    Salvar Contrato
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <label className="space-y-1">
                  <span className="text-[10px] font-bold uppercase text-gray-500">Valor (R$)</span>
                  <input type="number" value={getField(p, "revenue", String(p.revenue))} onChange={(e) => setField(p.projectId, "revenue", e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-2 font-bold" />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] font-bold uppercase text-gray-500">Cobrança</span>
                  <select value={getField(p, "recurrence", p.paymentRecurrence || "Único")} onChange={(e) => setField(p.projectId, "recurrence", e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-2">
                    <option value="Mensal">Mensal</option>
                    <option value="Único">Pagamento Único</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] font-bold uppercase text-gray-500">Início Contrato</span>
                  <input type="date" value={getField(p, "contractStart", p.contractStart || "")} onChange={(e) => setField(p.projectId, "contractStart", e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-2" />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] font-bold uppercase text-gray-500">Fim Contrato</span>
                  <input type="date" value={getField(p, "contractEnd", p.contractEnd || "")} onChange={(e) => setField(p.projectId, "contractEnd", e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-2" />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] font-bold uppercase text-gray-500">Dia Cobrança</span>
                  <input type="date" value={getField(p, "billingDate", p.billingDate || "")} onChange={(e) => setField(p.projectId, "billingDate", e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-2" />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] font-bold uppercase text-gray-500">Forma de Pagto</span>
                  <select value={getField(p, "method", p.paymentMethod || "Transferência Bancária")} onChange={(e) => setField(p.projectId, "method", e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-2">
                    <option>Transferência Bancária</option>
                    <option>Pix</option>
                    <option>Cartão de Crédito (Stripe)</option>
                    <option>Dinheiro (Internacional)</option>
                  </select>
                </label>
                {isIg && (
                  <>
                    <label className="space-y-1">
                      <span className="text-[10px] font-bold uppercase text-gray-500">Qtd Posts</span>
                      <input type="number" min="0" value={getField(p, "posts", String(p.postsQuantity ?? 0))} onChange={(e) => setField(p.projectId, "posts", e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-2" />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] font-bold uppercase text-gray-500">Qtd Vídeos</span>
                      <input type="number" min="0" value={getField(p, "videos", String(p.videosQuantity ?? 0))} onChange={(e) => setField(p.projectId, "videos", e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-2" />
                    </label>
                  </>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <label className="space-y-1">
                  <span className="text-[10px] font-bold uppercase text-gray-500 flex items-center gap-1">
                    <Trello size={11} className="text-[#0079BF]" /> Link do Trello
                  </span>
                  <input type="url" value={getField(p, "trelloUrl", p.trelloUrl || "")} onChange={(e) => setField(p.projectId, "trelloUrl", e.target.value)} placeholder="https://trello.com/b/..." className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-2" />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] font-bold uppercase text-gray-500 flex items-center gap-1">
                    <FileText size={11} className="text-[var(--color-veronna-bordo)]" /> Link do Contrato
                  </span>
                  <div className="flex gap-1.5">
                    <input type="url" value={getField(p, "contractUrl", p.contractUrl || "")} onChange={(e) => setField(p.projectId, "contractUrl", e.target.value)} placeholder="https://..." className="flex-1 bg-white border border-gray-200 rounded-xl px-2.5 py-2" />
                    {getField(p, "contractUrl", p.contractUrl || "") && (
                      <a href={getField(p, "contractUrl", p.contractUrl || "")} target="_blank" rel="noreferrer" className="px-2.5 py-2 rounded-xl border border-gray-200 bg-white flex items-center">
                        <Link2 size={12} />
                      </a>
                    )}
                  </div>
                </label>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
