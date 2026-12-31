"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  ArrowLeft,
  Calendar,
  ExternalLink,
  FileText,
  Instagram,
  Layers,
  LayoutDashboard,
  Receipt,
  Settings,
  Trello,
} from "lucide-react";
import type { ClientDossier, CrmPeriod } from "@/lib/clients/types";
import { ClientAvatar } from "@/components/clientes/ClientAvatar";
import { AtelierEditorialLoader } from "@/components/shared/AtelierEditorialLoader";
import { ClientHealthBadge, ClientTagBadge } from "@/components/clientes/ClientTagBadge";
import { DossierOverviewTab } from "@/components/clientes/dossier/DossierOverviewTab";
import { DossierProjectsTab } from "@/components/clientes/dossier/DossierProjectsTab";
import { DossierBookingsTab } from "@/components/clientes/dossier/DossierBookingsTab";
import { DossierFinanceTab } from "@/components/clientes/dossier/DossierFinanceTab";
import { DossierPdfTab } from "@/components/clientes/dossier/DossierPdfTab";
import { TrelloEmbedModal } from "@/components/clientes/TrelloEmbedModal";
import { NewAdhocDemandModal } from "@/components/clientes/NewAdhocDemandModal";
import { TaskDrawer } from "@/components/tessera/TaskDrawer";

const ClientSettingsModal = dynamic(() => import("../views/ClientSettingsModal"), { ssr: false });
const toast = (msg: string) => window.dispatchEvent(new CustomEvent("showToast", { detail: msg }));

type AccountTab = "overview" | "projects" | "bookings" | "finance" | "pdf";

