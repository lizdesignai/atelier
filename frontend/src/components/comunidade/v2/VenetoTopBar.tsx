"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  HeartHandshake,
  MessageSquare,
  Search,
  X,
} from "lucide-react";
import { normalizeImageUrl, handleAvatarError } from "@/lib/imageUtils";
import {
  VENETO_TOPIC_TAGS,
  type VenetoFeedTab,
  type VenetoMember,
  type VenetoTrocasFilter,
} from "@/lib/veneto/types";

interface VenetoTopBarProps {
  activeTab: VenetoFeedTab;
  trocasFilter: VenetoTrocasFilter;
  topicTag: string | null;
  searchQuery: string;
  unansweredCount: number;
  unreadDmCount: number;
  isAdminOrGestor: boolean;
  currentUser: VenetoMember | null;
  onSelectTab: (tab: VenetoFeedTab) => void;
  onSelectTrocasFilter: (filter: VenetoTrocasFilter) => void;
  onSelectTopicTag: (tag: string | null) => void;
  onChangeSearch: (value: string) => void;
}

const FEED_TABS: Array<{ id: VenetoFeedTab; label: string; adminOnly?: boolean }> = [
  { id: "for_you", label: "Para Você" },
  { id: "following", label: "Seguindo" },
  { id: "trocas", label: "Trocas & Lab" },
  { id: "oportunidades", label: "Oportunidades" },
  { id: "estudio", label: "Estúdio" },
  { id: "pessoas", label: "Rede" },
  { id: "moderacao", label: "Moderação", adminOnly: true },
];

const TROCAS_FILTERS: Array<{ id: VenetoTrocasFilter; label: string }> = [
  { id: "all", label: "Tudo" },
  { id: "unanswered", label: "Sem resposta" },
  { id: "resolved", label: "Resolvidas" },
  { id: "lab", label: "Laboratório" },
];

