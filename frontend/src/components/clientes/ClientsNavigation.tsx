"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Calendar, ChevronDown, Mail, PackagePlus, Users } from "lucide-react";
import type { CrmPeriod } from "@/lib/clients/types";
import { useClientsPeriod } from "./ClientsPeriodContext";

export const CLIENTS_NAV_TABS = [
  { href: "/admin/clientes", label: "Carteira", icon: Users },
  { href: "/admin/clientes/rentabilidade", label: "Horas & Lucro", icon: BarChart3 },
  { href: "/admin/clientes/avulsos", label: "Serviços Extras", icon: PackagePlus },
  { href: "/admin/clientes/campanhas", label: "Campanhas & Tags", icon: Mail },
];

const PERIOD_LABELS: Record<CrmPeriod, string> = {
  month: "Mês Atual",
  "30d": "30 dias",
  "90d": "90 dias",
  all: "Tudo",
};

export function ClientsNavigation() {
  const pathname = usePathname();
  const { period, setPeriod } = useClientsPeriod();
  const [periodOpen, setPeriodOpen] = useState(false);

  const showPeriod =
    pathname === "/admin/clientes" || pathname.startsWith("/admin/clientes/rentabilidade");

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 w-full">
      <nav className="flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-nowrap max-w-full pb-0.5 sm:pb-0">
        {CLIENTS_NAV_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive =
            tab.href === "/admin/clientes"
              ? pathname === "/admin/clientes"
              : pathname.startsWith(tab.href);

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                isActive
                  ? "bg-[var(--tess-accent)] text-[var(--tess-on-accent)] shadow-2xs"
                  : "bg-[var(--panel-bg)] text-[var(--color-atelier-grafite)]/75 hover:text-[var(--color-atelier-grafite)] border border-[var(--panel-border)]"
              }`}
            >
              <Icon size={13} />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>

      {showPeriod && (
        <div className="relative flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setPeriodOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--panel-bg)] border border-[var(--panel-border)] text-xs font-semibold text-[var(--color-atelier-grafite)] transition shadow-2xs cursor-pointer"
          >
            <Calendar size={12} className="text-[var(--tess-bordo)]" />
            <span>{PERIOD_LABELS[period]}</span>
            <ChevronDown size={12} className={`transition-transform ${periodOpen ? "rotate-180" : ""}`} />
          </button>

          {periodOpen && (
            <div className="inline-flex items-center gap-1 bg-[var(--panel-bg)] backdrop-blur-md p-1 rounded-full border border-[var(--panel-border)] shadow-sm overflow-x-auto no-scrollbar">
              {(Object.entries(PERIOD_LABELS) as [CrmPeriod, string][]).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setPeriod(k);
                    setPeriodOpen(false);
                  }}
                  className={`shrink-0 whitespace-nowrap px-2.5 py-1 rounded-full text-[11px] font-semibold transition cursor-pointer ${
                    period === k
                      ? "bg-[var(--tess-accent)] text-[var(--tess-on-accent)]"
                      : "text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
