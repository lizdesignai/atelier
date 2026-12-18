'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Lock, ShieldAlert, Unlock } from 'lucide-react';
import { getMacrophasesForScope } from '@/lib/launch/launchMacrophasesExec';
import type { LaunchMacrophaseCode } from '@/lib/launch/launchTypes';
import type { LaunchDossierPayload } from './useLaunchWorkspace';

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  inbox: { label: 'Aguardando Fase', cls: 'bg-black/[0.05] text-[var(--color-atelier-grafite)]/60' },
  ready: { label: 'Liberada (Focus)', cls: 'bg-sky-500/12 text-sky-700 dark:text-sky-300' },
  in_progress: { label: 'Em Execução', cls: 'bg-amber-500/15 text-amber-800 dark:text-amber-300' },
  internal_review: { label: 'Revisão Interna', cls: 'bg-purple-500/12 text-purple-700 dark:text-purple-300' },
  client_approval: { label: 'Aprovação Cliente', cls: 'bg-orange-500/15 text-orange-700 dark:text-orange-300' },
  done: { label: 'Concluída', cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
};

export function LaunchMacrophasesTab({
  dossier,
  isSaving,
  complianceOverridePrompt,
  onDismissCompliancePrompt,
  onApproveGate,
  onPromotePhase,
  onInspectWorkItem,
}: {
  dossier: LaunchDossierPayload;
  isSaving: boolean;
  complianceOverridePrompt: { macrophaseCode: LaunchMacrophaseCode; pendingItems: Array<{ key: string; title: string }> } | null;
  onDismissCompliancePrompt: () => void;
  onApproveGate: (code: LaunchMacrophaseCode) => void;
  onPromotePhase: (code: LaunchMacrophaseCode, forceComplianceOverride?: boolean) => void;
  onInspectWorkItem: (itemId: string) => void;
}) {
  const macrophases = useMemo(
    () => getMacrophasesForScope(dossier.blueprint.package_scope),
    [dossier.blueprint.package_scope],
  );
  const [selectedCode, setSelectedCode] = useState<LaunchMacrophaseCode>(
    macrophases.find((m) => m.code === dossier.blueprint.active_macrophase)?.code || macrophases[0]?.code || '00',
  );

  const itemsByPhase = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const m of macrophases) map.set(m.code, []);
    for (const item of dossier.workItems) {
      const code = String(item?.metadata?.launch_macrophase || String(item?.stage_id || '').replace('launch_', '')).padStart(2, '0');
      if (!map.has(code)) map.set(code, []);
      map.get(code)!.push(item);
    }
    return map;
  }, [dossier.workItems, macrophases]);

  const activePhase = macrophases.find((m) => m.code === selectedCode) || macrophases[0];
  const phaseItems = itemsByPhase.get(activePhase.code) || [];
  const lockedCount = phaseItems.filter((i) => i.status_id === 'inbox').length;
  const doneCount = phaseItems.filter((i) => i.status_id === 'done').length;
  const gateApproved = Boolean(dossier.blueprint.phase_gates?.[activePhase.code]?.approved);
  const isManager = dossier.viewer.isManager;

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3 overflow-hidden">
      <aside className="lg:w-[320px] shrink-0 rounded-[1.5rem] bg-[var(--panel-bg)] backdrop-blur-2xl border border-[var(--panel-border)] p-3 overflow-y-auto custom-scrollbar space-y-1.5">
        <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--color-atelier-grafite)]/55 px-1.5 block mb-1">
          Macrofases do Escopo ({macrophases.length})
        </span>
        {macrophases.map((m) => {
          const list = itemsByPhase.get(m.code) || [];
          const done = list.filter((i) => i.status_id === 'done').length;
          const locked = list.length > 0 && list.every((i) => i.status_id === 'inbox');
          const approved = Boolean(dossier.blueprint.phase_gates?.[m.code]?.approved);
          const selected = m.code === activePhase.code;

          return (
            <button
              key={m.code}
              type="button"
              onClick={() => setSelectedCode(m.code)}
              className={`w-full text-left p-2.5 rounded-xl border transition cursor-pointer ${
                selected
                  ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2] border-[var(--color-veronna-navy)]'
                  : 'bg-white/70 dark:bg-white/[0.04] text-[var(--color-atelier-grafite)] border-black/[0.06] hover:border-[var(--color-veronna-navy)]/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                <span>Macrofase {m.code}</span>
                <span className="inline-flex items-center gap-1 tabular-nums">
                  {approved ? <CheckCircle2 size={11} /> : locked ? <Lock size={11} /> : <Clock size={11} />}
                  {done}/{list.length}
                </span>
              </div>
              <div className="text-xs font-semibold mt-0.5 leading-snug">{m.title}</div>
            </button>
          );
        })}
      </aside>

      <section className="flex-1 min-w-0 min-h-0 flex flex-col rounded-[1.5rem] bg-[var(--panel-bg)] backdrop-blur-2xl border border-[var(--panel-border)] overflow-hidden">
        <div className="shrink-0 p-4 border-b border-[var(--color-atelier-grafite)]/10 space-y-2.5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-[#7C2D12] dark:text-orange-300">
                <span>Macrofase {activePhase.code}</span>
                {activePhase.mandatory && <span>· Etapa Obrigatória</span>}
                <span className="tabular-nums text-emerald-700 dark:text-emerald-400">
                  · {doneCount}/{phaseItems.length} concluídas
                </span>
              </div>
              <h2 className="font-elegant text-2xl text-[var(--color-atelier-grafite)] leading-tight mt-0.5">
                {activePhase.title}
              </h2>
              <p className="text-xs text-[var(--color-atelier-grafite)]/70 mt-0.5">{activePhase.subtitle}</p>
            </div>

            {isManager && (
              <div className="flex flex-wrap items-center gap-2">
                {lockedCount > 0 && (
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => onPromotePhase(activePhase.code)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-[11px] font-bold disabled:opacity-50 cursor-pointer"
                  >
                    <Unlock size={12} /> Liberar {lockedCount} demanda(s) no Focus
                  </button>
                )}
                <button
                  type="button"
                  disabled={isSaving || gateApproved}
                  onClick={() => onApproveGate(activePhase.code)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold border ${
                    gateApproved
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                      : 'bg-white/80 dark:bg-white/[0.06] text-[var(--color-atelier-grafite)] border-black/15 hover:border-emerald-600'
                  }`}
                >
                  <CheckCircle2 size={12} />
                  {gateApproved ? 'Critério de Passagem Aprovado' : 'Aprovar Critério de Passagem'}
                </button>
              </div>
            )}
          </div>

          <div className="p-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] text-[11px] text-[var(--color-atelier-grafite)]/80">
            <strong>Critério de passagem:</strong> {activePhase.passageCriteria}
          </div>

          {complianceOverridePrompt && complianceOverridePrompt.macrophaseCode === activePhase.code && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs space-y-2">
              <div className="flex items-center gap-2 font-bold text-rose-800 dark:text-rose-200">
                <ShieldAlert size={14} /> Conformidade pendente antes da Macrofase 08 (Conversão)
              </div>
              <p className="text-[11px] text-rose-900/80 dark:text-rose-200/80">
                Itens pendentes: {complianceOverridePrompt.pendingItems.map((p) => p.title).join(', ')}.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onDismissCompliancePrompt}
                  className="px-2.5 py-1 rounded-lg bg-white text-gray-700 text-[11px] font-semibold border border-black/10"
                >
                  Revisar Conformidade
                </button>
                <button
                  type="button"
                  onClick={() => onPromotePhase(activePhase.code, true)}
                  className="px-2.5 py-1 rounded-lg bg-rose-700 text-white text-[11px] font-bold"
                >
                  Liberar Mesmo Assim (Override)
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-2 custom-scrollbar">
          {phaseItems.length === 0 ? (
            <div className="p-6 text-center text-xs text-[var(--color-atelier-grafite)]/55 italic">
              Nenhuma demanda sincronizada nesta macrofase para o escopo contratado.
            </div>
          ) : (
            phaseItems.map((item) => {
              const st = STATUS_BADGE[item.status_id] || STATUS_BADGE.ready;
              const isAnnex = Boolean(item?.metadata?.launch_annex_key);
              const dueLabel = item.due_at ? String(item.due_at).slice(0, 10).split('-').reverse().join('/') : '—';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onInspectWorkItem(String(item.id))}
                  className="w-full text-left p-3 rounded-xl bg-white/80 dark:bg-white/[0.04] border border-black/[0.06] hover:border-[var(--color-veronna-navy)]/35 transition flex flex-wrap items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-semibold text-[var(--color-atelier-grafite)]">{item.title}</span>
                      {isAnnex && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-[#7C2D12]/10 text-[#7C2D12] dark:text-orange-300">
                          Anexo Arquitetura
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[var(--color-atelier-grafite)]/60 mt-0.5">
                      Entregável: {item?.metadata?.launch_deliverable || item.description} · Prazo: {dueLabel}
                      {item.owner_name ? ` · Resp.: ${item.owner_name}` : ''}
                    </div>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 ${st.cls}`}>
                    {st.label}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
