"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Award, CheckCircle2, CornerDownRight, Loader2, Send, X } from "lucide-react";
import { normalizeImageUrl, handleAvatarError } from "@/lib/imageUtils";
import { buildCommentTree, formatSocialTime } from "@/lib/veneto/feedAlgorithm";
import type { VenetoComment } from "@/lib/veneto/types";

interface VenetoCommentThreadProps {
  postId: string;
  currentUserId: string;
  canMarkSolution: boolean;
  onCommentAdded: (postId: string) => void;
  onSolutionMarked: (postId: string, commentId: string) => void;
  onRecognize: (toUserId: string, commentId: string) => void;
  onNotify: (msg: string) => void;
}

export function VenetoCommentThread({
  postId,
  currentUserId,
  canMarkSolution,
  onCommentAdded,
  onSolutionMarked,
  onRecognize,
  onNotify,
}: VenetoCommentThreadProps) {
  const [comments, setComments] = useState<VenetoComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<VenetoComment | null>(null);
  const [sending, setSending] = useState(false);

  const loadComments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "get_comments", post_id: postId }),
        signal: AbortSignal.timeout(15000),
      });
      if (res.ok) {
        const data = (await res.json()) as { comments?: VenetoComment[] };
        setComments(data.comments || []);
      }
    } catch (err) {
      console.warn("[VenetoCommentThread] erro ao carregar comentários:", err);
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    void loadComments();
  }, [loadComments]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    setSending(true);
    try {
      const res = await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_comment",
          post_id: postId,
          content: draft.trim(),
          parent_id: replyTo?.id || null,
        }),
        signal: AbortSignal.timeout(15000),
      });
      const data = (await res.json().catch(() => ({}))) as { comment?: VenetoComment; error?: string };
      if (!res.ok || !data.comment) throw new Error(data.error || "Erro ao enviar resposta.");
      setComments((prev) => [...prev, data.comment!]);
      setDraft("");
      setReplyTo(null);
      onCommentAdded(postId);
    } catch (err) {
      console.warn("[VenetoCommentThread] erro ao comentar:", err);
      onNotify(err instanceof Error ? err.message : "Erro ao comentar.");
    } finally {
      setSending(false);
    }
  };

  const handleMarkSolution = async (commentId: string) => {
    try {
      const res = await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_solution", post_id: postId, comment_id: commentId }),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error("Não foi possível marcar a solução.");
      setComments((prev) =>
        prev.map((c) => ({
          ...c,
          is_solution: c.id === commentId,
        })),
      );
      onSolutionMarked(postId, commentId);
      onNotify("Resposta marcada como Solução Útil.");
    } catch (err) {
      console.warn("[VenetoCommentThread] erro mark_solution:", err);
      onNotify(err instanceof Error ? err.message : "Erro ao marcar solução.");
    }
  };

  const tree = buildCommentTree(comments);

  const renderComment = (comment: VenetoComment, isReply = false) => {
    const slug = comment.profiles?.username || comment.profiles?.id || comment.user_id;
    const isMine = comment.user_id === currentUserId;
    return (
      <div
        key={comment.id}
        className={`flex gap-2.5 ${
          comment.is_solution
            ? "p-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25"
            : ""
        }`}
      >
        <Link
          href={`/comunidade/perfil/${slug}`}
          className={`${isReply ? "w-6 h-6 text-[11px]" : "w-7 h-7 text-xs"} rounded-full overflow-hidden bg-[var(--tess-accent)] text-[var(--tess-on-accent)] flex items-center justify-center font-elegant shrink-0 mt-0.5`}
        >
          {comment.profiles?.avatar_url ? (
            <img
              src={normalizeImageUrl(comment.profiles.avatar_url)}
              alt={comment.profiles.nome || "Membro"}
              className="w-full h-full object-cover"
              onError={(e) => handleAvatarError(e, comment.profiles?.nome)}
            />
          ) : (
            comment.profiles?.nome?.charAt(0) || "M"
          )}
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Link
              href={`/comunidade/perfil/${slug}`}
              className="text-xs font-bold text-[var(--color-atelier-grafite)] hover:text-[var(--color-atelier-terracota)] truncate"
            >
              {comment.profiles?.nome || "Membro"}
            </Link>
            <span className="text-[10.5px] text-[var(--color-atelier-grafite)]/50">
              {formatSocialTime(comment.created_at)}
            </span>
            {comment.is_solution && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 text-[9.5px] font-bold">
                <CheckCircle2 size={10} /> Solução Útil
              </span>
            )}
          </div>
          <p className="text-[13px] text-[var(--color-atelier-grafite)]/90 leading-relaxed whitespace-pre-line mt-0.5">
            {comment.content}
          </p>

          <div className="flex flex-wrap items-center gap-3 mt-1.5">
            {!isReply && (
              <button
                type="button"
                onClick={() => setReplyTo(comment)}
                className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[var(--color-atelier-grafite)]/60 hover:text-[var(--color-atelier-terracota)] cursor-pointer"
              >
                <CornerDownRight size={11} /> Responder
              </button>
            )}
            {canMarkSolution && !comment.is_solution && !isReply && (
              <button
                type="button"
                onClick={() => void handleMarkSolution(comment.id)}
                className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300 hover:underline cursor-pointer"
              >
                <CheckCircle2 size={11} /> Marcar solução
              </button>
            )}
            {!isMine && (
              <button
                type="button"
                onClick={() => onRecognize(comment.user_id, comment.id)}
                className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[var(--color-atelier-terracota)]/85 hover:text-[var(--color-atelier-terracota)] cursor-pointer"
              >
                <Award size={11} /> Reconhecer
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="mt-3 pt-3 border-t border-[var(--panel-border)] flex flex-col gap-3">
      {loading ? (
        <div className="py-3 flex items-center gap-2 text-xs text-[var(--color-atelier-grafite)]/55">
          <Loader2 size={14} className="animate-spin" />
          <span>Carregando respostas...</span>
        </div>
      ) : tree.length === 0 ? (
        <p className="text-xs text-[var(--color-atelier-grafite)]/50">
          Nenhuma resposta ainda. Inicie a conversa.
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {tree.map((node) => (
            <div key={node.id} className="flex flex-col gap-2">
              {renderComment(node)}
              {node.replies.length > 0 && (
                <div className="ml-3.5 pl-3 border-l-2 border-[var(--panel-border)] flex flex-col gap-2">
                  {node.replies.map((reply) => renderComment(reply, true))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {replyTo && (
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.05] text-[11px] text-[var(--color-atelier-grafite)]/75">
          <span>
            Respondendo a <strong>{replyTo.profiles?.nome || "membro"}</strong>
          </span>
          <button type="button" onClick={() => setReplyTo(null)} className="cursor-pointer">
            <X size={12} />
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Escreva uma resposta..."
          className="flex-1 px-3.5 py-2 rounded-full bg-[var(--color-atelier-creme)]/80 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-xs text-[var(--color-atelier-grafite)] placeholder:text-[var(--color-atelier-grafite)]/45 outline-none focus:border-[var(--color-atelier-terracota)]/50"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          className="p-2 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] disabled:opacity-40 cursor-pointer shrink-0"
          aria-label="Enviar resposta"
        >
          {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
        </button>
      </form>
    </div>
  );
}
