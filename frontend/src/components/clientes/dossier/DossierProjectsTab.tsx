"use client";

import { Clock, ExternalLink, Layers, Users } from "lucide-react";
import { AssigneeBadge } from "@/components/shared/AssigneeBadge";
import type { ProjectEconomicsDetail } from "@/lib/clients/types";

const formatBRL = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function DossierProjectsTab({
  projects,
  onOpenTesseraItem,
}: {
  projects: ProjectEconomicsDetail[];
  onOpenTesseraItem: (itemId: string) => void;
}) {
  if (projects.length === 0) {
    return (
      <div className="p-10 text-center rounded-2xl bg-white/80 border border-black/[0.06] text-xs text-gray-400">
        Nenhum projeto encontrado para este cliente.
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {projects.map((proj) => (
        <div key={proj.projectId} className="p-5 rounded-2xl bg-white/85 border border-black/[0.06] shadow-2xs space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-black/[0.05] pb-3">
            <div>
              <div className="flex items-center gap-2">
                <Layers size={15} className="text-[var(--color-veronna-bordo)]" />
                <h3 className="font-elegant text-xl text-[var(--color-veronna-navy)]">{proj.serviceType}</h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[var(--color-veronna-navy)]/10 text-[var(--color-veronna-navy)]">
                  {proj.packageLabel} · {proj.status}
                </span>
              </div>
              <p className="text-[11px] text-gray-500 mt-0.5">
                Andamento: {proj.progressPct}% ({proj.deliveredCount}/{proj.totalDemandsCount} entregas) · Valor/Demanda: {proj.valuePerDemand !== null ? formatBRL(proj.valuePerDemand) : "—"}
              </p>
            </div>

            <div className="flex items-center gap-4 text-xs tabular-nums">
              <div className="text-right">
                <span className="text-[10px] uppercase text-gray-400 block">Receita / EHR</span>
                <span className="font-bold text-[var(--color-veronna-navy)]">{formatBRL(proj.recognizedRevenue)}</span>
                <span className="text-[11px] text-[#1F513F] ml-1.5">
                  ({proj.effectiveHourlyRate ? `${formatBRL(proj.effectiveHourlyRate)}/h` : "Sem horas"})
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] uppercase text-gray-400 block">Horas Trabalhadas</span>
                <span className="font-bold text-gray-800">{proj.realHours}h / {proj.estimatedHours}h est.</span>
              </div>
            </div>
          </div>

          {/* Colaboradores envolvidos */}
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 flex items-center gap-1 mb-2">
              <Users size={11} /> Horas &amp; Custo por Colaborador
            </span>
            {proj.collaborators.length === 0 ? (
              <p className="text-xs text-gray-400">Nenhuma sessão de foco apontada ainda.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {proj.collaborators.map((col) => (
                  <div key={col.userId} className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#FAF7F2] border border-black/[0.04] text-xs">
                    <div>
                      <span className="font-semibold text-[var(--color-veronna-navy)]">{col.name}</span>
                      <div className="text-[10px] text-gray-500">{col.demandsCount} demanda(s) · {formatBRL(col.hourlyRate)}/h</div>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="font-bold">{col.realHours}h</div>
                      <div className="text-[10px] text-gray-500">{formatBRL(col.cost)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Lista clicável de demandas do Tessera */}
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400 block mb-2">
              Demandas ({proj.workItems.length})
            </span>
            <div className="divide-y divide-black/[0.04] border border-black/[0.05] rounded-xl overflow-hidden">
              {proj.workItems.slice(0, 20).map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => onOpenTesseraItem(w.id)}
                  className="w-full text-left px-3.5 py-2.5 bg-white hover:bg-[#FAF7F2] transition flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-[var(--color-veronna-navy)] truncate flex items-center gap-1.5">
                      <span>{w.title}</span>
                      {w.isAdhoc && (
                        <span className="px-1.5 py-0.5 rounded bg-[var(--color-veronna-bordo)]/10 text-[var(--color-veronna-bordo)] text-[9px] font-bold uppercase">
                          Avulso
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-gray-500 mt-0.5">
                      <AssigneeBadge
                        name={w.ownerName}
                        avatarUrl={w.ownerAvatar}
                        size="xs"
                        emptyLabel="Sem responsável"
                      />
                      <span>· {w.type} · {w.statusId}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 tabular-nums text-[11px] text-gray-600">
                    <span className="inline-flex items-center gap-1">
                      <Clock size={11} className="text-gray-400" />
                      {Math.round((w.actualMinutes / 60) * 10) / 10}h / {Math.round((w.estimateMinutes / 60) * 10) / 10}h
                    </span>
                    <ExternalLink size={12} className="text-gray-400" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
