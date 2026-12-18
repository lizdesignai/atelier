"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronDown, Loader2, Mail, Plus, RefreshCw, Send, Tag, Trash2, Users } from "lucide-react";
import type { CrmEmailCampaign, CrmTag } from "@/lib/clients/types";
import type { AudienceRecipient, SmartSegmentSummary } from "@/lib/clients/clientSmartSegments";
import { ClientTagBadge } from "@/components/clientes/ClientTagBadge";
import { SmartSegmentsGrid } from "@/components/clientes/campaigns/SmartSegmentsGrid";

const toast = (msg: string) => window.dispatchEvent(new CustomEvent("showToast", { detail: msg }));

export default function ClientesCampanhasPage() {
  const [tags, setTags] = useState<CrmTag[]>([]);
  const [campaigns, setCampaigns] = useState<CrmEmailCampaign[]>([]);
  const [smartSegments, setSmartSegments] = useState<SmartSegmentSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [newTagName, setNewTagName] = useState("");
  const [newTagColor, setNewTagColor] = useState("#142C48");
  const [tagsExpanded, setTagsExpanded] = useState(false);

  const [smartSegmentKey, setSmartSegmentKey] = useState<string | null>(null);
  const [audienceType, setAudienceType] = useState<"clients" | "leads" | "all">("clients");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [tagMatchMode, setTagMatchMode] = useState<"any" | "all">("any");
  const [serviceFilter, setServiceFilter] = useState("");
  const [recipients, setRecipients] = useState<AudienceRecipient[]>([]);
  const [audienceCount, setAudienceCount] = useState<number | null>(null);
  const [showRecipients, setShowRecipients] = useState(false);

  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [bodyMarkdown, setBodyMarkdown] = useState(
    "Olá {{nome}},\n\nPreparamos novidades especiais para {{empresa}} neste ciclo do Atelier.\n\nQualquer dúvida, estamos à disposição.",
  );
  const [testEmail, setTestEmail] = useState("");
  const [busy, setBusy] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/clients/campaigns");
      const json = await res.json();
      setTags(json.tags || []);
      setCampaigns(json.campaigns || []);
      setSmartSegments(json.smartSegments || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const params = new URLSearchParams();
    params.set("preview", "1");
    params.set("audienceType", audienceType);
    params.set("tagMatchMode", tagMatchMode);
    if (selectedTags.length > 0) params.set("previewTagIds", selectedTags.join(","));
    if (serviceFilter) params.set("serviceFilter", serviceFilter);
    if (smartSegmentKey) params.set("smartSegmentKey", smartSegmentKey);

    fetch(`/api/clients/campaigns?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((j) => {
        setAudienceCount(typeof j.count === "number" ? j.count : 0);
        setRecipients(j.recipients || []);
      })
      .catch(() => {
        setAudienceCount(null);
        setRecipients([]);
      });
  }, [audienceType, selectedTags, tagMatchMode, serviceFilter, smartSegmentKey]);

  const handleSelectSmartSegment = (key: string | null) => {
    setSmartSegmentKey(key);
    if (key) {
      const seg = smartSegments.find((s) => s.key === key);
      if (seg && !name) setName(seg.name);
    }
  };

  const handleCreateTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTagName.trim()) return;
    const res = await fetch("/api/clients/tags", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newTagName, color: newTagColor }),
    });
    const j = await res.json().catch(() => ({}));
    if (res.ok) {
      setNewTagName("");
      toast("Tag criada e disponível em todo o Atelier!");
      loadAll();
    } else {
      toast(j.error || "Erro ao criar tag.");
    }
  };

  const handleDeleteTag = async (tagId: string) => {
    if (!window.confirm("Remover esta tag?")) return;
    await fetch(`/api/clients/tags/${tagId}`, { method: "DELETE" });
    setSelectedTags((prev) => prev.filter((id) => id !== tagId));
    loadAll();
  };

  const handleSyncTags = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/clients/tags/sync", { method: "POST" });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || "Erro ao sincronizar tags.");
      toast(`Auto-sync: +${j.added ?? 0} adicionada(s), ${j.removed ?? 0} removida(s).`);
      loadAll();
    } catch (err: any) {
      toast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleCreateAndDispatch = async (mode: "draft" | "test" | "batch") => {
    if (!name.trim() || !subject.trim() || !bodyMarkdown.trim()) {
      toast("Preencha nome, assunto e conteúdo da campanha.");
      return;
    }
    if (mode === "test" && !testEmail.trim()) {
      toast("Informe um e-mail para envio de teste.");
      return;
    }
    if (mode === "batch" && !window.confirm(`Disparar esta campanha para ${audienceCount ?? 0} contato(s)?`)) {
      return;
    }
    setBusy(true);
    try {
      const createRes = await fetch("/api/clients/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          subject,
          bodyMarkdown,
          targetAudienceType: audienceType,
          targetTagIds: smartSegmentKey ? [] : selectedTags,
          targetServiceFilter: smartSegmentKey ? null : serviceFilter || null,
          smartSegmentKey,
        }),
      });
      const createJson = await createRes.json();
      if (!createRes.ok) throw new Error(createJson.error || "Erro ao salvar campanha.");
      const campaignId = createJson.campaign.id;

      if (mode !== "draft") {
        const sendRes = await fetch(`/api/clients/campaigns/${campaignId}/send`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(mode === "test" ? { mode: "test", testEmail } : { mode: "batch" }),
        });
        const sendJson = await sendRes.json();
        if (!sendRes.ok) throw new Error(sendJson.error || "Erro no disparo.");
        toast(
          mode === "test"
            ? `Teste enviado para ${testEmail}!`
            : `Campanha enviada: ${sendJson.sentCount} entrega(s), ${sendJson.failedCount} falha(s).`,
        );
      } else {
        toast("Rascunho salvo.");
      }
      loadAll();
    } catch (err: any) {
      toast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleTag = (id: string) => {
    setSmartSegmentKey(null);
    setSelectedTags((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1">
      <div className="space-y-4 pb-4">
        <SmartSegmentsGrid
          segments={smartSegments}
          activeKey={smartSegmentKey}
          onSelect={handleSelectSmartSegment}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* COLUNA ESQUERDA: TAGS + HISTÓRICO */}
          <div className="lg:col-span-4 space-y-4">
            <div className="p-4 rounded-2xl bg-white/80 backdrop-blur-xs border border-black/[0.06] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setTagsExpanded((v) => !v)}
                  className="font-elegant text-lg text-[var(--color-veronna-navy)] flex items-center gap-2 text-left hover:opacity-80 transition"
                >
                  <Tag size={15} className="text-[var(--color-veronna-bordo)] shrink-0" />
                  <span>Tags Globais ({tags.length})</span>
                </button>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSyncTags}
                    className="px-2 py-1 rounded-lg bg-white border border-black/10 text-[10px] font-semibold text-[var(--color-veronna-navy)] hover:bg-gray-50 inline-flex items-center gap-1 disabled:opacity-50"
                    title="Recalcular distribuição automática de tags"
                  >
                    <RefreshCw size={11} className={busy ? "animate-spin" : ""} /> Auto-sync
                  </button>
                  <button
                    type="button"
                    onClick={() => setTagsExpanded((v) => !v)}
                    aria-expanded={tagsExpanded}
                    className="px-2 py-1 rounded-lg bg-white border border-black/10 text-[10px] font-semibold text-gray-600 hover:text-[var(--color-veronna-navy)] inline-flex items-center gap-1"
                    title={tagsExpanded ? "Recolher tags globais" : "Expandir tags globais"}
                  >
                    <span>{tagsExpanded ? "Recolher" : "Expandir"}</span>
                    <ChevronDown size={12} className={`transition-transform ${tagsExpanded ? "rotate-180" : ""}`} />
                  </button>
                </div>
              </div>

              {tagsExpanded && (
                <>
                  <form onSubmit={handleCreateTag} className="flex gap-2">
                    <input
                      value={newTagName}
                      onChange={(e) => setNewTagName(e.target.value)}
                      placeholder="Nova tag (ex: VIP)"
                      className="flex-1 bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs outline-none"
                    />
                    <input
                      type="color"
                      value={newTagColor}
                      onChange={(e) => setNewTagColor(e.target.value)}
                      className="w-9 h-8 rounded-xl border border-gray-200 cursor-pointer"
                    />
                    <button type="submit" className="px-3 rounded-xl bg-[var(--color-veronna-navy)] text-white text-xs font-bold">
                      <Plus size={14} />
                    </button>
                  </form>

                  <div className="space-y-1.5">
                    {loading ? (
                      <p className="text-xs text-gray-400">Carregando tags...</p>
                    ) : tags.length === 0 ? (
                      <p className="text-xs text-gray-400">Nenhuma tag cadastrada ainda.</p>
                    ) : (
                      tags.map((t) => (
                        <div key={t.id} className="flex items-center justify-between bg-white px-3 py-1.5 rounded-xl border border-black/[0.05]">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <ClientTagBadge tag={t} />
                            {t.isAuto && (
                              <span className="px-1.5 py-0.5 rounded bg-[var(--color-veronna-navy)]/8 text-[var(--color-veronna-navy)] text-[9px] font-bold uppercase">
                                Auto
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-gray-500">
                            <span>{t.clientCount ?? 0}</span>
                            <button type="button" onClick={() => handleDeleteTag(t.id)} className="text-red-400 hover:text-red-600">
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>

            <div className="p-4 rounded-2xl bg-white/80 backdrop-blur-xs border border-black/[0.06] space-y-2.5">
              <h3 className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Campanhas Enviadas</h3>
              {campaigns.length === 0 ? (
                <p className="text-xs text-gray-400">Nenhuma campanha criada ainda.</p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {campaigns.map((c) => (
                    <div key={c.id} className="p-2.5 rounded-xl bg-white border border-black/[0.05] text-xs">
                      <div className="font-semibold text-[var(--color-veronna-navy)]">{c.name}</div>
                      <div className="text-[11px] text-gray-500 truncate">{c.subject}</div>
                      <div className="mt-1 flex items-center justify-between text-[10px] uppercase font-bold text-gray-500">
                        <span>{c.status}</span>
                        <span>{c.sentCount} env. / {c.failedCount} falhas</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* COLUNA DIREITA: CONSTRUTOR DE PÚBLICO + COMPOSITOR */}
          <div className="lg:col-span-8 p-5 rounded-2xl bg-white/85 backdrop-blur-xs border border-black/[0.06] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/[0.05] pb-3">
              <div>
                <h2 className="font-elegant text-xl text-[var(--color-veronna-navy)] flex items-center gap-2">
                  <Mail size={17} className="text-[var(--color-veronna-bordo)]" /> Construtor de Campanha
                </h2>
                <p className="text-xs text-gray-500">Use {"{{nome}}"} e {"{{empresa}}"} para personalizar.</p>
              </div>
              <button
                type="button"
                onClick={() => setShowRecipients((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--color-veronna-navy)]/10 text-[var(--color-veronna-navy)] text-xs font-bold"
              >
                <Users size={12} />
                <span>Público: {audienceCount ?? "—"} contato(s)</span>
                <ChevronDown size={12} className={`transition-transform ${showRecipients ? "rotate-180" : ""}`} />
              </button>
            </div>

            {showRecipients && (
              <div className="p-3 rounded-xl bg-[#FAF7F2] border border-black/[0.06] max-h-40 overflow-y-auto space-y-1 text-xs">
                {recipients.length === 0 ? (
                  <p className="text-gray-400">Nenhum destinatário encontrado para este filtro.</p>
                ) : (
                  recipients.map((r) => (
                    <div key={`${r.source}-${r.id}`} className="flex items-center justify-between py-1 border-b border-black/[0.04] last:border-none">
                      <span className="font-medium text-[var(--color-veronna-navy)]">
                        {r.empresa ? `${r.empresa} (${r.nome})` : r.nome}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-gray-500">{r.email}</span>
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${r.source === "lead" ? "bg-amber-500/15 text-amber-800" : "bg-[#1F513F]/10 text-[#1F513F]"}`}>
                          {r.source === "lead" ? "Lead" : "Cliente"}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* SEGMENTAÇÃO MANUAL (DESABILITADA SE SMART SEGMENT ATIVO) */}
            {!smartSegmentKey && (
              <div className="space-y-3 text-xs p-3.5 rounded-2xl bg-[#FAF7F2]/80 border border-black/[0.05]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex rounded-xl bg-white p-0.5 border border-black/10">
                    {([["clients", "Clientes"], ["leads", "Leads"], ["all", "Clientes + Leads"]] as const).map(([k, lbl]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setAudienceType(k)}
                        className={`px-3 py-1 rounded-lg text-[11px] font-semibold ${audienceType === k ? "bg-[var(--color-veronna-navy)] text-white" : "text-gray-600"}`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  {audienceType !== "leads" && (
                    <select value={serviceFilter} onChange={(e) => setServiceFilter(e.target.value)} className="bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs">
                      <option value="">Todos os Serviços</option>
                      <option value="Instagram">Gerenciamento (Instagram)</option>
                      <option value="Identidade">Identidade Visual</option>
                      <option value="Mapa">O Mapa</option>
                      <option value="Tráfego">Gestão de Tráfego</option>
                      <option value="Lançamento">Fórmula de Lançamento</option>
                      <option value="__none__">Sem projeto ativo</option>
                    </select>
                  )}
                </div>

                {audienceType !== "leads" && tags.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase text-gray-500">Filtrar por Tags</span>
                      <select value={tagMatchMode} onChange={(e) => setTagMatchMode(e.target.value as "any" | "all")} className="bg-white border border-gray-200 rounded-lg px-2 py-0.5 text-[10px]">
                        <option value="any">Qualquer tag selecionada</option>
                        <option value="all">Todas as tags selecionadas</option>
                      </select>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {tags.map((t) => (
                        <ClientTagBadge key={t.id} tag={t} active={selectedTags.includes(t.id)} onClick={() => toggleTag(t.id)} />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome da campanha" className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 font-medium" />
              <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Assunto do e-mail" className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2 font-semibold" />
              <textarea rows={6} value={bodyMarkdown} onChange={(e) => setBodyMarkdown(e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl p-3 font-mono text-xs leading-relaxed" />

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-black/[0.05]">
                <input type="email" value={testEmail} onChange={(e) => setTestEmail(e.target.value)} placeholder="seu@email.com (para teste)" className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs min-w-[220px]" />
                <button type="button" disabled={busy} onClick={() => handleCreateAndDispatch("test")} className="px-3.5 py-2 rounded-xl border border-black/15 bg-white hover:bg-gray-50 text-xs font-semibold">
                  Enviar Teste
                </button>
                <div className="flex-1" />
                <button type="button" disabled={busy} onClick={() => handleCreateAndDispatch("draft")} className="px-3.5 py-2 rounded-xl border border-black/15 bg-white text-xs font-semibold">
                  Salvar Rascunho
                </button>
                <button type="button" disabled={busy} onClick={() => handleCreateAndDispatch("batch")} className="px-4 py-2 rounded-xl bg-[var(--color-veronna-navy)] text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50">
                  {busy ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                  Disparar Campanha
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
