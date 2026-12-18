'use client';

import React from 'react';
import { CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { LAUNCH_COMPLIANCE_ITEMS } from '@/lib/launch/launchDocumentsCatalog';
import type { LaunchDossierPayload } from './useLaunchWorkspace';

export function LaunchComplianceTab({
  dossier,
  isSaving,
  onSaveCompliance,
}: {
  dossier: LaunchDossierPayload;
  isSaving: boolean;
  onSaveCompliance: (checks: Record<string, boolean>) => Promise<any>;
}) {
  const checks = dossier.blueprint.compliance_checks || {};
  const { total, approved, canOpenConversion } = dossier.complianceSummary;
  const isManager = dossier.viewer.isManager;

  const toggleItem = (key: string) => {
    if (!isManager || isSaving) return;
    onSaveCompliance({ ...checks, [key]: !checks[key] });
  };

  const integrityItems = LAUNCH_COMPLIANCE_ITEMS.filter((i) => i.group === 'integridade');
  const legalItems = LAUNCH_COMPLIANCE_ITEMS.filter((i) => i.group === 'regulatorio_br');

  return (
    <section className="flex-1 min-h-0 flex flex-col rounded-[1.5rem] bg-[var(--panel-bg)] backdrop-blur-2xl border border-[var(--panel-border)] overflow-hidden">
      <div className="shrink-0 p-4 border-b border-[var(--color-atelier-grafite)]/10 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-elegant text-xl text-[var(--color-atelier-grafite)]">
            Controle de Integridade &amp; Conformidade Legal Brasileira
          </h2>
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">
            Gate obrigatório antes de liberar a Macrofase 08 (Conversão e Execução Comercial).
          </p>
        </div>

        <div
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border ${
            canOpenConversion
              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
              : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30'
          }`}
        >
          {canOpenConversion ? <ShieldCheck size={14} /> : <ShieldAlert size={14} />}
          <span>
            {approved}/{total} verificados · {canOpenConversion ? 'Pronto para Fase 08' : 'Bloqueio ativo para Fase 08'}
          </span>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-4 grid grid-cols-1 lg:grid-cols-2 gap-4 custom-scrollbar">
        <div className="space-y-2">
          <h3 className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#7C2D12] dark:text-orange-300">
            Política Interna — 7 Proibições Inegociáveis
          </h3>
          {integrityItems.map((item) => {
            const ok = Boolean(checks[item.key]);
            return (
              <button
                key={item.key}
                type="button"
                disabled={!isManager || isSaving}
                onClick={() => toggleItem(item.key)}
                className={`w-full text-left p-3 rounded-xl border transition flex items-start gap-2.5 cursor-pointer ${
                  ok
                    ? 'bg-emerald-500/8 border-emerald-500/30'
                    : 'bg-white/75 dark:bg-white/[0.04] border-black/[0.06]'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 border ${
                    ok ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-white border-black/20'
                  }`}
                >
                  {ok && <CheckCircle2 size={12} />}
                </span>
                <div>
                  <div className="text-xs font-bold text-[var(--color-atelier-grafite)]">{item.title}</div>
                  <div className="text-[11px] text-[var(--color-atelier-grafite)]/70 mt-0.5">{item.rule}</div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="space-y-2">
          <h3 className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--color-veronna-navy)] dark:text-[#B9D1E3]">
            Marco Legal Brasileiro — CDC, Decreto 7.962, LGPD/ANPD &amp; CONAR 2026
          </h3>
          {legalItems.map((item) => {
            const ok = Boolean(checks[item.key]);
            return (
              <button
                key={item.key}
                type="button"
                disabled={!isManager || isSaving}
                onClick={() => toggleItem(item.key)}
                className={`w-full text-left p-3 rounded-xl border transition flex items-start gap-2.5 cursor-pointer ${
                  ok
                    ? 'bg-emerald-500/8 border-emerald-500/30'
                    : 'bg-white/75 dark:bg-white/[0.04] border-black/[0.06]'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 border ${
                    ok ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-white border-black/20'
                  }`}
                >
                  {ok && <CheckCircle2 size={12} />}
                </span>
                <div>
                  <div className="text-xs font-bold text-[var(--color-atelier-grafite)]">{item.title}</div>
                  <div className="text-[11px] text-[var(--color-atelier-grafite)]/70 mt-0.5">{item.rule}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
