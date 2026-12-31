"use client";

import { useState } from "react";
import {
  Briefcase,
  DollarSign,
  Handshake,
  Loader2,
  MapPin,
  MessageSquare,
  Plus,
  Search,
  Send,
  Users,
  X,
} from "lucide-react";
import { normalizeImageUrl, handleAvatarError } from "@/lib/imageUtils";
import { formatSocialTime } from "@/lib/veneto/feedAlgorithm";
import type { VenetoMember, VenetoPitch } from "@/lib/veneto/types";

interface VenetoOpportunitiesViewProps {
  pitches: VenetoPitch[];
  currentUser: VenetoMember | null;
  onPitchCreated: (pitch: VenetoPitch) => void;
  onNotify: (msg: string) => void;
}

export function VenetoOpportunitiesView({
  pitches,
  currentUser,
  onPitchCreated,
  onNotify,
}: VenetoOpportunitiesViewProps) {
  const [activeTab, setActiveTab] = useState<"demand" | "offer">("demand");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    type: "demand" as "demand" | "offer",
    title: "",
    company: "",
    location: "",
    budget: "",
    description: "",
    tags: "",
  });

  const demandCount = pitches.filter((p) => p.type === "demand").length;
  const offerCount = pitches.filter((p) => p.type === "offer").length;
  const q = search.trim().toLowerCase();

  const filtered = pitches.filter(
    (p) =>
      p.type === activeTab &&
      (!q ||
        p.title?.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q) ||
        p.company?.toLowerCase().includes(q) ||
        (p.tags || []).some((t) => t.toLowerCase().includes(q))),
  );

  const handleInterest = async (pitch: VenetoPitch) => {
    if (pitch.author_id === currentUser?.id) {
      onNotify("Esta é a sua própria oportunidade.");
      return;
    }
    setSendingId(pitch.id);
    try {
      const res = await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "express_pitch_interest", pitch_id: pitch.id }),
        signal: AbortSignal.timeout(15000),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Falha ao enviar interesse.");
      onNotify("Interesse enviado por DM e notificação.");
    } catch (err) {
      console.warn("[VenetoOpportunitiesView] erro interesse:", err);
      onNotify(err instanceof Error ? err.message : "Erro ao enviar interesse.");
    } finally {
      setSendingId(null);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim()) {
      onNotify("Preencha título e descrição.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_pitch",
          type: form.type,
          title: form.title.trim(),
          company: form.company.trim() || currentUser?.empresa || "",
          location: form.location.trim(),
          budget: form.budget.trim(),
          description: form.description.trim(),
          tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
        }),
        signal: AbortSignal.timeout(15000),
      });
      const data = (await res.json().catch(() => ({}))) as { pitch?: VenetoPitch; error?: string };
      if (!res.ok || !data.pitch) throw new Error(data.error || "Erro ao publicar.");
      onPitchCreated(data.pitch);
      setActiveTab(form.type);
      setModalOpen(false);
      setForm({ type: "demand", title: "", company: "", location: "", budget: "", description: "", tags: "" });
      onNotify("Oportunidade publicada.");
    } catch (err) {
      console.warn("[VenetoOpportunitiesView] erro criar:", err);
      onNotify(err instanceof Error ? err.message : "Erro ao publicar.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="flex flex-col gap-3">
      <div className="rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-3.5 sm:p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveTab("demand")}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold cursor-pointer ${
                activeTab === "demand"
                  ? "bg-[var(--tess-accent)] text-[var(--tess-on-accent)]"
                  : "bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.05] border border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/75"
              }`}
            >
              <Users size={13} />
              <span>Buscando ({demandCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("offer")}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold cursor-pointer ${
                activeTab === "offer"
                  ? "bg-[var(--tess-accent)] text-[var(--tess-on-accent)]"
                  : "bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.05] border border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/75"
              }`}
            >
              <Briefcase size={13} />
              <span>Oferecendo ({offerCount})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--color-atelier-terracota)] text-[#FAF7F2] text-xs font-bold cursor-pointer"
          >
            <Plus size={14} />
            <span className="hidden sm:inline">Nova</span>
          </button>
        </div>

        <div className="relative">
          <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-atelier-grafite)]/45" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar por nicho, competência ou marca..."
            className="w-full pl-9 pr-3 py-2 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.05] border border-[var(--panel-border)] text-base sm:text-xs text-[var(--color-atelier-grafite)] outline-none"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-10 text-center">
          <Handshake size={28} className="mx-auto text-[var(--color-atelier-grafite)]/30 mb-2" />
          <p className="font-elegant text-xl text-[var(--color-atelier-grafite)]">Nenhuma oportunidade neste filtro.</p>
          <p className="text-xs text-[var(--color-atelier-grafite)]/60 mt-1">Publique uma busca ou oferta para a rede.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((pitch) => (
            <article
              key={pitch.id}
              className="relative overflow-hidden rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-4 sm:p-5 flex flex-col gap-3"
            >
              <div
                className={`absolute left-0 top-0 bottom-0 w-1 ${
                  pitch.type === "demand" ? "bg-sky-500" : "bg-[var(--color-atelier-terracota)]"
                }`}
              />
              <div className="flex items-center gap-3 pl-2">
                <div className="w-10 h-10 rounded-xl overflow-hidden bg-[var(--tess-accent)] text-[var(--tess-on-accent)] flex items-center justify-center font-elegant text-base shrink-0">
                  {pitch.profiles?.avatar_url ? (
                    <img
                      src={normalizeImageUrl(pitch.profiles.avatar_url)}
                      alt={pitch.profiles.nome || "Autor"}
                      className="w-full h-full object-cover"
                      onError={(e) => handleAvatarError(e, pitch.profiles?.nome)}
                    />
                  ) : (
                    pitch.profiles?.nome?.charAt(0) || "A"
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[var(--color-atelier-grafite)] truncate">
                    {pitch.company || pitch.profiles?.nome || "Membro Vêneto"}
                  </p>
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/55">
                    {pitch.profiles?.nome || "Membro"} · {formatSocialTime(pitch.created_at)}
                  </p>
                </div>
              </div>

              <div className="pl-2 flex flex-col gap-2">
                <h3 className="font-elegant text-xl sm:text-2xl text-[var(--color-atelier-grafite)] leading-tight">
                  {pitch.title}
                </h3>
                <div className="flex flex-wrap gap-2">
                  {pitch.location && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.05] border border-[var(--panel-border)] text-[10.5px] font-semibold">
                      <MapPin size={11} /> {pitch.location}
                    </span>
                  )}
                  {pitch.budget && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 text-[10.5px] font-semibold">
                      <DollarSign size={11} /> {pitch.budget}
                    </span>
                  )}
                </div>
                <p className="text-[13.5px] text-[var(--color-atelier-grafite)]/85 leading-relaxed whitespace-pre-line">
                  {pitch.description}
                </p>
                {pitch.tags && pitch.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {pitch.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded-lg bg-[var(--color-atelier-terracota)]/10 text-[var(--color-atelier-terracota)] text-[10px] font-bold"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {pitch.author_id !== currentUser?.id && (
                <div className="pl-2 pt-2 border-t border-[var(--panel-border)] flex justify-end">
                  <button
                    type="button"
                    disabled={sendingId === pitch.id}
                    onClick={() => void handleInterest(pitch)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-xs font-bold disabled:opacity-50 cursor-pointer"
                  >
                    {sendingId === pitch.id ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <MessageSquare size={13} />
                    )}
                    <span>Tenho interesse</span>
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-sm">
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-5 max-h-[90vh] overflow-y-auto custom-scrollbar">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--panel-border)]">
              <h3 className="font-elegant text-2xl text-[var(--color-atelier-grafite)]">Nova Oportunidade B2B</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-full cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreate} className="flex flex-col gap-3 mt-4">
              <div className="grid grid-cols-2 gap-2">
                {(["demand", "offer"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, type: t }))}
                    className={`py-2.5 rounded-2xl text-xs font-bold border cursor-pointer ${
                      form.type === t
                        ? "bg-[var(--tess-accent)] text-[var(--tess-on-accent)] border-transparent"
                        : "border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/70"
                    }`}
                  >
                    {t === "demand" ? "Buscando" : "Oferecendo"}
                  </button>
                ))}
              </div>
              <input required placeholder="Título da oportunidade" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} className="px-3.5 py-2.5 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-xs outline-none" />
              <div className="grid sm:grid-cols-2 gap-2">
                <input placeholder="Empresa / Marca" value={form.company} onChange={(e) => setForm((f) => ({ ...f, company: e.target.value }))} className="px-3.5 py-2.5 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-xs outline-none" />
                <input placeholder="Localização (ex.: Remoto)" value={form.location} onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))} className="px-3.5 py-2.5 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-xs outline-none" />
              </div>
              <input placeholder="Orçamento (ex.: Negociável)" value={form.budget} onChange={(e) => setForm((f) => ({ ...f, budget: e.target.value }))} className="px-3.5 py-2.5 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-xs outline-none" />
              <textarea required rows={3} placeholder="Descreva escopo, prazo e perfil ideal..." value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className="px-3.5 py-2.5 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-xs outline-none resize-none" />
              <input placeholder="Tags separadas por vírgula" value={form.tags} onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))} className="px-3.5 py-2.5 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-xs outline-none" />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-full text-xs font-bold text-[var(--color-atelier-grafite)]/70 cursor-pointer">Cancelar</button>
                <button type="submit" disabled={submitting} className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-xs font-bold disabled:opacity-50 cursor-pointer">
                  {submitting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                  <span>Publicar</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
