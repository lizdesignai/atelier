"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bookmark,
  HeartHandshake,
  MessageSquare,
  ShieldCheck,
  User,
  Users,
} from "lucide-react";
import { normalizeImageUrl, handleAvatarError } from "@/lib/imageUtils";
import { resolveVenetoTabFromParams } from "@/lib/veneto/feedAlgorithm";
import type { VenetoMember, VenetoPayload } from "@/lib/veneto/types";

interface RightSidebarProps {
  currentGroup?: string;
  userProfile?: VenetoMember | null;
  unreadDmCount?: number;
  recommendedMembers?: VenetoMember[];
}

export default function RightSidebar({
  currentGroup,
  userProfile,
  unreadDmCount = 0,
  recommendedMembers: externalMembers,
}: RightSidebarProps) {
  const pathname = usePathname();
  const [fallbackMembers, setFallbackMembers] = useState<VenetoMember[]>([]);

  const isAdminOrGestor = ["admin", "gestor"].includes(userProfile?.role || "");
  const activeTab = resolveVenetoTabFromParams(currentGroup);
  const members = externalMembers ?? fallbackMembers;

  useEffect(() => {
    if (externalMembers) return;
    const loadSidebarContext = async () => {
      try {
        const res = await fetch("/api/veneto", { signal: AbortSignal.timeout(15000) });
        if (!res.ok) return;
        const data = (await res.json()) as VenetoPayload;
        const recs = (data.members || [])
          .filter((m) => Boolean(m.dm_privacy && m.dm_privacy !== "none" && m.bio))
          .slice(0, 6);
        setFallbackMembers(recs);
      } catch (err) {
        console.warn("[RightSidebar] Falha ao carregar membros:", err);
      }
    };
    void loadSidebarContext();
  }, [externalMembers]);

  const profileSlug = userProfile?.username || userProfile?.id || "";

  return (
    <aside className="hidden xl:flex flex-col w-[276px] shrink-0 sticky top-4 h-[calc(100vh-48px)] overflow-y-auto custom-scrollbar gap-4 pb-8">
      <div className="p-4 rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] backdrop-blur-xl flex flex-col gap-2.5">
        <div className="border-b border-[var(--panel-border)] pb-2 px-1">
          <h3 className="font-elegant text-lg text-[var(--color-atelier-grafite)] leading-none">
            Seu Espaço
          </h3>
        </div>

        <nav className="flex flex-col gap-1">
          <SpaceNavItem
            href="/comunidade?area=mensagens"
            icon={<MessageSquare size={15} strokeWidth={1.7} />}
            label="Mensagens Privadas"
            badge={unreadDmCount > 0 ? String(unreadDmCount) : undefined}
            active={pathname === "/comunidade" && activeTab === "mensagens"}
          />
          <SpaceNavItem
            href="/comunidade?area=salvos"
            icon={<Bookmark size={15} strokeWidth={1.7} />}
            label="Materiais Salvos"
            active={pathname === "/comunidade" && activeTab === "salvos"}
          />
          <SpaceNavItem
            href="/comunidade/missoes"
            icon={<HeartHandshake size={15} strokeWidth={1.7} />}
            label="Ciclo de Valor"
            active={pathname === "/comunidade/missoes"}
          />
          <SpaceNavItem
            href={`/comunidade/perfil/${profileSlug}`}
            icon={<User size={15} strokeWidth={1.7} />}
            label="Meu Perfil"
            active={pathname.startsWith("/comunidade/perfil/")}
          />
          <SpaceNavItem
            href="/comunidade?area=moderacao"
            icon={<ShieldCheck size={15} strokeWidth={1.7} />}
            label={isAdminOrGestor ? "Saúde & Moderação" : "Privacidade & Regras"}
            active={pathname === "/comunidade" && activeTab === "moderacao"}
          />
        </nav>
      </div>

      {members.length > 0 && (
        <div className="p-4 rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] backdrop-blur-xl flex flex-col gap-2.5">
          <div className="flex items-center justify-between border-b border-[var(--panel-border)] pb-2 px-1">
            <div className="flex items-center gap-1.5">
              <Users size={14} className="text-[var(--color-atelier-terracota)]" />
              <h3 className="font-elegant text-lg text-[var(--color-atelier-grafite)] leading-none">
                Abertos a Conexão
              </h3>
            </div>
            <Link
              href="/comunidade?area=pessoas"
              className="text-[9.5px] uppercase tracking-widest font-bold text-[var(--color-atelier-terracota)] hover:underline"
            >
              Ver todos
            </Link>
          </div>

          <div className="flex flex-col gap-1.5">
            {members.map((member) => {
              const roleTag =
                member.cargo ||
                (member.role === "admin"
                  ? "Fundadora"
                  : member.role === "gestor"
                    ? "Gestão"
                    : null);
              return (
                <Link
                  key={member.id}
                  href={`/comunidade/perfil/${member.username || member.id}`}
                  className="flex items-center gap-2.5 p-2 rounded-2xl bg-[var(--color-atelier-creme)]/65 dark:bg-white/[0.04] hover:bg-[var(--color-atelier-creme)] dark:hover:bg-white/[0.08] border border-transparent hover:border-[var(--panel-border)] transition-colors"
                >
                  <div className="w-9 h-9 rounded-xl overflow-hidden bg-[var(--tess-accent)] text-[var(--tess-on-accent)] flex items-center justify-center font-elegant text-base shrink-0">
                    {member.avatar_url ? (
                      <img
                        src={normalizeImageUrl(member.avatar_url)}
                        alt={member.nome || "Membro"}
                        className="w-full h-full object-cover"
                        onError={(e) => handleAvatarError(e, member.nome)}
                      />
                    ) : (
                      member.nome?.charAt(0) || "M"
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[12px] font-bold text-[var(--color-atelier-grafite)] truncate">
                        {member.nome}
                      </span>
                      {roleTag && (
                        <span className="text-[8px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[var(--color-atelier-terracota)]/12 text-[var(--color-atelier-terracota)] shrink-0">
                          {roleTag}
                        </span>
                      )}
                    </div>
                    <span className="block text-[10px] text-[var(--color-atelier-grafite)]/60 truncate">
                      {member.area_atuacao || member.empresa || `@${member.username || "membro"}`}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
}

function SpaceNavItem({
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
      className={`flex items-center gap-2.5 px-3 py-2 rounded-2xl transition-colors ${
        active
          ? "bg-[var(--color-atelier-creme)]/85 dark:bg-white/[0.08] text-[var(--color-atelier-terracota)] border border-[var(--color-atelier-terracota)]/25 font-bold"
          : "text-[var(--color-atelier-grafite)]/75 hover:bg-[var(--color-atelier-creme)]/60 dark:hover:bg-white/[0.05] hover:text-[var(--color-atelier-grafite)] border border-transparent"
      }`}
    >
      {icon}
      <span className="text-[12px] flex-1 truncate">{label}</span>
      {badge && (
        <span className="px-2 py-0.5 rounded-full bg-[var(--color-atelier-terracota)]/15 text-[var(--color-atelier-terracota)] text-[9.5px] font-bold tabular-nums">
          {badge}
        </span>
      )}
    </Link>
  );
}
