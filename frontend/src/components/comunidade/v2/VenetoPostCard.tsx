"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Award,
  Ban,
  Bookmark,
  CheckCircle2,
  Flag,
  Heart,
  MessageCircle,
  MoreHorizontal,
  Pin,
  Share2,
  Trash2,
} from "lucide-react";
import { normalizeImageUrl, handleAvatarError } from "@/lib/imageUtils";
import { formatSocialTime } from "@/lib/veneto/feedAlgorithm";
import type { VenetoPost } from "@/lib/veneto/types";
import { VenetoCommentThread } from "./VenetoCommentThread";

interface VenetoPostCardProps {
  post: VenetoPost;
  currentUserId: string;
  isAdminOrGestor: boolean;
  onToggleLike: (postId: string) => void;
  onToggleSave: (postId: string) => void;
  onDelete: (postId: string) => void;
  onSelectTag: (tag: string) => void;
  onOpenDm: (targetUserId: string, contextLabel?: string) => void;
  onReport: (targetType: "post", targetId: string) => void;
  onRecognize: (toUserId: string, postId?: string, commentId?: string) => void;
  onBlock: (userId: string) => void;
  onCommentAdded: (postId: string) => void;
  onSolutionMarked: (postId: string, commentId: string) => void;
  onNotify: (msg: string) => void;
}

const POST_TYPE_META: Record<string, { label: string; tone: string }> = {
  duvida: { label: "Dúvida", tone: "bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/25" },
  discussao: { label: "Discussão", tone: "bg-[var(--color-atelier-grafite)]/8 text-[var(--color-atelier-grafite)]/80 border-[var(--panel-border)]" },
  feedback: { label: "Feedback Lab", tone: "bg-purple-500/12 text-purple-800 dark:text-purple-300 border-purple-500/25" },
  conquista: { label: "Conquista", tone: "bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 border-emerald-500/25" },
  parceria: { label: "Parceria", tone: "bg-sky-500/12 text-sky-800 dark:text-sky-300 border-sky-500/25" },
  aprendizado: { label: "Aprendizado", tone: "bg-[var(--color-atelier-terracota)]/12 text-[var(--color-atelier-terracota)] border-[var(--color-atelier-terracota)]/25" },
  nota_estudio: { label: "Nota do Estúdio", tone: "bg-[var(--color-veronna-bordo)]/12 text-[var(--color-veronna-bordo)] border-[var(--color-veronna-bordo)]/25" },
};

