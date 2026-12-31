"use client";

import { useState, useEffect, useCallback, use } from "react";
import { Award, Loader2, Send, X } from "lucide-react";
import { AtelierEditorialLoader } from "@/components/shared/AtelierEditorialLoader";
import { uploadVenetoImage } from "@/lib/veneto/uploadClient";
import {
  VENETO_RECOGNITION_PILLARS,
  type VenetoMember,
  type VenetoPayload,
  type VenetoPost,
  type VenetoRecognition,
  type VenetoRecognitionKey,
} from "@/lib/veneto/types";
import { VenetoProfileHeader } from "@/components/comunidade/profile/VenetoProfileHeader";
import { VenetoProfileShowcase } from "@/components/comunidade/profile/VenetoProfileShowcase";
import { VenetoProfileEditModal } from "@/components/comunidade/profile/VenetoProfileEditModal";
import { VenetoPostCard } from "@/components/comunidade/v2/VenetoPostCard";

const showToast = (message: string) => {
  window.dispatchEvent(new CustomEvent("showToast", { detail: message }));
};

type ProfileTab = "visao_geral" | "publicacoes" | "trocas" | "parcerias";

export default function VenetoProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = use(params);
  const cleanSlug = decodeURIComponent(username).replace(/^@/, "").trim().toLowerCase();

  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<VenetoMember | null>(null);
  const [profile, setProfile] = useState<VenetoMember | null>(null);
  const [posts, setPosts] = useState<VenetoPost[]>([]);
  const [recognitions, setRecognitions] = useState<VenetoRecognition[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [connectionsCount, setConnectionsCount] = useState(0);
  const [activeTab, setActiveTab] = useState<ProfileTab>("visao_geral");

  const [editOpen, setEditOpen] = useState(false);
  const [dmOpen, setDmOpen] = useState(false);
  const [dmDraft, setDmDraft] = useState("");
  const [recOpen, setRecOpen] = useState(false);
  const [recBadge, setRecBadge] = useState<VenetoRecognitionKey>("ajuda_util");
  const [recNote, setRecNote] = useState("");
  const [contestTarget, setContestTarget] = useState<VenetoRecognition | null>(null);
  const [contestNote, setContestNote] = useState("");
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/veneto", { signal: AbortSignal.timeout(15000), cache: "no-store" });
      if (!res.ok) throw new Error("Falha ao carregar perfil.");
      const data = (await res.json()) as VenetoPayload;
      setCurrentUser(data.currentUser);

      let target = (data.members || []).find(
        (m) =>
          m.username?.toLowerCase() === cleanSlug ||
          m.id?.toLowerCase() === cleanSlug ||
          m.nome?.toLowerCase().replace(/\s+/g, "") === cleanSlug,
      );
      if (!target && data.currentUser) {
        const meSlug = (data.currentUser.username || data.currentUser.nome?.toLowerCase().replace(/\s+/g, "") || "").toLowerCase();
        if (meSlug === cleanSlug || data.currentUser.id?.toLowerCase() === cleanSlug) {
          target = data.currentUser;
        }
      }
      if (!target) {
        setProfile(null);
        return;
      }

      setProfile(target);
      setIsConnected(Boolean(target.is_connected));
      setPosts((data.posts || []).filter((p) => p.author_id === target.id));
      setRecognitions((data.recognitions || []).filter((r) => r.to_user_id === target.id));
      setConnectionsCount(
        (data.members || []).filter((m) => m.id === target.id ? false : m.is_connected).length,
      );
    } catch (err) {
      console.warn("[VenetoProfilePage] load:", err);
    } finally {
      setLoading(false);
    }
  }, [cleanSlug]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const isOwnProfile = Boolean(currentUser?.id && profile?.id && currentUser.id === profile.id);
  const isAdminOrGestor = ["admin", "gestor"].includes(currentUser?.role || "");

  const handleUpload = async (file: File, kind: "cover" | "avatar") => {
    if (!profile) return;
    if (kind === "cover") setUploadingCover(true);
    else setUploadingAvatar(true);
    try {
      const publicUrl = await uploadVenetoImage(file, kind === "cover" ? "community_covers" : "avatars");
      const res = await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_profile",
          [kind === "cover" ? "cover_url" : "avatar_url"]: publicUrl,
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error("Falha ao atualizar imagem.");
      setProfile((prev) =>
        prev ? { ...prev, [kind === "cover" ? "cover_url" : "avatar_url"]: publicUrl } : prev,
      );
      showToast(kind === "cover" ? "Capa atualizada!" : "Avatar atualizado!");
      window.dispatchEvent(new CustomEvent("venetoUpdated"));
    } catch (err) {
      console.warn("[VenetoProfilePage] upload:", err);
      showToast(err instanceof Error ? err.message : "Erro ao enviar imagem.");
    } finally {
      if (kind === "cover") setUploadingCover(false);
      else setUploadingAvatar(false);
    }
  };

  const handleToggleConnect = async () => {
    if (!profile) return;
    const next = !isConnected;
    setIsConnected(next);
    try {
      await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_connection", target_user_id: profile.id }),
        signal: AbortSignal.timeout(10000),
      });
      window.dispatchEvent(new CustomEvent("venetoUpdated"));
    } catch (err) {
      console.warn("[VenetoProfilePage] connect:", err);
      setIsConnected(!next);
    }
  };

  const handleSendDm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !dmDraft.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send_dm", receiver_id: profile.id, content: dmDraft.trim() }),
        signal: AbortSignal.timeout(15000),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Não foi possível enviar.");
      setDmDraft("");
      setDmOpen(false);
      showToast("Mensagem enviada!");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Erro ao enviar DM.");
    } finally {
      setBusy(false);
    }
  };

  const handleSendRec = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setBusy(true);
    try {
      const res = await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "give_recognition", to_user_id: profile.id, badge_type: recBadge, note: recNote.trim() }),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error("Erro ao reconhecer.");
      setRecOpen(false);
      setRecNote("");
      showToast("Reconhecimento concedido!");
      void loadProfile();
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Erro ao reconhecer.");
    } finally {
      setBusy(false);
    }
  };

  const handleContest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contestTarget) return;
    setBusy(true);
    try {
      const res = await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "contest_recognition", recognition_id: contestTarget.id, reason: contestNote.trim() }),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error("Erro ao contestar.");
      setRecognitions((prev) => prev.map((r) => (r.id === contestTarget.id ? { ...r, is_contested: true } : r)));
      setContestTarget(null);
      setContestNote("");
      showToast("Solicitação de revisão registrada.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Erro ao contestar.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <div className="flex min-h-[50vh] items-center justify-center"><AtelierEditorialLoader /></div>;
  }

  if (!profile) {
    return (
      <div className="max-w-xl mx-auto p-10 text-center rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)]">
        <p className="font-elegant text-2xl">Perfil não encontrado.</p>
      </div>
    );
  }

  const filteredPosts = posts.filter((p) => {
    if (activeTab === "trocas") return p.post_type === "duvida" || p.post_type === "feedback";
    if (activeTab === "parcerias") return p.post_type === "parceria";
    return true;
  });

  return (
    <div className="w-full max-w-[920px] mx-auto px-3 sm:px-6 flex flex-col gap-3">
      <VenetoProfileHeader
        profile={profile}
        isOwnProfile={isOwnProfile}
        isConnected={isConnected}
        postsCount={posts.length}
        connectionsCount={connectionsCount}
        recognitionsCount={recognitions.filter((r) => !r.is_contested).length}
        uploadingCover={uploadingCover}
        uploadingAvatar={uploadingAvatar}
        onUploadCover={(f) => void handleUpload(f, "cover")}
        onUploadAvatar={(f) => void handleUpload(f, "avatar")}
        onEditClick={() => setEditOpen(true)}
        onToggleConnect={() => void handleToggleConnect()}
        onDmClick={() => setDmOpen(true)}
        onRecognizeClick={() => setRecOpen(true)}
        onBlockClick={() => {
          void fetch("/api/veneto", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "toggle_block", blocked_id: profile.id }),
            signal: AbortSignal.timeout(10000),
          }).then(() => showToast("Bloqueio atualizado."));
        }}
      />

      <nav className="flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-1.5 px-1">
        {([["visao_geral", "Visão Geral"], ["publicacoes", "Publicações"], ["trocas", "Trocas & Lab"], ["parcerias", "Parcerias"]] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`shrink-0 whitespace-nowrap px-4 py-2 rounded-full text-xs font-bold cursor-pointer ${
              activeTab === id
                ? "bg-[var(--tess-accent)] text-[var(--tess-on-accent)]"
                : "bg-[var(--panel-bg)] border border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/75"
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {activeTab === "visao_geral" ? (
        <VenetoProfileShowcase
          profile={profile}
          recognitions={recognitions}
          canContest={isOwnProfile || isAdminOrGestor}
          onContest={(rec) => setContestTarget(rec)}
        />
      ) : filteredPosts.length === 0 ? (
        <div className="rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-8 text-center text-xs text-[var(--color-atelier-grafite)]/60">
          Nenhuma publicação nesta aba.
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredPosts.map((post) => (
            <VenetoPostCard
              key={post.id}
              post={post}
              currentUserId={currentUser?.id || ""}
              isAdminOrGestor={isAdminOrGestor}
              onToggleLike={(id) => {
                setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, is_liked_by_me: !p.is_liked_by_me, likes_count: Math.max(0, Number(p.likes_count || 0) + (p.is_liked_by_me ? -1 : 1)) } : p)));
                void fetch("/api/veneto", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "toggle_like", post_id: id }), signal: AbortSignal.timeout(10000) });
              }}
              onToggleSave={(id) => {
                setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, is_saved_by_me: !p.is_saved_by_me } : p)));
                void fetch("/api/veneto", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "toggle_save", post_id: id }), signal: AbortSignal.timeout(10000) });
              }}
              onDelete={(id) => {
                setPosts((prev) => prev.filter((p) => p.id !== id));
                void fetch("/api/veneto", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "delete_post", post_id: id }), signal: AbortSignal.timeout(10000) });
              }}
              onSelectTag={() => undefined}
              onOpenDm={() => setDmOpen(true)}
              onReport={() => showToast("Denuncie diretamente pelo feed principal.")}
              onRecognize={() => setRecOpen(true)}
              onBlock={() => undefined}
              onCommentAdded={(id) => setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, comments_count: Number(p.comments_count || 0) + 1 } : p)))}
              onSolutionMarked={(id, cId) => setPosts((prev) => prev.map((p) => (p.id === id ? { ...p, is_resolved: true, resolved_comment_id: cId } : p)))}
              onNotify={showToast}
            />
          ))}
        </div>
      )}

      {editOpen && <VenetoProfileEditModal profile={profile} onClose={() => setEditOpen(false)} onSaved={setProfile} onNotify={showToast} />}

      {dmOpen && (
        <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-sm">
          <form onSubmit={handleSendDm} className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-5 flex flex-col gap-3">
            <div className="flex justify-between items-center">
              <h3 className="font-elegant text-2xl">Mensagem para {profile.nome?.split(" ")[0]}</h3>
              <button type="button" onClick={() => setDmOpen(false)} className="cursor-pointer"><X size={18} /></button>
            </div>
            <textarea required rows={3} value={dmDraft} onChange={(e) => setDmDraft(e.target.value)} placeholder="Escreva sua mensagem..." className="px-3.5 py-2 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-xs outline-none resize-none" />
            <button type="submit" disabled={busy} className="py-2.5 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Enviar DM
            </button>
          </form>
        </div>
      )}

      {recOpen && (
        <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-sm">
          <form onSubmit={handleSendRec} className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-5 flex flex-col gap-3">
            <div className="flex justify-between items-center">
              <h3 className="font-elegant text-2xl flex items-center gap-2"><Award size={18} className="text-[var(--color-atelier-terracota)]" /> Reconhecer</h3>
              <button type="button" onClick={() => setRecOpen(false)} className="cursor-pointer"><X size={18} /></button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {VENETO_RECOGNITION_PILLARS.map((p) => (
                <button key={p.key} type="button" onClick={() => setRecBadge(p.key)} className={`p-2.5 rounded-2xl text-xs font-bold border text-left cursor-pointer ${recBadge === p.key ? "bg-[var(--tess-accent)] text-[var(--tess-on-accent)] border-transparent" : "border-[var(--panel-border)]"}`}>
                  {p.label}
                </button>
              ))}
            </div>
            <textarea rows={2} value={recNote} onChange={(e) => setRecNote(e.target.value)} placeholder="Motivo do reconhecimento..." className="px-3.5 py-2 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-xs outline-none resize-none" />
            <button type="submit" disabled={busy} className="py-2.5 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-xs font-bold cursor-pointer">
              Confirmar
            </button>
          </form>
        </div>
      )}

      {contestTarget && (
        <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-sm">
          <form onSubmit={handleContest} className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-5 flex flex-col gap-3">
            <div className="flex justify-between items-center">
              <h3 className="font-elegant text-2xl">Contestar Reconhecimento</h3>
              <button type="button" onClick={() => setContestTarget(null)} className="cursor-pointer"><X size={18} /></button>
            </div>
            <textarea required rows={2} value={contestNote} onChange={(e) => setContestNote(e.target.value)} placeholder="Explique brevemente o motivo da revisão..." className="px-3.5 py-2 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-xs outline-none resize-none" />
            <button type="submit" disabled={busy} className="py-2.5 rounded-full bg-[var(--color-veronna-bordo)] text-[#FAF7F2] text-xs font-bold cursor-pointer">
              Solicitar Revisão
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
