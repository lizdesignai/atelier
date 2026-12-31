"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  Clock,
  Edit3,
  KeyRound,
  PauseCircle,
  Play,
  Plus,
  Settings,
  Trash2,
  Trello,
} from "lucide-react";
import type { ClientPortfolioRow, CrmTag } from "@/lib/clients/types";
import { ClientAvatar } from "./ClientAvatar";
import { ClientHealthBadge, ClientTagBadge } from "./ClientTagBadge";
import { ClientPortfolioMobileList } from "./mobile/ClientPortfolioMobileList";

export type ClientSortKey = "name" | "health" | "revenue" | "hours" | "ehr";
export type SortDirection = "asc" | "desc";

const formatBRL = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function SortHeader({
  label,
  sortKey,
  activeKey,
  direction,
  onSort,
}: {
  label: string;
  sortKey: ClientSortKey;
  activeKey: ClientSortKey;
  direction: SortDirection;
  onSort: (key: ClientSortKey) => void;
}) {
  const isActive = activeKey === sortKey;
  return (
    <button
      type="button"
      onClick={() => onSort(sortKey)}
      className={`inline-flex items-center gap-1 uppercase tracking-wider font-bold transition ${
        isActive ? "text-[var(--color-veronna-navy)]" : "text-gray-500 hover:text-[var(--color-veronna-navy)]"
      }`}
    >
      <span>{label}</span>
      {isActive ? (
        direction === "asc" ? <ArrowUp size={11} /> : <ArrowDown size={11} />
      ) : (
        <ArrowUpDown size={10} className="opacity-40" />
      )}
    </button>
  );
}