export function VenetoPostCard({
  post,
  currentUserId,
  isAdminOrGestor,
  onToggleLike,
  onToggleSave,
  onDelete,
  onSelectTag,
  onOpenDm,
  onReport,
  onRecognize,
  onBlock,
  onCommentAdded,
  onSolutionMarked,
  onNotify,
}: VenetoPostCardProps) {
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [burstVisible, setBurstVisible] = useState(false);
  const lastTapRef = useRef(0);

  const authorSlug = post.profiles?.username || post.profiles?.id || post.author_id;
  const authorName = post.profiles?.nome || "Membro Vêneto";
  const authorRole = post.profiles?.role || "";
  const isOwner = post.author_id === currentUserId;
  const canDelete = isOwner || isAdminOrGestor;
  const canMarkSolution = (isOwner || isAdminOrGestor) && post.post_type === "duvida";
  const typeMeta = POST_TYPE_META[post.post_type] || POST_TYPE_META.discussao;
  const commentsCount = Number(post.comments_count || 0);
  const likesCount = Number(post.likes_count || 0);

  const roleBadge =
    authorRole === "admin"
      ? "Fundadora"
      : authorRole === "gestor"
        ? "Gestão"
        : post.profiles?.is_founding_member
          ? "Fundador"
          : null;

  const triggerDoubleTapLike = () => {
    setBurstVisible(true);
    setTimeout(() => setBurstVisible(false), 680);
    if (!post.is_liked_by_me) {
      onToggleLike(post.id);
    }
  };

  const handleMediaTouchEnd = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      triggerDoubleTapLike();
    }
    lastTapRef.current = now;
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/comunidade?area=for_you`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: post.title || `Publicação de ${authorName} no Vêneto`,
          text: post.text_content.slice(0, 140),
          url: shareUrl,
        });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      onNotify("Link do Vêneto copiado.");
    } catch (err) {
      console.warn("[VenetoPostCard] share cancelado/indisponível:", err);
    }
  };

  return (
    <article className="rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-4 sm:p-5 backdrop-blur-xl transition-colors">
      <div className="flex gap-3">
        {/* Coluna lateral estilo Threads/X */}
        <div className="flex flex-col items-center shrink-0">
          <Link
            href={`/comunidade/perfil/${authorSlug}`}
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-full overflow-hidden border border-[var(--panel-border)] bg-[var(--tess-accent)] text-[var(--tess-on-accent)] flex items-center justify-center font-elegant text-lg"
          >
            {post.profiles?.avatar_url ? (
              <img
                src={normalizeImageUrl(post.profiles.avatar_url)}
                alt={authorName}
                className="w-full h-full object-cover"
                onError={(e) => handleAvatarError(e, authorName)}
              />
            ) : (
              authorName.charAt(0)
            )}
          </Link>
          {(commentsCount > 0 || commentsOpen) && (
            <div className="w-[2px] flex-1 min-h-4 mt-2 rounded-full bg-[var(--panel-border)]" />
          )}
        </div>

        {/* Conteúdo */}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <Link
                  href={`/comunidade/perfil/${authorSlug}`}
                  className="text-sm font-bold text-[var(--color-atelier-grafite)] hover:text-[var(--color-atelier-terracota)] truncate"
                >
                  {authorName}
                </Link>
                {roleBadge && (
                  <span className="px-1.5 py-0.5 rounded bg-[var(--color-atelier-terracota)]/15 text-[var(--color-atelier-terracota)] text-[9px] font-bold uppercase tracking-wider">
                    {roleBadge}
                  </span>
                )}
                <span className="text-[11px] text-[var(--color-atelier-grafite)]/50">
                  @{post.profiles?.username || authorName.toLowerCase().replace(/\s+/g, "")} ·{" "}
                  {formatSocialTime(post.created_at)}
                </span>
              </div>
              {(post.profiles?.cargo || post.profiles?.empresa) && (
                <p className="text-[11px] text-[var(--color-atelier-grafite)]/55 truncate mt-0.5">
                  {[post.profiles?.cargo, post.profiles?.empresa].filter(Boolean).join(" · ")}
                </p>
              )}
            </div>

            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="p-1.5 rounded-full text-[var(--color-atelier-grafite)]/55 hover:bg-[var(--color-atelier-creme)]/75 dark:hover:bg-white/[0.08] cursor-pointer"
                aria-label="Mais opções"
              >
                <MoreHorizontal size={16} />
              </button>
              {menuOpen && (
                <div className="absolute right-0 top-8 z-30 w-48 rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)] backdrop-blur-xl shadow-lg p-1.5 flex flex-col gap-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onToggleSave(post.id);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-medium text-[var(--color-atelier-grafite)] hover:bg-[var(--color-atelier-creme)]/75 dark:hover:bg-white/[0.08] flex items-center gap-2 cursor-pointer"
                  >
                    <Bookmark size={13} />
                    <span>{post.is_saved_by_me ? "Remover dos salvos" : "Salvar publicação"}</span>
                  </button>
                  {!isOwner && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onRecognize(post.author_id, post.id);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-medium text-[var(--color-atelier-grafite)] hover:bg-[var(--color-atelier-creme)]/75 dark:hover:bg-white/[0.08] flex items-center gap-2 cursor-pointer"
                      >
                        <Award size={13} />
                        <span>Reconhecer autor</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onReport("post", post.id);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-medium text-[var(--color-atelier-grafite)] hover:bg-[var(--color-atelier-creme)]/75 dark:hover:bg-white/[0.08] flex items-center gap-2 cursor-pointer"
                      >
                        <Flag size={13} />
                        <span>Denunciar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onBlock(post.author_id);
                        }}
                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-medium text-[var(--color-veronna-bordo)] hover:bg-[var(--color-veronna-bordo)]/10 flex items-center gap-2 cursor-pointer"
                      >
                        <Ban size={13} />
                        <span>Bloquear autor</span>
                      </button>
                    </>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onDelete(post.id);
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl text-xs font-medium text-[var(--color-veronna-bordo)] hover:bg-[var(--color-veronna-bordo)]/10 flex items-center gap-2 cursor-pointer"
                    >
                      <Trash2 size={13} />
                      <span>Excluir</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 mt-2">
            {post.is_pinned && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--tess-accent)]/12 text-[var(--color-atelier-grafite)] text-[10px] font-bold">
                <Pin size={10} /> Fixado
              </span>
            )}
            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${typeMeta.tone}`}>
              {typeMeta.label}
              {post.partnership_mode && ` · ${post.partnership_mode === "oferecendo" ? "Oferece" : "Busca"}`}
            </span>
            {post.is_resolved && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                <CheckCircle2 size={10} /> Resolvida
              </span>
            )}
          </div>

          {post.title && (
            <h3 className="font-elegant text-xl sm:text-2xl text-[var(--color-atelier-grafite)] leading-snug mt-2">
              {post.title}
            </h3>
          )}

          <p className="text-[14px] leading-relaxed text-[var(--color-atelier-grafite)]/90 whitespace-pre-line mt-1.5">
            {post.text_content}
          </p>

          {(post.project_stage || (post.feedback_aspects && post.feedback_aspects.length > 0)) && (
            <div className="mt-2.5 p-3 rounded-2xl bg-[var(--color-atelier-creme)]/60 dark:bg-white/[0.04] border border-[var(--panel-border)] flex flex-col gap-1.5">
              {post.project_stage && (
                <p className="text-[11px] font-semibold text-[var(--color-atelier-grafite)]/75">
                  Estágio: <span className="text-[var(--color-atelier-terracota)]">{post.project_stage}</span>
                </p>
              )}
              {post.feedback_aspects && post.feedback_aspects.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {post.feedback_aspects.map((asp) => (
                    <span
                      key={asp}
                      className="px-2 py-0.5 rounded-md bg-[var(--panel-bg)] border border-[var(--panel-border)] text-[10px] font-semibold text-[var(--color-atelier-grafite)]/75"
                    >
                      {asp}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {post.image_url && (
            <div
              onDoubleClick={triggerDoubleTapLike}
              onTouchEnd={handleMediaTouchEnd}
              className="relative mt-3 overflow-hidden rounded-2xl border border-[var(--panel-border)] bg-black/5 max-h-[520px] select-none cursor-pointer"
            >
              <img
                src={normalizeImageUrl(post.image_url)}
                alt={post.title || "Imagem da publicação"}
                className="w-full max-h-[520px] object-cover aspect-[4/5]"
                loading="lazy"
              />
              <AnimatePresence>
                {burstVisible && (
                  <motion.div
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: 1.15, opacity: 1 }}
                    exit={{ scale: 1.4, opacity: 0 }}
                    transition={{ duration: 0.28 }}
                    className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/15"
                  >
                    <Heart size={76} className="fill-[#FAF7F2] text-[#FAF7F2] drop-shadow-lg" />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {post.topic_tags && post.topic_tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2.5">
              {post.topic_tags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onSelectTag(tag)}
                  className="text-[11px] font-semibold text-[var(--color-atelier-terracota)] hover:underline cursor-pointer"
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}

          {post.post_type === "parceria" && !isOwner && (
            <button
              type="button"
              onClick={() => onOpenDm(post.author_id, `Parceria: ${post.title || post.text_content.slice(0, 48)}`)}
              className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-xs font-bold cursor-pointer"
            >
              <MessageCircle size={13} />
              <span>Conversar por DM</span>
            </button>
          )}

          {/* Barra de ações tátil */}
          <div className="mt-3 pt-2.5 border-t border-[var(--panel-border)] flex items-center justify-between gap-2">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => onToggleLike(post.id)}
                className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-transform active:scale-125 cursor-pointer ${
                  post.is_liked_by_me
                    ? "text-[var(--color-veronna-bordo)]"
                    : "text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-veronna-bordo)]"
                }`}
              >
                <Heart size={17} className={post.is_liked_by_me ? "fill-current" : ""} />
                <span className="tabular-nums">{likesCount}</span>
              </button>

              <button
                type="button"
                onClick={() => setCommentsOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-atelier-terracota)] cursor-pointer"
              >
                <MessageCircle size={17} />
                <span className="tabular-nums">{commentsCount}</span>
              </button>

              <button
                type="button"
                onClick={() => void handleShare()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-atelier-grafite)] cursor-pointer"
                aria-label="Compartilhar"
              >
                <Share2 size={16} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => onToggleSave(post.id)}
              className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                post.is_saved_by_me
                  ? "text-[var(--color-atelier-terracota)] bg-[var(--color-atelier-terracota)]/12"
                  : "text-[var(--color-atelier-grafite)]/60 hover:text-[var(--color-atelier-grafite)]"
              }`}
              aria-label="Salvar publicação"
            >
              <Bookmark size={16} className={post.is_saved_by_me ? "fill-current" : ""} />
            </button>
          </div>

          {commentsOpen && (
            <VenetoCommentThread
              postId={post.id}
              currentUserId={currentUserId}
              canMarkSolution={canMarkSolution}
              onCommentAdded={onCommentAdded}
              onSolutionMarked={onSolutionMarked}
              onRecognize={(toUserId, commentId) => onRecognize(toUserId, post.id, commentId)}
              onNotify={onNotify}
            />
          )}
        </div>
      </div>
    </article>
  );
}
