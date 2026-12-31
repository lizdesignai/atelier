"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { Building, Compass, Plus, Search, Tag, Users } from "lucide-react";
import { AtelierEditorialLoader } from "@/components/shared/AtelierEditorialLoader";
import { dbDelete, dbUpdate } from "@/lib/dbClient";
import { useGlobalStore } from "@/contexts/GlobalStore";
import { NotificationEngine } from "@/lib/NotificationEngine";
import type { ClientPortfolioRow, ClientsPortfolioOverview } from "@/lib/clients/types";
import { useClientsPeriod } from "@/components/clientes/ClientsPeriodContext";
import {
  ClientPortfolioTable,
  type ClientSortKey,
  type SortDirection,
} from "@/components/clientes/ClientPortfolioTable";
import { ClientTagBadge } from "@/components/clientes/ClientTagBadge";
import { ClientTagsManagerModal } from "@/components/clientes/ClientTagsManagerModal";
import { NewProjectModal } from "@/components/clientes/NewProjectModal";
import { NewAgencyModal } from "@/components/clientes/NewAgencyModal";
import { EditContractModal } from "@/components/clientes/EditContractModal";
import { TrelloEmbedModal } from "@/components/clientes/TrelloEmbedModal";
import { AccessCredentialsModal, type AccessPopupPayload } from "@/components/clientes/AccessCredentialsModal";

const ConsultoriaModal = dynamic(() => import("./views/Consultoria"), { ssr: false });
const ClientSettingsModal = dynamic(() => import("./views/ClientSettingsModal"), { ssr: false });
const NovoClienteModal = dynamic(() => import("./views/NovoClienteModal"), { ssr: false });

const toast = (msg: string) => window.dispatchEvent(new CustomEvent("showToast", { detail: msg }));
const formatBRL = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const HEALTH_WEIGHT: Record<string, number> = { critico: 0, atencao: 1, saudavel: 2 };

