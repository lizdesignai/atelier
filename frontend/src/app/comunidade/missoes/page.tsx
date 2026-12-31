"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Handshake,
  HelpCircle,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  Users,
} from "lucide-react";
import { AtelierEditorialLoader } from "@/components/shared/AtelierEditorialLoader";
import {
  VENETO_RECOGNITION_PILLARS,
  type VenetoMember,
  type VenetoPayload,
  type VenetoRecognition,
} from "@/lib/veneto/types";

const VALUE_CYCLE_STEPS = [
  {
    step: "01",
    title: "Conteúdo ou Pergunta Inicial",
    description: "Publicar uma dúvida real, um bastidor em construção ou um aprendizado aplicável no Vêneto.",
    ctaLabel: "Abrir Feed",
    href: "/comunidade?area=for_you",
    icon: HelpCircle,
  },
  {
    step: "02",
    title: "Conversa com Respostas Úteis",
    description: "Contribuir nas dúvidas de outros fundadores ou marcar uma resposta como Solução Útil.",
    ctaLabel: "Ver Trocas",
    href: "/comunidade?area=trocas",
    icon: MessageSquare,
  },
  {
    step: "03",
    title: "Descoberta de Pessoas",
    description: "Completar seu perfil Founder (o que oferece e procura) e seguir membros complementares.",
    ctaLabel: "Explorar Rede",
    href: "/comunidade?area=pessoas",
    icon: Users,
  },
  {
    step: "04",
    title: "Feedback ou Parceria B2B",
    description: "Participar do Laboratório com críticas construtivas ou abrir uma conversa em Oportunidades.",
    ctaLabel: "Ver Oportunidades",
    href: "/comunidade?area=oportunidades",
    icon: Handshake,
  },
  {
    step: "05",
    title: "Retorno com Novos Aprendizados",
    description: "Aplicar os materiais do Estúdio Veronna no seu negócio e compartilhar os resultados.",
    ctaLabel: "Abrir Estúdio",
    href: "/comunidade?area=estudio",
    icon: RefreshCw,
  },
];

