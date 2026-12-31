"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, FileText, Search } from "lucide-react";
import BriefingModal from "@/components/BriefingModal";
import { BrandDNACuradoria } from "@/components/brand/BrandDNACuradoria";
import { AtelierEditorialLoader } from "@/components/shared/AtelierEditorialLoader";
import { getClientActiveProjectAction } from "../../actions/clientProject";

export default function DescobrirPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [project, setProject] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [briefingData, setBriefingData] = useState<any>(null);
  const [isBriefingOpen, setIsBriefingOpen] = useState(false);

  const loadBriefingState = useCallback(async (projectId: string) => {
    try {
      const res = await fetch(`/api/client/idv-portal/briefing?projectId=${encodeURIComponent(projectId)}`, {
        cache: "no-store",
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) return;
      const json = await res.json();
      setBriefingData(json?.briefing || null);
    } catch (err) {
      console.warn("[DescobrirPage] Falha ao carregar status do briefing:", err);
    }
  }, []);

  useEffect(() => {
    const fetchPageData = async () => {
      try {
        const authRes = await fetch("/api/auth/me", { signal: AbortSignal.timeout(10000) });
        const authData = await authRes.json();
        if (authData.authenticated) setProfile(authData.user);

        const proj = await getClientActiveProjectAction();
        if (proj) {
          setProject(proj);
          await loadBriefingState(proj.id);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };
    void fetchPageData();
  }, [loadBriefingState]);

  if (isLoading) return <AtelierEditorialLoader fullHeight />;

  if (!project) {
    return (
      <div className="p-6 md:p-8 text-[var(--color-atelier-grafite)]">
        Nenhum projeto ativo encontrado.
      </div>
    );
  }

  const isCompleted = Boolean(briefingData?.is_completed);

  return (
    <div className="flex flex-col h-full w-full max-w-[1400px] mx-auto px-4 md:px-8 lg:px-12 relative z-10 pb-12 gap-6 overflow-y-auto custom-scrollbar">
      <header className="pt-6 flex flex-col gap-2 shrink-0">
        <div className="flex items-center gap-3">
          <Search size={20} className="text-[var(--color-veronna-navy)]" />
          <span className="micro-title text-[var(--color-veronna-navy)] tracking-[0.28em]">
            DESCOBRIR
          </span>
        </div>
        <p className="font-roboto text-sm text-[var(--color-atelier-grafite)]/65">
          Imersão, briefing oficial e referências do seu universo visual.
        </p>
      </header>

      {/* Cartão de Briefing Estratégico 1:1 com o Dossiê da Equipe */}
      <section className="p-5 sm:p-6 rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
              isCompleted
                ? "bg-[#1F513F]/12 text-[#1F513F]"
                : "bg-[var(--color-veronna-bordo)]/12 text-[var(--color-veronna-bordo)]"
            }`}
          >
            {isCompleted ? <CheckCircle2 size={18} /> : <FileText size={18} />}
          </div>
          <div className="space-y-1 min-w-0">
            <h2 className="font-elegant text-2xl leading-tight text-[var(--color-atelier-grafite)]">
              {isCompleted ? "Briefing Estratégico enviado" : "Briefing Estratégico pendente"}
            </h2>
            <p className="text-xs text-[var(--color-atelier-grafite)]/65 leading-relaxed">
              {isCompleted
                ? "Suas respostas já estão sincronizadas com a equipe do Studio Veronna. Você pode revisar ou complementar quando desejar."
                : "Preencha as 6 seções essenciais para orientarmos o posicionamento, paleta e direção visual da sua marca."}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsBriefingOpen(true)}
          className={`shrink-0 px-5 py-2.5 rounded-full text-[11px] font-bold uppercase tracking-[0.14em] transition cursor-pointer ${
            isCompleted
              ? "bg-[var(--color-atelier-creme)] border border-[var(--panel-border)] text-[var(--color-veronna-navy)]"
              : "bg-[var(--color-veronna-navy)] text-white hover:opacity-90"
          }`}
        >
          {isCompleted ? "Revisar Respostas" : "Responder Briefing"}
        </button>
      </section>

      <div className="flex flex-col gap-8">
        <BrandDNACuradoria projectId={project.id} clientProfile={profile} />
      </div>

      <BriefingModal
        key={briefingData?.updated_at || "new"}
        isOpen={isBriefingOpen}
        onClose={() => setIsBriefingOpen(false)}
        projectId={project.id}
        clientId={profile?.id || project.client_id}
        initialAnswers={briefingData?.answers || null}
        onSuccess={() => {
          setIsBriefingOpen(false);
          void loadBriefingState(project.id);
          window.dispatchEvent(
            new CustomEvent("showToast", { detail: "Briefing enviado ao Studio Veronna!" }),
          );
        }}
      />
    </div>
  );
}
