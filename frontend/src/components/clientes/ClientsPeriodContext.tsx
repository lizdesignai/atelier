"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import type { CrmPeriod } from "@/lib/clients/types";

interface ClientsPeriodContextValue {
  period: CrmPeriod;
  setPeriod: (p: CrmPeriod) => void;
}

const ClientsPeriodContext = createContext<ClientsPeriodContextValue>({
  period: "month",
  setPeriod: () => {},
});

export function ClientsPeriodProvider({ children }: { children: ReactNode }) {
  const [period, setPeriod] = useState<CrmPeriod>("month");
  return (
    <ClientsPeriodContext.Provider value={{ period, setPeriod }}>
      {children}
    </ClientsPeriodContext.Provider>
  );
}

export function useClientsPeriod() {
  return useContext(ClientsPeriodContext);
}
