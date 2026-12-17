"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, CreditCard, Loader2, X } from "lucide-react";
import { toIsoDateOnly } from "@/lib/dateInput";
import { dbUpdate } from "@/lib/dbClient";
import { NotificationEngine } from "@/lib/NotificationEngine";

const toast = (msg: string) => window.dispatchEvent(new CustomEvent("showToast", { detail: msg }));

export function EditContractModal({
  project,
  onClose,
  onSaved,
}: {
  project: any | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [financialValue, setFinancialValue] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Transferência Bancária");
  const [paymentSplit, setPaymentSplit] = useState("50% Entrada / 50% Entrega");
  const [billingDate, setBillingDate] = useState("");
  const [pkg, setPkg] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!project) return;
    setFinancialValue(String(project.financial_value || ""));
    setPaymentMethod(project.payment_method || "Transferência Bancária");
    setPaymentSplit(project.payment_split || "50% Entrada / 50% Entrega");
    setBillingDate(toIsoDateOnly(project.billing_date) ?? "");
    setPkg("");
  }, [project]);

  if (!project) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (project.isAgency) {
        await dbUpdate("agencies", { id: project.client_id }, {
          financial_value: financialValue ? parseFloat(financialValue) : 0,
          billing_date: billingDate || null,
        });
      } else {
        const updates: any = {
          financial_value: financialValue ? parseFloat(financialValue) : 0,
          payment_method: paymentMethod,
          payment_split: paymentSplit,
          billing_date: billingDate || null,
        };
        if (pkg.includes("Pacote")) updates.instagram_package = pkg;
        await dbUpdate("projects", { id: project.id }, updates);
        if (project.client_id) {
          await NotificationEngine.notifyUser(
            project.client_id,
            "💳 Atualização Contratual",
            "Os dados financeiros e/ou escopo do seu projeto foram atualizados.",
            "info",
          );
        }
      }
      toast("Contrato atualizado.");
      onClose();
      onSaved();
    } catch {
      toast("Erro ao atualizar contrato.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
      <div onClick={onClose} className="absolute inset-0 bg-black/45 backdrop-blur-sm" />
      <div className="relative w-full max-w-[540px] bg-[#FAF7F2] rounded-3xl shadow-2xl border border-black/10 overflow-hidden z-10">
        <div className="px-6 py-4 border-b border-black/[0.06] bg-white/80 flex justify-between items-center">
          <h2 className="font-elegant text-xl text-[var(--color-veronna-navy)] flex items-center gap-2">
            <CreditCard size={18} className="text-[var(--color-veronna-bordo)]" /> Ajustar Recebíveis &amp; Contrato
          </h2>
          <button type="button" onClick={onClose} className="w-8 h-8 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-500">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-gray-500">Valor Contratual (R$)</span>
              <input type="number" required value={financialValue} onChange={(e) => setFinancialValue(e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 font-bold" />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-gray-500">Data de Cobrança</span>
              <input type="date" value={billingDate} onChange={(e) => setBillingDate(e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5" />
            </label>
            {!project.isAgency && (
              <>
                <label className="space-y-1">
                  <span className="text-[10px] font-bold uppercase text-gray-500">Método</span>
                  <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5">
                    <option>Transferência Bancária</option>
                    <option>Pix</option>
                    <option>Cartão de Crédito (Stripe)</option>
                    <option>Dinheiro (Internacional)</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] font-bold uppercase text-gray-500">Modelo</span>
                  <select value={paymentSplit} onChange={(e) => setPaymentSplit(e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5">
                    <option>50% Entrada / 50% Entrega</option>
                    <option>30% / 30% / 40%</option>
                    <option>100% Antecipado</option>
                    <option>Faturado ao fim do mês</option>
                  </select>
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-[10px] font-bold uppercase text-gray-500">Alterar Pacote (Opcional)</span>
                  <select value={pkg} onChange={(e) => setPkg(e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5">
                    <option value="">Manter atual</option>
                    <option>Pacote 1</option>
                    <option>Pacote 2</option>
                    <option>Pacote 3</option>
                    <option>Pacote 4</option>
                  </select>
                </label>
              </>
            )}
          </div>
          <button type="submit" disabled={saving} className="w-full py-3 rounded-xl bg-[var(--color-veronna-navy)] text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2">
            {saving ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
            Salvar Alterações
          </button>
        </form>
      </div>
    </div>
  );
}