export function VenetoTopBar({
  activeTab,
  trocasFilter,
  topicTag,
  searchQuery,
  unansweredCount,
  unreadDmCount,
  isAdminOrGestor,
  currentUser,
  onSelectTab,
  onSelectTrocasFilter,
  onSelectTopicTag,
  onChangeSearch,
}: VenetoTopBarProps) {
  const [searchOpen, setSearchOpen] = useState(Boolean(searchQuery));
  const profileSlug = currentUser?.username || currentUser?.id || "";
  const visibleTabs = FEED_TABS.filter((t) => !t.adminOnly || isAdminOrGestor);
  const showTopicChips =
    activeTab === "for_you" || activeTab === "following" || activeTab === "trocas";

  return (
    <header className="sticky top-2 z-30 rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] backdrop-blur-xl p-3 sm:p-4 flex flex-col gap-2.5 shadow-2xs">
      <div className="flex items-center justify-between gap-2 pr-10 md:pr-0">
        <div className="flex items-baseline gap-2 min-w-0">
          <h1 className="font-elegant text-2xl sm:text-3xl text-[var(--color-atelier-grafite)] leading-none">
            Vêneto
          </h1>
          <span className="hidden sm:inline text-[10px] uppercase tracking-[0.2em] font-bold text-[var(--color-atelier-terracota)]">
            Rede de Fundadores
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              if (searchOpen && searchQuery) onChangeSearch("");
              setSearchOpen((prev) => !prev);
            }}
            aria-label="Buscar"
            className={`p-2 rounded-full border transition-colors cursor-pointer ${
              searchOpen
                ? "bg-[var(--tess-accent)] text-[var(--tess-on-accent)] border-transparent"
                : "bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.05] border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/80"
            }`}
          >
            {searchOpen ? <X size={15} /> : <Search size={15} />}
          </button>

          <button
            type="button"
            onClick={() => onSelectTab("mensagens")}
            aria-label="Mensagens privadas"
            className={`relative p-2 rounded-full border transition-colors cursor-pointer xl:hidden ${
              activeTab === "mensagens"
                ? "bg-[var(--tess-accent)] text-[var(--tess-on-accent)] border-transparent"
                : "bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.05] border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/80"
            }`}
          >
            <MessageSquare size={15} />
            {unreadDmCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[var(--color-veronna-bordo)] text-[#FAF7F2] text-[9px] font-bold flex items-center justify-center tabular-nums">
                {unreadDmCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectTab("salvos")}
            aria-label="Salvos"
            className={`p-2 rounded-full border transition-colors cursor-pointer xl:hidden ${
              activeTab === "salvos"
                ? "bg-[var(--tess-accent)] text-[var(--tess-on-accent)] border-transparent"
                : "bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.05] border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/80"
            }`}
          >
            <Bookmark size={15} />
          </button>

          <Link
            href="/comunidade/missoes"
            aria-label="Ciclo de Valor"
            className="p-2 rounded-full border border-[var(--panel-border)] bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.05] text-[var(--color-atelier-grafite)]/80 hover:text-[var(--color-atelier-terracota)] transition-colors xl:hidden"
          >
            <HeartHandshake size={15} />
          </Link>

          <Link
            href={`/comunidade/perfil/${profileSlug}`}
            className="w-8 h-8 rounded-full overflow-hidden border border-[var(--panel-border)] bg-[var(--tess-accent)] text-[var(--tess-on-accent)] flex items-center justify-center font-elegant text-sm shrink-0 md:hidden"
            aria-label="Meu Perfil"
          >
            {currentUser?.avatar_url ? (
              <img
                src={normalizeImageUrl(currentUser.avatar_url)}
                alt={currentUser.nome || "Perfil"}
                className="w-full h-full object-cover"
                onError={(e) => handleAvatarError(e, currentUser.nome)}
              />
            ) : (
              currentUser?.nome?.charAt(0) || "V"
            )}
          </Link>
        </div>
      </div>

      {searchOpen && (
        <div className="relative">
          <Search
            size={14}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-atelier-grafite)]/45"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Buscar publicações, temas, marcas ou pessoas..."
            className="w-full pl-9 pr-8 py-2 rounded-2xl bg-[var(--color-atelier-creme)]/80 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-xs text-[var(--color-atelier-grafite)] placeholder:text-[var(--color-atelier-grafite)]/45 outline-none focus:border-[var(--color-atelier-terracota)]/50"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onChangeSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[var(--color-atelier-grafite)]/55 cursor-pointer"
              aria-label="Limpar busca"
            >
              <X size={13} />
            </button>
          )}
        </div>
      )}

      <nav className="flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-1.5 pb-0.5">
        {visibleTabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                active
                  ? "bg-[var(--tess-accent)] text-[var(--tess-on-accent)]"
                  : "bg-[var(--color-atelier-creme)]/70 dark:bg-white/[0.05] text-[var(--color-atelier-grafite)]/75 border border-[var(--panel-border)] hover:border-[var(--color-atelier-terracota)]/40"
              }`}
            >
              <span>{tab.label}</span>
              {tab.id === "trocas" && unansweredCount > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[9.5px] font-bold tabular-nums ${
                    active
                      ? "bg-[#FAF7F2]/20 text-[#FAF7F2]"
                      : "bg-[var(--color-atelier-terracota)]/15 text-[var(--color-atelier-terracota)]"
                  }`}
                >
                  {unansweredCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {activeTab === "trocas" && (
        <div className="flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-1.5 pt-0.5">
          {TROCAS_FILTERS.map((flt) => {
            const active = trocasFilter === flt.id;
            return (
              <button
                key={flt.id}
                type="button"
                onClick={() => onSelectTrocasFilter(flt.id)}
                className={`shrink-0 whitespace-nowrap px-3 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                  active
                    ? "bg-[var(--color-atelier-terracota)] text-[#FAF7F2] border-transparent"
                    : "bg-transparent border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/70 hover:text-[var(--color-atelier-grafite)]"
                }`}
              >
                {flt.label}
              </button>
            );
          })}
        </div>
      )}

      {showTopicChips && (
        <div className="flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-1.5 pt-0.5 border-t border-[var(--panel-border)]">
          <button
            type="button"
            onClick={() => onSelectTopicTag(null)}
            className={`shrink-0 whitespace-nowrap px-2.5 py-1 rounded-lg text-[10.5px] font-semibold transition-colors cursor-pointer ${
              topicTag === null
                ? "text-[var(--color-atelier-terracota)] bg-[var(--color-atelier-terracota)]/12"
                : "text-[var(--color-atelier-grafite)]/60 hover:text-[var(--color-atelier-grafite)]"
            }`}
          >
            Todos os temas
          </button>
          {VENETO_TOPIC_TAGS.map((tag) => {
            const active = topicTag === tag;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => onSelectTopicTag(active ? null : tag)}
                className={`shrink-0 whitespace-nowrap px-2.5 py-1 rounded-lg text-[10.5px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? "text-[var(--color-atelier-terracota)] bg-[var(--color-atelier-terracota)]/12"
                    : "text-[var(--color-atelier-grafite)]/60 hover:text-[var(--color-atelier-grafite)]"
                }`}
              >
                #{tag}
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
}
