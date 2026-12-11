"use client";

import { Target, Users } from "lucide-react";
import type { SmartSegmentSummary } from "@/lib/clients/clientSmartSegments";

const CATEGORY_TONES: Record<string, string> = {
  "Expansão": "text-[#4338CA] bg-[#4338CA]/10",
  "Prospecção": "text-[#B45309] bg-amber-500/12",
  "Retenção": "text-[#640606] bg-[#640606]/10",
  "Relacionamento": "text-[#1F513F] bg-[#1F513F]/10",
};

export function SmartSegmentsGrid({
  segments,
  activeKey,
  onSelect,
}: {
  segments: SmartSegmentSummary[];
  activeKey: string | null;
  onSelect: (key: string | null) => void;
}) {
  if (segments.length === 0) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)] flex items-center gap-1.5">
          <Target size={12} className="text-[var(--color-veronna-bordo)]" /> Públicos Inteligentes Automáticos
        </span>
        {activeKey && (
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="text-[11px] font-semibold text-[var(--color-veronna-bordo)] hover:underline"
          >
            Voltar ao filtro manual
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {segments.map((seg) => {
          const active = activeKey === seg.key;
          return (
            <button
              key={seg.key}
              type="button"
              onClick={() => onSelect(active ? null : seg.key)}
              className={`p-3 rounded-2xl border text-left transition flex flex-col justify-between gap-1.5 ${
                active
                  ? "bg-[var(--color-veronna-navy)] text-white border-[var(--color-veronna-navy)] shadow-sm"
                  : "bg-white/80 hover:bg-white border-black/[0.07] text-[var(--color-veronna-navy)]"
              }`}
            >
              <div className="flex items-center justify-between gap-2 w-full">
                <span
                  className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                    active ? "bg-white/15 text-white" : CATEGORY_TONES[seg.category] || "bg-gray-100 text-gray-600"
                  }`}
                >
                  {seg.category}
                </span>
                <span className={`inline-flex items-center gap-1 text-xs font-bold tabular-nums ${active ? "text-white" : "text-[var(--color-veronna-navy)]"}`}>
                  <Users size={11} /> {seg.count}
                </span>
              </div>
              <div className="font-semibold text-xs leading-snug">{seg.name}</div>
              <p className={`text-[10.5px] leading-snug line-clamp-2 ${active ? "text-white/75" : "text-gray-500"}`}>
                {seg.description}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
