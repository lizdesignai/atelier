"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Loader2, Save, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import type { ClientDossier } from "@/lib/clients/types";
import { ClientAvatar } from "@/components/clientes/ClientAvatar";
import { SettingsProfileTab, type ProfileFormState } from "@/components/clientes/settings/SettingsProfileTab";
import { SettingsContractsTab } from "@/components/clientes/settings/SettingsContractsTab";
import {
  SettingsTeamTab,
  type RoutingRuleItem,
  type TeamMemberOption,
} from "@/components/clientes/settings/SettingsTeamTab";

interface ClientSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  clientProfile: any;
}

const toast = (message: string) =>
  window.dispatchEvent(new CustomEvent("showToast", { detail: message }));

const formatBRL = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export default function ClientSettingsModal({
  isOpen,
  onClose,
  clientProfile,
}: ClientSettingsModalProps) {
  const [tab, setTab] = useState<"profile" | "contracts" | "team" | "summary">("profile");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  const [dossier, setDossier] = useState<ClientDossier | null>(null);
  const [team, setTeam] = useState<TeamMemberOption[]>([]);
  const [routingRules, setRoutingRules] = useState<RoutingRuleItem[]>([]);
  const [profileForm, setProfileForm] = useState<ProfileFormState>({
    nome: "",
    email: "",
    telefone: "",
    empresa: "",
    instagram: "",
    nicho: "",
    avatar_url: "",
  });

  const clientId = clientProfile?.id ? String(clientProfile.id) : "";

  const fetchAccount = useCallback(async () => {
    if (!clientId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/clients/${clientId}?period=all`);
      if (!res.ok) throw new Error("Falha ao carregar conta");
      const json = await res.json();
      const d: ClientDossier | null = json.dossier || null;
      setDossier(d);
      setTeam(json.team || []);
      setRoutingRules(json.routingRules || []);
      const c = d?.client;
      setProfileForm({
        nome: c?.nome || clientProfile?.nome || "",
        email: c?.email || clientProfile?.email || "",
        telefone: c?.telefone || clientProfile?.telefone || "",
        empresa: c?.empresa || clientProfile?.empresa || "",
        instagram: c?.instagram || clientProfile?.instagram || "",
        nicho: c?.nicho || "",
        avatar_url: c?.avatarUrl || clientProfile?.avatar_url || "",
      });
    } catch {
      setProfileForm({
        nome: clientProfile?.nome || "",
        email: clientProfile?.email || "",
        telefone: clientProfile?.telefone || "",
        empresa: clientProfile?.empresa || "",
        instagram: clientProfile?.instagram || "",
        nicho: "",
        avatar_url: clientProfile?.avatar_url || "",
      });
    } finally {
      setLoading(false);
    }
  }, [clientId, clientProfile]);

  useEffect(() => {
    if (isOpen && clientId) fetchAccount();
  }, [isOpen, clientId, fetchAccount]);

  if (!isOpen) return null;

  const handleToggleTag = async (tagId: string) => {
    if (!dossier || !clientId) return;
    const current = dossier.tags.map((t) => t.id);
    const nextIds = current.includes(tagId)
      ? current.filter((id) => id !== tagId)
      : [...current, tagId];
    const res = await fetch(`/api/clients/${clientId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tagIds: nextIds }),
    });
    if (res.ok) {
      const json = await res.json();
      setDossier({ ...dossier, tags: json.tags || [] });
      toast("Etiquetas atualizadas!");
    } else {
      toast("Não foi possível atualizar etiquetas.");
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !clientId) return;
    setUploadingAvatar(true);
    try {
      const ext = file.name.split(".").pop() || "png";
      const fileName = `avatars/${clientId}_${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from("vault_assets").upload(fileName, file);
      if (error) throw error;
      const { data } = supabase.storage.from("vault_assets").getPublicUrl(fileName);
      setProfileForm((prev) => ({ ...prev, avatar_url: data.publicUrl }));
      toast("Imagem enviada! Clique em Salvar Dados para confirmar.");
    } catch {
      toast("Não foi possível enviar a imagem.");
    } finally {
      setUploadingAvatar(false);
      e.target.value = "";
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/clients/${clientId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: profileForm }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Erro ao salvar.");

      const cleanIg = profileForm.instagram
        .replace(/^@/, "")
        .replace(/.*instagram\.com\//i, "")
        .replace(/\/.*$/, "")
        .trim();
      if (cleanIg) {
        fetch("/api/sync-instagram", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: cleanIg,
            projectId: dossier?.client.primaryProjectId || undefined,
            clientId,
          }),
        }).catch(() => {});
      }

      toast("Dados cadastrais atualizados!");
      onClose();
    } catch (err: any) {
      toast(err.message || "Falha ao atualizar conta.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
      <div onClick={onClose} className="absolute inset-0 bg-black/50 backdrop-blur-sm cursor-pointer" />
      <div className="relative w-full max-w-[780px] max-h-[90vh] bg-[#FAF7F2] rounded-3xl shadow-2xl border border-black/10 flex flex-col overflow-hidden z-10">
        <div className="px-6 py-4 bg-white/85 border-b border-black/[0.06] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ClientAvatar
              name={profileForm.empresa || profileForm.nome || "Cliente"}
              avatarUrl={profileForm.avatar_url}
              size="md"
            />
            <div>
              <h2 className="font-elegant text-2xl text-[var(--color-veronna-navy)] leading-tight">
                Cadastro da Conta
              </h2>
              <p className="text-[11px] text-gray-500">
                {profileForm.empresa || profileForm.nome || "Dados, serviços, contratos e equipe"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-500 hover:text-[var(--color-veronna-bordo)]"
          >
            <X size={16} />
          </button>
        </div>

        <div className="px-6 pt-3 pb-2 bg-white/60 border-b border-black/[0.05] flex flex-wrap gap-1.5">
          {([
            ["profile", "Dados & Marca"],
            ["contracts", "Serviços & Contratos"],
            ["team", "Equipe & Responsáveis"],
            ["summary", "Resumo"],
          ] as const).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                tab === k
                  ? "bg-[var(--color-veronna-navy)] text-white"
                  : "bg-white text-gray-600 border border-black/[0.06]"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="p-12 flex items-center justify-center text-xs text-gray-500 gap-2">
            <Loader2 size={16} className="animate-spin" /> Carregando cadastro da conta...
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-6">
            {tab === "profile" && (
              <form id="cadastro-conta-form" onSubmit={handleSaveProfile}>
                <SettingsProfileTab
                  form={profileForm}
                  onChange={setProfileForm}
                  uploadingAvatar={uploadingAvatar}
                  onAvatarFile={handleAvatarUpload}
                  assignedTags={dossier?.tags || []}
                  allTags={dossier?.allTags || []}
                  onToggleTag={handleToggleTag}
                />
              </form>
            )}

            {tab === "contracts" && (
              <SettingsContractsTab
                clientId={clientId}
                projects={dossier?.projects || []}
                onReload={fetchAccount}
                toast={toast}
              />
            )}

            {tab === "team" && (
              <SettingsTeamTab
                clientId={clientId}
                projects={dossier?.projects || []}
                team={team}
                routingRules={routingRules}
                onReload={fetchAccount}
                toast={toast}
              />
            )}

            {tab === "summary" && (
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-4 rounded-2xl bg-white/80 border border-black/[0.06]">
                  <span className="text-[10px] font-bold uppercase text-gray-500">Receita Total</span>
                  <div className="text-lg font-bold text-[var(--color-veronna-navy)] mt-1 tabular-nums">
                    {formatBRL(dossier?.summary.totalRevenue || 0)}
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-white/80 border border-black/[0.06]">
                  <span className="text-[10px] font-bold uppercase text-gray-500">Mensalidade Ativa</span>
                  <div className="text-lg font-bold text-[#1F513F] mt-1 tabular-nums">
                    {formatBRL(dossier?.summary.mrr || 0)}
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-white/80 border border-black/[0.06]">
                  <span className="text-[10px] font-bold uppercase text-gray-500">Horas Trabalhadas</span>
                  <div className="text-lg font-bold text-[var(--color-veronna-navy)] mt-1 tabular-nums">
                    {dossier?.summary.realHours || 0}h
                  </div>
                </div>
                <div className="p-4 rounded-2xl bg-white/80 border border-black/[0.06]">
                  <span className="text-[10px] font-bold uppercase text-gray-500">Entregas Concluídas</span>
                  <div className="text-lg font-bold text-[var(--color-veronna-navy)] mt-1 tabular-nums">
                    {dossier?.summary.deliveredCount || 0}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="px-6 py-4 bg-white/85 border-t border-black/[0.06] flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-black/10 bg-white text-xs font-semibold text-gray-600"
          >
            Fechar
          </button>
          {tab === "profile" && (
            <button
              type="submit"
              form="cadastro-conta-form"
              disabled={saving || loading}
              className="px-5 py-2 rounded-xl bg-[var(--color-veronna-navy)] text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              <span>Salvar Dados</span>
              <CheckCircle2 size={13} className="opacity-70" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
