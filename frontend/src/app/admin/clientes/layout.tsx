import { ReactNode } from "react";
import { ClientsNavigation } from "@/components/clientes/ClientsNavigation";
import { ClientsPeriodProvider } from "@/components/clientes/ClientsPeriodContext";

export const metadata = {
  title: "Clientes & Contas | Studio Veronna",
  description: "Gestão de carteira, rentabilidade, cadastro de contas e campanhas.",
};

export default function ClientsLayout({ children }: { children: ReactNode }) {
  return (
    <ClientsPeriodProvider>
      <div className="flex flex-col gap-2.5 w-full max-w-[1600px] mx-auto h-full min-h-0 overflow-hidden px-1 md:px-2 pb-1">
        <div className="flex flex-col gap-2 pb-2 border-b border-black/[0.06] shrink-0">
          <div className="flex items-baseline gap-2.5">
            <span className="text-[10px] text-[var(--color-veronna-bordo)] tracking-widest uppercase font-bold">
              Clientes
            </span>
            <h1 className="font-elegant text-2xl text-[var(--color-veronna-navy)] tracking-tight font-medium leading-none">
              Carteira &amp; Contas
            </h1>
          </div>

          <ClientsNavigation />
        </div>

        <div className="flex-1 min-h-0 flex flex-col overflow-hidden w-full">{children}</div>
      </div>
    </ClientsPeriodProvider>
  );
}
