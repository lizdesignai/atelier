"use client";

import { usePathname, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  Compass,
  Handshake,
  HelpCircle,
  Users,
  UserCheck,
  Flame,
} from "lucide-react";
import { normalizeImageUrl, handleAvatarError } from "@/lib/imageUtils";
import { resolveVenetoTabFromParams } from "@/lib/veneto/feedAlgorithm";
import type { VenetoMember, VenetoRecognitionSummary } from "@/lib/veneto/types";

interface LeftSidebarProps {
  userProfile: VenetoMember | null;
  unansweredCount?: number;
  unreadDmCount?: number;
  recognitionsSummary?: VenetoRecognitionSummary;
}

export default function LeftSidebar({
  userProfile,
  unansweredCount = 0,
  recognitionsSummary,
}: LeftSidebarProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeTab = resolveVenetoTabFromParams(
    searchParams?.get("area") || searchParams?.get("grupo"),
    searchParams?.get("destino"),
  );

  const isTeamMember = ["admin", "gestor", "colaborador"].includes(userProfile?.role || "");
  const getRoleBadge = (profile?: VenetoMember | null) => {
    if (profile?.cargo && String(profile.cargo).trim()) return profile.cargo;
    if (profile?.role === "admin") return "Fundadora";
    if (profile?.role === "gestor") return "Gestão";
    if (profile?.role === "colaborador") return "Equipe Veronna";
    return profile?.area_atuacao || "Membro · Vêneto";
  };

  const profileSteps = [
    Boolean(userProfile?.bio && String(userProfile.bio).trim()),
    Boolean(userProfile?.area_atuacao || userProfile?.cargo),
    Boolean(userProfile?.o_que_oferece && String(userProfile.o_que_oferece).trim()),
    Boolean(userProfile?.o_que_procura && String(userProfile.o_que_procura).trim()),
    Boolean(userProfile?.dm_privacy && userProfile.dm_privacy !== "none"),
  ];
  const completionPct = Math.round((profileSteps.filter(Boolean).length / profileSteps.length) * 100);
  const profileSlug = userProfile?.username || userProfile?.id || "";

  return (
    <aside className="hidden md:flex flex-col justify-between w-[256px] shrink-0 sticky top-4 h-[calc(100vh-48px)] overflow-y-auto custom-scrollbar gap-4 pb-4">
      <div className="flex flex-col gap-4">
        <div className="p-5 rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] backdrop-blur-xl flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <Link
              href={`/comunidade/perfil/${profileSlug}`}
              className="w-12 h-12 rounded-2xl border border-[var(--panel-border)] bg-[var(--tess-accent)] text-[var(--tess-on-accent)] flex items-center justify-center font-elegant text-xl shrink-0 overflow-hidden"
            >
              {userProfile?.avatar_url ? (
                <img
                  src={normalizeImageUrl(userProfile.avatar_url)}
                  alt={userProfile?.nome || "Avatar"}
                  className="w-full h-full object-cover"
                  onError={(e) => handleAvatarError(e, userProfile?.nome)}
                />
              ) : (
                userProfile?.nome?.charAt(0) || "V"
              )}
            </Link>
            <div className="min-w-0">
              <Link
                href={`/comunidade/perfil/${profileSlug}`}
                className="block font-elegant text-lg text-[var(--color-atelier-grafite)] leading-tight truncate hover:text-[var(--color-atelier-terracota)] transition-colors"
              >
                {userProfile?.nome || "Membro"}
              </Link>
              <p className="text-[11px] font-bold text-[var(--color-atelier-terracota)] truncate">
                @{userProfile?.username || userProfile?.nome?.toLowerCase().replace(/\s+/g, "") || "membro"}
              </p>
            </div>
          </div>

          <span className="text-[9.5px] uppercase tracking-widest font-bold text-[var(--color-atelier-terracota)] bg-[var(--color-atelier-terracota)]/10 px-2.5 py-1 rounded-lg border border-[var(--color-atelier-terracota)]/20 w-fit">
            {getRoleBadge(userProfile)}
          </span>

          <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-[var(--panel-border)]">
            <div className="rounded-xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.05] border border-[var(--panel-border)] px-2.5 py-1.5 flex items-center justify-between">
              <span className="text-[10px] text-[var(--color-atelier-grafite)]/70">Ajuda</span>
              <span className="text-[11px] font-bold tabular-nums text-[var(--color-atelier-terracota)]">
                {recognitionsSummary?.ajuda_util ?? 0}
              </span>
            </div>
            <div className="rounded-xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.05] border border-[var(--panel-border)] px-2.5 py-1.5 flex items-center justify-between">
              <span className="text-[10px] text-[var(--color-atelier-grafite)]/70">Colab.</span>
              <span className="text-[11px] font-bold tabular-nums text-[var(--color-atelier-terracota)]">
                {recognitionsSummary?.colaboracao ?? 0}
              </span>
            </div>
          </div>

          {completionPct < 100 && (
            <Link
              href={`/comunidade/perfil/${profileSlug}`}
              className="p-2.5 rounded-xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.05] border border-[var(--panel-border)] hover:border-[var(--color-atelier-terracota)]/40 transition-colors"
            >
              <div className="flex items-center justify-between text-[10px] font-bold text-[var(--color-atelier-grafite)]">
                <span>Perfil Founder</span>
                <span className="text-[var(--color-atelier-terracota)] tabular-nums">{completionPct}%</span>
              </div>
              <p className="text-[10px] text-[var(--color-atelier-grafite)]/60 leading-tight mt-0.5">
                Complete bio e oferta para destacar sua marca na Rede.
              </p>
            </Link>
          )}
        </div>

        <div className="p-4 rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] backdrop-blur-xl flex flex-col gap-2.5">
          <div className="flex items-center gap-2 px-1 pb-2 border-b border-[var(--panel-border)]">
            <Compass size={14} className="text-[var(--color-atelier-terracota)]" />
            <h3 className="font-elegant text-lg text-[var(--color-atelier-grafite)] leading-none">
              Navegar
            </h3>
          </div>

          <nav className="flex flex-col gap-1">
            <NavItem
              href="/comunidade?area=for_you"
              icon={<Flame size={16} strokeWidth={1.7} />}
              label="Para Você"
              active={pathname === "/comunidade" && activeTab === "for_you"}
            />
            <NavItem
              href="/comunidade?area=following"
              icon={<UserCheck size={16} strokeWidth={1.7} />}
              label="Seguindo"
              active={pathname === "/comunidade" && activeTab === "following"}
            />
            <NavItem
              href="/comunidade?area=trocas"
              icon={<HelpCircle size={16} strokeWidth={1.7} />}
              label="Trocas & Lab"
              badge={unansweredCount > 0 ? String(unansweredCount) : undefined}
              active={pathname === "/comunidade" && activeTab === "trocas"}
            />
            <NavItem
              href="/comunidade?area=oportunidades"
              icon={<Handshake size={16} strokeWidth={1.7} />}
              label="Oportunidades"
              active={(pathname === "/comunidade" && activeTab === "oportunidades") || pathname === "/comunidade/hub"}
            />
            <NavItem
              href="/comunidade?area=estudio"
              icon={<BookOpen size={16} strokeWidth={1.7} />}
              label="Estúdio"
              active={pathname === "/comunidade" && activeTab === "estudio"}
            />
            <NavItem
              href="/comunidade?area=pessoas"
              icon={<Users size={16} strokeWidth={1.7} />}
              label="Rede"
              active={pathname === "/comunidade" && activeTab === "pessoas"}
            />
          </nav>
        </div>
      </div>

      {isTeamMember && (
        <Link
          href="/home"
          className="flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-[var(--tess-accent)] hover:bg-[var(--color-atelier-terracota)] text-[var(--tess-on-accent)] text-xs font-bold tracking-wide transition-colors"
        >
          <ArrowLeft size={15} />
          <span>Voltar ao Atelier</span>
        </Link>
      )}
    </aside>
  );
}

function NavItem({
  href,
  icon,
  label,
  badge,
  active,
}: {
  href: string;
  icon: React.ReactNode;
  label: string;
  badge?: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={`relative flex items-center gap-2.5 px-3 py-2.5 rounded-2xl transition-colors ${
        active
          ? "bg-[var(--color-atelier-creme)]/85 dark:bg-white/[0.08] text-[var(--color-atelier-terracota)] border border-[var(--color-atelier-terracota)]/25 font-bold"
          : "text-[var(--color-atelier-grafite)]/75 hover:bg-[var(--color-atelier-creme)]/60 dark:hover:bg-white/[0.05] hover:text-[var(--color-atelier-grafite)] border border-transparent"
      }`}
    >
      {icon}
      <span className="text-[12.5px] flex-1 truncate">{label}</span>
      {badge && (
        <span className="px-2 py-0.5 rounded-full bg-[var(--color-atelier-terracota)]/15 text-[var(--color-atelier-terracota)] text-[9.5px] font-bold tabular-nums">
          {badge}
        </span>
      )}
    </Link>
  );
}
