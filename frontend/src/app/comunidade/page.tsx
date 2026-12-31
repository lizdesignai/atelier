"use client";

import { useState, useEffect, useMemo, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Award, Flag, Loader2, X } from "lucide-react";
import { AtelierEditorialLoader } from "@/components/shared/AtelierEditorialLoader";
import {
  rankAndFilterVenetoPosts,
  resolveVenetoTabFromParams,
} from "@/lib/veneto/feedAlgorithm";
import {
  VENETO_RECOGNITION_PILLARS,
  type VenetoDirectMessage,
  type VenetoEvent,
  type VenetoFeedTab,
  type VenetoPayload,
  type VenetoPitch,
  type VenetoPost,
  type VenetoRecognitionKey,
  type VenetoStudioContent,
  type VenetoTrocasFilter,
} from "@/lib/veneto/types";
import { VenetoTopBar } from "@/components/comunidade/v2/VenetoTopBar";
import { VenetoComposer } from "@/components/comunidade/v2/VenetoComposer";
import { VenetoPostCard } from "@/components/comunidade/v2/VenetoPostCard";
import { VenetoOpportunitiesView } from "@/components/comunidade/v2/VenetoOpportunitiesView";
import { VenetoStudioAndEventsView } from "@/components/comunidade/v2/VenetoStudioAndEventsView";
import { VenetoNetworkAndDmsView } from "@/components/comunidade/v2/VenetoNetworkAndDmsView";

const showToast = (message: string) => {
  window.dispatchEvent(new CustomEvent("showToast", { detail: message }));
};

function VenetoFeedInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = resolveVenetoTabFromParams(
    searchParams?.get("area") || searchParams?.get("grupo"),
    searchParams?.get("destino"),
  );

  const [data, setData] = useState<VenetoPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<VenetoFeedTab>(initialTab);
  const [trocasFilter, setTrocasFilter] = useState<VenetoTrocasFilter>("all");
  const [topicTag, setTopicTag] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const [dmTarget, setDmTarget] = useState<{ userId: string; context?: string } | null>(null);
  const [recTarget, setRecTarget] = useState<{ toUserId: string; postId?: string; commentId?: string } | null>(null);
  const [recBadge, setRecBadge] = useState<VenetoRecognitionKey>("ajuda_util");
  const [recNote, setRecNote] = useState("");
  const [reportTarget, setReportTarget] = useState<{ type: "post"; id: string } | null>(null);
  const [reportReason, setReportReason] = useState("spam");
  const [reportDesc, setReportDesc] = useState("");
  const [modalBusy, setModalBusy] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const loadWorkspace = useCallback(async () => {
    try {
      const res = await fetch("/api/veneto", {
        signal: AbortSignal.timeout(15000),
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Falha ao carregar o Vêneto.");
      const payload = (await res.json()) as VenetoPayload;
      setData(payload);
    } catch (err) {
      console.warn("[VenetoPage] load:", err);
      showToast("Não foi possível carregar o Vêneto.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const emitRefresh = () => {
    window.dispatchEvent(new CustomEvent("venetoUpdated"));
  };

  const handleSelectTab = (tab: VenetoFeedTab) => {
    setActiveTab(tab);
    router.replace(`/comunidade?area=${tab}`, { scroll: false });
  };

  const isAdminOrGestor = ["admin", "gestor"].includes(data?.currentUser?.role || "");
  const currentUserId = data?.currentUser?.id || "";

  const visiblePosts = useMemo(() => {
    if (!data) return [];
    return rankAndFilterVenetoPosts({
      posts: data.posts,
      tab: activeTab,
      subFilter: trocasFilter,
      topicTag,
      searchQuery,
      currentUser: data.currentUser,
      followingIds: data.followingIds,
    });
  }, [data, activeTab, trocasFilter, topicTag, searchQuery]);

  const unreadDmCount = useMemo(() => {
    if (!data?.currentUser?.id) return 0;
    return data.directMessages.filter(
      (dm) => dm.receiver_id === data.currentUser?.id && !dm.is_read,
    ).length;
  }, [data]);

  const handleToggleLike = async (postId: string) => {
    setData((prev) =>
      prev
        ? {
            ...prev,
            posts: prev.posts.map((p) => {
              if (p.id !== postId) return p;
              const nextLiked = !p.is_liked_by_me;
              return {
                ...p,
                is_liked_by_me: nextLiked,
                likes_count: Math.max(0, Number(p.likes_count || 0) + (nextLiked ? 1 : -1)),
              };
            }),
          }
        : prev,
    );
    try {
      await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_like", post_id: postId }),
        signal: AbortSignal.timeout(10000),
      });
    } catch (err) {
      console.warn("[VenetoPage] toggle_like:", err);
      void loadWorkspace();
    }
  };

  const handleToggleSave = async (postId: string) => {
    setData((prev) =>
      prev
        ? {
            ...prev,
            posts: prev.posts.map((p) =>
              p.id === postId ? { ...p, is_saved_by_me: !p.is_saved_by_me } : p,
            ),
          }
        : prev,
    );
    try {
      const res = await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_save", post_id: postId }),
        signal: AbortSignal.timeout(10000),
      });
      if (res.ok) {
        const json = (await res.json()) as { saved: boolean };
        showToast(json.saved ? "Salvo nos seus materiais." : "Removido dos salvos.");
      }
    } catch (err) {
      console.warn("[VenetoPage] toggle_save:", err);
    }
  };

  const handleDeletePost = async (postId: string) => {
    setData((prev) => (prev ? { ...prev, posts: prev.posts.filter((p) => p.id !== postId) } : prev));
    try {
      const res = await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_post", post_id: postId }),
        signal: AbortSignal.timeout(15000),
      });
      if (res.ok) showToast("Publicação removida.");
    } catch (err) {
      console.warn("[VenetoPage] delete_post:", err);
      void loadWorkspace();
    }
  };

  const handleToggleConnection = async (memberId: string) => {
    setData((prev) => {
      if (!prev) return prev;
      const isFollowing = prev.followingIds.includes(memberId);
      return {
        ...prev,
        followingIds: isFollowing
          ? prev.followingIds.filter((id) => id !== memberId)
          : [...prev.followingIds, memberId],
        members: prev.members.map((m) =>
          m.id === memberId ? { ...m, is_connected: !isFollowing } : m,
        ),
      };
    });
    try {
      const res = await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_connection", target_user_id: memberId }),
        signal: AbortSignal.timeout(10000),
      });
      if (res.ok) emitRefresh();
    } catch (err) {
      console.warn("[VenetoPage] toggle_connection:", err);
      void loadWorkspace();
    }
  };

  const handleBlock = async (userId: string) => {
    try {
      const res = await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_block", blocked_id: userId }),
        signal: AbortSignal.timeout(10000),
      });
      if (res.ok) {
        setData((prev) =>
          prev
            ? {
                ...prev,
                posts: prev.posts.filter((p) => p.author_id !== userId),
                members: prev.members.filter((m) => m.id !== userId),
              }
            : prev,
        );
        showToast("Usuário bloqueado.");
      }
    } catch (err) {
      console.warn("[VenetoPage] block:", err);
    }
  };

  const handleSendRecognition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recTarget) return;
    setModalBusy(true);
    try {
      const res = await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "give_recognition",
          to_user_id: recTarget.toUserId,
          badge_type: recBadge,
          post_id: recTarget.postId || null,
          comment_id: recTarget.commentId || null,
          note: recNote.trim(),
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error("Falha ao reconhecer.");
      showToast("Reconhecimento enviado!");
      setRecTarget(null);
      setRecNote("");
      emitRefresh();
    } catch (err) {
      console.warn("[VenetoPage] give_recognition:", err);
      showToast("Erro ao enviar reconhecimento.");
    } finally {
      setModalBusy(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    setModalBusy(true);
    try {
      const res = await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "report_item",
          target_type: reportTarget.type,
          target_id: reportTarget.id,
          reason_category: reportReason,
          description: reportDesc.trim(),
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error("Falha ao denunciar.");
      showToast("Denúncia enviada à moderação.");
      setReportTarget(null);
      setReportDesc("");
    } catch (err) {
      console.warn("[VenetoPage] report:", err);
      showToast("Erro ao enviar denúncia.");
    } finally {
      setModalBusy(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <AtelierEditorialLoader />
      </div>
    );
  }

  const isFeedTab =
    activeTab === "for_you" ||
    activeTab === "following" ||
    activeTab === "trocas" ||
    activeTab === "salvos";

  return (
    <div className="flex flex-col gap-3 w-full max-w-[760px] mx-auto">
      <VenetoTopBar
        activeTab={activeTab}
        trocasFilter={trocasFilter}
        topicTag={topicTag}
        searchQuery={searchQuery}
        unansweredCount={data.healthMetrics.questionsUnanswered}
        unreadDmCount={unreadDmCount}
        isAdminOrGestor={isAdminOrGestor}
        currentUser={data.currentUser}
        onSelectTab={handleSelectTab}
        onSelectTrocasFilter={setTrocasFilter}
        onSelectTopicTag={setTopicTag}
        onChangeSearch={setSearchQuery}
      />

      {isFeedTab && (
        <>
          {activeTab !== "salvos" && (
            <VenetoComposer
              currentUser={data.currentUser}
              defaultType={activeTab === "trocas" ? "duvida" : "discussao"}
              isAdminOrGestor={isAdminOrGestor}
              onPostCreated={(post: VenetoPost) =>
                setData((prev) => (prev ? { ...prev, posts: [post, ...prev.posts] } : prev))
              }
              onNotify={showToast}
            />
          )}

          {visiblePosts.length === 0 ? (
            <div className="rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-10 text-center">
              <p className="font-elegant text-2xl text-[var(--color-atelier-grafite)]">Nada por aqui ainda.</p>
              <p className="text-xs text-[var(--color-atelier-grafite)]/60 mt-1">
                {activeTab === "salvos"
                  ? "Salve publicações relevantes para consultá-las rapidamente."
                  : activeTab === "following"
                    ? "Siga outros fundadores na aba Rede para montar seu feed."
                    : "Experimente limpar os filtros ou publicar a primeira ideia."}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {visiblePosts.map((post) => (
                <VenetoPostCard
                  key={post.id}
                  post={post}
                  currentUserId={currentUserId}
                  isAdminOrGestor={isAdminOrGestor}
                  onToggleLike={(id) => void handleToggleLike(id)}
                  onToggleSave={(id) => void handleToggleSave(id)}
                  onDelete={(id) => void handleDeletePost(id)}
                  onSelectTag={(tag) => setTopicTag(tag)}
                  onOpenDm={(userId, context) => {
                    setDmTarget({ userId, context });
                    handleSelectTab("mensagens");
                  }}
                  onReport={(type, id) => setReportTarget({ type, id })}
                  onRecognize={(toUserId, postId, commentId) =>
                    setRecTarget({ toUserId, postId, commentId })
                  }
                  onBlock={(userId) => void handleBlock(userId)}
                  onCommentAdded={(postId) =>
                    setData((prev) =>
                      prev
                        ? {
                            ...prev,
                            posts: prev.posts.map((p) =>
                              p.id === postId
                                ? { ...p, comments_count: Number(p.comments_count || 0) + 1 }
                                : p,
                            ),
                          }
                        : prev,
                    )
                  }
                  onSolutionMarked={(postId, commentId) =>
                    setData((prev) =>
                      prev
                        ? {
                            ...prev,
                            posts: prev.posts.map((p) =>
                              p.id === postId
                                ? { ...p, is_resolved: true, resolved_comment_id: commentId }
                                : p,
                            ),
                          }
                        : prev,
                    )
                  }
                  onNotify={showToast}
                />
              ))}
            </div>
          )}
        </>
      )}

      {activeTab === "oportunidades" && (
        <VenetoOpportunitiesView
          pitches={data.pitches}
          currentUser={data.currentUser}
          onPitchCreated={(pitch: VenetoPitch) =>
            setData((prev) => (prev ? { ...prev, pitches: [pitch, ...prev.pitches] } : prev))
          }
          onNotify={showToast}
        />
      )}

      {activeTab === "estudio" && (
        <VenetoStudioAndEventsView
          events={data.events}
          studioContents={data.studioContents}
          isAdminOrGestor={isAdminOrGestor}
          onEventUpdated={(ev: VenetoEvent) =>
            setData((prev) =>
              prev ? { ...prev, events: prev.events.map((e) => (e.id === ev.id ? ev : e)) } : prev,
            )
          }
          onEventCreated={(ev: VenetoEvent) =>
            setData((prev) => (prev ? { ...prev, events: [...prev.events, ev] } : prev))
          }
          onStudioUpdated={(sc: VenetoStudioContent) =>
            setData((prev) =>
              prev
                ? { ...prev, studioContents: prev.studioContents.map((c) => (c.id === sc.id ? sc : c)) }
                : prev,
            )
          }
          onStudioCreated={(sc: VenetoStudioContent) =>
            setData((prev) =>
              prev ? { ...prev, studioContents: [sc, ...prev.studioContents] } : prev,
            )
          }
          onNotify={showToast}
        />
      )}

      {(activeTab === "pessoas" || activeTab === "mensagens" || activeTab === "moderacao") && (
        <VenetoNetworkAndDmsView
          mode={activeTab}
          members={data.members}
          currentUser={data.currentUser}
          directMessages={data.directMessages}
          reports={data.reports}
          healthMetrics={data.healthMetrics}
          isAdminOrGestor={isAdminOrGestor}
          initialPartnerId={dmTarget?.userId || null}
          initialContextLabel={dmTarget?.context || null}
          onToggleConnection={(id) => void handleToggleConnection(id)}
          onOpenDm={(userId, context) => {
            setDmTarget({ userId, context });
            handleSelectTab("mensagens");
          }}
          onDmSent={(dm: VenetoDirectMessage) =>
            setData((prev) =>
              prev ? { ...prev, directMessages: [...prev.directMessages, dm] } : prev,
            )
          }
          onDmsMarkedRead={(senderId) => {
            setData((prev) =>
              prev
                ? {
                    ...prev,
                    directMessages: prev.directMessages.map((dm) =>
                      dm.sender_id === senderId ? { ...dm, is_read: true } : dm,
                    ),
                  }
                : prev,
            );
            emitRefresh();
          }}
          onPrivacyUpdated={(privacy) =>
            setData((prev) =>
              prev && prev.currentUser
                ? { ...prev, currentUser: { ...prev.currentUser, dm_privacy: privacy } }
                : prev,
            )
          }
          onReportModerated={(reportId, status) =>
            setData((prev) =>
              prev
                ? {
                    ...prev,
                    reports: prev.reports.map((r) => (r.id === reportId ? { ...r, status } : r)),
                  }
                : prev,
            )
          }
          onNotify={showToast}
        />
      )}

      {recTarget && (
        <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-sm">
          <form onSubmit={handleSendRecognition} className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="font-elegant text-2xl flex items-center gap-2"><Award size={18} className="text-[var(--color-atelier-terracota)]" /> Reconhecer Contribuição</h3>
              <button type="button" onClick={() => setRecTarget(null)} className="cursor-pointer"><X size={18} /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {VENETO_RECOGNITION_PILLARS.map((p) => (
                <button key={p.key} type="button" onClick={() => setRecBadge(p.key)} className={`p-2.5 rounded-2xl text-xs font-bold border text-left cursor-pointer ${recBadge === p.key ? "bg-[var(--tess-accent)] text-[var(--tess-on-accent)] border-transparent" : "border-[var(--panel-border)]"}`}>
                  {p.label}
                </button>
              ))}
            </div>
            <textarea rows={2} value={recNote} onChange={(e) => setRecNote(e.target.value)} placeholder="Por que essa contribuição foi útil?" className="px-3.5 py-2 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-xs outline-none resize-none" />
            <button type="submit" disabled={modalBusy} className="py-2.5 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
              {modalBusy && <Loader2 size={14} className="animate-spin" />} Enviar Reconhecimento
            </button>
          </form>
        </div>
      )}

      {reportTarget && (
        <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-sm">
          <form onSubmit={handleSubmitReport} className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="font-elegant text-2xl flex items-center gap-2"><Flag size={18} className="text-[var(--color-veronna-bordo)]" /> Denunciar Conteúdo</h3>
              <button type="button" onClick={() => setReportTarget(null)} className="cursor-pointer"><X size={18} /></button>
            </div>
            <select value={reportReason} onChange={(e) => setReportReason(e.target.value)} className="px-3.5 py-2 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-xs outline-none">
              <option value="spam">Spam ou autopromoção excessiva</option>
              <option value="conduta">Conduta inadequada</option>
              <option value="conteudo">Conteúdo fora do propósito</option>
            </select>
            <textarea rows={2} value={reportDesc} onChange={(e) => setReportDesc(e.target.value)} placeholder="Detalhes adicionais (opcional)" className="px-3.5 py-2 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-xs outline-none resize-none" />
            <button type="submit" disabled={modalBusy} className="py-2.5 rounded-full bg-[var(--color-veronna-bordo)] text-[#FAF7F2] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
              {modalBusy && <Loader2 size={14} className="animate-spin" />} Enviar Denúncia
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export default function ComunidadePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center">
          <AtelierEditorialLoader />
        </div>
      }
    >
      <VenetoFeedInner />
    </Suspense>
  );
}
