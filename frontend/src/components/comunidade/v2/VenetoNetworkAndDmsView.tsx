"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Loader2,
  MessageSquare,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { normalizeImageUrl, handleAvatarError } from "@/lib/imageUtils";
import { formatSocialTime } from "@/lib/veneto/feedAlgorithm";
import type {
  VenetoDirectMessage,
  VenetoHealthMetrics,
  VenetoMember,
  VenetoReport,
} from "@/lib/veneto/types";

interface VenetoNetworkAndDmsViewProps {
  mode: "pessoas" | "mensagens" | "moderacao";
  members: VenetoMember[];
  currentUser: VenetoMember | null;
  directMessages: VenetoDirectMessage[];
  reports: VenetoReport[];
  healthMetrics: VenetoHealthMetrics;
  isAdminOrGestor: boolean;
  initialPartnerId?: string | null;
  initialContextLabel?: string | null;
  onToggleConnection: (memberId: string) => void;
  onOpenDm: (memberId: string, contextLabel?: string) => void;
  onDmSent: (dm: VenetoDirectMessage) => void;
  onDmsMarkedRead: (senderId: string) => void;
  onPrivacyUpdated: (privacy: string) => void;
  onReportModerated: (reportId: string, status: string) => void;
  onNotify: (msg: string) => void;
}

