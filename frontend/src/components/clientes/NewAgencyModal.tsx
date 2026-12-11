"use client";

import { useState } from "react";
import { Building, CheckCircle2, Loader2, Plus, Trash2, Trello, X } from "lucide-react";
import { dbInsert } from "@/lib/dbClient";

const toast = (msg: string) => window.dispatchEvent(new CustomEvent("showToast", { detail: msg }));

export function NewAgencyModal({
  isOpen,
  onClose,
  onCreated,
}: {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [name, setName] = useState("");
  const [financialValue, setFinancialValue] = useState("");
  const [billingDate, setBillingDate] = useState("");
  const [subclients, setSubclients] = useState([{ name: "", deliverables_count: 1, trello_url: "" }]);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      const agencyRes = await dbInsert("agencies", {
        name: name.trim(),
        financial_value: financialValue ? parseFloat(financialValue) : 0,
        billing_date: billingDate || null,
        status: "active",
      });
      if (agencyRes.error) throw new Error(agencyRes.error.message);
      const agency = agencyRes.data;

      if (subclients.length > 0) {
        const subRes = await dbInsert(
          "agency_subclients",
          subclients.map((s) => ({
            agency_id: agency.id,
            name: s.name,
            deliverables_count: s.deliverables_count,
            trello_url: s.trello_url || null,
          })),
        );
        if (subRes.error) throw new Error(subRes.error.message);
        const inserted = Array.isArray(subRes.data) ? subRes.data : [subRes.data];
        const baseDate = billingDate ? new Date(billingDate) : new Date();
        const tasksToInsert: any[] = [];
        inserted.forEach((sub: any) => {
          for (let i = 1; i <= sub.deliverables_count; i++) {
            const target = new Date(baseDate);
            target.setDate(target.getDate() + Math.floor((30 / sub.deliverables_count) * i));
            tasksToInsert.push({
              agency_id: agency.id,
              subclient_id: sub.id,
              title: `Produção (Agência): ${sub.name} - Demanda ${i}/${sub.deliverables_count}`,
              stage: "Produção Contínua",
              task_type: "design",
              estimated_time: 60,
              deadline: target.toISOString(),
              status: "pending",
            });
          }
        });
        if (tasksToInsert.length > 0) {
          const tRes = await dbInsert("tasks", tasksToInsert);
          if (tRes.error) throw new Error(tRes.error.message);
        }
      }

      toast("Agência parceira adicionada com sucesso!");
      setName("");
      setFinancialValue("");
      setBillingDate("");
      setSubclients([{ name: "", deliverables_count: 1, trello_url: "" }]);
      onClose();
      onCreated();
    } catch {
      toast("Erro ao criar operação de agência.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4">
      <div onClick={onClose} className="absolute inset-0 bg-black/45 backdrop-blur-sm" />
      <div className="relative w-full max-w-[700px] max-h-[90vh] bg-[#FAF7F2] rounded-3xl shadow-2xl border border-black/10 flex flex-col overflow-hidden z-10">
        <div className="px-6 py-4 border-b border-black/[0.06] bg-white/80 flex justify-between items-center">
          <div>
            <h2 className="font-elegant text-2xl text-[var(--color-veronna-navy)] flex items-center gap-2">
              <Building size={20} className="text-[var(--color-veronna-bordo)]" /> Nova Agência Parceira
            </h2>
            <p className="text-[11px] text-gray-500">White-label &amp; Terceirização</p>
          </div>
          <button type="button" onClick={onClose} className="w-8 h-8 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-500">
            <X size={16} />
          </button>
        </div>

        <form id="new-agency-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
          <div className="bg-white/80 p-4 rounded-2xl border border-black/[0.06] grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input required placeholder="Nome da Agência" value={name} onChange={(e) => setName(e.target.value)} className="bg-white border border-gray-200 rounded-xl px-3 py-2.5 font-semibold" />
            <input required type="date" value={billingDate} onChange={(e) => setBillingDate(e.target.value)} className="bg-white border border-gray-200 rounded-xl px-3 py-2.5" />
            <input required type="number" placeholder="Valor Contratual MRR (R$)" value={financialValue} onChange={(e) => setFinancialValue(e.target.value)} className="sm:col-span-2 bg-white border border-gray-200 rounded-xl px-3 py-2.5 font-bold" />
          </div>

          <div className="bg-white/80 p-4 rounded-2xl border border-black/[0.06] space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold uppercase tracking-wider text-[10px] text-[var(--color-veronna-navy)]">
                Perfis Geridos &amp; Trello
              </span>
              <button type="button" onClick={() => setSubclients([...subclients, { name: "", deliverables_count: 1, trello_url: "" }])} className="text-[11px] font-bold text-[var(--color-veronna-bordo)] flex items-center gap-1 hover:underline">
                <Plus size={12} /> Add Perfil
              </button>
            </div>
            {subclients.map((sub, idx) => (
              <div key={idx} className="flex flex-col sm:flex-row items-center gap-2 bg-[#FAF7F2] p-2.5 rounded-xl border border-gray-200/70">
                <input required placeholder="Nome do Perfil" value={sub.name} onChange={(e) => setSubclients(subclients.map((s, i) => (i === idx ? { ...s, name: e.target.value } : s)))} className="flex-1 w-full bg-white rounded-lg px-2.5 py-2 border border-gray-200" />
                <input required type="number" min="1" value={sub.deliverables_count} onChange={(e) => setSubclients(subclients.map((s, i) => (i === idx ? { ...s, deliverables_count: parseInt(e.target.value || "1", 10) } : s)))} className="w-20 bg-white rounded-lg px-2 py-2 border border-gray-200 text-center font-bold" />
                <div className="flex items-center gap-1.5 w-full sm:w-48 bg-white rounded-lg px-2.5 py-2 border border-gray-200">
                  <Trello size={13} className="text-[#0079BF] shrink-0" />
                  <input type="url" placeholder="URL Trello" value={sub.trello_url} onChange={(e) => setSubclients(subclients.map((s, i) => (i === idx ? { ...s, trello_url: e.target.value } : s)))} className="w-full outline-none text-[11px]" />
                </div>
                <button type="button" disabled={subclients.length === 1} onClick={() => setSubclients(subclients.filter((_, i) => i !== idx))} className="text-red-500 disabled:opacity-30 p-1">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </form>

        <div className="px-6 py-4 border-t border-black/[0.06] bg-white/80">
          <button type="submit" form="new-agency-form" disabled={submitting || !name.trim()} className="w-full py-3 rounded-xl bg-[var(--color-veronna-navy)] text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-50">
            {submitting ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
            Salvar Agência Parceira
          </button>
        </div>
      </div>
    </div>
  );
}
