"use client";

import { useState, useEffect, useCallback, Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AtelierEditorialLoader } from "@/components/shared/AtelierEditorialLoader";
import type { VenetoMember, VenetoPayload } from "@/lib/veneto/types";
import LeftSidebar from "@/components/comunidade/LeftSidebar";
import RightSidebar from "@/components/comunidade/RightSidebar";

function pickRecommendedMembers(members: VenetoMember[]): VenetoMember[] {
  return members
    .filter((m) => {
      const isOpen = Boolean(m.dm_privacy && m.dm_privacy !== "none");
      const hasCompleted = Boolean(m.veneto_onboarding_done || m.role === "admin" || m.role === "gestor");
      const hasBio = Boolean(m.bio && String(m.bio).trim().length > 5);
      const hasInfo = Boolean(
        (m.area_atuacao && String(m.area_atuacao).trim()) ||
          (m.cargo && String(m.cargo).trim()) ||
          (m.o_que_oferece && String(m.o_que_oferece).trim()),
      );
      return isOpen && hasCompleted && hasBio && hasInfo;
    })
    .sort((a, b) => {
      const rank = (m: VenetoMember) => (m.role === "admin" ? 0 : m.role === "gestor" ? 1 : 2);
      return rank(a) - rank(b);
    })
    .slice(0, 6);
}

function ComunidadeContent({ children }: { children: React.ReactNode }) {
  const [userProfile, setUserProfile] = useState<VenetoMember | null>(null);
  const [recommendedMembers, setRecommendedMembers] = useState<VenetoMember[]>([]);
  const [unansweredCount, setUnansweredCount] = useState(0);
  const [unreadDmCount, setUnreadDmCount] = useState(0);
  const [recognitionsSummary, setRecognitionsSummary] = useState({
    ajuda_util: 0,
    curadoria: 0,
    colaboracao: 0,
    acolhimento: 0,
    total: 0,
  });
  const [isLoading, setIsLoading] = useState(true);

  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentArea = searchParams?.get("area") || searchParams?.get("destino") || "for_you";

  const fetchLayoutContext = useCallback(async () => {
    try {
      const res = await fetch("/api/veneto", {
        signal: AbortSignal.timeout(15000),
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as VenetoPayload;
      if (data.currentUser) {
        setUserProfile(data.currentUser);
        const myMember = (data.members || []).find((m) => m.id === data.currentUser?.id);
        if (myMember?.recognitions) {
          setRecognitionsSummary(myMember.recognitions);
        }
        const unread = (data.directMessages || []).filter(
          (dm) => dm.receiver_id === data.currentUser?.id && !dm.is_read,
        ).length;
        setUnreadDmCount(unread);
      }
      setRecommendedMembers(pickRecommendedMembers(data.members || []));
      setUnansweredCount(data.healthMetrics?.questionsUnanswered || 0);
    } catch (err) {
      console.warn("[ComunidadeLayout] Falha ao carregar contexto do Vêneto:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchLayoutContext();
    const handleRefresh = () => {
      void fetchLayoutContext();
    };
    window.addEventListener("venetoUpdated", handleRefresh);
    return () => window.removeEventListener("venetoUpdated", handleRefresh);
  }, [fetchLayoutContext]);

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] w-full items-center justify-center">
        <AtelierEditorialLoader />
      </div>
    );
  }

  const isProfilePage = pathname.startsWith("/comunidade/perfil/");

  if (isProfilePage) {
    return (
      <div className="w-full font-roboto text-[var(--color-atelier-grafite)] relative flex flex-col items-center pb-24 lg:pb-14">
        <div className="w-full max-w-[1160px] px-3 sm:px-6 py-3 flex items-center justify-between gap-2 relative z-20">
          <Link
            href="/comunidade"
            className="inline-flex items-center gap-2 text-[var(--color-atelier-grafite)]/75 hover:text-[var(--color-atelier-terracota)] transition-colors text-[11px] uppercase tracking-widest font-bold bg-[var(--panel-bg)] px-3.5 py-2 rounded-full border border-[var(--panel-border)]"
          >
            <ArrowLeft size={13} />
            <span>Vêneto</span>
          </Link>
          <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-[var(--color-atelier-terracota)]">
            Perfil Profissional
          </span>
        </div>
        <div className="w-full">{children}</div>
      </div>
    );
  }

  return (
    <div className="flex justify-center w-full font-roboto text-[var(--color-atelier-grafite)] relative min-h-[calc(100vh-80px)]">
      <div className="max-w-[1380px] w-full flex gap-5 lg:gap-7 px-2 sm:px-4 py-2 sm:py-4 relative z-10">
        <LeftSidebar
          userProfile={userProfile}
          unansweredCount={unansweredCount}
          unreadDmCount={unreadDmCount}
          recognitionsSummary={recognitionsSummary}
        />

        <main className="flex-1 min-w-0 flex flex-col pb-24 lg:pb-14">{children}</main>

        <RightSidebar
          currentGroup={currentArea}
          userProfile={userProfile}
          unreadDmCount={unreadDmCount}
          recommendedMembers={recommendedMembers}
        />
      </div>
    </div>
  );
}

export default function ComunidadeLayoutWithSuspense({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center">
          <AtelierEditorialLoader />
        </div>
      }
    >
      <ComunidadeContent>{children}</ComunidadeContent>
    </Suspense>
  );
}
