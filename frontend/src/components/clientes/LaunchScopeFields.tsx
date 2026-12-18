"use client";

import type { LaunchPackageScope, LaunchScheduleModality } from "@/lib/launch/launchTypes";

const SCOPE_OPTIONS: Array<{ value: LaunchPackageScope; label: string }> = [
  { value: "full_cycle", label: "Ciclo Completo (Macrofases 00–09)" },
  { value: "intelligence", label: "01 · Launch Intelligence (00–01)" },
  { value: "architecture", label: "02 · Launch Architecture (02–04)" },
  { value: "execution", label: "03 · Launch Execution (05–08)" },
  { value: "growth", label: "04 · Growth & Optimization (09)" },
];

const MODALITY_OPTIONS: Array<{ value: LaunchScheduleModality; label: string }> = [
  { value: "validado", label: "Lançamento Validado (6 semanas)" },
  { value: "estruturante", label: "Lançamento Estruturante (8 semanas)" },
  { value: "gtm_complexo", label: "Go-to-Market Complexo (12 semanas)" },
];

export function LaunchScopeFields({
  scope,
  modality,
  onChangeScope,
  onChangeModality,
}: {
  scope: LaunchPackageScope;
  modality: LaunchScheduleModality;
  onChangeScope: (next: LaunchPackageScope) => void;
  onChangeModality: (next: LaunchScheduleModality) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
      <label className="space-y-1">
        <span className="text-[10px] font-semibold text-gray-500 block">Escopo do Produto</span>
        <select
          value={scope}
          onChange={(e) => onChangeScope(e.target.value as LaunchPackageScope)}
          className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-2 text-xs font-medium"
        >
          {SCOPE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>

      <label className="space-y-1">
        <span className="text-[10px] font-semibold text-gray-500 block">Modalidade de Cronograma</span>
        <select
          value={modality}
          onChange={(e) => onChangeModality(e.target.value as LaunchScheduleModality)}
          className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-2 text-xs font-medium"
        >
          {MODALITY_OPTIONS.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
