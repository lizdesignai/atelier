// src/components/tessera/ClientBriefModal.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Copy,
  Check,
  RefreshCw,
  Loader2,
  Send,
  Calendar,
  AlertCircle,
  Clock,
  Sparkles,
} from 'lucide-react';
import type { ClientBriefResult } from '@/lib/tessera/tesseraCopilot';

interface ClientBriefModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  projectName?: string;
}

export const ClientBriefModal: React.FC<ClientBriefModalProps> = ({
  isOpen,
  onClose,
  projectId,
  projectName,
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const [data, setData] = useState<ClientBriefResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const fetchBrief = async () => {
    if (!projectId) return;
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/tessera/ai/client-brief', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Falha ao gerar boletim.');
      setData(json);
    } catch (err: any) {
      setErrorMessage(err.message || 'Erro ao gerar boletim factual.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && projectId) {
      fetchBrief();
    }
  }, [isOpen, projectId]);

  if (!isOpen) return null;

  const handleCopy = async () => {
    if (!data?.briefText) return;
    try {
      await navigator.clipboard.writeText(data.briefText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Falha ao copiar:', err);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          className="tess-card bg-[var(--color-atelier-creme)] text-[var(--color-atelier-grafite)] border border-[var(--color-atelier-grafite)]/15 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden font-roboto"
        >
          {/* Header */}
          <div className="p-5 border-b border-[var(--color-atelier-grafite)]/10 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/30">
                <Send className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-elegant text-2xl font-bold leading-tight">
                  Boletim Factual · {projectName || data?.facts?.projectName || 'Cliente'}
                </h2>
                <p className="text-xs text-[var(--color-atelier-grafite)]/60">
                  Status executivo pronto para WhatsApp, 100% ancorado nos fatos auditados do Neon.
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-full hover:bg-[var(--color-atelier-grafite)]/10 text-[var(--color-atelier-grafite)]/60 hover:text-[var(--color-atelier-grafite)] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-5 custom-scrollbar">
            {isLoading && (
              <div className="flex flex-col items-center justify-center py-12 gap-3 text-[var(--color-atelier-grafite)]/60">
                <Loader2 className="w-8 h-8 animate-spin text-[var(--tess-accent)]" />
                <p className="text-xs">Auditando fatos e gerando boletim executivo...</p>
              </div>
            )}

            {errorMessage && (
              <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs flex items-center gap-3">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            {!isLoading && data && (
              <>
                {/* Métricas e Fatos Auditados */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="p-3 rounded-xl bg-[var(--color-atelier-creme)]/80 border border-[var(--color-atelier-grafite)]/10 text-center">
                    <span className="block text-[10px] text-[var(--color-atelier-grafite)]/60 uppercase tracking-wider">
                      Concluídas (14d)
                    </span>
                    <strong className="text-base text-emerald-600 font-roboto tabular-nums">
                      {data.facts.completedRecent.length}
                    </strong>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--color-atelier-creme)]/80 border border-[var(--color-atelier-grafite)]/10 text-center">
                    <span className="block text-[10px] text-[var(--color-atelier-grafite)]/60 uppercase tracking-wider">
                      Em Produção
                    </span>
                    <strong className="text-base text-[var(--tess-accent-text)] font-roboto tabular-nums">
                      {data.facts.inProgress.length}
                    </strong>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--color-atelier-creme)]/80 border border-[var(--color-atelier-grafite)]/10 text-center">
                    <span className="block text-[10px] text-[var(--color-atelier-grafite)]/60 uppercase tracking-wider">
                      Aguard. Cliente
                    </span>
                    <strong className="text-base text-amber-600 font-roboto tabular-nums">
                      {data.facts.awaitingClient.length}
                    </strong>
                  </div>
                  <div className="p-3 rounded-xl bg-[var(--color-atelier-creme)]/80 border border-[var(--color-atelier-grafite)]/10 text-center">
                    <span className="block text-[10px] text-[var(--color-atelier-grafite)]/60 uppercase tracking-wider">
                      Previsão P85
                    </span>
                    <strong className="text-base text-[var(--color-atelier-grafite)] font-roboto tabular-nums">
                      ~{data.facts.p85ForecastDays}d
                    </strong>
                  </div>
                </div>

                {/* Caixa de Texto do WhatsApp */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-[var(--color-atelier-grafite)]/70">
                    <span className="font-semibold uppercase tracking-wider text-[10px]">
                      Mensagem Pronta para Envio
                    </span>
                    <span className="text-[11px] italic">WhatsApp / Sintonia</span>
                  </div>

                  <div className="p-4 rounded-xl border border-[var(--color-atelier-grafite)]/15 bg-white/40 dark:bg-black/20 text-xs font-mono whitespace-pre-wrap leading-relaxed max-h-72 overflow-y-auto select-all custom-scrollbar">
                    {data.briefText}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Footer */}
          <div className="p-5 border-t border-[var(--color-atelier-grafite)]/10 flex items-center justify-between shrink-0 bg-[var(--color-atelier-creme)]/80">
            <button
              type="button"
              onClick={fetchBrief}
              disabled={isLoading}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--color-atelier-grafite)]/20 text-xs text-[var(--color-atelier-grafite)]/70 hover:bg-[var(--color-atelier-grafite)]/10 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Regenerar</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-full border border-[var(--color-atelier-grafite)]/20 text-xs font-semibold text-[var(--color-atelier-grafite)]/80 hover:bg-[var(--color-atelier-grafite)]/10 transition-colors"
              >
                Fechar
              </button>

              <button
                type="button"
                onClick={handleCopy}
                disabled={isLoading || !data?.briefText}
                className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs tracking-wide shadow-md transition-all active:scale-95 disabled:opacity-50"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 stroke-[2.5]" />
                    <span>Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copiar p/ WhatsApp</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