export function VenetoNetworkAndDmsView({
  mode,
  members,
  currentUser,
  directMessages,
  reports,
  healthMetrics,
  isAdminOrGestor,
  initialPartnerId = null,
  initialContextLabel = null,
  onToggleConnection,
  onOpenDm,
  onDmSent,
  onDmsMarkedRead,
  onPrivacyUpdated,
  onReportModerated,
  onNotify,
}: VenetoNetworkAndDmsViewProps) {
  const [search, setSearch] = useState("");
  const [peopleFilter, setPeopleFilter] = useState<"all" | "following" | "open">("all");
  const [selectedPartnerId, setSelectedPartnerId] = useState<string | null>(initialPartnerId);
  const [dmDraft, setDmDraft] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (initialPartnerId) setSelectedPartnerId(initialPartnerId);
  }, [initialPartnerId]);

  useEffect(() => {
    if (mode !== "mensagens" || !selectedPartnerId || !currentUser?.id) return;
    const hasUnread = directMessages.some(
      (dm) => dm.sender_id === selectedPartnerId && dm.receiver_id === currentUser.id && !dm.is_read,
    );
    if (!hasUnread) return;
    void fetch("/api/veneto", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "mark_dms_read", sender_id: selectedPartnerId }),
      signal: AbortSignal.timeout(10000),
    })
      .then((res) => {
        if (res.ok) onDmsMarkedRead(selectedPartnerId);
      })
      .catch((err) => console.warn("[VenetoDMs] mark_dms_read:", err));
  }, [mode, selectedPartnerId, currentUser?.id, directMessages, onDmsMarkedRead]);

  const conversations = useMemo(() => {
    const map = new Map<string, { partnerId: string; lastMsg: VenetoDirectMessage; unread: number }>();
    for (const dm of directMessages) {
      const partnerId = dm.sender_id === currentUser?.id ? dm.receiver_id : dm.sender_id;
      const existing = map.get(partnerId);
      const unreadInc = dm.receiver_id === currentUser?.id && !dm.is_read ? 1 : 0;
      map.set(partnerId, {
        partnerId,
        lastMsg: dm,
        unread: (existing?.unread || 0) + unreadInc,
      });
    }
    if (selectedPartnerId && !map.has(selectedPartnerId)) {
      map.set(selectedPartnerId, {
        partnerId: selectedPartnerId,
        lastMsg: {
          id: "draft",
          sender_id: currentUser?.id || "",
          receiver_id: selectedPartnerId,
          content: "Nova conversa",
          created_at: new Date().toISOString(),
        },
        unread: 0,
      });
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.lastMsg.created_at).getTime() - new Date(a.lastMsg.created_at).getTime(),
    );
  }, [directMessages, currentUser?.id, selectedPartnerId]);

  const activeThread = useMemo(() => {
    if (!selectedPartnerId || !currentUser?.id) return [];
    return directMessages.filter(
      (dm) =>
        (dm.sender_id === currentUser.id && dm.receiver_id === selectedPartnerId) ||
        (dm.sender_id === selectedPartnerId && dm.receiver_id === currentUser.id),
    );
  }, [directMessages, selectedPartnerId, currentUser?.id]);

  const handleSendDm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPartnerId || !dmDraft.trim()) return;
    setSending(true);
    try {
      const res = await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_dm",
          receiver_id: selectedPartnerId,
          content: dmDraft.trim(),
          context_label: initialContextLabel || null,
        }),
        signal: AbortSignal.timeout(15000),
      });
      const data = (await res.json().catch(() => ({}))) as { dm?: VenetoDirectMessage; error?: string };
      if (!res.ok || !data.dm) throw new Error(data.error || "Não foi possível enviar.");
      onDmSent(data.dm);
      setDmDraft("");
    } catch (err) {
      console.warn("[VenetoDMs] send:", err);
      onNotify(err instanceof Error ? err.message : "Erro ao enviar DM.");
    } finally {
      setSending(false);
    }
  };

  const handlePrivacyChange = async (value: string) => {
    try {
      const res = await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_profile", dm_privacy: value }),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error("Falha ao atualizar privacidade.");
      onPrivacyUpdated(value);
      onNotify("Privacidade de DMs atualizada.");
    } catch (err) {
      console.warn("[VenetoDMs] privacy:", err);
      onNotify("Erro ao atualizar privacidade.");
    }
  };

  const handleModerate = async (reportId: string, status: string, deleteTarget: boolean) => {
    try {
      const res = await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "moderate_report", report_id: reportId, status, delete_target: deleteTarget }),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error("Falha ao moderar.");
      onReportModerated(reportId, status);
      onNotify(deleteTarget ? "Conteúdo removido e denúncia resolvida." : "Denúncia atualizada.");
    } catch (err) {
      console.warn("[VenetoModeracao] erro:", err);
      onNotify("Erro ao moderar denúncia.");
    }
  };

  if (mode === "pessoas") {
    const q = search.trim().toLowerCase();
    const list = members.filter((m) => {
      if (peopleFilter === "following" && !m.is_connected) return false;
      if (peopleFilter === "open" && m.dm_privacy === "none") return false;
      if (!q) return true;
      return (
        m.nome?.toLowerCase().includes(q) ||
        m.empresa?.toLowerCase().includes(q) ||
        m.area_atuacao?.toLowerCase().includes(q) ||
        m.o_que_oferece?.toLowerCase().includes(q) ||
        m.o_que_procura?.toLowerCase().includes(q)
      );
    });

    return (
      <section className="flex flex-col gap-3">
        <div className="rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-3.5 flex flex-col gap-2.5">
          <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-1.5">
            {([["all", "Todos"], ["following", "Seguindo"], ["open", "Abertos a DM"]] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPeopleFilter(id)}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                  peopleFilter === id
                    ? "bg-[var(--tess-accent)] text-[var(--tess-on-accent)]"
                    : "bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.05] border border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/75"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="relative">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-atelier-grafite)]/45" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar fundadores, áreas, ofertas ou demandas..."
              className="w-full pl-9 pr-3 py-2 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.05] border border-[var(--panel-border)] text-base sm:text-xs outline-none"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          {list.map((m) => {
            const isMe = m.id === currentUser?.id;
            const slug = m.username || m.id;
            return (
              <div key={m.id} className="rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-4 flex flex-col gap-2.5">
                <div className="flex items-center gap-3">
                  <Link href={`/comunidade/perfil/${slug}`} className="w-11 h-11 rounded-2xl overflow-hidden bg-[var(--tess-accent)] text-[var(--tess-on-accent)] flex items-center justify-center font-elegant text-lg shrink-0">
                    {m.avatar_url ? (
                      <img src={normalizeImageUrl(m.avatar_url)} alt={m.nome || "Membro"} className="w-full h-full object-cover" onError={(e) => handleAvatarError(e, m.nome)} />
                    ) : (
                      m.nome?.charAt(0) || "M"
                    )}
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link href={`/comunidade/perfil/${slug}`} className="block text-sm font-bold text-[var(--color-atelier-grafite)] hover:text-[var(--color-atelier-terracota)] truncate">
                      {m.nome}
                    </Link>
                    <p className="text-[11px] text-[var(--color-atelier-grafite)]/60 truncate">
                      {[m.cargo || m.area_atuacao, m.empresa].filter(Boolean).join(" · ") || `@${m.username || "membro"}`}
                    </p>
                  </div>
                </div>
                {m.o_que_oferece && <p className="text-xs text-[var(--color-atelier-grafite)]/80 line-clamp-2"><strong className="text-[var(--color-atelier-terracota)]">Oferece:</strong> {m.o_que_oferece}</p>}
                {m.o_que_procura && <p className="text-xs text-[var(--color-atelier-grafite)]/80 line-clamp-2"><strong>Procura:</strong> {m.o_que_procura}</p>}
                {!isMe && (
                  <div className="flex items-center gap-2 pt-2 mt-auto border-t border-[var(--panel-border)]">
                    <button
                      type="button"
                      onClick={() => onToggleConnection(m.id)}
                      className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-full text-xs font-bold cursor-pointer ${
                        m.is_connected
                          ? "bg-[var(--color-atelier-creme)]/80 dark:bg-white/[0.08] border border-[var(--panel-border)] text-[var(--color-atelier-grafite)]"
                          : "bg-[var(--tess-accent)] text-[var(--tess-on-accent)]"
                      }`}
                    >
                      {m.is_connected ? <UserCheck size={13} /> : <UserPlus size={13} />}
                      <span>{m.is_connected ? "Seguindo" : "Seguir"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenDm(m.id)}
                      className="p-2 rounded-full border border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/80 hover:text-[var(--color-atelier-terracota)] cursor-pointer"
                      aria-label="Enviar mensagem"
                    >
                      <MessageSquare size={15} />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  if (mode === "mensagens") {
    const partner = members.find((m) => m.id === selectedPartnerId) || null;
    return (
      <section className="rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] overflow-hidden grid lg:grid-cols-12 min-h-[460px]">
        <div className={`lg:col-span-5 border-r border-[var(--panel-border)] flex flex-col ${selectedPartnerId ? "hidden lg:flex" : "flex"}`}>
          <div className="p-3.5 border-b border-[var(--panel-border)] flex items-center justify-between gap-2">
            <h2 className="font-elegant text-xl text-[var(--color-atelier-grafite)]">Mensagens</h2>
            <select
              value={currentUser?.dm_privacy || "connections"}
              onChange={(e) => void handlePrivacyChange(e.target.value)}
              className="px-2.5 py-1 rounded-full bg-[var(--color-atelier-creme)]/80 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-[10.5px] font-semibold outline-none"
            >
              <option value="all">DM: Todos</option>
              <option value="connections">DM: Conexões</option>
              <option value="none">DM: Fechado</option>
            </select>
          </div>
          <div className="flex-1 overflow-y-auto custom-scrollbar divide-y divide-[var(--panel-border)]">
            {conversations.length === 0 ? (
              <p className="p-6 text-xs text-[var(--color-atelier-grafite)]/55 text-center">Nenhuma conversa iniciada ainda.</p>
            ) : (
              conversations.map(({ partnerId, lastMsg, unread }) => {
                const p = members.find((m) => m.id === partnerId);
                return (
                  <button
                    key={partnerId}
                    type="button"
                    onClick={() => setSelectedPartnerId(partnerId)}
                    className={`w-full text-left p-3.5 flex items-center gap-3 cursor-pointer ${
                      selectedPartnerId === partnerId ? "bg-[var(--color-atelier-creme)]/80 dark:bg-white/[0.08]" : "hover:bg-[var(--color-atelier-creme)]/50 dark:hover:bg-white/[0.04]"
                    }`}
                  >
                    <div className="w-9 h-9 rounded-full overflow-hidden bg-[var(--tess-accent)] text-[var(--tess-on-accent)] flex items-center justify-center font-elegant text-sm shrink-0">
                      {p?.nome?.charAt(0) || "M"}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold truncate">{p?.nome || "Membro"}</span>
                        <span className="text-[10px] text-[var(--color-atelier-grafite)]/45">{formatSocialTime(lastMsg.created_at)}</span>
                      </div>
                      <p className="text-[11px] text-[var(--color-atelier-grafite)]/60 truncate">{lastMsg.content}</p>
                    </div>
                    {unread > 0 && <span className="px-1.5 py-0.5 rounded-full bg-[var(--color-veronna-bordo)] text-[#FAF7F2] text-[9.5px] font-bold tabular-nums">{unread}</span>}
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className={`lg:col-span-7 flex flex-col ${selectedPartnerId ? "flex" : "hidden lg:flex"}`}>
          {!selectedPartnerId ? (
            <div className="flex-1 grid place-items-center p-8 text-xs text-[var(--color-atelier-grafite)]/55">Selecione uma conversa.</div>
          ) : (
            <>
              <div className="p-3.5 border-b border-[var(--panel-border)] flex items-center gap-2.5">
                <button type="button" onClick={() => setSelectedPartnerId(null)} className="lg:hidden inline-flex items-center gap-1 text-xs font-bold text-[var(--color-atelier-terracota)] cursor-pointer">
                  <ArrowLeft size={14} /> Conversas
                </button>
                <span className="text-sm font-bold truncate">{partner?.nome || "Membro"}</span>
              </div>
              <div className="flex-1 p-4 overflow-y-auto custom-scrollbar flex flex-col gap-2 max-h-[380px]">
                {activeThread.map((dm) => {
                  const mine = dm.sender_id === currentUser?.id;
                  return (
                    <div key={dm.id} className={`max-w-[82%] px-3.5 py-2 rounded-2xl text-xs leading-relaxed ${mine ? "ml-auto bg-[var(--tess-accent)] text-[var(--tess-on-accent)]" : "mr-auto bg-[var(--color-atelier-creme)]/80 dark:bg-white/[0.08] text-[var(--color-atelier-grafite)]"}`}>
                      {dm.context_label && <p className="text-[9.5px] uppercase tracking-wider opacity-70 mb-0.5">{dm.context_label}</p>}
                      <p className="whitespace-pre-line">{dm.content}</p>
                    </div>
                  );
                })}
              </div>
              <form onSubmit={handleSendDm} className="p-3 border-t border-[var(--panel-border)] flex items-center gap-2">
                <input value={dmDraft} onChange={(e) => setDmDraft(e.target.value)} placeholder="Escreva sua mensagem..." className="flex-1 px-3.5 py-2 rounded-full bg-[var(--color-atelier-creme)]/80 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-xs outline-none" />
                <button type="submit" disabled={sending || !dmDraft.trim()} className="p-2.5 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] disabled:opacity-40 cursor-pointer">
                  {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                </button>
              </form>
            </>
          )}
        </div>
      </section>
    );
  }

  // Modo moderação
  return (
    <section className="flex flex-col gap-3">
      <div className="rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <MetricPill label="Membros" value={healthMetrics.totalMembers} />
        <MetricPill label="Taxa de ativação" value={`${healthMetrics.activationRate}%`} />
        <MetricPill label="Resolução" value={`${healthMetrics.resolutionRate}%`} />
        <MetricPill label="Denúncias abertas" value={healthMetrics.pendingReportsCount} />
      </div>

      <div className="rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-4 flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck size={16} className="text-[var(--color-atelier-terracota)]" />
          <h2 className="font-elegant text-2xl">{isAdminOrGestor ? "Fila de Moderação" : "Privacidade & Regras"}</h2>
        </div>
        {!isAdminOrGestor ? (
          <p className="text-xs leading-relaxed text-[var(--color-atelier-grafite)]/80">
            O Vêneto é um espaço curado para trocas reais. Você controla quem pode enviar DMs, pode bloquear autores e denunciar qualquer conteúdo fora das diretrizes diretamente no menu de cada publicação.
          </p>
        ) : reports.length === 0 ? (
          <p className="text-xs text-[var(--color-atelier-grafite)]/60">Nenhuma denúncia registrada.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {reports.map((rep) => (
              <div key={rep.id} className="p-3 rounded-2xl bg-[var(--color-atelier-creme)]/65 dark:bg-white/[0.04] border border-[var(--panel-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold">{rep.reason_category} · <span className="uppercase text-[10px] opacity-65">{rep.status}</span></p>
                  {rep.description && <p className="text-[11px] text-[var(--color-atelier-grafite)]/70">{rep.description}</p>}
                </div>
                {rep.status === "pending" && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button type="button" onClick={() => void handleModerate(rep.id, "resolved", false)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold cursor-pointer">
                      <Check size={12} /> Resolver
                    </button>
                    <button type="button" onClick={() => void handleModerate(rep.id, "resolved", true)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--color-veronna-bordo)]/15 text-[var(--color-veronna-bordo)] text-[11px] font-bold cursor-pointer">
                      <Trash2 size={12} /> Remover
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function MetricPill({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="p-3 rounded-2xl bg-[var(--color-atelier-creme)]/70 dark:bg-white/[0.05] border border-[var(--panel-border)]">
      <p className="text-[10px] uppercase tracking-wider font-bold text-[var(--color-atelier-grafite)]/55">{label}</p>
      <p className="font-elegant text-2xl tabular-nums text-[var(--color-atelier-grafite)] mt-0.5">{value}</p>
    </div>
  );
}
