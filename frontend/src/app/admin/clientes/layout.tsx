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
      <div className="flex flex-col gap-2.5 w-full max-w-[1600px] mx-auto min-h-full lg:h-full lg:min-h-0 overflow-y-auto lg:overflow-hidden px-2 md:px-2 pb-24 lg:pb-1">
        <div className="flex flex-col gap-2 pb-2 border-b border-[var(--color-atelier-grafite)]/10 shrink-0">
          <div className="flex items-baseline gap-2.5 pr-12 sm:pr-0">
            <h1 className="font-elegant text-2xl sm:text-[1.85rem] text-[var(--color-atelier-grafite)] tracking-tight font-medium leading-none">
              Carteira &amp; <span className="italic text-[var(--tess-accent-text)]">Contas.</span>
            </h1>
          </div>

          <ClientsNavigation />
        </div>

        <div className="flex-1 lg:min-h-0 flex flex-col lg:overflow-hidden w-full">{children}</div>
      </div>
    </ClientsPeriodProvider>
  );
}
