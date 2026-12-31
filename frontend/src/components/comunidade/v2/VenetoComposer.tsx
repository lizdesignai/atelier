"use client";

import { useState, useRef } from "react";
import { Image as ImageIcon, Loader2, Send, X } from "lucide-react";
import { normalizeImageUrl, handleAvatarError } from "@/lib/imageUtils";
import { uploadVenetoImage } from "@/lib/veneto/uploadClient";
import {
  VENETO_FEEDBACK_ASPECTS,
  VENETO_POST_TYPES,
  VENETO_TOPIC_TAGS,
  type VenetoMember,
  type VenetoPost,
  type VenetoPostType,
} from "@/lib/veneto/types";

interface VenetoComposerProps {
  currentUser: VenetoMember | null;
  defaultType?: VenetoPostType;
  isAdminOrGestor: boolean;
  onPostCreated: (post: VenetoPost) => void;
  onNotify: (msg: string) => void;
}

export function VenetoComposer({
  currentUser,
  defaultType = "discussao",
  isAdminOrGestor,
  onPostCreated,
  onNotify,
}: VenetoComposerProps) {
  const [expanded, setExpanded] = useState(false);
  const [postType, setPostType] = useState<VenetoPostType>(defaultType);
  const [title, setTitle] = useState("");
  const [textContent, setTextContent] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [projectStage, setProjectStage] = useState("");
  const [feedbackAspects, setFeedbackAspects] = useState<string[]>([]);
  const [partnershipMode, setPartnershipMode] = useState<"buscando" | "oferecendo">("buscando");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const availableTypes = VENETO_POST_TYPES.filter((t) => !t.adminOnly || isAdminOrGestor);
  const activeTypeMeta = availableTypes.find((t) => t.id === postType) || availableTypes[0];

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setExpanded(true);
    const reader = new FileReader();
    reader.onloadend = () => setImagePreview(String(reader.result || ""));
    reader.readAsDataURL(file);
  };

  const clearImage = () => {
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : prev.length < 3 ? [...prev, tag] : prev,
    );
  };

  const toggleAspect = (aspect: string) => {
    setFeedbackAspects((prev) =>
      prev.includes(aspect) ? prev.filter((a) => a !== aspect) : [...prev, aspect],
    );
  };

  const resetForm = () => {
    setTitle("");
    setTextContent("");
    setSelectedTags([]);
    setProjectStage("");
    setFeedbackAspects([]);
    clearImage();
    setExpanded(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textContent.trim() && !title.trim()) {
      onNotify("Escreva sua publicação antes de enviar.");
      return;
    }

    setIsSubmitting(true);
    try {
      let imageUrl: string | null = null;
      if (imageFile) {
        imageUrl = await uploadVenetoImage(imageFile, "community_images");
      }

      const groupSlug =
        postType === "duvida"
          ? "trocas"
          : postType === "feedback"
            ? "laboratorio"
            : "agora";

      const res = await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "publish_post",
          post_type: postType,
          group_slug: groupSlug,
          title: title.trim(),
          text_content: textContent.trim(),
          image_url: imageUrl,
          topic_tags: selectedTags,
          project_stage: postType === "feedback" ? projectStage.trim() || null : null,
          feedback_aspects: postType === "feedback" ? feedbackAspects : [],
          partnership_mode: postType === "parceria" ? partnershipMode : null,
          consent_confirmed: true,
        }),
        signal: AbortSignal.timeout(30000),
      });

      const data = (await res.json().catch(() => ({}))) as { post?: VenetoPost; error?: string };
      if (!res.ok || !data.post) {
        throw new Error(data.error || "Não foi possível publicar.");
      }

      onPostCreated(data.post);
      resetForm();
      onNotify("Publicação enviada para a rede.");
    } catch (err) {
      console.warn("[VenetoComposer] erro ao publicar:", err);
      onNotify(err instanceof Error ? err.message : "Erro ao publicar.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-3.5 sm:p-4 backdrop-blur-xl">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {!expanded ? (
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full overflow-hidden border border-[var(--panel-border)] bg-[var(--tess-accent)] text-[var(--tess-on-accent)] flex items-center justify-center font-elegant text-base shrink-0">
            {currentUser?.avatar_url ? (
              <img
                src={normalizeImageUrl(currentUser.avatar_url)}
                alt={currentUser.nome || "Você"}
                className="w-full h-full object-cover"
                onError={(e) => handleAvatarError(e, currentUser.nome)}
              />
            ) : (
              currentUser?.nome?.charAt(0) || "V"
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              setPostType(defaultType);
              setExpanded(true);
            }}
            className="flex-1 text-left px-3.5 py-2.5 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.05] border border-[var(--panel-border)] text-sm text-[var(--color-atelier-grafite)]/55 hover:text-[var(--color-atelier-grafite)]/85 transition-colors truncate cursor-pointer"
          >
            {activeTypeMeta.placeholder}
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="p-2.5 rounded-full bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.05] border border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/75 hover:text-[var(--color-atelier-terracota)] transition-colors cursor-pointer shrink-0"
            aria-label="Adicionar imagem"
          >
            <ImageIcon size={17} />
          </button>
          <button
            type="button"
            onClick={() => {
              setPostType(defaultType);
              setExpanded(true);
            }}
            className="hidden sm:inline-flex px-4 py-2 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-xs font-bold cursor-pointer shrink-0"
          >
            Publicar
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] uppercase tracking-[0.18em] font-bold text-[var(--color-atelier-terracota)]">
              Nova publicação
            </span>
            <button
              type="button"
              onClick={resetForm}
              className="p-1.5 rounded-full text-[var(--color-atelier-grafite)]/60 hover:text-[var(--color-atelier-grafite)] cursor-pointer"
              aria-label="Fechar composer"
            >
              <X size={16} />
            </button>
          </div>

          <div className="flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-1.5">
            {availableTypes.map((type) => {
              const active = postType === type.id;
              return (
                <button
                  key={type.id}
                  type="button"
                  onClick={() => setPostType(type.id)}
                  className={`shrink-0 whitespace-nowrap px-3 py-1.5 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                    active
                      ? "bg-[var(--tess-accent)] text-[var(--tess-on-accent)] border-transparent"
                      : "bg-[var(--color-atelier-creme)]/70 dark:bg-white/[0.05] border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/70"
                  }`}
                >
                  {type.shortLabel}
                </button>
              );
            })}
          </div>

          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Título editorial (opcional)"
            className="w-full px-3.5 py-2 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.05] border border-[var(--panel-border)] text-base sm:text-sm font-elegant text-[var(--color-atelier-grafite)] placeholder:text-[var(--color-atelier-grafite)]/45 outline-none focus:border-[var(--color-atelier-terracota)]/50"
          />

          <textarea
            rows={4}
            value={textContent}
            onChange={(e) => setTextContent(e.target.value)}
            placeholder={activeTypeMeta.placeholder}
            className="w-full px-3.5 py-2.5 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.05] border border-[var(--panel-border)] text-base sm:text-sm text-[var(--color-atelier-grafite)] placeholder:text-[var(--color-atelier-grafite)]/45 outline-none focus:border-[var(--color-atelier-terracota)]/50 resize-none"
          />

          {postType === "parceria" && (
            <div className="flex items-center gap-2">
              {(["buscando", "oferecendo"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPartnershipMode(mode)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
                    partnershipMode === mode
                      ? "bg-[var(--color-atelier-terracota)] text-[#FAF7F2] border-transparent"
                      : "border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/70"
                  }`}
                >
                  {mode === "buscando" ? "Estou buscando" : "Estou oferecendo"}
                </button>
              ))}
            </div>
          )}

          {postType === "feedback" && (
            <div className="flex flex-col gap-2 p-3 rounded-2xl bg-[var(--color-atelier-creme)]/60 dark:bg-white/[0.04] border border-[var(--panel-border)]">
              <input
                type="text"
                value={projectStage}
                onChange={(e) => setProjectStage(e.target.value)}
                placeholder="Estágio do projeto (ex.: Rascunho, Lançamento, Redesign)"
                className="w-full px-3 py-1.5 rounded-xl bg-[var(--panel-bg)] border border-[var(--panel-border)] text-base sm:text-xs text-[var(--color-atelier-grafite)] outline-none"
              />
              <div className="flex flex-wrap gap-1.5">
                {VENETO_FEEDBACK_ASPECTS.map((aspect) => {
                  const active = feedbackAspects.includes(aspect);
                  return (
                    <button
                      key={aspect}
                      type="button"
                      onClick={() => toggleAspect(aspect)}
                      className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold border cursor-pointer ${
                        active
                          ? "bg-[var(--color-atelier-terracota)] text-[#FAF7F2] border-transparent"
                          : "border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/70"
                      }`}
                    >
                      {aspect}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {imagePreview && (
            <div className="relative w-fit max-w-full overflow-hidden rounded-2xl border border-[var(--panel-border)]">
              <img
                src={imagePreview}
                alt="Pré-visualização"
                className="max-h-72 aspect-[4/5] object-cover"
              />
              <button
                type="button"
                onClick={clearImage}
                className="absolute top-2 right-2 p-1.5 rounded-full bg-black/65 text-[#FAF7F2] cursor-pointer"
                aria-label="Remover imagem"
              >
                <X size={14} />
              </button>
            </div>
          )}

          <div className="flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-1.5">
            {VENETO_TOPIC_TAGS.map((tag) => {
              const active = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggleTag(tag)}
                  className={`shrink-0 whitespace-nowrap px-2.5 py-1 rounded-lg text-[10.5px] font-semibold border cursor-pointer ${
                    active
                      ? "bg-[var(--color-atelier-terracota)]/15 text-[var(--color-atelier-terracota)] border-[var(--color-atelier-terracota)]/40"
                      : "border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/60"
                  }`}
                >
                  #{tag}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--panel-border)]">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[var(--panel-border)] text-xs font-semibold text-[var(--color-atelier-grafite)]/80 hover:text-[var(--color-atelier-terracota)] cursor-pointer"
            >
              <ImageIcon size={15} />
              <span>Foto</span>
            </button>

            <button
              type="submit"
              disabled={isSubmitting || (!textContent.trim() && !title.trim())}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-xs font-bold disabled:opacity-45 cursor-pointer"
            >
              {isSubmitting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              <span>Publicar</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
