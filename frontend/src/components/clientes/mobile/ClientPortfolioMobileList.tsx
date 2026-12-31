// src/components/clientes/mobile/ClientPortfolioMobileList.tsx
'use client';

import React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Edit3,
  KeyRound,
  PauseCircle,
  Play,
  Settings,
  Trash2,
  Trello,
} from 'lucide-react';
import type { ClientPortfolioRow } from '@/lib/clients/types';
import { ClientAvatar } from '../ClientAvatar';
import { ClientHealthBadge, ClientTagBadge } from '../ClientTagBadge';

const formatBRL = (v: number) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

interface ClientPortfolioMobileListProps {
  clients: ClientPortfolioRow[];
  legacySpecialRows: any[];
  viewMode: 'clients' | 'leads' | 'agencies';
  onFilterByTag: (tagId: string) => void;
  onToggleClientTag: (client: ClientPortfolioRow, tagId: string) => void;
  onOpenSettings: (client: ClientPortfolioRow) => void;
  onOpenTrello: (name: string, trelloUrl: string) => void;
  onGenerateAccess: (client: ClientPortfolioRow) => void;
  onCreateFromBriefing: (client: ClientPortfolioRow) => void;
  onEditProject: (row: any) => void;
  onContractAction: (action: string, row: any) => void;
  onConvertLead: (row: any) => void;
  onStartLeadProject: (row: any) => void;
}

