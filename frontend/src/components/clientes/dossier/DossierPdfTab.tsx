"use client";

import { useState } from "react";
import { pdf } from "@react-pdf/renderer";
import { Eye, FileDown, Loader2, Shield } from "lucide-react";
import type { ClientDossier } from "@/lib/clients/types";
import { ClientReportDocument, type ClientPdfMode } from "../pdf/ClientReportDocument";

const formatBRL = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function DossierPdfTab({ dossier }: { dossier: ClientDossier }) {
  const [mode, setMode] = useState<ClientPdfMode>("client_executive");
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const blob = await pdf(<ClientReportDocument dossier={dossier} mode={mode} />).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const slug = (dossier.client.empresa || dossier.client.nome)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-");
      a.href = url;
      a.download = `relatorio-${mode === "internal_health" ? "saude-interna" : "executivo"}-${slug}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      window.dispatchEvent(new CustomEvent("showToast", { detail: "Relatório PDF gerado com sucesso!" }));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="p-5 rounded-2xl bg-white/85 border border-black/[0.06] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-elegant text-xl text-[var(--color-veronna-navy)]">
            Exportação de Relatório Vetorial (PDF)
          </h3>
          <p className="text-xs text-gray-500">
            Escolha entre a versão para envio ao cliente ou o diagnóstico completo de saúde operacional e margem.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-[#FAF7F2] p-1 border border-black/10">
            <button
              type="button"
              onClick={() => setMode("client_executive")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${mode === "client_executive" ? "bg-[var(--color-veronna-navy)] text-white" : "text-gray-600"}`}
            >
              <Eye size={13} /> Executivo (Cliente)
            </button>
            <button
              type="button"
              onClick={() => setMode("internal_health")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${mode === "internal_health" ? "bg-[var(--color-veronna-bordo)] text-white" : "text-gray-600"}`}
            >
              <Shield size={13} /> Saúde Interna (Gestão)
            </button>
          </div>

          <button
            type="button"
            disabled={downloading}
            onClick={handleDownload}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--color-veronna-navy)] text-white text-xs font-bold disabled:opacity-50"
          >
            {downloading ? <Loader2 size={14} className="animate-spin" /> : <FileDown size={14} />}
            Baixar PDF
          </button>
        </div>
      </div>

      {/* PRÉ-VISUALIZAÇÃO ESTRUTURADA */}
      <div className="p-6 rounded-2xl bg-white border border-black/[0.08] shadow-2xs space-y-4 text-xs">
        <div className="border-b border-black/[0.06] pb-3 flex justify-between items-start">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-veronna-bordo)]">
              {mode === "internal_health" ? "Prévia · Saúde Interna da Operação" : "Prévia · Relatório Executivo de Conta"}
            </span>
            <h4 className="font-elegant text-2xl text-[var(--color-veronna-navy)]">
              {dossier.client.empresa || dossier.client.nome}
            </h4>
          </div>
          <span className="text-[11px] text-gray-500">
            {dossier.summary.deliveredCount} entrega(s) concluída(s) · {dossier.bookings.length} agenda(s)
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-xl bg-[#FAF7F2]">
            <span className="text-[10px] text-gray-500 uppercase">Entregas</span>
            <div className="font-bold text-base text-[var(--color-veronna-navy)]">{dossier.summary.deliveredCount}</div>
          </div>
          <div className="p-3 rounded-xl bg-[#FAF7F2]">
            <span className="text-[10px] text-gray-500 uppercase">Em Aberto</span>
            <div className="font-bold text-base text-[var(--color-veronna-navy)]">{dossier.summary.openCount}</div>
          </div>
          {mode === "internal_health" && (
            <>
              <div className="p-3 rounded-xl bg-[#FAF7F2]">
                <span className="text-[10px] text-gray-500 uppercase">Horas / EHR</span>
                <div className="font-bold text-base text-[#1F513F]">
                  {dossier.summary.realHours}h {dossier.summary.effectiveHourlyRate ? `(${formatBRL(dossier.summary.effectiveHourlyRate)}/h)` : ""}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF7F2]">
                <span className="text-[10px] text-gray-500 uppercase">Margem</span>
                <div className="font-bold text-base text-[var(--color-veronna-bordo)]">
                  {dossier.summary.marginPct !== null ? `${dossier.summary.marginPct}%` : "—"}
                </div>
              </div>
            </>
          )}
        </div>

        <p className="text-[11px] text-gray-500 italic">
          {mode === "client_executive"
            ? "Modo Cliente: valores de custo interno, valor/hora e margem operacional são ocultados automaticamente do PDF."
            : "Modo Gestão: inclui horas reais por colaborador, valor por demanda, valor/hora, custo, margem e alertas."}
        </p>
      </div>
    </div>
  );
}
