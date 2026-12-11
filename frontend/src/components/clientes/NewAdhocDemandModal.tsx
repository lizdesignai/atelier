"use client";

import { useEffect, useState } from "react";
import { Loader2, PlusCircle, X } from "lucide-react";

const toast = (msg: string) => window.dispatchEvent(new CustomEvent("showToast", { detail: msg }));

export function NewAdhocDemandModal({
  isOpen,
  defaultClientId,
  clients,
  projects,
  onClose,
  onCreated,
}: {
  isOpen: boolean;
  defaultClientId?: string;
  clients: Array<{ clientId: string; nome: string; empresa: string | null }>;
  projects?: Array<{ projectId: string; clientId: string | null; title: string }>;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [clientId, setClientId] = useState(defaultClientId || "");
  const [projectId, setProjectId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [estimateMinutes, setEstimateMinutes] = useState("90");
  const [workType, setWorkType] = useState("design");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (defaultClientId) setClientId(defaultClientId);
  }, [defaultClientId, isOpen]);

  if (!isOpen) return null;

  const clientProjects = (projects || []).filter((p) => !clientId || p.clientId === clientId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/clients/adhoc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientId,
          projectId: projectId || null,
          title,
          description: description || null,
          amount: Number(amount),
          dueDate,
          estimateMinutes: Number(estimateMinutes) || 90,
          workType,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Falha ao registrar demanda avulsa.");
      toast("Demanda avulsa criada no Tessera e provisionada no B&P!");
      setTitle("");
      setDescription("");
      setAmount("");
      onClose();
      onCreated();
    } catch (err: any) {
      toast(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[130] flex items-center justify-center p-4">
      <div onClick={onClose} className="absolute inset-0 bg-black/45 backdrop-blur-sm" />
      <div className="relative w-full max-w-[540px] bg-[#FAF7F2] rounded-3xl shadow-2xl border border-black/10 overflow-hidden z-10">
        <div className="px-6 py-4 border-b border-black/[0.06] bg-white/80 flex justify-between items-center">
          <div>
            <h2 className="font-elegant text-xl text-[var(--color-veronna-navy)] flex items-center gap-2">
              <PlusCircle size={18} className="text-[var(--color-veronna-bordo)]" /> Nova Demanda Avulsa
            </h2>
            <p className="text-[11px] text-gray-500">Nasce simultaneamente no Tessera (execução) e no B&amp;P (receita)</p>
          </div>
          <button type="button" onClick={onClose} className="w-8 h-8 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-500">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-3.5 text-xs">
          {!defaultClientId && (
            <label className="block space-y-1">
              <span className="text-[10px] font-bold uppercase text-gray-500">Cliente</span>
              <select required value={clientId} onChange={(e) => setClientId(e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 font-medium">
                <option value="" disabled>-- Selecione --</option>
                {clients.map((c) => (
                  <option key={c.clientId} value={c.clientId}>
                    {c.empresa || c.nome} ({c.nome})
                  </option>
                ))}
              </select>
            </label>
          )}

          {clientProjects.length > 0 && (
            <label className="block space-y-1">
              <span className="text-[10px] font-bold uppercase text-gray-500">Projeto Vinculado (Opcional)</span>
              <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5">
                <option value="">Automático (projeto ativo principal)</option>
                {clientProjects.map((p) => (
                  <option key={p.projectId} value={p.projectId}>{p.title}</option>
                ))}
              </select>
            </label>
          )}

          <label className="block space-y-1">
            <span className="text-[10px] font-bold uppercase text-gray-500">Título da Entrega Extra</span>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex: Desdobramento de Campanha + 3 Reels" className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 font-medium" />
          </label>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <label className="block space-y-1 sm:col-span-2">
              <span className="text-[10px] font-bold uppercase text-gray-500">Valor (R$)</span>
              <input type="number" step="0.01" required value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="850.00" className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5 font-bold" />
            </label>
            <label className="block space-y-1 sm:col-span-2">
              <span className="text-[10px] font-bold uppercase text-gray-500">Vencimento / Prazo</span>
              <input type="date" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5" />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block space-y-1">
              <span className="text-[10px] font-bold uppercase text-gray-500">Tipo Tessera</span>
              <select value={workType} onChange={(e) => setWorkType(e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5">
                <option value="design">Design / Peça Gráfica</option>
                <option value="video">Vídeo / Reels</option>
                <option value="copy">Copywriting</option>
                <option value="captacao">Captação</option>
                <option value="deliverable">Entregável Geral</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[10px] font-bold uppercase text-gray-500">Estimativa (min)</span>
              <input type="number" min="15" step="15" value={estimateMinutes} onChange={(e) => setEstimateMinutes(e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2.5" />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-[10px] font-bold uppercase text-gray-500">Escopo / Observações</span>
            <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full bg-white border border-gray-200 rounded-xl px-3 py-2" />
          </label>

          <button type="submit" disabled={saving || !clientId} className="w-full py-3 rounded-xl bg-[var(--color-veronna-navy)] text-white text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-50">
            {saving ? <Loader2 size={15} className="animate-spin" /> : <PlusCircle size={15} />}
            Criar Demanda Avulsa (Tessera + B&amp;P)
          </button>
        </form>
      </div>
    </div>
  );
}
