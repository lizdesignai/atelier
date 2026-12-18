"use client";

import { useState } from "react";
import { Check, FileText, Link2, Loader2, Save, Trello } from "lucide-react";
import { toIsoDateOnly } from "@/lib/dateInput";
import type { ProjectEconomicsDetail } from "@/lib/clients/types";
import type { ManagedServiceType } from "@/lib/clients/clientAccountMutations";
import type { LaunchPackageScope, LaunchScheduleModality } from "@/lib/launch/launchTypes";
import { LaunchScopeFields } from "@/components/clientes/LaunchScopeFields";

const MANAGED_PRODUCTS: Array<{ key: ManagedServiceType; label: string; desc: string }> = [
  { key: "Identidade Visual", label: "Identidade Visual", desc: "Projeto de marca e sistema visual" },
  { key: "Gestão de Instagram", label: "Gerenciamento (Instagram)", desc: "Ciclos mensais, pauta e conteúdos" },
  { key: "O Mapa", label: "O Mapa", desc: "Consultoria e posicionamento" },
  { key: "Gestão de Tráfego", label: "Gestão de Tráfego", desc: "Adicional mensal · gera demandas auto" },
  { key: "Fórmula de Lançamento", label: "Fórmula de Lançamento", desc: "Sistema SLA 00–09 + Mesa de Lançamento" },
];

function isTrafficText(text: string): boolean {
  return /tr[aá]fego/.test(text.toLowerCase());
}

function isLaunchText(text: string): boolean {
  return /lan[cç]amento/.test(text.toLowerCase());
}

function matchesService(p: ProjectEconomicsDetail, svc: ManagedServiceType): boolean {
  const s = `${p.serviceType} ${p.packageLabel}`.toLowerCase();
  if (svc === "Gestão de Tráfego") return isTrafficText(s);
  if (svc === "Fórmula de Lançamento") return isLaunchText(s);
  if (svc === "Identidade Visual") return s.includes("identidade");
  if (svc === "Gestão de Instagram") {
    return !isTrafficText(s) && !isLaunchText(s) && (s.includes("instagram") || s.includes("gestão") || s.includes("pacote"));
  }
  return s.includes("mapa");
}