export default function BaseClientesPage() {
  const { refreshGlobalData } = useGlobalStore();
  const { period } = useClientsPeriod();
  const [overview, setOverview] = useState<ClientsPortfolioOverview | null>(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"clients" | "leads" | "agencies">("clients");
  const [healthFilter, setHealthFilter] = useState<"all" | "saudavel" | "atencao" | "critico">("all");
  const [selectedTagId, setSelectedTagId] = useState<string>("");
  const [sortKey, setSortKey] = useState<ClientSortKey>("revenue");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  const [isNewProjectOpen, setIsNewProjectOpen] = useState(false);
  const [initialClientForProject, setInitialClientForProject] = useState<string | undefined>();
  const [initialServiceForProject, setInitialServiceForProject] = useState<
    "Identidade Visual" | "Gestão de Instagram" | "O Mapa" | "Gestão de Tráfego" | "Fórmula de Lançamento" | undefined
  >();
  const [isAgencyOpen, setIsAgencyOpen] = useState(false);
  const [isNovoClienteOpen, setIsNovoClienteOpen] = useState(false);
  const [isConsultoriaOpen, setIsConsultoriaOpen] = useState(false);
  const [isTagsModalOpen, setIsTagsModalOpen] = useState(false);
  const [settingsClient, setSettingsClient] = useState<any>(null);
  const [editContractRow, setEditContractRow] = useState<any>(null);
  const [trelloEntity, setTrelloEntity] = useState<{ name: string; trelloUrl: string } | null>(null);
  const [accessPopup, setAccessPopup] = useState<AccessPopupPayload | null>(null);

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/clients/overview?period=${period}`);
      if (!res.ok) throw new Error("Falha ao carregar carteira.");
      const json = await res.json();
      setOverview(json.data);
    } catch {
      toast("Erro ao carregar carteira de clientes.");
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const reloadAll = () => {
    refreshGlobalData();
    fetchOverview();
  };

  const handleSort = (key: ClientSortKey) => {
    if (sortKey === key) setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
    else {
      setSortKey(key);
      setSortDirection(key === "name" ? "asc" : "desc");
    }
  };

  const openNewProject = (
    clientId?: string,
    service?: "Identidade Visual" | "Gestão de Instagram" | "O Mapa" | "Gestão de Tráfego" | "Fórmula de Lançamento",
  ) => {
    setInitialClientForProject(clientId);
    setInitialServiceForProject(service);
    setIsNewProjectOpen(true);
  };

  const filteredAndSortedClients = useMemo(() => {
    if (!overview) return [];
    const q = search.trim().toLowerCase();
    const list = overview.clients.filter((c) => {
      if (healthFilter !== "all" && c.healthStatus !== healthFilter) return false;
      if (selectedTagId && !c.tags.some((t) => t.id === selectedTagId)) return false;
      if (!q) return true;
      return (
        c.nome.toLowerCase().includes(q) ||
        (c.empresa || "").toLowerCase().includes(q) ||
        (c.email || "").toLowerCase().includes(q) ||
        c.primaryService.toLowerCase().includes(q)
      );
    });

    const mult = sortDirection === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortKey === "name") return (a.empresa || a.nome).localeCompare(b.empresa || b.nome, "pt-BR") * mult;
      if (sortKey === "health") {
        const diff = (HEALTH_WEIGHT[a.healthStatus] ?? 2) - (HEALTH_WEIGHT[b.healthStatus] ?? 2);
        if (diff !== 0) return diff * mult;
      }
      if (sortKey === "hours" && a.realHours !== b.realHours) return (a.realHours - b.realHours) * mult;
      if (sortKey === "ehr") {
        const ae = a.effectiveHourlyRate ?? -1;
        const be = b.effectiveHourlyRate ?? -1;
        if (ae !== be) return (ae - be) * mult;
      }
      if (sortKey === "revenue") {
        const ar = Math.max(a.totalRevenue, a.mrr);
        const br = Math.max(b.totalRevenue, b.mrr);
        if (ar !== br) return (ar - br) * mult;
        if (a.realHours !== b.realHours) return (a.realHours - b.realHours) * mult;
        if (a.openCount !== b.openCount) return (a.openCount - b.openCount) * mult;
      }
      return (a.empresa || a.nome).localeCompare(b.empresa || b.nome, "pt-BR");
    });
  }, [overview, search, healthFilter, selectedTagId, sortKey, sortDirection]);

  const legacySpecialRows = useMemo(() => {
    if (!overview) return [];
    const q = search.trim().toLowerCase();
    return (overview.enrichedProjects || [])
      .filter((r) => {
        if (viewMode === "leads" && !r.isLead) return false;
        if (viewMode === "agencies" && !r.isAgency) return false;
        if (!q) return true;
        return (r.profiles?.nome || "").toLowerCase().includes(q) || (r.profiles?.empresa || "").toLowerCase().includes(q);
      })
      .sort((a, b) => (a.profiles?.nome || "").localeCompare(b.profiles?.nome || "", "pt-BR"));
  }, [overview, search, viewMode]);

  const handleGenerateAccess = async (c: ClientPortfolioRow) => {
    if (!c.email) return toast("Cadastre o e-mail do cliente em Cadastro da Conta antes de gerar acesso.");
    try {
      const res = await fetch("/api/auth/invite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome: c.nome, email: c.email, empresa: c.empresa || "", role: "client", skipProjectCreation: true, allowExisting: true, regeneratePassword: true }),
      });
      const data = await res.json();
      if (res.ok && data.defaultPassword) {
        setAccessPopup({ email: c.email, pass: data.defaultPassword, nome: c.nome, service: c.primaryService });
        toast("Credenciais geradas!");
      } else toast(data.error || "Não foi possível gerar acesso.");
    } catch {
      toast("Erro ao gerar acesso.");
    }
  };

  const handleContractAction = async (action: string, row: any) => {
    if (action === "Suspender" && window.confirm("Suspender operação?")) {
      if (row.isAgency) await dbUpdate("agencies", { id: row.client_id }, { status: "archived" });
      else {
        await dbUpdate("projects", { id: row.id }, { status: "archived" });
        await NotificationEngine.notifyUser(row.client_id, "⏸️ Operação Suspensa", "Seu acesso foi temporariamente suspenso.", "warning");
      }
      toast("Operação suspensa.");
      reloadAll();
    } else if (action === "Reativar" && window.confirm("Reativar operação?")) {
      if (row.isAgency) await dbUpdate("agencies", { id: row.client_id }, { status: "active" });
      else await fetch(`/api/projects/${row.id}/reactivate`, { method: "POST" });
      toast("Operação reativada.");
      reloadAll();
    } else if (action === "Apagar" && window.confirm("ATENÇÃO: Apagar permanentemente?")) {
      if (row.isAgency) await dbDelete("agencies", { id: row.client_id });
      else if (row.isLead) await dbDelete("leads", { id: row.client_id });
      else await dbDelete("projects", { id: row.id });
      toast("Registro removido.");
      reloadAll();
    }
  };

  const handleConvertLead = async (row: any) => {
    try {
      const res = await fetch("/api/mapa/convert-lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lead_id: String(row.id).replace("lead-native-", "").replace("lead-", ""), email: row.profiles?.email || row.email, nome: row.profiles?.nome, nicho: row.profiles?.empresa }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setAccessPopup({ email: data.data.login, pass: data.data.senha_padrao, nome: row.profiles?.nome || "Cliente", service: "O Mapa" });
      toast("Lead convertido para O Mapa!");
      reloadAll();
    } catch (e: any) {
      toast(e.message || "Erro ao converter lead.");
    }
  };

  const handleToggleClientTag = async (client: ClientPortfolioRow, tagId: string) => {
    const curIds = client.tags.map((t) => t.id);
    const nextIds = curIds.includes(tagId)
      ? curIds.filter((id) => id !== tagId)
      : [...curIds, tagId];
    const res = await fetch(`/api/clients/${client.clientId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tagIds: nextIds }),
    });
    if (res.ok) {
      toast("Etiquetas atualizadas!");
      fetchOverview();
    } else {
      toast("Erro ao atualizar etiquetas.");
    }
  };

  const s = overview?.summary;
  const totalHealth = Math.max(1, (s?.healthyCount || 0) + (s?.attentionCount || 0) + (s?.criticalCount || 0));

  return (
    <div className="flex flex-col gap-2.5 lg:flex-1 lg:min-h-0 lg:overflow-hidden w-full">
      {/* INDICADORES SOLTOS SOBRE O FUNDO EDITORIAL (SEM CAIXA) */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1 py-0.5 shrink-0">
        <div className="flex flex-wrap items-center gap-4 sm:gap-5">
          <div className="flex items-baseline gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/55">Mensalidade</span>
            <span className="font-elegant text-xl font-semibold text-[var(--color-atelier-grafite)] tabular-nums leading-none">
              {s ? formatBRL(s.totalMrr) : "—"}
            </span>
            <span className="text-[11px] font-medium text-[var(--color-atelier-grafite)]/55 tabular-nums">
              {s ? `· ${s.activeClientsCount} ativos` : ""}
            </span>
          </div>

          <span className="h-4 w-px bg-[var(--color-atelier-grafite)]/15 hidden sm:block" />

          <div className="flex items-baseline gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/55">Valor / Hora</span>
            <span className="font-elegant text-xl font-semibold text-[#1F513F] dark:text-emerald-400 tabular-nums leading-none">
              {s?.avgEffectiveHourlyRate ? `${formatBRL(s.avgEffectiveHourlyRate)}/h` : "—"}
            </span>
            <span className="text-[11px] font-medium text-[var(--color-atelier-grafite)]/55 tabular-nums">
              {s ? `· ${s.totalRealHours}h` : ""}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="w-20 sm:w-24 h-1.5 rounded-full bg-[var(--color-atelier-grafite)]/12 overflow-hidden flex">
            <div style={{ width: `${((s?.healthyCount || 0) / totalHealth) * 100}%` }} className="bg-[#1F513F] transition-all" />
            <div style={{ width: `${((s?.attentionCount || 0) / totalHealth) * 100}%` }} className="bg-amber-500 transition-all" />
            <div style={{ width: `${((s?.criticalCount || 0) / totalHealth) * 100}%` }} className="bg-[#640606] transition-all" />
          </div>
          <div className="flex items-center gap-2.5 text-[11px] tabular-nums">
            <button type="button" onClick={() => setHealthFilter(healthFilter === "saudavel" ? "all" : "saudavel")} className={`font-semibold transition cursor-pointer ${healthFilter === "saudavel" ? "underline text-[#1F513F] dark:text-emerald-300" : "text-[#1F513F]/85 dark:text-emerald-400/85"}`}>
              {s?.healthyCount ?? 0} em dia
            </button>
            <button type="button" onClick={() => setHealthFilter(healthFilter === "atencao" ? "all" : "atencao")} className={`font-semibold transition cursor-pointer ${healthFilter === "atencao" ? "underline text-amber-800 dark:text-amber-300" : "text-amber-700 dark:text-amber-400"}`}>
              {s?.attentionCount ?? 0} atenção
            </button>
            <button type="button" onClick={() => setHealthFilter(healthFilter === "critico" ? "all" : "critico")} className={`font-semibold transition cursor-pointer ${healthFilter === "critico" ? "underline text-[var(--tess-bordo)]" : "text-[var(--tess-bordo)]/85"}`}>
              {s?.criticalCount ?? 0} urgentes
            </button>
          </div>
        </div>
      </div>

      {/* BARRA ENXUTA: LINHA 1 (BUSCA + NOVO PROJETO) / LINHA 2 (TRILHO HORIZONTAL ÚNICO NO MOBILE) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 lg:flex-1 lg:max-w-sm">
          <div className="relative flex-1 min-w-0">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-atelier-grafite)]/45" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar cliente, marca ou serviço..."
              className="w-full bg-[var(--panel-bg)] border border-[var(--panel-border)] rounded-full pl-8 pr-3 py-1.5 text-base sm:text-xs text-[var(--color-atelier-grafite)] outline-none focus:border-[var(--tess-accent)]"
            />
          </div>

          <button
            type="button"
            onClick={() => openNewProject()}
            className="lg:hidden shrink-0 inline-flex items-center gap-1 px-3.5 py-2 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-[11px] font-semibold shadow-2xs cursor-pointer"
          >
            <Plus size={13} /> Projeto
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-nowrap lg:flex-wrap pb-0.5 lg:pb-0">
          {([["clients", "Clientes"], ["leads", "Leads"], ["agencies", "Agências"]] as const).map(([m, lbl]) => (
            <button key={m} type="button" onClick={() => setViewMode(m)} className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full text-[11px] font-semibold transition cursor-pointer ${viewMode === m ? "bg-[var(--tess-accent)] text-[var(--tess-on-accent)]" : "bg-[var(--panel-bg)] text-[var(--color-atelier-grafite)]/70 border border-[var(--panel-border)]"}`}>
              {lbl}
            </button>
          ))}

          {viewMode === "clients" && (
            <select value={healthFilter} onChange={(e) => setHealthFilter(e.target.value as any)} className="shrink-0 bg-[var(--panel-bg)] border border-[var(--panel-border)] rounded-full px-2.5 py-1.5 text-base sm:text-[11px] font-medium text-[var(--color-atelier-grafite)] outline-none">
              <option value="all">Todas Situações</option>
              <option value="saudavel">Em dia</option>
              <option value="atencao">Atenção</option>
              <option value="critico">Urgente</option>
            </select>
          )}

          {selectedTagId && overview && (
            <div className="shrink-0">
              <ClientTagBadge
                tag={overview.tags.find((t) => t.id === selectedTagId) || { id: selectedTagId, name: "Filtro", slug: "filtro", color: "#142C48", description: null }}
                onRemove={() => setSelectedTagId("")}
              />
            </div>
          )}

          <button type="button" onClick={() => setIsTagsModalOpen(true)} className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border border-[var(--panel-border)] bg-[var(--panel-bg)] text-[11px] font-medium text-[var(--color-atelier-grafite)] cursor-pointer">
            <Tag size={12} className="text-[var(--tess-bordo)]" /> Etiquetas
          </button>
          <button type="button" onClick={() => setIsConsultoriaOpen(true)} className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border border-[var(--panel-border)] bg-[var(--panel-bg)] text-[11px] font-medium text-[var(--color-atelier-grafite)] cursor-pointer">
            <Compass size={12} className="text-[var(--tess-bordo)]" /> Consultoria
          </button>
          <button type="button" onClick={() => setIsAgencyOpen(true)} className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border border-[var(--panel-border)] bg-[var(--panel-bg)] text-[11px] font-medium text-[var(--color-atelier-grafite)] cursor-pointer">
            <Building size={12} /> + Agência
          </button>
          <button type="button" onClick={() => setIsNovoClienteOpen(true)} className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border border-[var(--panel-border)] bg-[var(--panel-bg)] text-[11px] font-medium text-[var(--color-atelier-grafite)] cursor-pointer">
            <Users size={12} /> + Cliente
          </button>
          <button type="button" onClick={() => openNewProject()} className="hidden lg:inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-[11px] font-semibold shadow-2xs cursor-pointer">
            <Plus size={13} /> Novo Projeto
          </button>
        </div>
      </div>

      {/* CARTEIRA (CARDS EDITORIAIS NO MOBILE / TABELA NO DESKTOP) */}
      {loading ? (
        <AtelierEditorialLoader fullHeight />
      ) : (
        <ClientPortfolioTable
          clients={filteredAndSortedClients}
          allTags={overview?.tags || []}
          legacySpecialRows={legacySpecialRows}
          viewMode={viewMode}
          sortKey={sortKey}
          sortDirection={sortDirection}
          onSort={handleSort}
          onToggleClientTag={handleToggleClientTag}
          onFilterByTag={(tid) => setSelectedTagId(selectedTagId === tid ? "" : tid)}
          onOpenSettings={(c) => setSettingsClient({ id: c.clientId, nome: c.nome, email: c.email, empresa: c.empresa, instagram: c.instagram, telefone: c.telefone, avatar_url: c.avatarUrl })}
          onOpenTrello={(name, trelloUrl) => setTrelloEntity({ name, trelloUrl })}
          onGenerateAccess={handleGenerateAccess}
          onCreateFromBriefing={(c) => openNewProject(c.clientId, c.pendingBriefingAlert?.serviceType)}
          onEditProject={(row) => setEditContractRow(row)}
          onContractAction={handleContractAction}
          onConvertLead={handleConvertLead}
          onStartLeadProject={(row) => openNewProject(row.client_id || row.id)}
        />
      )}

      <ClientTagsManagerModal
        isOpen={isTagsModalOpen}
        tags={overview?.tags || []}
        clients={overview?.clients || []}
        activeFilterTagId={selectedTagId}
        onSelectFilterTag={setSelectedTagId}
        onClose={() => setIsTagsModalOpen(false)}
        onChanged={fetchOverview}
      />

      <NewProjectModal isOpen={isNewProjectOpen} initialClientId={initialClientForProject} initialServiceType={initialServiceForProject} availableClients={overview?.availableClients || []} onClose={() => setIsNewProjectOpen(false)} onCreated={(cred) => { if (cred) setAccessPopup(cred); reloadAll(); }} />
      <NewAgencyModal isOpen={isAgencyOpen} onClose={() => setIsAgencyOpen(false)} onCreated={reloadAll} />
      <EditContractModal project={editContractRow} onClose={() => setEditContractRow(null)} onSaved={reloadAll} />
      <TrelloEmbedModal entity={trelloEntity} onClose={() => setTrelloEntity(null)} />
      <AccessCredentialsModal data={accessPopup} onClose={() => setAccessPopup(null)} />
      <ConsultoriaModal isOpen={isConsultoriaOpen} onClose={() => setIsConsultoriaOpen(false)} />
      <ClientSettingsModal isOpen={Boolean(settingsClient)} onClose={() => { setSettingsClient(null); reloadAll(); }} clientProfile={settingsClient} />
      <NovoClienteModal isOpen={isNovoClienteOpen} onClose={() => setIsNovoClienteOpen(false)} onSuccess={(cred) => { reloadAll(); if (cred) setAccessPopup(cred); }} />
    </div>
  );
}
