'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, CheckCircle2, Compass, Layers } from 'lucide-react';
import { LAUNCH_ARCHITECTURES, getLaunchArchitecture } from '@/lib/launch/launchArchitecturesCatalog';
import { LAUNCH_BUSINESS_MODELS, READINESS_DIMENSIONS_CATALOG } from '@/lib/launch/launchDocumentsCatalog';
import { evaluateLaunchReadiness } from '@/lib/launch/launchReadinessEngine';
import type {
  LaunchArchitectureKey,
  LaunchBusinessModel,
  ReadinessDimensionKey,
  ReadinessScoresMap,
} from '@/lib/launch/launchTypes';
import type { LaunchDossierPayload } from './useLaunchWorkspace';

export function LaunchDiagnosticsTab({
  dossier,
  isSaving,
  onSaveStrategy,
  onInjectAnnexes,
}: {
  dossier: LaunchDossierPayload;
  isSaving: boolean;
  onSaveStrategy: (payload: {
    readiness_scores: ReadinessScoresMap;
    business_model: LaunchBusinessModel;
    primary_architecture: LaunchArchitectureKey | null;
    complementary_architectures: LaunchArchitectureKey[];
  }) => Promise<any>;
  onInjectAnnexes: (primary: LaunchArchitectureKey, complementary: LaunchArchitectureKey[]) => Promise<void>;
}) {
  const [scores, setScores] = useState<ReadinessScoresMap>(dossier.blueprint.readiness_scores || {});
  const [businessModel, setBusinessModel] = useState<LaunchBusinessModel>(dossier.blueprint.business_model || 'infoproduto');
  const [primaryArch, setPrimaryArch] = useState<LaunchArchitectureKey | null>(dossier.blueprint.primary_architecture);
  const [compArchs, setCompArchs] = useState<LaunchArchitectureKey[]>(dossier.blueprint.complementary_architectures || []);
  const [familyFilter, setFamilyFilter] = useState<'all' | 'A' | 'B' | 'C'>('all');

  const liveEval = useMemo(() => evaluateLaunchReadiness(scores, businessModel), [scores, businessModel]);
  const recArch = getLaunchArchitecture(liveEval.recommendedPrimary);
  const isManager = dossier.viewer.isManager;

  const setDimScore = (key: ReadinessDimensionKey, val: number) => {
    if (!isManager) return;
    setScores((prev) => ({ ...prev, [key]: val }));
  };

  const toggleComplementary = (key: LaunchArchitectureKey) => {
    if (!isManager || key === primaryArch) return;
    setCompArchs((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const applyRecommendation = () => {
    if (!isManager) return;
    setPrimaryArch(liveEval.recommendedPrimary);
    setCompArchs(liveEval.recommendedComplementary);
  };

  const filteredArchitectures = LAUNCH_ARCHITECTURES.filter((a) => familyFilter === 'all' || a.family === familyFilter);

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3 overflow-hidden">
      <section className="lg:w-[440px] shrink-0 rounded-[1.5rem] bg-[var(--panel-bg)] backdrop-blur-2xl border border-[var(--panel-border)] p-4 overflow-y-auto custom-scrollbar space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-elegant text-xl text-[var(--color-atelier-grafite)]">Diagnóstico · 8 Dimensões</h2>
            <p className="text-[11px] text-[var(--color-atelier-grafite)]/65">
              Avalie a prontidão real antes de escolher a arquitetura ({liveEval.completedDimensions}/8).
            </p>
          </div>
          {isManager && (
            <button
              type="button"
              disabled={isSaving}
              onClick={() =>
                onSaveStrategy({
                  readiness_scores: scores,
                  business_model: businessModel,
                  primary_architecture: primaryArch,
                  complementary_architectures: compArchs,
                })
              }
              className="px-3 py-1.5 rounded-xl bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-[11px] font-bold disabled:opacity-50 cursor-pointer"
            >
              Salvar Diagnóstico
            </button>
          )}
        </div>

        <label className="block space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/60">
            Perfil de Negócio / Oferta
          </span>
          <select
            disabled={!isManager}
            value={businessModel}
            onChange={(e) => setBusinessModel(e.target.value as LaunchBusinessModel)}
            className="w-full bg-white/85 dark:bg-white/[0.06] border border-[var(--panel-border)] rounded-xl px-3 py-2 text-xs font-semibold"
          >
            {LAUNCH_BUSINESS_MODELS.map((m) => (
              <option key={m.key} value={m.key}>
                {m.label}
              </option>
            ))}
          </select>
        </label>

        <div className="space-y-2.5">
          {READINESS_DIMENSIONS_CATALOG.map((dim) => {
            const currentVal = scores[dim.key];
            return (
              <div key={dim.key} className="p-3 rounded-xl bg-white/75 dark:bg-white/[0.04] border border-black/[0.06] space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--color-atelier-grafite)]">{dim.label}</span>
                  <span className="text-[10px] font-bold tabular-nums text-[var(--color-atelier-grafite)]/60">
                    {currentVal ? `${currentVal}/5` : 'Não avaliado'}
                  </span>
                </div>
                <p className="text-[10px] text-[var(--color-atelier-grafite)]/65">{dim.question}</p>
                <div className="grid grid-cols-5 gap-1 pt-0.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={!isManager}
                      onClick={() => setDimScore(dim.key, n)}
                      className={`py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                        currentVal === n
                          ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2] border-[var(--color-veronna-navy)]'
                          : 'bg-white/70 dark:bg-white/[0.04] text-[var(--color-atelier-grafite)]/70 border-black/10'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <div className="flex justify-between text-[9px] text-[var(--color-atelier-grafite)]/50">
                  <span>{dim.lowLabel}</span>
                  <span>{dim.highLabel}</span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="flex-1 min-w-0 min-h-0 flex flex-col rounded-[1.5rem] bg-[var(--panel-bg)] backdrop-blur-2xl border border-[var(--panel-border)] overflow-hidden">
        <div className="shrink-0 p-4 border-b border-[var(--color-atelier-grafite)]/10 space-y-3">
          <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-white/[0.05] border border-black/[0.06] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Compass size={15} className="text-[#7C2D12] dark:text-orange-300" />
                <span className="text-xs font-bold text-[var(--color-atelier-grafite)]">
                  Parecer: {liveEval.verdictLabel}
                </span>
              </div>
              {isManager && (
                <button
                  type="button"
                  onClick={applyRecommendation}
                  className="px-2.5 py-1 rounded-lg bg-[#7C2D12] text-white text-[10px] font-bold cursor-pointer"
                >
                  Adotar Recomendação ({recArch?.name})
                </button>
              )}
            </div>
            <p className="text-[11px] text-[var(--color-atelier-grafite)]/75">{liveEval.rationale}</p>
            {liveEval.blockingReasons.length > 0 && (
              <div className="space-y-1 pt-1">
                {liveEval.blockingReasons.map((r) => (
                  <div key={r} className="flex items-start gap-1.5 text-[11px] text-rose-700 dark:text-rose-300">
                    <AlertTriangle size={12} className="shrink-0 mt-0.5" />
                    <span>{r}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {([['all', 'Todas (17)'], ['A', 'Família A · Audiência'], ['B', 'Família B · Contínua'], ['C', 'Família C · B2B/Drops']] as const).map(([f, lbl]) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFamilyFilter(f)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                    familyFilter === f ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2]' : 'bg-white/70 dark:bg-white/[0.04] text-[var(--color-atelier-grafite)]/75'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            {isManager && primaryArch && (
              <button
                type="button"
                disabled={isSaving}
                onClick={() => onInjectAnnexes(primaryArch, compArchs)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-700 text-white text-[11px] font-bold disabled:opacity-50 cursor-pointer"
              >
                <Layers size={12} /> Confirmar Arquitetura &amp; Injetar Anexos no Tessera
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto p-4 grid grid-cols-1 xl:grid-cols-2 gap-2.5 custom-scrollbar">
          {filteredArchitectures.map((arch) => {
            const isPrimary = primaryArch === arch.key;
            const isComp = compArchs.includes(arch.key);
            return (
              <div
                key={arch.key}
                className={`p-3 rounded-xl border transition space-y-2 ${
                  isPrimary
                    ? 'bg-[var(--color-veronna-navy)]/8 border-[var(--color-veronna-navy)]'
                    : isComp
                      ? 'bg-[#7C2D12]/6 border-[#7C2D12]/40'
                      : 'bg-white/75 dark:bg-white/[0.04] border-black/[0.06]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold text-[var(--color-atelier-grafite)]">{arch.name}</span>
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-black/[0.06] dark:bg-white/10">
                        {arch.priorityTier} · Fam. {arch.family}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--color-atelier-grafite)]/70 mt-0.5">{arch.bestFor}</p>
                  </div>
                  {isPrimary && <CheckCircle2 size={15} className="text-[var(--color-veronna-navy)] shrink-0" />}
                </div>
                <div className="text-[10px] text-[var(--color-atelier-grafite)]/60">
                  Audiência: {arch.priorAudience} · Complexidade: {arch.complexity} · {arch.annexDemands.length} anexo(s) Tessera
                </div>
                {isManager && (
                  <div className="flex items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setPrimaryArch(arch.key);
                        setCompArchs((prev) => prev.filter((k) => k !== arch.key));
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                        isPrimary ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2]' : 'bg-white border border-black/10 text-gray-700'
                      }`}
                    >
                      {isPrimary ? 'Principal Selecionada' : 'Definir Principal'}
                    </button>
                    {!isPrimary && (
                      <button
                        type="button"
                        onClick={() => toggleComplementary(arch.key)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                          isComp ? 'bg-[#7C2D12] text-white' : 'bg-white border border-black/10 text-gray-700'
                        }`}
                      >
                        {isComp && <Check size={10} />} Módulo Complementar
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