export function ClientPortfolioMobileList({
  clients,
  legacySpecialRows,
  viewMode,
  onFilterByTag,
  onToggleClientTag,
  onOpenSettings,
  onOpenTrello,
  onGenerateAccess,
  onCreateFromBriefing,
  onEditProject,
  onContractAction,
  onConvertLead,
  onStartLeadProject,
}: ClientPortfolioMobileListProps) {
  if (viewMode !== 'clients') {
    if (legacySpecialRows.length === 0) {
      return (
        <div className="rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)] py-10 px-4 text-center text-xs text-[var(--color-atelier-grafite)]/55">
          Nenhum registro encontrado neste recorte.
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-2.5 pb-4">
        {legacySpecialRows.map(row => (
          <article
            key={row.id}
            className="rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-3.5 space-y-3"
          >
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <ClientAvatar name={row.profiles?.empresa || row.profiles?.nome || 'Contato'} size="sm" />
                <div className="min-w-0">
                  <h3 className="text-[13.5px] font-semibold text-[var(--color-atelier-grafite)] truncate">
                    {row.profiles?.nome || 'Sem nome'}
                  </h3>
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/60 truncate">
                    {row.profiles?.empresa || row.profiles?.email || row.type}
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/60">
                {row.status}
              </span>
            </div>

            <div className="py-2 border-y border-[var(--color-atelier-grafite)]/10 flex items-center justify-between text-xs tabular-nums">
              <span className="text-[var(--color-atelier-grafite)]/65">{row.type}</span>
              <strong className="text-[var(--tess-accent-text)]">
                {formatBRL(Number(row.financial_value || 0))}
              </strong>
            </div>

            <div className="flex items-center justify-end gap-1.5 flex-wrap">
              {row.trello_url && (
                <button
                  type="button"
                  onClick={() => onOpenTrello(row.profiles?.nome || 'Agência', row.trello_url)}
                  className="px-2.5 py-1.5 rounded-full bg-[#0079BF]/12 text-[#0079BF] text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trello size={12} /> Trello
                </button>
              )}
              {row.isLead && (
                <>
                  <button
                    type="button"
                    onClick={() => onConvertLead(row)}
                    className="px-3 py-1.5 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-[10.5px] font-bold cursor-pointer"
                  >
                    Converter Mapa
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartLeadProject(row)}
                    className="px-3 py-1.5 rounded-full bg-[var(--color-atelier-creme)] border border-[var(--panel-border)] text-[var(--color-atelier-grafite)] text-[10.5px] font-bold cursor-pointer"
                  >
                    Iniciar Projeto
                  </button>
                </>
              )}
              {row.isAgency && (
                <>
                  <button
                    type="button"
                    onClick={() => onEditProject(row)}
                    aria-label="Editar agência"
                    className="p-2 rounded-full bg-[var(--color-atelier-creme)] border border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/75 cursor-pointer"
                  >
                    <Edit3 size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onContractAction(row.status === 'archived' ? 'Reativar' : 'Suspender', row)
                    }
                    aria-label={row.status === 'archived' ? 'Reativar' : 'Suspender'}
                    className="p-2 rounded-full bg-[var(--color-atelier-creme)] border border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/75 cursor-pointer"
                  >
                    {row.status === 'archived' ? <Play size={13} /> : <PauseCircle size={13} />}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => onContractAction('Apagar', row)}
                aria-label="Remover registro"
                className="p-2 rounded-full bg-rose-500/10 text-[var(--tess-bordo)] cursor-pointer"
              >
                <Trash2 size={13} />
              </button>
            </div>
          </article>
        ))}
      </div>
    );
  }

  if (clients.length === 0) {
    return (
      <div className="rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)] py-10 px-4 text-center text-xs text-[var(--color-atelier-grafite)]/55">
        Nenhum cliente encontrado com os filtros atuais.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5 pb-4">
      {clients.map(c => {
        const displayName = c.empresa || c.nome;
        return (
          <article
            key={c.clientId}
            className="rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-3.5 space-y-3"
          >
            <div className="flex items-start justify-between gap-2.5">
              <Link
                href={`/admin/clientes/${c.clientId}`}
                className="flex items-center gap-3 min-w-0 flex-1"
              >
                <ClientAvatar name={displayName} avatarUrl={c.avatarUrl} size="md" />
                <div className="min-w-0">
                  <h3 className="font-awesome text-[15.5px] leading-tight text-[var(--color-atelier-grafite)] truncate">
                    {displayName}
                  </h3>
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/60 truncate mt-0.5">
                    {c.primaryService}
                    {c.leadCollaboratorName ? ` · ${c.leadCollaboratorName.split(' ')[0]}` : ''}
                  </p>
                </div>
              </Link>
              <div className="shrink-0">
                <ClientHealthBadge status={c.healthStatus} reasons={c.healthReasons} />
              </div>
            </div>

            {c.tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                {c.tags.map(t => (
                  <ClientTagBadge
                    key={t.id}
                    tag={t}
                    onClick={() => onFilterByTag(t.id)}
                    onRemove={() => onToggleClientTag(c, t.id)}
                  />
                ))}
              </div>
            )}

            <div className="grid grid-cols-3 divide-x divide-[var(--color-atelier-grafite)]/10 py-2 border-y border-[var(--color-atelier-grafite)]/10 tabular-nums">
              <div className="pr-2">
                <span className="block text-[9.5px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/50">
                  Receita
                </span>
                <span className="block text-[12px] font-semibold text-[var(--color-atelier-grafite)] truncate mt-0.5">
                  {formatBRL(c.totalRevenue)}
                </span>
              </div>
              <div className="px-2">
                <span className="block text-[9.5px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/50">
                  Horas
                </span>
                <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[var(--color-atelier-grafite)] mt-0.5">
                  <Clock size={10} className="opacity-50" />
                  {c.realHours > 0 ? `${c.realHours}h` : '0h'}
                </span>
              </div>
              <div className="pl-2">
                <span className="block text-[9.5px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/50">
                  Valor/h
                </span>
                <span className="block text-[12px] font-bold text-[#1F513F] dark:text-emerald-400 truncate mt-0.5">
                  {c.effectiveHourlyRate !== null ? `${formatBRL(c.effectiveHourlyRate)}` : '—'}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <button
                  type="button"
                  onClick={() => onOpenSettings(c)}
                  aria-label="Cadastro da conta"
                  className="p-2 rounded-full bg-[var(--color-atelier-creme)]/80 dark:bg-white/[0.06] border border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/75 cursor-pointer"
                >
                  <Settings size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => onGenerateAccess(c)}
                  aria-label="Gerar acesso"
                  className="p-2 rounded-full bg-[var(--color-atelier-creme)]/80 dark:bg-white/[0.06] border border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/75 cursor-pointer"
                >
                  <KeyRound size={13} />
                </button>
                {c.trelloUrl && (
                  <button
                    type="button"
                    onClick={() => onOpenTrello(displayName, c.trelloUrl!)}
                    aria-label="Abrir Trello"
                    className="p-2 rounded-full bg-[#0079BF]/12 text-[#0079BF] cursor-pointer"
                  >
                    <Trello size={13} />
                  </button>
                )}
                {c.pendingBriefingAlert && (
                  <button
                    type="button"
                    onClick={() => onCreateFromBriefing(c)}
                    className="px-2 py-1 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[9.5px] font-bold inline-flex items-center gap-1 cursor-pointer truncate"
                  >
                    <AlertTriangle size={10} />
                    <span>Criar</span>
                  </button>
                )}
              </div>

              <Link
                href={`/admin/clientes/${c.clientId}`}
                className="shrink-0 inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-[11px] font-semibold"
              >
                <span>Abrir</span>
                <ArrowRight size={12} />
              </Link>
            </div>
          </article>
        );
      })}
    </div>
  );
}