export default function ClientAccountPage() {
  const params = useParams<{ clientId: string }>();
  const clientId = params?.clientId;

  const [period, setPeriod] = useState<CrmPeriod>("month");
  const [tab, setTab] = useState<AccountTab>("overview");
  const [dossier, setDossier] = useState<ClientDossier | null>(null);
  const [loading, setLoading] = useState(true);
  const [drawerItemId, setDrawerItemId] = useState<string | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isTrelloOpen, setIsTrelloOpen] = useState(false);
  const [isAdhocOpen, setIsAdhocOpen] = useState(false);

  const loadAccount = useCallback(async () => {
    if (!clientId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/clients/${clientId}?period=${period}`);
      if (!res.ok) throw new Error("Falha ao carregar conta.");
      const json = await res.json();
      setDossier(json.dossier || null);
    } catch {
      toast("Erro ao carregar dados da conta.");
    } finally {
      setLoading(false);
    }
  }, [clientId, period]);

  useEffect(() => {
    loadAccount();
  }, [loadAccount]);

  const handleToggleTag = async (tagId: string) => {
    if (!dossier) return;
    const currentIds = dossier.tags.map((t) => t.id);
    const nextIds = currentIds.includes(tagId)
      ? currentIds.filter((id) => id !== tagId)
      : [...currentIds, tagId];

    const res = await fetch(`/api/clients/${dossier.client.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tagIds: nextIds }),
    });
    if (res.ok) {
      const json = await res.json();
      setDossier({ ...dossier, tags: json.tags || [] });
      toast("Tags atualizadas.");
    } else {
      toast("Não foi possível atualizar tags.");
    }
  };

  if (loading && !dossier) {
    return <AtelierEditorialLoader fullHeight />;
  }

  if (!dossier) {
    return (
      <div className="p-10 rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)] text-center space-y-3">
        <p className="text-sm font-semibold text-[var(--color-atelier-grafite)]">Cliente não encontrado.</p>
        <Link href="/admin/clientes" className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--tess-accent-text)] underline">
          <ArrowLeft size={13} /> Voltar para Carteira
        </Link>
      </div>
    );
  }

  const assignedIds = new Set(dossier.tags.map((t) => t.id));
  const unassignedTags = dossier.allTags.filter((t) => !assignedIds.has(t.id));
  const displayName = dossier.client.empresa || dossier.client.nome;

  return (
    <div className="flex flex-col gap-3 lg:flex-1 lg:min-h-0 lg:overflow-hidden">
      {/* MASTHEAD FIXO DA CONTA */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-[var(--panel-bg)] backdrop-blur-xs border border-[var(--panel-border)] shadow-2xs space-y-3 shrink-0">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/admin/clientes" className="shrink-0 p-2 rounded-full bg-[var(--color-atelier-creme)]/80 dark:bg-white/[0.06] border border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/75">
              <ArrowLeft size={14} />
            </Link>
            <ClientAvatar name={displayName} avatarUrl={dossier.client.avatarUrl} size="lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-elegant text-2xl text-[var(--color-atelier-grafite)] truncate">{displayName}</h2>
                <ClientHealthBadge status={dossier.healthStatus} reasons={dossier.healthReasons} />
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-atelier-grafite)]/60 mt-0.5">
                <span>{dossier.client.nome}</span>
                {dossier.client.email && <span className="truncate">· {dossier.client.email}</span>}
                {dossier.client.instagram && (
                  <span className="inline-flex items-center gap-1 text-[var(--tess-bordo)] font-medium">
                    <Instagram size={11} /> {dossier.client.instagram}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-nowrap sm:flex-wrap max-w-full pb-0.5 sm:pb-0">
            <select value={period} onChange={(e) => setPeriod(e.target.value as CrmPeriod)} className="shrink-0 bg-[var(--color-atelier-creme)]/80 dark:bg-white/[0.06] border border-[var(--panel-border)] rounded-full px-2.5 py-1.5 text-base sm:text-xs font-semibold text-[var(--color-atelier-grafite)]">
              <option value="month">Mês Atual</option>
              <option value="30d">30 dias</option>
              <option value="90d">90 dias</option>
              <option value="all">Tudo</option>
            </select>
            {dossier.client.trelloUrl && (
              <button type="button" onClick={() => setIsTrelloOpen(true)} className="shrink-0 whitespace-nowrap px-2.5 py-1.5 rounded-full bg-[#0079BF]/10 text-[#0079BF] text-xs font-bold flex items-center gap-1 cursor-pointer">
                <Trello size={13} /> Trello
              </button>
            )}
            <Link href="/admin/gerenciamento" className="shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full border border-[var(--panel-border)] bg-[var(--color-atelier-creme)]/80 dark:bg-white/[0.06] text-[var(--color-atelier-grafite)] text-xs font-semibold flex items-center gap-1">
              Gestão de Marca <ExternalLink size={11} />
            </Link>
            <button type="button" onClick={() => setIsSettingsOpen(true)} className="shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full border border-[var(--panel-border)] bg-[var(--color-atelier-creme)]/80 dark:bg-white/[0.06] text-[var(--color-atelier-grafite)] text-xs font-semibold flex items-center gap-1 cursor-pointer">
              <Settings size={13} /> Cadastro
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2 pt-2 border-t border-[var(--color-atelier-grafite)]/10">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-nowrap max-w-full pb-0.5 sm:pb-0">
            {([
              ["overview", "Visão Geral", LayoutDashboard],
              ["projects", `Projetos & Horas (${dossier.projects.length})`, Layers],
              ["bookings", `Agenda (${dossier.bookings.length})`, Calendar],
              ["finance", `Financeiro (${dossier.financialEntries.length})`, Receipt],
              ["pdf", "Relatório PDF", FileText],
            ] as const).map(([k, lbl, Icon]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  tab === k ? "bg-[var(--tess-accent)] text-[var(--tess-on-accent)]" : "bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.05] text-[var(--color-atelier-grafite)]/75 border border-[var(--panel-border)]"
                }`}
              >
                <Icon size={12} /> {lbl}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {dossier.tags.map((t) => (
              <ClientTagBadge key={t.id} tag={t} onRemove={() => handleToggleTag(t.id)} />
            ))}
            {unassignedTags.length > 0 && (
              <select
                value=""
                onChange={(e) => e.target.value && handleToggleTag(e.target.value)}
                className="text-base sm:text-[11px] bg-[var(--color-atelier-creme)]/80 dark:bg-white/[0.06] border border-[var(--panel-border)] rounded-full px-2.5 py-0.5 text-[var(--color-atelier-grafite)]/75 cursor-pointer"
              >
                <option value="">+ Tag</option>
                {unassignedTags.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {/* ÁREA ROLÁVEL INTERNA */}
      <div className="lg:flex-1 lg:min-h-0 lg:overflow-y-auto custom-scrollbar pr-1 pb-2">
        {tab === "overview" && <DossierOverviewTab dossier={dossier} />}
        {tab === "projects" && <DossierProjectsTab projects={dossier.projects} onOpenTesseraItem={setDrawerItemId} />}
        {tab === "bookings" && <DossierBookingsTab bookings={dossier.bookings} />}
        {tab === "finance" && <DossierFinanceTab dossier={dossier} onNewAdhoc={() => setIsAdhocOpen(true)} onOpenTesseraItem={setDrawerItemId} />}
        {tab === "pdf" && <DossierPdfTab dossier={dossier} />}
      </div>

      <TaskDrawer itemId={drawerItemId} onClose={() => setDrawerItemId(null)} onUpdated={loadAccount} />

      <TrelloEmbedModal
        entity={isTrelloOpen && dossier.client.trelloUrl ? { name: displayName, trelloUrl: dossier.client.trelloUrl } : null}
        onClose={() => setIsTrelloOpen(false)}
      />

      <NewAdhocDemandModal
        isOpen={isAdhocOpen}
        defaultClientId={dossier.client.id}
        clients={[{ clientId: dossier.client.id, nome: dossier.client.nome, empresa: dossier.client.empresa }]}
        projects={dossier.projects}
        onClose={() => setIsAdhocOpen(false)}
        onCreated={loadAccount}
      />

      <ClientSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => { setIsSettingsOpen(false); loadAccount(); }}
        clientProfile={{
          id: dossier.client.id,
          nome: dossier.client.nome,
          email: dossier.client.email,
          empresa: dossier.client.empresa,
          instagram: dossier.client.instagram,
          telefone: dossier.client.telefone,
          avatar_url: dossier.client.avatarUrl,
        }}
      />
    </div>
  );
}
