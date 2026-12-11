"use client";

import type { ClientHealthStatus, CrmTag } from "@/lib/clients/types";
import { AlertCircle, CheckCircle2, ShieldAlert } from "lucide-react";

export function ClientTagBadge({
  tag,
  onRemove,
  onClick,
  active,
}: {
  tag: CrmTag;
  onRemove?: () => void;
  onClick?: () => void;
  active?: boolean;
}) {
  const badgeTitle =
    tag.assignmentSource === "auto"
      ? `Atribuída automaticamente (${tag.autoRuleLabel || tag.description || tag.name}) — clique no × para remover manualmente`
      : tag.assignmentSource === "manual"
        ? `Atribuída manualmente${tag.description ? ` · ${tag.description}` : ""}`
        : tag.autoRuleLabel || tag.description || tag.name;

  return (
    <span
      onClick={onClick}
      title={badgeTitle}
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border transition ${
        onClick ? "cursor-pointer" : ""
      } ${active ? "ring-2 ring-[var(--color-veronna-navy)]/35" : ""}`}
      style={{
        backgroundColor: `${tag.color}14`,
        borderColor: `${tag.color}35`,
        color: tag.color,
      }}
    >
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: tag.color }} />
      <span>{tag.name}</span>
      {onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="ml-0.5 opacity-60 hover:opacity-100 leading-none"
          aria-label={`Remover tag ${tag.name}`}
        >
          ×
        </button>
      )}
    </span>
  );
}

export function ClientHealthBadge({
  status,
  reasons,
}: {
  status: ClientHealthStatus;
  reasons?: string[];
}) {
  const config =
    status === "critico"
      ? {
          label: "Urgente",
          cls: "bg-[#640606]/10 text-[#640606] border-[#640606]/25",
          Icon: ShieldAlert,
        }
      : status === "atencao"
        ? {
            label: "Atenção",
            cls: "bg-amber-500/12 text-amber-800 border-amber-500/25",
            Icon: AlertCircle,
          }
        : {
            label: "Em dia",
            cls: "bg-[#1F513F]/10 text-[#1F513F] border-[#1F513F]/25",
            Icon: CheckCircle2,
          };

  const Icon = config.Icon;
  return (
    <span
      title={reasons && reasons.length > 0 ? reasons.join(" · ") : "Operação e recebíveis em dia"}
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[10px] font-bold uppercase tracking-wider ${config.cls}`}
    >
      <Icon size={11} />
      <span>{config.label}</span>
    </span>
  );
}
