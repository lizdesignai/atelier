"use client";

import { useState } from "react";
import { Loader2, Save, X } from "lucide-react";
import type { VenetoMember } from "@/lib/veneto/types";

interface VenetoProfileEditModalProps {
  profile: VenetoMember;
  onClose: () => void;
  onSaved: (updated: VenetoMember) => void;
  onNotify: (msg: string) => void;
}

export function VenetoProfileEditModal({
  profile,
  onClose,
  onSaved,
  onNotify,
}: VenetoProfileEditModalProps) {
  const links = (profile.links_profissionais || {}) as Record<string, string>;
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    nome: profile.nome || "",
    username: profile.username || "",
    cargo: profile.cargo || "",
    empresa: profile.empresa || "",
    area_atuacao: profile.area_atuacao || "",
    localizacao: profile.localizacao || "",
    bio: profile.bio || "",
    o_que_oferece: profile.o_que_oferece || "",
    o_que_procura: profile.o_que_procura || "",
    skills: Array.isArray(profile.skills) ? profile.skills.join(", ") : "",
    interesses: Array.isArray(profile.interesses) ? profile.interesses.join(", ") : "",
    instagram: links.instagram || "",
    linkedin: links.linkedin || "",
    site: links.site || "",
    portfolio: links.portfolio || "",
    dm_privacy: profile.dm_privacy || "connections",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/veneto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_profile",
          nome: form.nome.trim(),
          username: form.username.trim(),
          cargo: form.cargo.trim(),
          empresa: form.empresa.trim(),
          area_atuacao: form.area_atuacao.trim(),
          localizacao: form.localizacao.trim(),
          bio: form.bio.trim(),
          o_que_oferece: form.o_que_oferece.trim(),
          o_que_procura: form.o_que_procura.trim(),
          skills: form.skills.split(",").map((s) => s.trim()).filter(Boolean),
          interesses: form.interesses.split(",").map((s) => s.trim()).filter(Boolean),
          links_profissionais: {
            instagram: form.instagram.trim(),
            linkedin: form.linkedin.trim(),
            site: form.site.trim(),
            portfolio: form.portfolio.trim(),
          },
          dm_privacy: form.dm_privacy,
          veneto_onboarding_done: true,
        }),
        signal: AbortSignal.timeout(15000),
      });
      const data = (await res.json().catch(() => ({}))) as { profile?: VenetoMember; error?: string };
      if (!res.ok || !data.profile) throw new Error(data.error || "Falha ao salvar.");
      onSaved({ ...profile, ...data.profile });
      onNotify("Perfil atualizado!");
      onClose();
    } catch (err) {
      console.warn("[VenetoProfileEditModal] save:", err);
      onNotify(err instanceof Error ? err.message : "Erro ao salvar perfil.");
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    "w-full px-3.5 py-2 rounded-2xl bg-[var(--color-atelier-creme)]/75 dark:bg-white/[0.06] border border-[var(--panel-border)] text-base sm:text-xs text-[var(--color-atelier-grafite)] outline-none focus:border-[var(--color-atelier-terracota)]/50";

  return (
    <div className="fixed inset-0 z-[200] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-sm">
      <div className="w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl bg-[var(--panel-bg)] border border-[var(--panel-border)] p-5 max-h-[90vh] overflow-y-auto custom-scrollbar">
        <div className="flex items-center justify-between pb-3 border-b border-[var(--panel-border)]">
          <h3 className="font-elegant text-2xl">Editar Perfil Profissional</h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full cursor-pointer">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3 mt-4">
          <div className="grid sm:grid-cols-2 gap-2.5">
            <input required placeholder="Nome completo" value={form.nome} onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))} className={inputCls} />
            <input placeholder="@username" value={form.username} onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))} className={inputCls} />
            <input placeholder="Cargo / Atuação" value={form.cargo} onChange={(e) => setForm((f) => ({ ...f, cargo: e.target.value }))} className={inputCls} />
            <input placeholder="Empresa / Marca" value={form.empresa} onChange={(e) => setForm((f) => ({ ...f, empresa: e.target.value }))} className={inputCls} />
            <input placeholder="Área principal" value={form.area_atuacao} onChange={(e) => setForm((f) => ({ ...f, area_atuacao: e.target.value }))} className={inputCls} />
            <input placeholder="Cidade / Estado" value={form.localizacao} onChange={(e) => setForm((f) => ({ ...f, localizacao: e.target.value }))} className={inputCls} />
          </div>

          <textarea rows={3} placeholder="Bio curta estilo Founder..." value={form.bio} onChange={(e) => setForm((f) => ({ ...f, bio: e.target.value }))} className={`${inputCls} resize-none`} />
          <textarea rows={2} placeholder="O que você oferece para a rede?" value={form.o_que_oferece} onChange={(e) => setForm((f) => ({ ...f, o_que_oferece: e.target.value }))} className={`${inputCls} resize-none`} />
          <textarea rows={2} placeholder="O que você procura neste momento?" value={form.o_que_procura} onChange={(e) => setForm((f) => ({ ...f, o_que_procura: e.target.value }))} className={`${inputCls} resize-none`} />

          <div className="grid sm:grid-cols-2 gap-2.5">
            <input placeholder="Competências (separadas por vírgula)" value={form.skills} onChange={(e) => setForm((f) => ({ ...f, skills: e.target.value }))} className={inputCls} />
            <input placeholder="Interesses (separados por vírgula)" value={form.interesses} onChange={(e) => setForm((f) => ({ ...f, interesses: e.target.value }))} className={inputCls} />
            <input placeholder="Instagram (URL ou @)" value={form.instagram} onChange={(e) => setForm((f) => ({ ...f, instagram: e.target.value }))} className={inputCls} />
            <input placeholder="LinkedIn (URL)" value={form.linkedin} onChange={(e) => setForm((f) => ({ ...f, linkedin: e.target.value }))} className={inputCls} />
            <input placeholder="Site (URL)" value={form.site} onChange={(e) => setForm((f) => ({ ...f, site: e.target.value }))} className={inputCls} />
            <input placeholder="Portfólio (URL)" value={form.portfolio} onChange={(e) => setForm((f) => ({ ...f, portfolio: e.target.value }))} className={inputCls} />
          </div>

          <select value={form.dm_privacy} onChange={(e) => setForm((f) => ({ ...f, dm_privacy: e.target.value }))} className={inputCls}>
            <option value="all">Receber DMs de todos os membros</option>
            <option value="connections">Receber DMs apenas de conexões mútuas</option>
            <option value="none">Não receber novas DMs</option>
          </select>

          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--panel-border)]">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-full text-xs font-bold text-[var(--color-atelier-grafite)]/70 cursor-pointer">
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-xs font-bold cursor-pointer">
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              <span>Salvar</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
