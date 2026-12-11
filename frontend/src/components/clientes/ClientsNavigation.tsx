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
    <div className="flex flex-wrap items-center justify-between gap-2 w-full">
      <nav className="flex items-center gap-1 overflow-x-auto scrollbar-none">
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
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all ${
                isActive
                  ? "bg-[var(--color-veronna-navy)] text-white shadow-2xs"
                  : "bg-white/60 text-[var(--color-atelier-grafite)]/75 hover:bg-white hover:text-[var(--color-veronna-navy)] border border-black/[0.06]"
              }`}
            >
              <Icon size={13} />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>

      {showPeriod && (
        <div className="relative flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPeriodOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/75 hover:bg-white border border-black/[0.08] text-xs font-semibold text-[var(--color-veronna-navy)] transition shadow-2xs"
          >
            <Calendar size={12} className="text-[var(--color-veronna-bordo)]" />
            <span>{PERIOD_LABELS[period]}</span>
            <ChevronDown size={12} className={`transition-transform ${periodOpen ? "rotate-180" : ""}`} />
          </button>

          {periodOpen && (
            <div className="inline-flex items-center gap-1 bg-white/95 backdrop-blur-md p-1 rounded-xl border border-black/[0.08] shadow-sm">
              {(Object.entries(PERIOD_LABELS) as [CrmPeriod, string][]).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setPeriod(k);
                    setPeriodOpen(false);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                    period === k
                      ? "bg-[var(--color-veronna-navy)] text-white"
                      : "text-gray-600 hover:text-[var(--color-veronna-navy)]"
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