function formatBrl(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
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
  const [showTrafficPrompt, setShowTrafficPrompt] = useState(false);
  const [trafficAddonValue, setTrafficAddonValue] = useState("1500");
  const [showLaunchPrompt, setShowLaunchPrompt] = useState(false);
  const [launchValue, setLaunchValue] = useState("3500");
  const [launchScope, setLaunchScope] = useState<LaunchPackageScope>("full_cycle");
  const [launchModality, setLaunchModality] = useState<LaunchScheduleModality>("estruturante");

  const activeProjects = projects.filter((p) => p.status === "active");
  const activePackageTotal = activeProjects.reduce((acc, p) => {
    const editedRev = edits[p.projectId]?.revenue;
    const val = editedRev !== undefined ? Number(editedRev) : Number(p.revenue || 0);
    return acc + (Number.isFinite(val) ? Math.max(0, val) : 0);
  }, 0);
  const activeTrafficTotal = activeProjects
    .filter((p) => matchesService(p, "Gestão de Tráfego"))
    .reduce((acc, p) => {
      const editedRev = edits[p.projectId]?.revenue;
      const val = editedRev !== undefined ? Number(editedRev) : Number(p.revenue || 0);
      return acc + (Number.isFinite(val) ? Math.max(0, val) : 0);
    }, 0);

  const getField = (p: ProjectEconomicsDetail, field: string, fallback: string) =>
    edits[p.projectId]?.[field] ?? fallback;

  const setField = (projectId: string, field: string, value: string) =>
    setEdits((prev) => ({
      ...prev,
      [projectId]: { ...(prev[projectId] || {}), [field]: value },
    }));

  const handleToggleProduct = async (
    svc: ManagedServiceType,
    currentlyActive: boolean,
    financialValue?: number,
    extra?: { launchScope?: LaunchPackageScope; launchModality?: LaunchScheduleModality },
  ) => {
    if (svc === "Gestão de Tráfego" && !currentlyActive && financialValue === undefined) {
      setShowTrafficPrompt(true);
      return;
    }
    if (svc === "Fórmula de Lançamento" && !currentlyActive && financialValue === undefined) {
      setShowLaunchPrompt(true);
      return;
    }
    setBusyKey(`svc:${svc}`);
    try {
      const res = await fetch(`/api/clients/${clientId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toggleService: {
            serviceType: svc,
            enabled: !currentlyActive,
            ...(financialValue !== undefined ? { financialValue } : {}),
            ...(extra?.launchScope ? { launchScope: extra.launchScope } : {}),
            ...(extra?.launchModality ? { launchModality: extra.launchModality } : {}),
          },
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || "Erro ao alterar serviço.");
      setShowTrafficPrompt(false);
      setShowLaunchPrompt(false);
      toast(
        !currentlyActive
          ? svc === "Gestão de Tráfego"
            ? "Gestão de Tráfego ativada! Demandas mensais geradas no Tessera."
            : svc === "Fórmula de Lançamento"
              ? "Fórmula de Lançamento ativada! Macrofases e Mesa de Lançamento inicializadas."
              : `${svc} ativado para este cliente!`
          : `${svc} pausado com histórico preservado.`,
      );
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
            billing_date: toIsoDateOnly(getField(p, "billingDate", toIsoDateOnly(p.billingDate) ?? "")) ?? "",
            contract_start: toIsoDateOnly(getField(p, "contractStart", toIsoDateOnly(p.contractStart) ?? "")) ?? "",
            contract_end: toIsoDateOnly(getField(p, "contractEnd", toIsoDateOnly(p.contractEnd) ?? "")) ?? "",
            posts_quantity: getField(p, "posts", String(p.postsQuantity ?? 0)),
            videos_quantity: getField(p, "videos", String(p.videosQuantity ?? 0)),
            trello_url: getField(p, "trelloUrl", p.trelloUrl || ""),
            contract_url: getField(p, "contractUrl", p.contractUrl || ""),
          },
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.error || "Erro ao salvar contrato.");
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
      {/* RESUMO DO PACOTE ATIVO */}
      <div className="p-4 rounded-2xl bg-white/95 border border-[var(--color-veronna-navy)]/15 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)] block">
            Valor Consolidado do Pacote ({activeProjects.length} serviço{activeProjects.length === 1 ? "" : "s"} ativo{activeProjects.length === 1 ? "" : "s"})
          </span>
          <div className="font-elegant text-2xl text-[var(--color-veronna-grafite)] leading-tight mt-0.5 tabular-nums">
            {formatBrl(activePackageTotal)}
          </div>
        </div>
        {activeTrafficTotal > 0 && (
          <div className="text-right">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#0369A1] block">
              Inclui Adicional de Tráfego
            </span>
            <span className="text-xs font-bold text-[#0369A1] tabular-nums">
              +{formatBrl(activeTrafficTotal)}/mês
            </span>
          </div>
        )}
      </div>

      {/* PRODUTOS ATIVOS (IDV + GERENCIAMENTO + MAPA + TRÁFEGO) */}
      <div className="p-4 rounded-2xl bg-white/85 border border-black/[0.06] space-y-2.5">
        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)] block">
          Serviços Contratados (ative os produtos do pacote)
        </span>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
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

        {showTrafficPrompt && (
          <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#0369A1]/25 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="space-y-1 flex-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#0369A1] block">
                Ativar Adicional · Gestão de Tráfego Pago
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="0"
                  step="50"
                  value={trafficAddonValue}
                  onChange={(e) => setTrafficAddonValue(e.target.value)}
                  placeholder="Valor mensal (R$)"
                  className="w-40 bg-white border border-gray-200 rounded-xl px-3 py-1.5 font-bold text-xs"
                />
                <span className="text-[11px] text-gray-600 tabular-nums">
                  Novo total do pacote:{" "}
                  <strong className="text-[var(--color-veronna-navy)]">
                    {formatBrl(activePackageTotal + Math.max(0, Number(trafficAddonValue) || 0))}
                  </strong>
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowTrafficPrompt(false)}
                className="px-3 py-1.5 rounded-xl bg-white border border-gray-200 text-[11px] font-semibold text-gray-600"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busyKey === "svc:Gestão de Tráfego"}
                onClick={() =>
                  handleToggleProduct("Gestão de Tráfego", false, Math.max(0, Number(trafficAddonValue) || 0))
                }
                className="px-3.5 py-1.5 rounded-xl bg-[#0369A1] text-white text-[11px] font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                {busyKey === "svc:Gestão de Tráfego" && <Loader2 size={11} className="animate-spin" />}
                <span>Ativar e Gerar Demandas Mensais</span>
              </button>
            </div>
          </div>
        )}

        {showLaunchPrompt && (
          <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#7C2D12]/25 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#7C2D12]">
                Ativar Fórmula de Lançamento (SLA)
              </span>
              <span className="text-[11px] text-gray-600 tabular-nums">
                Novo total do pacote:{" "}
                <strong className="text-[var(--color-veronna-navy)]">
                  {formatBrl(activePackageTotal + Math.max(0, Number(launchValue) || 0))}
                </strong>
              </span>
            </div>
            <LaunchScopeFields
              scope={launchScope}
              modality={launchModality}
              onChangeScope={setLaunchScope}
              onChangeModality={setLaunchModality}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <input
                type="number"
                min="0"
                step="100"
                value={launchValue}
                onChange={(e) => setLaunchValue(e.target.value)}
                placeholder="Valor do Lançamento (R$)"
                className="w-44 bg-white border border-gray-200 rounded-xl px-3 py-1.5 font-bold text-xs"
              />
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowLaunchPrompt(false)}
                  className="px-3 py-1.5 rounded-xl bg-white border border-gray-200 text-[11px] font-semibold text-gray-600"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={busyKey === "svc:Fórmula de Lançamento"}
                  onClick={() =>
                    handleToggleProduct("Fórmula de Lançamento", false, Math.max(0, Number(launchValue) || 0), {
                      launchScope,
                      launchModality,
                    })
                  }
                  className="px-3.5 py-1.5 rounded-xl bg-[#7C2D12] text-white text-[11px] font-bold flex items-center gap-1.5 disabled:opacity-50"
                >
                  {busyKey === "svc:Fórmula de Lançamento" && <Loader2 size={11} className="animate-spin" />}
                  <span>Ativar &amp; Criar Macrofases</span>
                </button>
              </div>
            </div>
          </div>
        )}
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
                  <input type="date" value={getField(p, "contractStart", toIsoDateOnly(p.contractStart) ?? "")} onChange={(e) => setField(p.projectId, "contractStart", e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-2" />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] font-bold uppercase text-gray-500">Fim Contrato</span>
                  <input type="date" value={getField(p, "contractEnd", toIsoDateOnly(p.contractEnd) ?? "")} onChange={(e) => setField(p.projectId, "contractEnd", e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-2" />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] font-bold uppercase text-gray-500">Dia Cobrança</span>
                  <input type="date" value={getField(p, "billingDate", toIsoDateOnly(p.billingDate) ?? "")} onChange={(e) => setField(p.projectId, "billingDate", e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-2" />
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