export function ClientPortfolioTable({
  clients,
  allTags,
  legacySpecialRows,
  viewMode,
  sortKey,
  sortDirection,
  onSort,
  onToggleClientTag,
  onFilterByTag,
  onOpenSettings,
  onOpenTrello,
  onGenerateAccess,
  onCreateFromBriefing,
  onEditProject,
  onContractAction,
  onConvertLead,
  onStartLeadProject,
}: {
  clients: ClientPortfolioRow[];
  allTags: CrmTag[];
  legacySpecialRows: any[];
  viewMode: "clients" | "leads" | "agencies";
  sortKey: ClientSortKey;
  sortDirection: SortDirection;
  onSort: (key: ClientSortKey) => void;
  onToggleClientTag: (client: ClientPortfolioRow, tagId: string) => void;
  onFilterByTag: (tagId: string) => void;
  onOpenSettings: (client: ClientPortfolioRow) => void;
  onOpenTrello: (name: string, trelloUrl: string) => void;
  onGenerateAccess: (client: ClientPortfolioRow) => void;
  onCreateFromBriefing: (client: ClientPortfolioRow) => void;
  onEditProject: (row: any) => void;
  onContractAction: (action: string, row: any) => void;
  onConvertLead: (row: any) => void;
  onStartLeadProject: (row: any) => void;
}) {
  const [openPickerClientId, setOpenPickerClientId] = useState<string | null>(null);

  const mobileList = (
    <div className="md:hidden">
      <ClientPortfolioMobileList
        clients={clients}
        legacySpecialRows={legacySpecialRows}
        viewMode={viewMode}
        onFilterByTag={onFilterByTag}
        onToggleClientTag={onToggleClientTag}
        onOpenSettings={onOpenSettings}
        onOpenTrello={onOpenTrello}
        onGenerateAccess={onGenerateAccess}
        onCreateFromBriefing={onCreateFromBriefing}
        onEditProject={onEditProject}
        onContractAction={onContractAction}
        onConvertLead={onConvertLead}
        onStartLeadProject={onStartLeadProject}
      />
    </div>
  );

  if (viewMode !== "clients") {
    return (
      <>
        {mobileList}
        <div className="hidden md:block flex-1 min-h-0 rounded-2xl bg-[var(--panel-bg)] backdrop-blur-xs border border-[var(--panel-border)] overflow-y-auto custom-scrollbar shadow-2xs">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 z-10 bg-[var(--color-atelier-creme)]/95 backdrop-blur-md border-b border-[var(--panel-border)] text-[10px] uppercase tracking-wider text-[var(--color-atelier-grafite)]/60">
            <tr>
              <th className="py-2.5 px-4">{viewMode === "agencies" ? "Agência Parceira" : "Contato"}</th>
              <th className="py-2.5 px-4">Serviço</th>
              <th className="py-2.5 px-4">Valor</th>
              <th className="py-2.5 px-4">Situação</th>
              <th className="py-2.5 px-4 text-right">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/[0.04]">
            {legacySpecialRows.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-gray-400">
                  Nenhum registro encontrado neste recorte.
                </td>
              </tr>
            ) : (
              legacySpecialRows.map((row) => (
                <tr key={row.id} className="hover:bg-[var(--color-atelier-creme)]/60 dark:hover:bg-white/[0.04] transition">
                  <td className="py-2.5 px-4 font-semibold text-[var(--color-veronna-navy)]">
                    <div className="flex items-center gap-2.5">
                      <ClientAvatar name={row.profiles?.empresa || row.profiles?.nome || "Contato"} size="sm" />
                      <div>
                        <div>{row.profiles?.nome || "Sem nome"}</div>
                        <div className="text-[11px] font-normal text-gray-500">
                          {row.profiles?.empresa || row.profiles?.email || "—"}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 px-4 text-gray-600">{row.type}</td>
                  <td className="py-2.5 px-4 font-semibold tabular-nums">
                    {formatBRL(Number(row.financial_value || 0))}
                  </td>
                  <td className="py-2.5 px-4 uppercase text-[10px] font-bold text-gray-500">
                    {row.status}
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {row.trello_url && (
                        <button
                          type="button"
                          onClick={() => onOpenTrello(row.profiles?.nome || "Agência", row.trello_url)}
                          className="px-2.5 py-1 rounded-lg bg-[#0079BF]/10 text-[#0079BF] text-[10px] font-bold flex items-center gap-1"
                        >
                          <Trello size={12} /> Trello
                        </button>
                      )}
                      {row.isLead && (
                        <>
                          <button
                            type="button"
                            onClick={() => onConvertLead(row)}
                            className="px-2.5 py-1 rounded-lg bg-[var(--color-veronna-navy)] text-white text-[10px] font-bold"
                          >
                            Converter Mapa
                          </button>
                          <button
                            type="button"
                            onClick={() => onStartLeadProject(row)}
                            className="px-2.5 py-1 rounded-lg border border-black/10 text-[10px] font-bold"
                          >
                            Iniciar Projeto
                          </button>
                        </>
                      )}
                      {row.isAgency && (
                        <>
                          <button type="button" onClick={() => onEditProject(row)} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-600" title="Editar">
                            <Edit3 size={13} />
                          </button>
                          <button type="button" onClick={() => onContractAction(row.status === "archived" ? "Reativar" : "Suspender", row)} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-600" title={row.status === "archived" ? "Reativar" : "Suspender"}>
                            {row.status === "archived" ? <Play size={13} /> : <PauseCircle size={13} />}
                          </button>
                        </>
                      )}
                      <button type="button" onClick={() => onContractAction("Apagar", row)} className="p-1.5 rounded-lg hover:bg-red-50 text-red-500" title="Apagar">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      </>
    );
  }

  return (
    <>
      {mobileList}
      <div className="hidden md:block flex-1 min-h-0 rounded-2xl bg-[var(--panel-bg)] backdrop-blur-xs border border-[var(--panel-border)] overflow-y-auto custom-scrollbar shadow-2xs">
      <table className="w-full text-left text-xs">
        <thead className="sticky top-0 z-10 bg-[var(--color-atelier-creme)]/95 backdrop-blur-md border-b border-[var(--panel-border)] text-[10px]">
          <tr>
            <th className="py-2.5 px-4">
              <SortHeader label="Cliente" sortKey="name" activeKey={sortKey} direction={sortDirection} onSort={onSort} />
            </th>
            <th className="py-2.5 px-4 uppercase tracking-wider font-bold text-gray-500">Responsável</th>
            <th className="py-2.5 px-4">
              <SortHeader label="Situação" sortKey="health" activeKey={sortKey} direction={sortDirection} onSort={onSort} />
            </th>
            <th className="py-2.5 px-4">
              <SortHeader label="Receita" sortKey="revenue" activeKey={sortKey} direction={sortDirection} onSort={onSort} />
            </th>
            <th className="py-2.5 px-4">
              <SortHeader label="Horas" sortKey="hours" activeKey={sortKey} direction={sortDirection} onSort={onSort} />
            </th>
            <th className="py-2.5 px-4">
              <SortHeader label="Valor / Hora" sortKey="ehr" activeKey={sortKey} direction={sortDirection} onSort={onSort} />
            </th>
            <th className="py-2.5 px-4 text-right uppercase tracking-wider font-bold text-gray-500">Ações</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-black/[0.04]">
          {clients.length === 0 ? (
            <tr>
              <td colSpan={7} className="py-12 text-center text-gray-400">
                Nenhum cliente encontrado com os filtros atuais.
              </td>
            </tr>
          ) : (
            clients.map((c) => {
              const displayName = c.empresa || c.nome;
              const isPickerOpen = openPickerClientId === c.clientId;
              const assignedIds = new Set(c.tags.map((t) => t.id));
              const availableTags = allTags.filter((t) => !assignedIds.has(t.id));

              return (
                <tr key={c.clientId} className="hover:bg-[var(--color-atelier-creme)]/60 dark:hover:bg-white/[0.04] transition">
                  <td className="py-2.5 px-4">
                    <div className="flex items-start gap-3">
                      <ClientAvatar name={displayName} avatarUrl={c.avatarUrl} size="md" />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Link
                            href={`/admin/clientes/${c.clientId}`}
                            className="font-semibold text-[13px] text-[var(--color-veronna-navy)] hover:text-[var(--color-veronna-bordo)] transition truncate"
                          >
                            {displayName}
                          </Link>
                          {c.pendingBriefingAlert && (
                            <button
                              type="button"
                              onClick={() => onCreateFromBriefing(c)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-900 text-[10px] font-bold hover:bg-amber-500/25 transition"
                              title="Briefing respondido sem projeto ativo — clique para criar o projeto"
                            >
                              <AlertTriangle size={10} />
                              Criar projeto ({c.pendingBriefingAlert.serviceType === "Identidade Visual" ? "IDV" : "Instagram"})
                            </button>
                          )}
                        </div>
                        <div className="text-[11px] text-gray-500 truncate">
                          {c.nome} · {c.primaryService}
                        </div>
                        <div className="flex flex-wrap items-center gap-1 mt-1 relative">
                          {c.tags.map((t) => (
                            <ClientTagBadge
                              key={t.id}
                              tag={t}
                              onClick={() => onFilterByTag(t.id)}
                              onRemove={() => onToggleClientTag(c, t.id)}
                            />
                          ))}
                          {allTags.length > 0 && (
                            <div className="relative inline-block">
                              <button
                                type="button"
                                onClick={() => setOpenPickerClientId(isPickerOpen ? null : c.clientId)}
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full border border-dashed border-black/20 text-[10px] text-gray-500 hover:text-[var(--color-veronna-navy)] hover:border-[var(--color-veronna-navy)]/40 transition"
                                title="Atribuir etiqueta"
                              >
                                <Plus size={9} />
                                <span>Tag</span>
                              </button>
                              {isPickerOpen && (
                                <div className="absolute left-0 top-full mt-1 z-30 w-48 rounded-xl bg-[var(--panel-bg)] border border-[var(--panel-border)] shadow-lg p-1.5 flex flex-col gap-1 backdrop-blur-md">
                                  {availableTags.length === 0 ? (
                                    <span className="text-[10px] text-[var(--color-atelier-grafite)]/50 px-2 py-1">Todas atribuídas</span>
                                  ) : (
                                    availableTags.map((t) => (
                                      <button
                                        key={t.id}
                                        type="button"
                                        onClick={() => {
                                          onToggleClientTag(c, t.id);
                                          setOpenPickerClientId(null);
                                        }}
                                        className="w-full text-left px-2 py-1 rounded-lg hover:bg-[var(--color-atelier-creme)]/80 dark:hover:bg-white/[0.08] flex items-center gap-1.5 text-[11px]"
                                      >
                                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: t.color }} />
                                        <span className="truncate font-medium text-[var(--color-atelier-grafite)]">{t.name}</span>
                                      </button>
                                    ))
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="py-2.5 px-4">
                    {c.leadCollaboratorName ? (
                      <div className="inline-flex items-center gap-2">
                        <ClientAvatar name={c.leadCollaboratorName} avatarUrl={c.leadCollaboratorAvatar} size="xs" />
                        <span className="text-xs font-medium text-gray-700 truncate max-w-[140px]">
                          {c.leadCollaboratorName}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[11px] text-gray-400">Não definido</span>
                    )}
                  </td>
                  <td className="py-2.5 px-4">
                    <ClientHealthBadge status={c.healthStatus} reasons={c.healthReasons} />
                  </td>
                  <td className="py-2.5 px-4 tabular-nums">
                    <div className="font-semibold text-[var(--color-veronna-navy)]">
                      {formatBRL(c.totalRevenue)}
                    </div>
                    {c.mrr > 0 && (
                      <div className="text-[10px] text-gray-500">Mensal {formatBRL(c.mrr)}</div>
                    )}
                  </td>
                  <td className="py-2.5 px-4 tabular-nums">
                    <div className="flex items-center gap-1 font-medium text-gray-800">
                      <Clock size={11} className="text-gray-400" />
                      <span>{c.realHours > 0 ? `${c.realHours}h` : "Sem apontamentos"}</span>
                    </div>
                    <div className="text-[10px] text-gray-400">
                      {c.deliveredCount} concluídas · {c.openCount} abertas
                    </div>
                  </td>
                  <td className="py-2.5 px-4 tabular-nums">
                    {c.effectiveHourlyRate !== null ? (
                      <div>
                        <span className="font-bold text-[#1F513F]">
                          {formatBRL(c.effectiveHourlyRate)}/h
                        </span>
                        {c.marginPct !== null && (
                          <div className="text-[10px] text-gray-500">Margem {c.marginPct}%</div>
                        )}
                      </div>
                    ) : (
                      <span className="text-[11px] text-gray-400 italic">—</span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      {c.trelloUrl && (
                        <button
                          type="button"
                          onClick={() => onOpenTrello(displayName, c.trelloUrl!)}
                          className="p-1.5 rounded-lg hover:bg-[#0079BF]/10 text-[#0079BF]"
                          title="Abrir Trello"
                        >
                          <Trello size={14} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenSettings(c)}
                        className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-600"
                        title="Cadastro da Conta"
                      >
                        <Settings size={14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onGenerateAccess(c)}
                        className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-600"
                        title="Gerar Acesso"
                      >
                        <KeyRound size={14} />
                      </button>
                      <Link
                        href={`/admin/clientes/${c.clientId}`}
                        className="ml-1 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[var(--color-veronna-navy)] text-white text-[11px] font-semibold hover:bg-[var(--color-veronna-navy)]/90 transition"
                      >
                        <span>Abrir</span>
                        <ArrowRight size={12} />
                      </Link>
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
    </>
  );
}