export default function CicloDeValorPage() {
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<VenetoMember | null>(null);
  const [myRecognitions, setMyRecognitions] = useState<VenetoRecognition[]>([]);
  const [cycleProgress, setCycleProgress] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const loadData = async () => {
      try {
        const res = await fetch("/api/veneto", {
          signal: AbortSignal.timeout(15000),
          cache: "no-store",
        });
        if (!res.ok) throw new Error("Falha ao carregar ciclo de valor.");
        const data = (await res.json()) as VenetoPayload;
        const me = data.currentUser;
        setCurrentUser(me);

        if (me?.id) {
          const recs = (data.recognitions || []).filter(
            (r) => r.to_user_id === me.id && !r.is_contested,
          );
          setMyRecognitions(recs);
          const myPosts = (data.posts || []).filter((p) => p.author_id === me.id);
          const hasConnections = (data.followingIds || []).length > 0;

          setCycleProgress({
            "01": myPosts.length > 0,
            "02":
              recs.some((r) => r.badge_type === "ajuda_util") ||
              myPosts.some((p) => Number(p.comments_count || 0) > 0),
            "03": Boolean(me.o_que_oferece && me.o_que_procura) || hasConnections,
            "04":
              recs.some((r) => r.badge_type === "colaboracao") ||
              myPosts.some((p) => p.post_type === "feedback" || p.post_type === "parceria"),
            "05": myPosts.some((p) => p.post_type === "aprendizado" || p.post_type === "conquista"),
          });
        }
      } catch (err) {
        console.warn("[CicloDeValorPage] load:", err);
      } finally {
        setLoading(false);
      }
    };
    void loadData();
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <AtelierEditorialLoader />
      </div>
    );
  }

  const completedCount = Object.values(cycleProgress).filter(Boolean).length;

  return (
    <div className="flex flex-col gap-4 max-w-[920px] mx-auto w-full px-2 sm:px-0">
      <div className="flex flex-col gap-2">
        <Link
          href="/comunidade"
          className="inline-flex items-center gap-1.5 w-fit px-3.5 py-1.5 rounded-full bg-[var(--panel-bg)] border border-[var(--panel-border)] text-[11px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/75 hover:text-[var(--color-atelier-terracota)]"
        >
          <ArrowLeft size={13} />
          <span>Voltar ao Vêneto</span>
        </Link>
        <div className="flex items-center gap-2.5 mt-1">
          <Award size={26} className="text-[var(--color-atelier-terracota)]" />
          <h1 className="font-elegant text-3xl sm:text-4xl text-[var(--color-atelier-grafite)] leading-none">
            Ciclo de Valor & <span className="italic text-[var(--color-atelier-terracota)]">Reconhecimento.</span>
          </h1>
        </div>
        <p className="text-xs sm:text-sm text-[var(--color-atelier-grafite)]/75 max-w-2xl leading-relaxed">
          Sem rankings artificiais nem pontos por volume. No Vêneto, a reputação nasce de trocas úteis, curadoria e colaboração real.
        </p>
      </div>

      <section className="rounded-3xl bg-[var(--color-veronna-navy)] text-[#FAF7F2] p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[var(--panel-border)]">
        <div className="max-w-lg">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#D49A6A]">
            {currentUser?.nome ? `Jornada de ${currentUser.nome.split(" ")[0]}` : "Sua jornada"}
          </p>
          <h2 className="font-elegant text-2xl sm:text-3xl leading-snug mt-1">
            Você entra por uma necessidade. Fica pelas relações e oportunidades.
          </h2>
        </div>
        <div className="rounded-2xl bg-white/10 border border-white/15 px-5 py-4 text-center shrink-0">
          <p className="text-[10px] uppercase tracking-widest opacity-75">Etapas vivenciadas</p>
          <p className="font-elegant text-4xl text-[#D49A6A] tabular-nums my-0.5">{completedCount} / 5</p>
          <p className="text-[11px] opacity-80">{myRecognitions.length} reconhecimentos</p>
        </div>
      </section>

      <section className="rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-4 sm:p-5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-elegant text-2xl text-[var(--color-atelier-grafite)]">Os 4 Pilares</h2>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--color-atelier-grafite)]/70">
            <ShieldCheck size={13} className="text-[var(--color-atelier-terracota)]" />
            Critérios abertos e contestáveis no perfil
          </span>
        </div>

        <div className="grid sm:grid-cols-2 gap-2.5">
          {VENETO_RECOGNITION_PILLARS.map((pillar) => {
            const count = myRecognitions.filter((r) => r.badge_type === pillar.key).length;
            return (
              <div
                key={pillar.key}
                className="p-4 rounded-2xl bg-[var(--color-atelier-creme)]/65 dark:bg-white/[0.04] border border-[var(--panel-border)] flex flex-col gap-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-atelier-terracota)]">
                      {pillar.label}
                    </span>
                    <p className="text-xs font-bold mt-0.5">{pillar.subtitle}</p>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-[var(--panel-bg)] border border-[var(--panel-border)] font-elegant text-xl tabular-nums">
                    {count}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--color-atelier-grafite)]/70 leading-relaxed">
                  {pillar.criteria}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="flex flex-col gap-2.5">
        {VALUE_CYCLE_STEPS.map((item) => {
          const Icon = item.icon;
          const isDone = Boolean(cycleProgress[item.step]);
          return (
            <div
              key={item.step}
              className="rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 border ${
                    isDone
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                      : "bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.05] text-[var(--color-atelier-terracota)] border-[var(--panel-border)]"
                  }`}
                >
                  {isDone ? <CheckCircle2 size={18} /> : <Icon size={18} />}
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-atelier-terracota)]">
                    Etapa {item.step} {isDone ? "· Vivenciada" : ""}
                  </span>
                  <h3 className="font-elegant text-xl text-[var(--color-atelier-grafite)]">{item.title}</h3>
                  <p className="text-xs text-[var(--color-atelier-grafite)]/75 mt-0.5 max-w-xl">
                    {item.description}
                  </p>
                </div>
              </div>
              <Link
                href={item.href}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-[11px] font-bold shrink-0 w-fit"
              >
                <span>{item.ctaLabel}</span>
                <ArrowRight size={13} />
              </Link>
            </div>
          );
        })}
      </section>
    </div>
  );
}
