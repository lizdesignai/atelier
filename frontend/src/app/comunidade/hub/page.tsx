"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { ArrowLeft, Handshake } from "lucide-react";
import { AtelierEditorialLoader } from "@/components/shared/AtelierEditorialLoader";
import { VenetoOpportunitiesView } from "@/components/comunidade/v2/VenetoOpportunitiesView";
import type { VenetoMember, VenetoPayload, VenetoPitch } from "@/lib/veneto/types";

const showToast = (message: string) => {
  window.dispatchEvent(new CustomEvent("showToast", { detail: message }));
};

export default function HubB2BPage() {
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<VenetoMember | null>(null);
  const [pitches, setPitches] = useState<VenetoPitch[]>([]);

  const loadData = useCallback(async () => {
    try {
      const res = await fetch("/api/veneto", {
        signal: AbortSignal.timeout(15000),
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Falha ao carregar oportunidades.");
      const data = (await res.json()) as VenetoPayload;
      setCurrentUser(data.currentUser);
      setPitches(data.pitches || []);
    } catch (err) {
      console.warn("[HubB2BPage] load:", err);
      showToast("Erro ao carregar oportunidades.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <AtelierEditorialLoader />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 w-full max-w-[820px] mx-auto px-2 sm:px-0">
      <div className="flex flex-col gap-2">
        <Link
          href="/comunidade?area=oportunidades"
          className="inline-flex items-center gap-1.5 w-fit px-3.5 py-1.5 rounded-full bg-[var(--panel-bg)] border border-[var(--panel-border)] text-[11px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/75 hover:text-[var(--color-atelier-terracota)]"
        >
          <ArrowLeft size={13} />
          <span>Voltar ao Vêneto</span>
        </Link>
        <div className="flex items-center gap-2.5 mt-1">
          <Handshake size={26} className="text-[var(--color-atelier-terracota)]" />
          <h1 className="font-elegant text-3xl sm:text-4xl text-[var(--color-atelier-grafite)] leading-none">
            Parcerias & <span className="italic text-[var(--color-atelier-terracota)]">Oportunidades.</span>
          </h1>
        </div>
        <p className="text-xs sm:text-sm text-[var(--color-atelier-grafite)]/70 max-w-xl">
          Conexão direta entre fundadores para ofertas, buscas de fornecedores e colaborações estratégicas.
        </p>
      </div>

      <VenetoOpportunitiesView
        pitches={pitches}
        currentUser={currentUser}
        onPitchCreated={(pitch) => setPitches((prev) => [pitch, ...prev])}
        onNotify={showToast}
      />
    </div>
  );
}
