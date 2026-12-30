// src/app/configuracoes/page.tsx
"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Settings, User, Briefcase, FileText, Camera,
  ShieldCheck, Save, Calendar, MapPin, Loader2, Link as LinkIcon,
  KeyRound, CheckCircle2, Lock, Instagram, Clock, PanelLeft, PanelBottom,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { NotificationEngine } from "../../lib/NotificationEngine";
import { useGlobalStore } from "../../contexts/GlobalStore";
import { getProfileByIdAction, updateProfileAction } from "../actions/profiles";
import { getProjectsAction } from "../actions/projects";
import { BiometricPasskeySettings } from "@/components/auth/BiometricPasskeySettings";
import { WebPushSettings } from "@/components/notifications/WebPushSettings";

type SettingsTabId = "perfil" | "empresa" | "navegacao" | "contrato" | "seguranca";

const showToast = (message: string) => {
  window.dispatchEvent(new CustomEvent("showToast", { detail: message }));
};

export default function ConfiguracoesPage() {
  const { navMode, setNavMode } = useGlobalStore();
  const [activeTab, setActiveTab] = useState<SettingsTabId>("perfil");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string>("client");
  const [contractUrl, setContractUrl] = useState<string | null>(null);

  const [avatar, setAvatar] = useState<string>("https://ui-avatars.com/api/?name=User&background=142C48&color=E8E3DD");
  const [formData, setFormData] = useState({
    nome: "",
    email: "",
    aniversario: "",
    bio: "",
    empresa: "",
    cargo: "",
    nif: "",
    endereco: "",
    instagram: "",
  });

  const [passwordData, setPasswordData] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [hasPassword, setHasPassword] = useState(true);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  useEffect(() => {
    try {
      const tabParam = new URLSearchParams(window.location.search).get("tab");
      if (
        tabParam === "perfil" ||
        tabParam === "empresa" ||
        tabParam === "navegacao" ||
        tabParam === "contrato" ||
        tabParam === "seguranca"
      ) {
        setActiveTab(tabParam);
      }
    } catch (err) {
      console.warn("[Configuracoes] Parâmetro tab inválido:", err);
    }
  }, []);

  useEffect(() => {
    const fetchProfileData = async () => {
      try {
        const res = await fetch("/api/auth/me", {
          credentials: "include",
          signal: AbortSignal.timeout(12000),
        });
        const data = await res.json();
        if (!res.ok || data.authenticated === false || !data.user) {
          throw new Error("Não autenticado");
        }

        setUserId(data.user.id);
        const profile = await getProfileByIdAction(data.user.id).catch(() => null);
        const currentProfile = profile || data.user;

        setUserRole(currentProfile.role || "client");
        setHasPassword(data.user.has_password !== false);
        setFormData({
          nome: currentProfile.nome || "",
          email: currentProfile.email || data.user.email || "",
          aniversario: currentProfile.aniversario || "",
          bio: currentProfile.bio || "",
          empresa: currentProfile.empresa || "",
          cargo: currentProfile.cargo || "",
          nif: currentProfile.nif || "",
          endereco: currentProfile.endereco || "",
          instagram: currentProfile.instagram || "",
        });

        if (currentProfile.avatar_url) {
          setAvatar(currentProfile.avatar_url);
        } else if (currentProfile.nome) {
          setAvatar(`https://ui-avatars.com/api/?name=${encodeURIComponent(currentProfile.nome)}&background=142C48&color=E8E3DD`);
        }

        if (currentProfile.role === "client") {
          const projects = await getProjectsAction().catch(() => []);
          const activeProj = projects?.find((p: { status?: string; contract_url?: string }) => p.status === "active");
          if (activeProj?.contract_url) {
            setContractUrl(activeProj.contract_url);
          }
        }
      } catch (error) {
        console.error("Erro ao carregar perfil:", error);
        showToast("Falha ao sincronizar dados. Atualize a página.");
      } finally {
        setIsLoading(false);
      }
    };

    void fetchProfileData();
  }, []);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !userId) return;

    showToast("Enviando nova foto de perfil...");
    try {
      const fileExt = file.name.split(".").pop();
      const fileName = `${userId}_avatar_${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(fileName, file, { upsert: true });
      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage.from("avatars").getPublicUrl(fileName);
      setAvatar(publicUrlData.publicUrl);
      showToast("Foto alterada! Clique em 'Salvar Configurações' para aplicar.");
    } catch (error) {
      console.error(error);
      showToast("Erro ao fazer upload da imagem.");
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;

    setIsSaving(true);
    showToast("Sincronizando dados com o sistema...");
    try {
      let cleanInstagram = formData.instagram.trim();
      if (cleanInstagram.includes("instagram.com/")) {
        cleanInstagram = cleanInstagram.split("instagram.com/")[1].split("/")[0];
      }
      if (cleanInstagram && !cleanInstagram.startsWith("@")) {
        cleanInstagram = `@${cleanInstagram}`;
      }

      const updateData: Record<string, string | null> = {
        nome: formData.nome,
        aniversario: formData.aniversario || null,
        bio: formData.bio,
        endereco: formData.endereco,
        avatar_url: avatar,
        instagram: cleanInstagram,
      };

      if (userRole === "client") {
        updateData.empresa = formData.empresa;
        updateData.nif = formData.nif;
      } else {
        updateData.cargo = formData.cargo;
      }

      await updateProfileAction(userId, updateData);

      if (userRole === "client") {
        await NotificationEngine.notifyManagement(
          "🏢 CRM: Perfil Atualizado",
          `O cliente ${formData.nome} atualizou as suas informações de perfil/empresa.`,
          "info",
          "/admin/clientes"
        );
      }

      setFormData((prev) => ({ ...prev, instagram: cleanInstagram }));
      showToast("Configurações salvas e atualizadas no sistema.");
    } catch (error) {
      const msg = error instanceof Error ? error.message : "erro inesperado";
      console.error("Erro ao salvar:", error);
      showToast("Erro ao salvar: " + msg);
    } finally {
      setIsSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hasPassword && !passwordData.currentPassword) {
      showToast("A senha atual é obrigatória.");
      return;
    }
    if (passwordData.newPassword.length < 6) {
      showToast("A senha deve ter no mínimo 6 caracteres.");
      return;
    }
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      showToast("As senhas não coincidem.");
      return;
    }

    setIsChangingPassword(true);
    showToast("Atualizando segurança da conta...");
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          ...(hasPassword ? { currentPassword: passwordData.currentPassword } : {}),
          newPassword: passwordData.newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao alterar senha");

      setHasPassword(true);
      showToast(data.message || "Credenciais de segurança atualizadas com sucesso.");
      setPasswordData({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Erro ao atualizar senha.";
      showToast(`Falha na segurança: ${msg}`);
    } finally {
      setIsChangingPassword(false);
    }
  };

  const isTeamMember = userRole === "admin" || userRole === "gestor" || userRole === "colaborador";
  const roleBadgeLabel = isTeamMember
    ? formData.cargo || "Membro da Equipe"
    : formData.empresa || "Cliente Premium";

  const tabs: Array<{
    id: SettingsTabId;
    label: string;
    shortLabel: string;
    subtitle: string;
    icon: React.ReactNode;
  }> = [
    {
      id: "perfil",
      label: "Identidade Pessoal",
      shortLabel: "Perfil",
      subtitle: "Nome, Bio, Social",
      icon: <User size={18} />,
    },
    {
      id: "empresa",
      label: isTeamMember ? "Cargo Profissional" : "Dados da Empresa",
      shortLabel: isTeamMember ? "Cargo" : "Empresa",
      subtitle: isTeamMember ? "Posição" : "CNPJ, Endereço",
      icon: <Briefcase size={18} />,
    },
    ...(isTeamMember
      ? [
          {
            id: "navegacao" as const,
            label: "Barra de Navegação",
            shortLabel: "Navegação",
            subtitle: "Vertical ou Horizontal",
            icon: <PanelLeft size={18} />,
          },
        ]
      : []),
    {
      id: "seguranca",
      label: "Segurança & Acesso",
      shortLabel: "Segurança",
      subtitle: "Biometria, Push & Senha",
      icon: <KeyRound size={18} />,
    },
    ...(!isTeamMember
      ? [
          {
            id: "contrato" as const,
            label: "Contrato & Jurídico",
            shortLabel: "Contrato",
            subtitle: "Termos e Condições",
            icon: <FileText size={18} />,
          },
        ]
      : []),
  ];

  const inputClass =
    "w-full bg-[var(--color-atelier-grafite)]/[0.04] border border-[var(--panel-border)] focus:border-[var(--color-veronna-navy)]/60 rounded-2xl px-4 py-3.5 text-base md:text-[13px] font-medium text-[var(--color-atelier-grafite)] outline-none transition-colors";

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60dvh] w-full">
        <Loader2 className="animate-spin text-[var(--color-atelier-terracota)]" size={30} />
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1300px] mx-auto relative z-10 flex flex-col gap-5 lg:gap-7 lg:h-full pb-8 lg:pb-6">
      {/* CABEÇALHO */}
      <header className="shrink-0 flex flex-col md:flex-row md:items-end justify-between gap-3 pt-1 lg:pt-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1.5">
            <div className="w-8 h-8 rounded-xl bg-[var(--panel-bg)] border border-[var(--panel-border)] flex items-center justify-center">
              <Settings size={15} className="text-[var(--color-atelier-terracota)]" />
            </div>
            <span className="font-roboto text-[10px] uppercase tracking-widest font-bold text-[var(--color-atelier-grafite)]/60">
              Painel de Ajustes
            </span>
          </div>
          <h1 className="font-elegant text-3xl sm:text-4xl lg:text-5xl text-[var(--color-atelier-grafite)] tracking-tight leading-none">
            Configurações e <span className="text-[var(--color-atelier-terracota)] italic">Privacidade.</span>
          </h1>
        </div>

        <p className="hidden md:block font-roboto text-[12.5px] text-[var(--color-atelier-grafite)]/65 max-w-sm text-right leading-relaxed bg-[var(--panel-bg)] p-3.5 rounded-2xl border border-[var(--panel-border)]">
          Gerencie seus dados, biometria, notificações push e credenciais de acesso.
        </p>
      </header>

      {/* NAVEGAÇÃO MOBILE COMPACTA (Avatar + Abas Horizontais em 1 toque) */}
      <div className="lg:hidden space-y-3 shrink-0">
        <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)]">
          <label className="relative w-14 h-14 rounded-2xl overflow-hidden bg-[var(--color-atelier-creme)] border border-[var(--panel-border)] shrink-0 cursor-pointer flex items-center justify-center font-elegant text-2xl text-[var(--color-atelier-terracota)]">
            {avatar.includes("ui-avatars") && !avatar.includes("http") ? (
              formData.nome.charAt(0) || "U"
            ) : (
              <img src={avatar} alt="Perfil" className="w-full h-full object-cover" />
            )}
            <span className="absolute bottom-0 right-0 w-5 h-5 rounded-tl-lg bg-[var(--color-veronna-navy)] text-[#FAF7F2] flex items-center justify-center">
              <Camera size={11} />
            </span>
            <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
          </label>
          <div className="min-w-0 flex-1">
            <h2 className="font-elegant text-2xl text-[var(--color-atelier-grafite)] leading-tight truncate">
              {formData.nome || "Usuário"}
            </h2>
            <span className="inline-block mt-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--color-atelier-terracota)] truncate max-w-full">
              {roleBadgeLabel}
            </span>
          </div>
        </div>

        <nav
          aria-label="Seções de configurações"
          className="flex items-center gap-2 overflow-x-auto pb-1 -mx-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 h-10 px-4 rounded-full text-[11px] font-bold uppercase tracking-[0.12em] inline-flex items-center gap-2 border transition cursor-pointer ${
                  active
                    ? "bg-[var(--color-veronna-navy)] text-[#FAF7F2] border-[var(--color-veronna-navy)]"
                    : "bg-[var(--panel-bg)] text-[var(--color-atelier-grafite)]/75 border-[var(--panel-border)]"
                }`}
              >
                <span className="shrink-0">{tab.icon}</span>
                <span>{tab.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* ESTRUTURA PRINCIPAL */}
      <div className="flex flex-col lg:flex-row gap-6 flex-1 min-h-0">
        {/* COLUNA ESQUERDA DESKTOP */}
        <aside className="hidden lg:flex lg:w-[320px] flex-col gap-5 shrink-0 h-full overflow-y-auto custom-scrollbar pr-1 pb-4">
          <div className="p-7 rounded-[2.5rem] bg-[var(--panel-bg)] border border-[var(--panel-border)] flex flex-col items-center text-center shrink-0">
            <div className="relative group cursor-pointer mb-5">
              <div className="w-28 h-28 rounded-[1.5rem] border-2 border-[var(--panel-border)] overflow-hidden bg-[var(--color-atelier-creme)] relative z-10 flex items-center justify-center font-elegant text-4xl text-[var(--color-atelier-terracota)]">
                {avatar.includes("ui-avatars") && !avatar.includes("http") ? (
                  formData.nome.charAt(0) || "U"
                ) : (
                  <img src={avatar} alt="Perfil" className="w-full h-full object-cover" />
                )}
              </div>
              <label className="absolute inset-0 bg-[#0D1D30]/55 rounded-[1.5rem] flex flex-col items-center justify-center text-[#FAF7F2] opacity-0 group-hover:opacity-100 transition-opacity z-20 cursor-pointer backdrop-blur-xs">
                <Camera size={22} className="mb-1" />
                <span className="text-[9px] font-bold uppercase tracking-widest">Alterar Foto</span>
                <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
              </label>
            </div>
            <h2 className="font-elegant text-3xl text-[var(--color-atelier-grafite)] leading-none">
              {formData.nome || "Usuário"}
            </h2>
            <span className="inline-block mt-3 px-3 py-1 rounded-md bg-[var(--color-atelier-terracota)]/10 border border-[var(--color-atelier-terracota)]/20 text-[10px] uppercase tracking-widest font-bold text-[var(--color-atelier-terracota)]">
              {roleBadgeLabel}
            </span>
          </div>

          <div className="p-3 rounded-[2rem] bg-[var(--panel-bg)] border border-[var(--panel-border)] flex flex-col gap-1.5 shrink-0">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-3.5 rounded-[1.25rem] flex items-center gap-3.5 transition-all cursor-pointer border ${
                    active
                      ? "bg-[var(--color-veronna-navy)]/10 text-[var(--color-veronna-navy)] border-[var(--color-veronna-navy)]/20"
                      : "text-[var(--color-atelier-grafite)]/65 hover:bg-[var(--color-atelier-grafite)]/[0.04] hover:text-[var(--color-atelier-grafite)] border-transparent"
                  }`}
                >
                  {tab.icon}
                  <div className="flex flex-col text-left min-w-0">
                    <span className="text-[13px] font-bold truncate">{tab.label}</span>
                    <span className="text-[9.5px] uppercase tracking-widest opacity-65 mt-0.5 truncate">
                      {tab.subtitle}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* COLUNA DIREITA: CONTEÚDO DA ABA */}
        <div className="flex-1 min-w-0 rounded-[2rem] lg:rounded-[2.5rem] bg-[var(--panel-bg)] border border-[var(--panel-border)] flex flex-col relative overflow-visible lg:overflow-hidden lg:h-full">
          <AnimatePresence mode="wait">
            {(activeTab === "perfil" || activeTab === "empresa") && (
              <motion.form
                key="dados-form"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                onSubmit={handleSave}
                className="flex flex-col lg:h-full min-w-0"
              >
                <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-5 sm:p-8 lg:p-10 flex flex-col gap-7">
                  {activeTab === "perfil" ? (
                    <>
                      <div className="border-b border-[var(--panel-border)] pb-5">
                        <h2 className="font-elegant text-3xl sm:text-4xl text-[var(--color-atelier-grafite)]">
                          Informações Pessoais
                        </h2>
                        <p className="text-[12.5px] text-[var(--color-atelier-grafite)]/60 mt-1.5">
                          Como a equipe se dirige a você e os links de contato.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div className="flex flex-col gap-1.5">
                          <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-atelier-grafite)]/60 pl-1">
                            Nome Completo
                          </label>
                          <input
                            type="text"
                            value={formData.nome}
                            onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                            className={inputClass}
                          />
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-atelier-grafite)]/60 pl-1">
                            Email Principal
                          </label>
                          <input
                            type="email"
                            value={formData.email}
                            disabled
                            className={`${inputClass} opacity-55 cursor-not-allowed`}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div className="flex flex-col gap-1.5">
                          <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-atelier-grafite)]/60 pl-1 flex items-center gap-1.5">
                            <Instagram size={13} /> Instagram
                          </label>
                          <input
                            type="text"
                            value={formData.instagram}
                            onChange={(e) => setFormData({ ...formData, instagram: e.target.value })}
                            className={inputClass}
                            placeholder="@suamarca"
                          />
                        </div>
                        <div className="flex flex-col gap-1.5">
                          <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-atelier-grafite)]/60 pl-1 flex items-center gap-1.5">
                            <Calendar size={13} /> Data de Aniversário
                          </label>
                          <input
                            type="date"
                            value={formData.aniversario}
                            onChange={(e) => setFormData({ ...formData, aniversario: e.target.value })}
                            className={inputClass}
                          />
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-atelier-grafite)]/60 pl-1">
                          Biografia / Resumo Profissional
                        </label>
                        <textarea
                          value={formData.bio}
                          onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                          className={`${inputClass} min-h-[120px] resize-none`}
                          placeholder="Fale-nos um pouco sobre a sua visão..."
                        />
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="border-b border-[var(--panel-border)] pb-5">
                        <h2 className="font-elegant text-3xl sm:text-4xl text-[var(--color-atelier-grafite)]">
                          {isTeamMember ? "Atuação na Empresa" : "Dados Fiscais da Empresa"}
                        </h2>
                        <p className="text-[12.5px] text-[var(--color-atelier-grafite)]/60 mt-1.5">
                          {isTeamMember
                            ? "Identifique o seu cargo oficial perante os clientes."
                            : "Informações essenciais para faturamento e notas fiscais."}
                        </p>
                      </div>

                      {isTeamMember ? (
                        <div className="flex flex-col gap-1.5 w-full md:w-1/2">
                          <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-atelier-grafite)]/60 pl-1">
                            Seu Cargo Oficial
                          </label>
                          <input
                            type="text"
                            value={formData.cargo}
                            onChange={(e) => setFormData({ ...formData, cargo: e.target.value })}
                            className={inputClass}
                            placeholder="Ex: Lead Designer, Gestora Criativa..."
                          />
                        </div>
                      ) : (
                        <div className="flex flex-col gap-5">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            <div className="flex flex-col gap-1.5">
                              <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-atelier-grafite)]/60 pl-1">
                                Nome da Empresa
                              </label>
                              <input
                                type="text"
                                value={formData.empresa}
                                onChange={(e) => setFormData({ ...formData, empresa: e.target.value })}
                                className={inputClass}
                                placeholder="Razão Social ou Nome Fantasia"
                              />
                            </div>
                            <div className="flex flex-col gap-1.5">
                              <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-atelier-grafite)]/60 pl-1">
                                CNPJ / CPF
                              </label>
                              <input
                                type="text"
                                value={formData.nif}
                                onChange={(e) => setFormData({ ...formData, nif: e.target.value })}
                                className={`${inputClass} font-mono`}
                                placeholder="00.000.000/0001-00"
                              />
                            </div>
                          </div>
                          <div className="flex flex-col gap-1.5">
                            <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-atelier-grafite)]/60 pl-1 flex items-center gap-1.5">
                              <MapPin size={13} /> Endereço Fiscal Completo
                            </label>
                            <input
                              type="text"
                              value={formData.endereco}
                              onChange={(e) => setFormData({ ...formData, endereco: e.target.value })}
                              className={inputClass}
                              placeholder="Rua, Número, CEP, Cidade, Estado"
                            />
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div className="p-5 sm:p-6 border-t border-[var(--panel-border)] shrink-0 flex justify-end">
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="w-full sm:w-auto px-8 h-12 rounded-full font-bold uppercase tracking-[0.14em] text-[11px] flex items-center justify-center gap-2.5 transition bg-[var(--color-veronna-navy)] text-[#FAF7F2] hover:bg-[var(--color-veronna-royal)] disabled:opacity-55 cursor-pointer"
                  >
                    {isSaving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                    <span>{isSaving ? "Salvando..." : "Salvar Configurações"}</span>
                  </button>
                </div>
              </motion.form>
            )}

            {activeTab === "navegacao" && isTeamMember && (
              <motion.div
                key="navegacao-tab"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="flex flex-col lg:h-full p-5 sm:p-8 lg:p-10 gap-6 lg:overflow-y-auto custom-scrollbar"
              >
                <div className="border-b border-[var(--panel-border)] pb-5">
                  <h2 className="font-elegant text-3xl sm:text-4xl text-[var(--color-atelier-grafite)]">
                    Formato da Barra de Navegação
                  </h2>
                  <p className="text-[12.5px] text-[var(--color-atelier-grafite)]/60 mt-1.5">
                    No desktop, alterne entre Sidebar vertical e Pílula Flutuante horizontal.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl">
                  {(
                    [
                      {
                        mode: "vertical" as const,
                        title: "Vertical (Sidebar)",
                        desc: "Barra lateral fixa à esquerda com acesso rápido às áreas.",
                        icon: <PanelLeft size={20} />,
                      },
                      {
                        mode: "horizontal" as const,
                        title: "Horizontal (Pílula Flutuante)",
                        desc: "Tela cheia com pílula flutuante minimalista na base.",
                        icon: <PanelBottom size={20} />,
                      },
                    ]
                  ).map((opt) => {
                    const active = navMode === opt.mode;
                    return (
                      <button
                        key={opt.mode}
                        type="button"
                        onClick={() => {
                          setNavMode(opt.mode);
                          showToast(`Barra de navegação alterada para ${opt.title}.`);
                        }}
                        className={`flex flex-col gap-3 p-6 rounded-3xl border text-left transition cursor-pointer ${
                          active
                            ? "bg-[var(--color-veronna-navy)]/10 border-[var(--color-veronna-navy)]/40"
                            : "bg-[var(--color-atelier-grafite)]/[0.03] border-[var(--panel-border)] hover:bg-[var(--color-atelier-grafite)]/[0.06]"
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <div
                            className={`w-11 h-11 rounded-2xl flex items-center justify-center ${
                              active
                                ? "bg-[var(--color-veronna-navy)] text-[#FAF7F2]"
                                : "bg-[var(--color-atelier-grafite)]/[0.06] text-[var(--color-atelier-grafite)]/65"
                            }`}
                          >
                            {opt.icon}
                          </div>
                          {active && (
                            <span className="px-2.5 py-1 rounded-full bg-[var(--color-veronna-navy)]/15 text-[var(--color-veronna-navy)] text-[10px] font-bold uppercase tracking-widest">
                              Ativo
                            </span>
                          )}
                        </div>
                        <h3 className="font-elegant text-2xl text-[var(--color-atelier-grafite)]">
                          {opt.title}
                        </h3>
                        <p className="text-[12px] text-[var(--color-atelier-grafite)]/60 leading-relaxed">
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {activeTab === "seguranca" && (
              <motion.div
                key="security-form"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="flex flex-col lg:h-full min-w-0"
              >
                <div className="flex-1 lg:overflow-y-auto custom-scrollbar p-5 sm:p-8 lg:p-10 flex flex-col gap-9">
                  <div className="border-b border-[var(--panel-border)] pb-5">
                    <h2 className="font-elegant text-3xl sm:text-4xl text-[var(--color-atelier-grafite)]">
                      Segurança &amp; Acesso
                    </h2>
                    <p className="text-[12.5px] text-[var(--color-atelier-grafite)]/60 mt-1.5">
                      Configure Face ID / Impressão Digital, notificações push e sua senha.
                    </p>
                  </div>

                  <BiometricPasskeySettings />

                  <div className="border-t border-[var(--panel-border)] pt-8">
                    <WebPushSettings />
                  </div>

                  <form
                    onSubmit={handleChangePassword}
                    className="flex flex-col gap-5 border-t border-[var(--panel-border)] pt-8 max-w-xl"
                  >
                    <div className="space-y-1">
                      <span className="tess-eyebrow block">Credencial</span>
                      <h3 className="font-elegant text-2xl text-[var(--color-atelier-grafite)]">
                        {hasPassword ? "Redefinir senha" : "Definir senha de acesso"}
                      </h3>
                      {!hasPassword && (
                        <p className="text-[12px] text-[var(--color-atelier-grafite)]/60">
                          Sua conta entrou via Google/Clerk e ainda não possui senha. Crie uma agora para acessar também por e-mail e senha.
                        </p>
                      )}
                    </div>

                    <div className="p-5 sm:p-6 rounded-3xl bg-[var(--color-atelier-grafite)]/[0.03] border border-[var(--panel-border)] flex flex-col gap-4">
                      {hasPassword && (
                        <div className="flex flex-col gap-1.5">
                          <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-atelier-grafite)]/60 pl-1 flex items-center gap-1.5">
                            <Lock size={13} /> Senha Atual
                          </label>
                          <input
                            type="password"
                            required
                            autoComplete="current-password"
                            value={passwordData.currentPassword}
                            onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                            className={inputClass}
                          />
                        </div>
                      )}
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-atelier-grafite)]/60 pl-1 flex items-center gap-1.5">
                          <Lock size={13} /> Nova Senha
                        </label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          autoComplete="new-password"
                          placeholder="Mínimo de 6 caracteres"
                          value={passwordData.newPassword}
                          onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                          className={inputClass}
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-atelier-grafite)]/60 pl-1 flex items-center gap-1.5">
                          <CheckCircle2 size={13} /> Confirmar Senha
                        </label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          autoComplete="new-password"
                          placeholder="Repita a nova senha"
                          value={passwordData.confirmPassword}
                          onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={isChangingPassword || !passwordData.newPassword || !passwordData.confirmPassword}
                        className="w-full sm:w-auto px-8 h-12 rounded-full font-bold uppercase tracking-[0.14em] text-[11px] flex items-center justify-center gap-2 transition bg-[var(--color-atelier-grafite)] text-[var(--color-atelier-creme)] hover:opacity-90 disabled:opacity-45 cursor-pointer"
                      >
                        {isChangingPassword ? <Loader2 size={15} className="animate-spin" /> : <KeyRound size={15} />}
                        <span>{isChangingPassword ? "Salvando..." : hasPassword ? "Redefinir Senha" : "Criar Senha"}</span>
                      </button>
                    </div>
                  </form>
                </div>
              </motion.div>
            )}

            {activeTab === "contrato" && !isTeamMember && (
              <motion.div
                key="contrato"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="flex flex-col gap-6 lg:h-full p-5 sm:p-8 lg:p-10 lg:overflow-y-auto custom-scrollbar"
              >
                <div className="border-b border-[var(--panel-border)] pb-5">
                  <h2 className="font-elegant text-3xl sm:text-4xl text-[var(--color-atelier-grafite)]">
                    Termos Legais e Contrato
                  </h2>
                  <p className="text-[12.5px] text-[var(--color-atelier-grafite)]/60 mt-1.5">
                    Acesso imediato à documentação do seu projeto.
                  </p>
                </div>

                <div className="flex-1 flex items-center justify-center py-6">
                  <div className="p-7 sm:p-9 rounded-3xl bg-[var(--color-atelier-grafite)]/[0.03] border border-[var(--panel-border)] max-w-md w-full flex flex-col items-center text-center gap-5">
                    <div className="w-16 h-16 rounded-2xl bg-[var(--color-veronna-navy)]/10 text-[var(--color-veronna-navy)] flex items-center justify-center">
                      <ShieldCheck size={30} />
                    </div>
                    <div className="space-y-2">
                      <h3 className="font-elegant text-2xl sm:text-3xl text-[var(--color-atelier-grafite)] leading-tight">
                        Contrato de Prestação de Serviços
                      </h3>
                      <p className="text-[12.5px] text-[var(--color-atelier-grafite)]/60 leading-relaxed">
                        Assinado digitalmente com cláusulas de entregáveis, confidencialidade e prazos.
                      </p>
                    </div>
                    <div className="w-full px-4 py-3 rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)] flex justify-between items-center text-[11px] font-bold uppercase tracking-wider text-[var(--color-atelier-grafite)]/70">
                      <span>Status</span>
                      {contractUrl ? (
                        <span className="text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                          <CheckCircle2 size={13} /> Disponível
                        </span>
                      ) : (
                        <span className="text-[var(--color-veronna-navy)] inline-flex items-center gap-1">
                          <Clock size={13} /> Em elaboração
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (contractUrl) window.open(contractUrl, "_blank");
                        else showToast("O seu contrato será disponibilizado neste espaço em breve.");
                      }}
                      className={`w-full h-12 rounded-full flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] transition cursor-pointer ${
                        contractUrl
                          ? "bg-[var(--color-veronna-navy)] text-[#FAF7F2] hover:bg-[var(--color-veronna-royal)]"
                          : "bg-[var(--color-atelier-grafite)]/[0.06] text-[var(--color-atelier-grafite)]/50"
                      }`}
                    >
                      {contractUrl ? <><LinkIcon size={14} /> Acessar Documento</> : "Aguardando Liberação"}
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
