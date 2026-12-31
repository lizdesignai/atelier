"use client";

import { useState } from "react";
import {
  Bookmark,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  X,
} from "lucide-react";
import type { VenetoEvent, VenetoEventMessage, VenetoStudioContent } from "@/lib/veneto/types";

interface VenetoStudioAndEventsViewProps {
  events: VenetoEvent[];
  studioContents: VenetoStudioContent[];
  isAdminOrGestor: boolean;
  onEventUpdated: (event: VenetoEvent) => void;
  onEventCreated: (event: VenetoEvent) => void;
  onStudioUpdated: (content: VenetoStudioContent) => void;
  onStudioCreated: (content: VenetoStudioContent) => void;
  onNotify: (msg: string) => void;
}

export function VenetoStudioAndEventsView({
  events,
  studioContents,
  isAdminOrGestor,
  onEventUpdated,
  onEventCreated,
  onStudioUpdated,
  onStudioCreated,
  onNotify,
}: VenetoStudioAndEventsViewProps) {
  const [openEventChatId, setOpenEventChatId] = useState<string | null>(null);
  const [chatDraft, setChatDraft] = useState("");
  const [expandedStudioId, setExpandedStudioId] = useState<string | null>(null);
  const [newEventOpen, setNewEventOpen] = useState(false);
  const [newStudioOpen, setNewStudioOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [eventForm, setEventForm] = useState({ title: "", subtitle: "", description: "", starts_at: "", meeting_url: "" });
  const [studioForm, setStudioForm] = useState({ title: "", summary: "", principle: "", practical_example: "", application_prompt: "", reading_time_minutes: 4 });

  const toggleRsvp = async (ev: VenetoEvent) => {
    try {
      const res = await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggle_rsvp", event_id: ev.id }),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error("Falha ao confirmar presença.");
      const data = (await res.json()) as { rsvped: boolean };
      onEventUpdated({ ...ev, is_rsvped: data.rsvped, rsvp_count: Math.max(0, ev.rsvp_count + (data.rsvped ? 1 : -1)) });
    } catch (err) {
      console.warn("[VenetoStudio] rsvp:", err);
      onNotify("Não foi possível atualizar sua presença.");
    }
  };

  const sendEventMessage = async (ev: VenetoEvent) => {
    if (!chatDraft.trim()) return;
    try {
      const res = await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send_event_message", event_id: ev.id, content: chatDraft.trim() }),
        signal: AbortSignal.timeout(15000),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: VenetoEventMessage };
      if (!res.ok || !data.message) throw new Error("Erro ao enviar.");
      onEventUpdated({ ...ev, messages: [...(ev.messages || []), data.message] });
      setChatDraft("");
    } catch (err) {
      console.warn("[VenetoStudio] event msg:", err);
      onNotify("Erro ao enviar mensagem.");
    }
  };

  const recordStudioAction = async (item: VenetoStudioContent, kind: "save" | "apply") => {
    try {
      const res = await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "record_studio_action", content_id: item.id, kind }),
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) throw new Error("Falha ao registrar.");
      onStudioUpdated({
        ...item,
        saves_count: Number(item.saves_count || 0) + (kind === "save" ? 1 : 0),
        applications_count: Number(item.applications_count || 0) + (kind === "apply" ? 1 : 0),
      });
      onNotify(kind === "apply" ? "Aplicação registrada!" : "Material salvo.");
    } catch (err) {
      console.warn("[VenetoStudio] action:", err);
    }
  };

  const createEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create_event", ...eventForm }),
        signal: AbortSignal.timeout(15000),
      });
      const data = (await res.json().catch(() => ({}))) as { event?: VenetoEvent };
      if (!res.ok || !data.event) throw new Error("Erro ao agendar encontro.");
      onEventCreated(data.event);
      setNewEventOpen(false);
      setEventForm({ title: "", subtitle: "", description: "", starts_at: "", meeting_url: "" });
      onNotify("Encontro agendado.");
    } catch (err) {
      console.warn("[VenetoStudio] createEvent:", err);
      onNotify("Erro ao agendar encontro.");
    } finally {
      setSaving(false);
    }
  };

  const createStudio = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create_studio_content", ...studioForm }),
        signal: AbortSignal.timeout(15000),
      });
      const data = (await res.json().catch(() => ({}))) as { studioContent?: VenetoStudioContent };
      if (!res.ok || !data.studioContent) throw new Error("Erro ao publicar nota.");
      onStudioCreated(data.studioContent);
      setNewStudioOpen(false);
      setStudioForm({ title: "", summary: "", principle: "", practical_example: "", application_prompt: "", reading_time_minutes: 4 });
      onNotify("Nota publicada no Estúdio.");
    } catch (err) {
      console.warn("[VenetoStudio] createStudio:", err);
      onNotify("Erro ao publicar nota.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Encontros */}
      <section className="rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar size={16} className="text-[var(--color-atelier-terracota)]" />
            <h2 className="font-elegant text-2xl text-[var(--color-atelier-grafite)]">Encontros</h2>
          </div>
          {isAdminOrGestor && (
            <button type="button" onClick={() => setNewEventOpen(true)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-[11px] font-bold cursor-pointer">
              <Plus size={13} /> Agendar
            </button>
          )}
        </div>

        {events.length === 0 ? (
          <p className="text-xs text-[var(--color-atelier-grafite)]/60">Nenhum encontro agendado no momento.</p>
        ) : (
          <div className="flex flex-col gap-2.5">
            {events.map((ev) => {
              const isOpen = openEventChatId === ev.id;
              return (
                <div key={ev.id} className="p-3.5 rounded-2xl bg-[var(--color-atelier-creme)]/65 dark:bg-white/[0.04] border border-[var(--panel-border)] flex flex-col gap-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-atelier-terracota)]">
                        {new Date(ev.starts_at).toLocaleString("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
                      </p>
                      <h3 className="font-elegant text-lg text-[var(--color-atelier-grafite)]">{ev.title}</h3>
                      {ev.subtitle && <p className="text-xs text-[var(--color-atelier-grafite)]/70">{ev.subtitle}</p>}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void toggleRsvp(ev)}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold cursor-pointer ${
                          ev.is_rsvped
                            ? "bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                            : "bg-[var(--tess-accent)] text-[var(--tess-on-accent)]"
                        }`}
                      >
                        {ev.is_rsvped ? "Confirmado" : "Participar"} ({ev.rsvp_count})
                      </button>
                      {ev.meeting_url && (
                        <a href={ev.meeting_url} target="_blank" rel="noreferrer" className="p-1.5 rounded-full border border-[var(--panel-border)]" aria-label="Abrir sala">
                          <ExternalLink size={13} />
                        </a>
                      )}
                      <button type="button" onClick={() => setOpenEventChatId(isOpen ? null : ev.id)} className="p-1.5 rounded-full border border-[var(--panel-border)] cursor-pointer" aria-label="Chat do encontro">
                        <MessageSquare size={13} />
                      </button>
                    </div>
                  </div>
                  {isOpen && (
                    <div className="pt-2 border-t border-[var(--panel-border)] flex flex-col gap-2">
                      <div className="max-h-40 overflow-y-auto custom-scrollbar flex flex-col gap-1.5">
                        {(ev.messages || []).length === 0 ? (
                          <p className="text-[11px] text-[var(--color-atelier-grafite)]/50">Sem mensagens ainda.</p>
                        ) : (
                          ev.messages.map((m) => (
                            <p key={m.id} className="text-xs text-[var(--color-atelier-grafite)]/85">
                              <strong>{m.profiles?.nome?.split(" ")[0] || "Membro"}:</strong> {m.content}
                            </p>
                          ))
                        )}
                      </div>
                      <div className="flex gap-2">
                        <input value={chatDraft} onChange={(e) => setChatDraft(e.target.value)} placeholder="Enviar mensagem..." className="flex-1 px-3 py-1.5 rounded-full bg-[var(--panel-bg)] border border-[var(--panel-border)] text-base sm:text-xs outline-none" />
                        <button type="button" onClick={() => void sendEventMessage(ev)} className="p-2 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] cursor-pointer" aria-label="Enviar">
                          <Send size={13} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Estúdio */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <BookOpen size={16} className="text-[var(--color-atelier-terracota)]" />
            <h2 className="font-elegant text-2xl text-[var(--color-atelier-grafite)]">Estúdio Veronna</h2>
          </div>
          {isAdminOrGestor && (
            <button type="button" onClick={() => setNewStudioOpen(true)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--color-atelier-terracota)] text-[#FAF7F2] text-[11px] font-bold cursor-pointer">
              <Plus size={13} /> Nova Nota
            </button>
          )}
        </div>

        {studioContents.length === 0 ? (
          <div className="rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-8 text-center text-xs text-[var(--color-atelier-grafite)]/60">
            Nenhum material editorial publicado ainda.
          </div>
        ) : (
          <div className="grid gap-3">
            {studioContents.map((item) => {
              const expanded = expandedStudioId === item.id;
              return (
                <article key={item.id} className="rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-4 sm:p-5 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-atelier-terracota)]">
                      {item.ecosystem_pillar || "Identidade"}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10.5px] text-[var(--color-atelier-grafite)]/55">
                      <Clock size={11} /> {item.reading_time_minutes || 4} min
                    </span>
                  </div>
                  <h3 className="font-elegant text-xl sm:text-2xl text-[var(--color-atelier-grafite)] leading-snug">{item.title}</h3>
                  <p className="text-[13.5px] text-[var(--color-atelier-grafite)]/80 leading-relaxed">{item.summary}</p>

                  {expanded && (
                    <div className="flex flex-col gap-2 pt-2 border-t border-[var(--panel-border)] text-xs text-[var(--color-atelier-grafite)]/85">
                      {item.principle && <p><strong>Princípio:</strong> {item.principle}</p>}
                      {item.practical_example && <p><strong>Exemplo prático:</strong> {item.practical_example}</p>}
                      {item.application_prompt && <p><strong>Como aplicar:</strong> {item.application_prompt}</p>}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--panel-border)]">
                    <button type="button" onClick={() => setExpandedStudioId(expanded ? null : item.id)} className="inline-flex items-center gap-1 text-xs font-bold text-[var(--color-atelier-terracota)] cursor-pointer">
                      {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      <span>{expanded ? "Recolher" : "Ler síntese"}</span>
                    </button>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => void recordStudioAction(item, "save")} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[var(--panel-border)] text-[11px] font-semibold cursor-pointer">
                        <Bookmark size={12} /> {item.saves_count || 0}
                      </button>
                      <button type="button" onClick={() => void recordStudioAction(item, "apply")} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-emerald-600/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 text-[11px] font-bold cursor-pointer">
                        <CheckCircle2 size={12} /> Apliquei ({item.applications_count || 0})
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {newEventOpen && (
        <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-sm">
          <form onSubmit={createEvent} className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-5 flex flex-col gap-3">
            <div className="flex justify-between items-center">
              <h3 className="font-elegant text-2xl">Agendar Encontro</h3>
              <button type="button" onClick={() => setNewEventOpen(false)} className="cursor-pointer"><X size={18} /></button>
            </div>
            <input required placeholder="Título" value={eventForm.title} onChange={(e) => setEventForm((f) => ({ ...f, title: e.target.value }))} className="px-3.5 py-2 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-xs outline-none" />
            <input placeholder="Subtítulo" value={eventForm.subtitle} onChange={(e) => setEventForm((f) => ({ ...f, subtitle: e.target.value }))} className="px-3.5 py-2 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-xs outline-none" />
            <input type="datetime-local" required value={eventForm.starts_at} onChange={(e) => setEventForm((f) => ({ ...f, starts_at: e.target.value }))} className="px-3.5 py-2 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-xs outline-none" />
            <input placeholder="Link da reunião (https://...)" value={eventForm.meeting_url} onChange={(e) => setEventForm((f) => ({ ...f, meeting_url: e.target.value }))} className="px-3.5 py-2 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-xs outline-none" />
            <button type="submit" disabled={saving} className="mt-1 py-2.5 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
              {saving && <Loader2 size={14} className="animate-spin" />} Salvar Encontro
            </button>
          </form>
        </div>
      )}

      {newStudioOpen && (
        <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-sm">
          <form onSubmit={createStudio} className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-5 flex flex-col gap-3 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h3 className="font-elegant text-2xl">Nova Nota do Estúdio</h3>
              <button type="button" onClick={() => setNewStudioOpen(false)} className="cursor-pointer"><X size={18} /></button>
            </div>
            <input required placeholder="Título" value={studioForm.title} onChange={(e) => setStudioForm((f) => ({ ...f, title: e.target.value }))} className="px-3.5 py-2 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-xs outline-none" />
            <textarea required rows={2} placeholder="Resumo editorial" value={studioForm.summary} onChange={(e) => setStudioForm((f) => ({ ...f, summary: e.target.value }))} className="px-3.5 py-2 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-xs outline-none resize-none" />
            <textarea rows={2} placeholder="Princípio central" value={studioForm.principle} onChange={(e) => setStudioForm((f) => ({ ...f, principle: e.target.value }))} className="px-3.5 py-2 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-xs outline-none resize-none" />
            <textarea rows={2} placeholder="Exemplo prático" value={studioForm.practical_example} onChange={(e) => setStudioForm((f) => ({ ...f, practical_example: e.target.value }))} className="px-3.5 py-2 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-xs outline-none resize-none" />
            <textarea rows={2} placeholder="Prompt de aplicação" value={studioForm.application_prompt} onChange={(e) => setStudioForm((f) => ({ ...f, application_prompt: e.target.value }))} className="px-3.5 py-2 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-xs outline-none resize-none" />
            <button type="submit" disabled={saving} className="mt-1 py-2.5 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
              {saving && <Loader2 size={14} className="animate-spin" />} Publicar Nota
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
