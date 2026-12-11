"use client";

import { useState } from "react";
import { CheckCircle2, Copy, Lock, X } from "lucide-react";

export interface AccessPopupPayload {
  email: string;
  pass: string;
  nome: string;
  service?: string;
}

export function AccessCredentialsModal({
  data,
  onClose,
}: {
  data: AccessPopupPayload | null;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  if (!data) return null;

  const handleCopy = () => {
    const loginUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/login`
        : "https://atelier.lizdesign.com.br/login";
    const text = `🎉 Olá, ${data.nome}! Seja bem-vindo(a) ao Atelier.\n\nAqui estão os seus dados de acesso ao seu painel exclusivo:\n• Link de Acesso: ${loginUrl}\n• E-mail: ${data.email}\n• Senha Provisória: ${data.pass}\n• Serviço: ${data.service || "Projeto Ativo"}\n\nPor lá você poderá acompanhar o cronograma, interagir nas etapas e aprovar as entregas em tempo real.`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    window.dispatchEvent(
      new CustomEvent("showToast", { detail: "Credenciais copiadas!" }),
    );
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-[600] flex items-center justify-center p-4">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/55 backdrop-blur-sm cursor-pointer"
      />
      <div className="relative w-full max-w-[480px] bg-white rounded-3xl shadow-2xl border border-black/10 p-6 flex flex-col gap-5 z-10">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--color-veronna-navy)]/10 text-[var(--color-veronna-navy)] flex items-center justify-center">
              <CheckCircle2 size={20} />
            </div>
            <div>
              <h3 className="font-elegant text-xl font-bold text-[var(--color-veronna-navy)]">
                Acesso Liberado
              </h3>
              <p className="text-xs text-gray-500">Credenciais exclusivas do cliente</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-500"
          >
            <X size={16} />
          </button>
        </div>

        <div className="bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 rounded-2xl p-4 flex flex-col gap-3 text-xs">
          <div className="flex items-center justify-between border-b border-black/5 pb-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-bordo)] flex items-center gap-1">
              <Lock size={11} /> Acesso do Cliente
            </span>
            <span className="text-[10px] bg-[var(--color-veronna-navy)]/10 text-[var(--color-veronna-navy)] px-2 py-0.5 rounded-full font-bold">
              {data.service || "Cliente Atelier"}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-gray-400 uppercase font-bold block">Cliente</span>
            <span className="font-semibold text-gray-800 text-sm">{data.nome}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="bg-white p-2.5 rounded-xl border border-gray-200/70">
              <span className="text-[10px] text-gray-400 uppercase font-bold block">E-mail</span>
              <span className="font-mono font-semibold text-gray-800 break-all select-all">
                {data.email}
              </span>
            </div>
            <div className="bg-white p-2.5 rounded-xl border border-gray-200/70">
              <span className="text-[10px] text-gray-400 uppercase font-bold block">
                Senha Provisória
              </span>
              <span className="font-mono font-bold text-[var(--color-veronna-bordo)] select-all">
                {data.pass}
              </span>
            </div>
          </div>
        </div>

        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="flex-1 bg-[var(--color-veronna-navy)] hover:bg-[var(--color-veronna-navy)]/90 text-white py-3 px-4 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2"
          >
            {copied ? <CheckCircle2 size={15} /> : <Copy size={15} />}
            <span>{copied ? "Copiado!" : "Copiar Acesso"}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-3 rounded-xl text-xs font-bold uppercase tracking-wider text-gray-500 hover:bg-gray-100"
          >
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
}
