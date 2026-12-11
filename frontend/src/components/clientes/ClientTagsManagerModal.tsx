"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Filter, Loader2, Plus, RefreshCw, RotateCcw, Search, Tag, Trash2, X } from "lucide-react";
import type { ClientPortfolioRow, CrmTag } from "@/lib/clients/types";
import { ClientAvatar } from "./ClientAvatar";
import { ClientTagBadge } from "./ClientTagBadge";

const toast = (msg: string) => window.dispatchEvent(new CustomEvent("showToast", { detail: msg }));

export function ClientTagsManagerModal({
  isOpen,
  tags,
  clients,
  activeFilterTagId,
  onSelectFilterTag,
  onClose,
  onChanged,
}: {
  isOpen: boolean;
  tags: CrmTag[];
  clients: ClientPortfolioRow[];
  activeFilterTagId: string;
  onSelectFilterTag: (tagId: string) => void;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [selectedTagId, setSelectedTagId] = useState<string>("");
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState("#142C48");
  const [newDesc, setNewDesc] = useState("");
  const [clientSearch, setClientSearch] = useState("");
  const [checkedClientIds, setCheckedClientIds] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (!selectedTagId && tags.length > 0) {
      setSelectedTagId(tags[0].id);
    }
  }, [isOpen, tags, selectedTagId]);

  useEffect(() => {
    if (!selectedTagId) return;
    const ids = clients
      .filter((c) => c.tags.some((t) => t.id === selectedTagId))
      .map((c) => c.clientId);
    setCheckedClientIds(new Set(ids));
  }, [selectedTagId, clients]);

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.nome.toLowerCase().includes(q) ||
        (c.empresa || "").toLowerCase().includes(q) ||
        c.primaryService.toLowerCase().includes(q),
    );
  }, [clients, clientSearch]);

  if (!isOpen) return null;

  const selectedTag = tags.find((t) => t.id === selectedTagId) || null;

  const handleCreateTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusy(true);
    try {
      const res = await fetch("/api/clients/tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName, color: newColor, description: newDesc || null }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erro ao criar etiqueta.");
      setNewName("");
      setNewDesc("");
      setSelectedTagId(json.tag.id);
      toast("Etiqueta criada!");
      onChanged();
    } catch (err: any) {
      toast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteTag = async (tagId: string) => {
    if (!window.confirm("Excluir esta etiqueta de todos os clientes?")) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/clients/tags/${tagId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Erro ao remover etiqueta.");
      if (activeFilterTagId === tagId) onSelectFilterTag("");
      if (selectedTagId === tagId) setSelectedTagId("");
      toast("Etiqueta removida.");
      onChanged();
    } catch (err: any) {
      toast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleClient = (cid: string) => {
    setCheckedClientIds((prev) => {
      const next = new Set(prev);
      if (next.has(cid)) next.delete(cid);
      else next.add(cid);
      return next;
    });
  };

  const handleSaveClientsForTag = async () => {
    if (!selectedTagId) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/clients/tags/${selectedTagId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ clientIds: Array.from(checkedClientIds) }),
      });
      if (!res.ok) throw new Error("Erro ao atualizar lista de clientes.");
      toast(`Clientes da etiqueta "${selectedTag?.name}" atualizados!`);
      onChanged();
    } catch (err: any) {
      toast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSyncAutoTags = async (resetOverrides = false) => {
    if (
      resetOverrides &&
      !window.confirm("Restaurar regras automáticas mesmo nos clientes onde etiquetas automáticas foram removidas manualmente?")
    ) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/clients/tags/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resetOverrides }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erro ao sincronizar etiquetas.");
      toast(
        resetOverrides
          ? `Regras restauradas: +${json.added} adicionada(s), ${json.removed} removida(s).`
          : `Recálculo concluído: +${json.added} adicionada(s), ${json.removed} removida(s).`,
      );
      onChanged();
    } catch (err: any) {
      toast(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[160] flex items-center justify-center p-4">
      <div onClick={onClose} className="absolute inset-0 bg-black/50 backdrop-blur-sm cursor-pointer" />
      <div className="relative w-full max-w-[860px] max-h-[88vh] bg-[#FAF7F2] rounded-3xl shadow-2xl border border-black/10 flex flex-col overflow-hidden z-10">
        <div className="px-6 py-4 bg-white/85 border-b border-black/[0.06] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-elegant text-2xl text-[var(--color-veronna-navy)] flex items-center gap-2">
              <Tag size={18} className="text-[var(--color-veronna-bordo)]" /> Legenda &amp; Gestão de Etiquetas
            </h2>
            <p className="text-[11px] text-gray-500">
              Etiquetas automáticas seguem projetos e recebíveis, preservando seus ajustes manuais.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleSyncAutoTags(false)}
              className="px-2.5 py-1.5 rounded-xl bg-white border border-black/10 text-[11px] font-semibold text-[var(--color-veronna-navy)] hover:bg-gray-50 inline-flex items-center gap-1 disabled:opacity-50"
              title="Recalcular distribuição automática preservando alterações manuais"
            >
              <RefreshCw size={12} className={busy ? "animate-spin" : ""} /> Recalcular
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleSyncAutoTags(true)}
              className="px-2.5 py-1.5 rounded-xl bg-white border border-black/10 text-[11px] font-medium text-gray-600 hover:text-[var(--color-veronna-bordo)] inline-flex items-center gap-1 disabled:opacity-50"
              title="Desfazer remoções manuais e restaurar regras automáticas"
            >
              <RotateCcw size={12} /> Restaurar automáticas
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-500"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 overflow-hidden">
          {/* ESQUERDA: LEGENDA & NOVA TAG */}
          <div className="md:col-span-5 border-b md:border-b-0 md:border-r border-black/[0.06] p-4 flex flex-col gap-3 overflow-y-auto custom-scrollbar">
            <form onSubmit={handleCreateTag} className="p-3 rounded-2xl bg-white/85 border border-black/[0.06] space-y-2 text-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 block">
                Nova Etiqueta Personalizada
              </span>
              <div className="flex gap-1.5">
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Nome da etiqueta"
                  className="flex-1 bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs outline-none"
                />
                <input
                  type="color"
                  value={newColor}
                  onChange={(e) => setNewColor(e.target.value)}
                  className="w-9 h-8 rounded-xl border border-gray-200 cursor-pointer"
                />
                <button
                  type="submit"
                  disabled={busy || !newName.trim()}
                  className="px-2.5 rounded-xl bg-[var(--color-veronna-navy)] text-white text-xs font-bold disabled:opacity-50"
                >
                  <Plus size={14} />
                </button>
              </div>
              <input
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Descrição da legenda (opcional)"
                className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-1.5 text-[11px] outline-none"
              />
            </form>

            <div className="space-y-1.5">
              {tags.map((t) => {
                const isSelected = selectedTagId === t.id;
                const isFiltered = activeFilterTagId === t.id;
                return (
                  <div
                    key={t.id}
                    onClick={() => setSelectedTagId(t.id)}
                    className={`p-2.5 rounded-xl border cursor-pointer transition space-y-1 ${
                      isSelected
                        ? "bg-white border-[var(--color-veronna-navy)] shadow-2xs"
                        : "bg-white/60 border-black/[0.05] hover:bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <ClientTagBadge tag={t} />
                        {t.isAuto && (
                          <span className="px-1.5 py-0.5 rounded bg-[var(--color-veronna-navy)]/8 text-[var(--color-veronna-navy)] text-[9px] font-bold uppercase">
                            Auto
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectFilterTag(isFiltered ? "" : t.id);
                            onClose();
                          }}
                          className={`p-1 rounded-lg text-[10px] font-semibold flex items-center gap-1 ${
                            isFiltered
                              ? "bg-[var(--color-veronna-navy)] text-white"
                              : "text-gray-500 hover:bg-gray-100"
                          }`}
                          title="Filtrar Carteira por esta etiqueta"
                        >
                          <Filter size={11} />
                        </button>
                        {t.slug !== "lead" && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteTag(t.id);
                            }}
                            className="p-1 rounded-lg text-red-400 hover:text-red-600 hover:bg-red-50"
                            title="Remover etiqueta"
                          >
                            <Trash2 size={11} />
                          </button>
                        )}
                      </div>
                    </div>
                    {(t.autoRuleLabel || t.description) && (
                      <p className="text-[10.5px] text-gray-500 leading-snug">{t.autoRuleLabel || t.description}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* DIREITA: CLIENTES DA ETIQUETA SELECIONADA */}
          <div className="md:col-span-7 p-4 flex flex-col gap-3 min-h-0 overflow-hidden text-xs">
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 block">
                  Clientes com a etiqueta
                </span>
                <div className="mt-0.5">{selectedTag ? <ClientTagBadge tag={selectedTag} /> : "Selecione uma etiqueta"}</div>
              </div>
              <button
                type="button"
                disabled={!selectedTagId || busy}
                onClick={handleSaveClientsForTag}
                className="px-3.5 py-1.5 rounded-xl bg-[var(--color-veronna-navy)] text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                {busy ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />}
                Salvar Lista ({checkedClientIds.size})
              </button>
            </div>

            <div className="relative shrink-0">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={clientSearch}
                onChange={(e) => setClientSearch(e.target.value)}
                placeholder="Buscar cliente para marcar/desmarcar..."
                className="w-full bg-white border border-black/10 rounded-xl pl-8 pr-3 py-1.5 text-xs outline-none"
              />
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-1 pr-1">
              {filteredClients.map((c) => {
                const checked = checkedClientIds.has(c.clientId);
                const existingSource = c.tags.find((t) => t.id === selectedTagId)?.assignmentSource;
                return (
                  <button
                    key={c.clientId}
                    type="button"
                    onClick={() => toggleClient(c.clientId)}
                    className={`w-full px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition ${
                      checked
                        ? "bg-white border-[var(--color-veronna-navy)]/35"
                        : "bg-white/55 border-black/[0.04] hover:bg-white"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ClientAvatar name={c.empresa || c.nome} avatarUrl={c.avatarUrl} size="xs" />
                      <div className="min-w-0">
                        <div className="font-semibold text-[var(--color-veronna-navy)] truncate">
                          {c.empresa || c.nome}
                        </div>
                        <div className="text-[10px] text-gray-500 truncate">{c.primaryService}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {checked && existingSource && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                            existingSource === "auto"
                              ? "bg-[var(--color-veronna-navy)]/8 text-[var(--color-veronna-navy)]"
                              : "bg-amber-500/12 text-amber-800"
                          }`}
                        >
                          {existingSource === "auto" ? "Auto" : "Manual"}
                        </span>
                      )}
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                          checked
                            ? "bg-[var(--color-veronna-navy)] border-[var(--color-veronna-navy)] text-white"
                            : "bg-white border-gray-300"
                        }`}
                      >
                        {checked && <Check size={12} />}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
