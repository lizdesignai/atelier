"use client";

import { useEffect, useState } from "react";
import { Briefcase, Calendar, CreditCard, DollarSign, Layers, Loader2, Users, X } from "lucide-react";
import { dbDelete, dbSelectOne } from "@/lib/dbClient";
import { NotificationEngine } from "@/lib/NotificationEngine";
import { LAUNCH_PACKAGE_SCOPES, type LaunchPackageScope, type LaunchScheduleModality } from "@/lib/launch/launchTypes";
import { LaunchScopeFields } from "./LaunchScopeFields";
import type { AccessPopupPayload } from "./AccessCredentialsModal";

const toast = (msg: string) => window.dispatchEvent(new CustomEvent("showToast", { detail: msg }));

export interface InitialNewClientPrefill {
  nome?: string;
  email?: string;
  empresa?: string;
  instagram?: string;
}

export function NewProjectModal({
  isOpen,
  initialClientId,
  initialNewClient,
  initialServiceType,
  availableClients,
  onClose,
  onCreated,
}: {
  isOpen: boolean;
  initialClientId?: string;
  initialNewClient?: InitialNewClientPrefill;
  initialServiceType?: "Identidade Visual" | "Gestão de Instagram" | "O Mapa" | "Gestão de Tráfego" | "Fórmula de Lançamento";
  availableClients: any[];
  onClose: () => void;
  onCreated: (credentials?: AccessPopupPayload) => void;
}) {
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState(initialClientId || "");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [empresa, setEmpresa] = useState("");
  const [instagram, setInstagram] = useState("");
  const [serviceType, setServiceType] = useState<"Identidade Visual" | "Gestão de Instagram" | "O Mapa" | "Gestão de Tráfego" | "Fórmula de Lançamento">("Identidade Visual");
  const [projectPackage, setProjectPackage] = useState("Identidade Visual");
  const [financialValue, setFinancialValue] = useState("");
  const [includeTrafficAddon, setIncludeTrafficAddon] = useState(false);
  const [trafficAddonValue, setTrafficAddonValue] = useState("1500");
  const [includeLaunchAddon, setIncludeLaunchAddon] = useState(false);
  const [launchAddonValue, setLaunchAddonValue] = useState("3500");
  const [launchScope, setLaunchScope] = useState<LaunchPackageScope>("full_cycle");
  const [launchModality, setLaunchModality] = useState<LaunchScheduleModality>("estruturante");
  const [paymentMethod, setPaymentMethod] = useState("Transferência Bancária");
  const [paymentRecurrence, setPaymentRecurrence] = useState("Único");
  const [paymentSplit, setPaymentSplit] = useState("50% Entrada / 50% Entrega");
  const [billingDate, setBillingDate] = useState("");
  const [contractStart, setContractStart] = useState("");
  const [contractEnd, setContractEnd] = useState("");
  const [postsQty, setPostsQty] = useState("0");
  const [videosQty, setVideosQty] = useState("0");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (initialClientId) {
      setIsCreatingNew(false);
      setSelectedClientId(initialClientId);
    } else if (initialNewClient) {
      setIsCreatingNew(true);
      setSelectedClientId("");
      setNome(initialNewClient.nome || "");
      setEmail(initialNewClient.email || "");
      setEmpresa(initialNewClient.empresa || "");
      setInstagram(initialNewClient.instagram || "");
    }
    if (initialServiceType) {
      setServiceType(initialServiceType);
    }
  }, [initialClientId, initialNewClient, initialServiceType, isOpen]);

  useEffect(() => {
    if (serviceType === "Identidade Visual") {
      setProjectPackage("Identidade Visual");
      setPaymentRecurrence("Único");
      setPaymentSplit("50% Entrada / 50% Entrega");
    } else if (serviceType === "O Mapa") {
      setProjectPackage("O Mapa - Sessão Única");
      setPaymentRecurrence("Único");
      setPaymentSplit("100% Antecipado");
    } else if (serviceType === "Gestão de Tráfego") {
      setProjectPackage("Adicional · Gestão de Tráfego");
      setPaymentRecurrence("Mensal");
      setPaymentSplit("100% Antecipado (Mensal)");
      setIncludeTrafficAddon(false);
    } else if (serviceType === "Fórmula de Lançamento") {
      setProjectPackage(LAUNCH_PACKAGE_SCOPES[launchScope].packageLabel);
      setPaymentRecurrence("Único");
      setPaymentSplit("50% Entrada / 50% Entrega");
      setIncludeLaunchAddon(false);
    } else {
      setProjectPackage("Pacote 1");
      setPaymentRecurrence("Mensal");
      setPaymentSplit("100% Antecipado (Mensal)");
    }
  }, [serviceType]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    let finalClientId = selectedClientId;
    let clientEmail = "";
    let clientName = "";
    let tempPass = "";

    try {
      const selected = availableClients.find((c) => c.id === selectedClientId);
      const convertingLead = !isCreatingNew && Boolean(selected?.isLead);

      if (isCreatingNew || convertingLead) {
        const cName = convertingLead ? selected.nome : nome;
        const cEmail = convertingLead ? selected.email : email;
        const cEmpresa = convertingLead ? selected.empresa : empresa;
        const cIg = convertingLead ? selected.instagram || "" : instagram;
        if (!cName || !cEmail || !cEmpresa) {
          toast("Preencha nome, e-mail e empresa do cliente.");
          setSubmitting(false);
          return;
        }
        const inviteRes = await fetch("/api/auth/invite", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nome: cName,
            email: cEmail,
            empresa: cEmpresa,
            instagram: cIg,
            role: "client",
            skipProjectCreation: true,
            allowExisting: true,
            regeneratePassword: true,
          }),
        });
        const inviteData = await inviteRes.json();
        if (!inviteRes.ok) {
          if (inviteRes.status === 409) {
            const existing = await dbSelectOne("profiles", { email: cEmail.trim().toLowerCase() }, "id, nome, email");
            if (!existing?.id) throw new Error(inviteData.error || "Falha ao localizar cliente.");
            finalClientId = existing.id;
            clientEmail = existing.email || cEmail;
            clientName = existing.nome || cName;
            tempPass = inviteData.defaultPassword || "";
          } else {
            throw new Error(inviteData.error || "Falha ao criar usuário.");
          }
        } else {
          finalClientId = inviteData.user.id;
          clientEmail = inviteData.user.email || cEmail;
          clientName = inviteData.user.nome || cName;
          tempPass = inviteData.defaultPassword || "";
        }
        if (convertingLead) await dbDelete("leads", { id: selectedClientId });
      } else if (!finalClientId) {
        toast("Selecione um cliente.");
        setSubmitting(false);
        return;
      } else if (selected) {
        clientEmail = selected.email;
        clientName = selected.nome;
      }

      const res = await fetch("/api/clients/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_id: finalClientId,
          service_type: serviceType,
          project_package: projectPackage,
          financial_value: financialValue,
          payment_method: paymentMethod,
          payment_recurrence: paymentRecurrence,
          payment_split: paymentSplit,
          billing_date: billingDate,
          contract_start: contractStart,
          contract_end: contractEnd,
          posts_quantity: postsQty,
          videos_quantity: videosQty,
          include_traffic_addon: serviceType !== "Gestão de Tráfego" && includeTrafficAddon,
          traffic_addon_value: includeTrafficAddon ? trafficAddonValue : 0,
          include_launch_addon: serviceType !== "Fórmula de Lançamento" && includeLaunchAddon,
          launch_addon_value: includeLaunchAddon ? launchAddonValue : 0,
          launch_scope: launchScope,
          launch_modality: launchModality,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Falha ao criar projeto.");
      }
      await NotificationEngine.notifyUser(
        finalClientId,
        "🎉 Bem-vindo ao Atelier",
        "A sua mesa de trabalho foi ativada. Pode agora aceder ao seu Cockpit executivo.",
        "success",
        "/cockpit",
      );
      toast("Projeto consolidado e demandas atribuídas.");
      onClose();
      onCreated(
        tempPass && clientEmail
          ? { email: clientEmail, pass: tempPass, nome: clientName || "Cliente", service: serviceType }
          : undefined,
      );
    } catch (err: any) {
      toast(err?.message || "Erro ao criar projeto.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
      <div onClick={onClose} className="absolute inset-0 bg-black/45 backdrop-blur-sm" />
      <div className="relative w-full max-w-[740px] max-h-[90vh] bg-[#FAF7F2] rounded-3xl shadow-2xl border border-black/10 flex flex-col overflow-hidden z-10">
        <div className="px-6 py-4 border-b border-black/[0.06] bg-white/80 flex justify-between items-center">
          <div>
            <h2 className="font-elegant text-2xl text-[var(--color-veronna-navy)] flex items-center gap-2">
              <Briefcase size={20} className="text-[var(--color-veronna-bordo)]" /> Firmar Novo Contrato
            </h2>
            <p className="text-[11px] text-gray-500">Cria projeto e distribui demandas iniciais</p>
          </div>
          <button type="button" onClick={onClose} className="w-8 h-8 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-500">
            <X size={16} />
          </button>
        </div>

        <form id="new-contract-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
          <div className="bg-white/80 p-4 rounded-2xl border border-black/[0.06] space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold uppercase tracking-wider text-[10px] text-[var(--color-veronna-navy)] flex items-center gap-1.5">
                <Users size={13} /> 1. Cliente
              </span>
              <div className="inline-flex rounded-xl bg-gray-100 p-0.5">
                <button type="button" onClick={() => setIsCreatingNew(false)} className={`px-3 py-1 rounded-lg text-[10px] font-bold ${!isCreatingNew ? "bg-[var(--color-veronna-navy)] text-white" : "text-gray-600"}`}>
                  Existente
                </button>
                <button type="button" onClick={() => { setIsCreatingNew(true); setSelectedClientId(""); }} className={`px-3 py-1 rounded-lg text-[10px] font-bold ${isCreatingNew ? "bg-[var(--color-veronna-navy)] text-white" : "text-gray-600"}`}>
                  Novo
                </button>
              </div>
            </div>

            {!isCreatingNew ? (
              <select required value={selectedClientId} onChange={(e) => setSelectedClientId(e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 font-medium">
                <option value="" disabled>-- Selecione um cliente --</option>
                {availableClients.map((c) => (
                  <option key={c.id} value={c.id}>{c.nome} ({c.email})</option>
                ))}
              </select>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input required placeholder="Nome completo" value={nome} onChange={(e) => setNome(e.target.value)} className="bg-white border border-gray-200 rounded-xl px-3 py-2" />
                <input required type="email" placeholder="E-mail" value={email} onChange={(e) => setEmail(e.target.value)} className="bg-white border border-gray-200 rounded-xl px-3 py-2" />
                <input required placeholder="Empresa / Marca" value={empresa} onChange={(e) => setEmpresa(e.target.value)} className="bg-white border border-gray-200 rounded-xl px-3 py-2" />
                <input placeholder="Instagram (@perfil)" value={instagram} onChange={(e) => setInstagram(e.target.value)} className="bg-white border border-gray-200 rounded-xl px-3 py-2" />
              </div>
            )}
          </div>

          <div className="bg-white/80 p-4 rounded-2xl border border-black/[0.06] space-y-3">
            <span className="font-bold uppercase tracking-wider text-[10px] text-[var(--color-veronna-navy)] flex items-center gap-1.5">
              <Layers size={13} /> 2. Serviço &amp; Escopo
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {(["Identidade Visual", "Gestão de Instagram", "O Mapa", "Gestão de Tráfego", "Fórmula de Lançamento"] as const).map((svc) => (
                <button key={svc} type="button" onClick={() => setServiceType(svc)} className={`py-2 px-1 rounded-xl text-[11px] font-bold border ${serviceType === svc ? "bg-[var(--color-veronna-navy)] text-white border-[var(--color-veronna-navy)]" : "bg-white text-gray-600 border-gray-200"}`}>
                  {svc === "Identidade Visual" ? "IDV" : svc === "Gestão de Instagram" ? "Instagram" : svc === "O Mapa" ? "O Mapa" : svc === "Gestão de Tráfego" ? "Tráfego Pago" : "Lançamento"}
                </button>
              ))}
            </div>
            {serviceType === "Fórmula de Lançamento" && (
              <LaunchScopeFields
                scope={launchScope}
                modality={launchModality}
                onChangeScope={(next) => {
                  setLaunchScope(next);
                  setProjectPackage(LAUNCH_PACKAGE_SCOPES[next].packageLabel);
                }}
                onChangeModality={setLaunchModality}
              />
            )}
            {serviceType === "Identidade Visual" ? (
              <select value={projectPackage} onChange={(e) => setProjectPackage(e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 font-semibold">
                <option>Identidade Visual</option>
                <option>Rebranding Pleno</option>
                <option>Identidade + Web Design</option>
              </select>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <label className="space-y-1"><span className="text-[10px] text-gray-500">Início</span><input type="date" value={contractStart} onChange={(e) => setContractStart(e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-2" /></label>
                <label className="space-y-1"><span className="text-[10px] text-gray-500">Fim</span><input type="date" value={contractEnd} onChange={(e) => setContractEnd(e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-2" /></label>
                <label className="space-y-1"><span className="text-[10px] text-gray-500">Qtd Posts</span><input type="number" min="0" value={postsQty} onChange={(e) => setPostsQty(e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-2" /></label>
                <label className="space-y-1"><span className="text-[10px] text-gray-500">Qtd Vídeos</span><input type="number" min="0" value={videosQty} onChange={(e) => setVideosQty(e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-2.5 py-2" /></label>
              </div>
            )}
          </div>

          <div className="bg-white/80 p-4 rounded-2xl border border-black/[0.06] space-y-3">
            <span className="font-bold uppercase tracking-wider text-[10px] text-[var(--color-veronna-bordo)] flex items-center gap-1.5">
              <DollarSign size={13} /> 3. Financeiro &amp; Ciclo
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input type="number" required placeholder="Valor Contratual (R$)" value={financialValue} onChange={(e) => setFinancialValue(e.target.value)} className="bg-white border border-gray-200 rounded-xl px-3 py-2.5 font-bold" />
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="bg-white border border-gray-200 rounded-xl px-3 py-2.5">
                <option>Transferência Bancária</option>
                <option>Pix</option>
                <option>Cartão de Crédito (Stripe)</option>
                <option>Dinheiro (Internacional)</option>
              </select>
              <select value={paymentSplit} onChange={(e) => setPaymentSplit(e.target.value)} className="bg-white border border-gray-200 rounded-xl px-3 py-2.5">
                <option>50% Entrada / 50% Entrega</option>
                <option>30% / 30% / 40%</option>
                <option>100% Antecipado (Mensal)</option>
                <option>100% Antecipado</option>
                <option>Faturado ao fim do mês</option>
              </select>
              <label className="flex items-center gap-2 bg-white border border-gray-200 rounded-xl px-3 py-2">
                <Calendar size={13} className="text-gray-400" />
                <input type="date" required value={billingDate} onChange={(e) => setBillingDate(e.target.value)} className="w-full outline-none" />
              </label>
            </div>

            {serviceType !== "Gestão de Tráfego" && (
              <div className="pt-2 border-t border-black/[0.06] space-y-2">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="font-semibold text-[11px] text-[#0369A1]">
                    + Incluir Adicional de Gestão de Tráfego (gera demandas mensais auto)
                  </span>
                  <input
                    type="checkbox"
                    checked={includeTrafficAddon}
                    onChange={(e) => setIncludeTrafficAddon(e.target.checked)}
                    className="w-4 h-4 accent-[#0369A1]"
                  />
                </label>
                {includeTrafficAddon && (
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FAF7F2] p-2.5 rounded-xl border border-[#0369A1]/20">
                    <input
                      type="number"
                      min="0"
                      value={trafficAddonValue}
                      onChange={(e) => setTrafficAddonValue(e.target.value)}
                      placeholder="Adicional Tráfego (R$/mês)"
                      className="w-44 bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 font-bold"
                    />
                    <span className="text-[11px] text-gray-600 tabular-nums">
                      Valor Total do Pacote:{" "}
                      <strong className="text-[var(--color-veronna-navy)]">
                        {((Number(financialValue) || 0) + (Number(trafficAddonValue) || 0)).toLocaleString("pt-BR", {
                          style: "currency",
                          currency: "BRL",
                        })}
                      </strong>
                    </span>
                  </div>
                )}
              </div>
            )}
            {serviceType !== "Fórmula de Lançamento" && (
              <div className="pt-2 border-t border-black/[0.06] space-y-2">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="font-semibold text-[11px] text-[#7C2D12]">
                    + Incluir Adicional de Fórmula de Lançamento (gera macrofases 00–09 no Tessera)
                  </span>
                  <input
                    type="checkbox"
                    checked={includeLaunchAddon}
                    onChange={(e) => setIncludeLaunchAddon(e.target.checked)}
                    className="w-4 h-4 accent-[#7C2D12]"
                  />
                </label>
                {includeLaunchAddon && (
                  <div className="space-y-2 bg-[#FAF7F2] p-2.5 rounded-xl border border-[#7C2D12]/20">
                    <LaunchScopeFields
                      scope={launchScope}
                      modality={launchModality}
                      onChangeScope={setLaunchScope}
                      onChangeModality={setLaunchModality}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <input
                        type="number"
                        min="0"
                        value={launchAddonValue}
                        onChange={(e) => setLaunchAddonValue(e.target.value)}
                        placeholder="Valor Lançamento (R$)"
                        className="w-44 bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 font-bold"
                      />
                      <span className="text-[11px] text-gray-600 tabular-nums">
                        Total c/ Lançamento:{" "}
                        <strong className="text-[var(--color-veronna-navy)]">
                          {((Number(financialValue) || 0) + (includeTrafficAddon ? Number(trafficAddonValue) || 0 : 0) + (Number(launchAddonValue) || 0)).toLocaleString("pt-BR", {
                            style: "currency",
                            currency: "BRL",
                          })}
                        </strong>
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </form>

        <div className="px-6 py-4 border-t border-black/[0.06] bg-white/80">
          <button type="submit" form="new-contract-form" disabled={submitting || (!isCreatingNew && !selectedClientId)} className="w-full py-3 rounded-xl bg-[var(--color-veronna-navy)] text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-50">
            {submitting ? <Loader2 size={15} className="animate-spin" /> : <CreditCard size={15} />}
            Validar Contrato e Criar Demandas
          </button>
        </div>
      </div>
    </div>
  );
}
