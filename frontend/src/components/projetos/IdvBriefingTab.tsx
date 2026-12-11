'use client';

import React from 'react';
import {
  BrainCircuit, CheckCircle2, Compass, Download, FileText,
  Loader2, RotateCcw, Sparkles, X,
} from 'lucide-react';

interface IdvBriefingTabProps {
  projectName: string;
  clientBriefing: any;
  briefingAiInsight: string | null;
  competitorsData: any[] | null;
  isGeneratingInsight: boolean;
  isSyncingCompetitors: boolean;
  isGeneratingPdf: boolean;
  onReturnBriefing: () => void;
  onGenerateInsight: () => void;
  onSyncCompetitors: () => void;
  onDownloadPdf: () => void;
}

function InfoBlock({ label, value }: { label: string; value: any }) {
  if (!value) return null;
  return (
    <div className="flex flex-col">
      <span className="text-[10px] uppercase font-bold tracking-wider text-[var(--color-veronna-grafite)]/55">
        {label}
      </span>
      <span className="text-sm text-[var(--color-veronna-grafite)] mt-1 whitespace-pre-wrap font-medium leading-relaxed">
        {value}
      </span>
    </div>
  );
}

export function IdvBriefingTab({
  projectName,
  clientBriefing,
  briefingAiInsight,
  competitorsData,
  isGeneratingInsight,
  isSyncingCompetitors,
  isGeneratingPdf,
  onReturnBriefing,
  onGenerateInsight,
  onSyncCompetitors,
  onDownloadPdf,
}: IdvBriefingTabProps) {
  if (!clientBriefing) {
    return (
      <div className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-12 text-center space-y-3">
        <FileText size={36} className="mx-auto text-[var(--color-veronna-navy)]/35" />
        <h2 className="font-elegant text-3xl text-[var(--color-veronna-grafite)]">
          Briefing ainda não preenchido
        </h2>
        <p className="text-xs text-[var(--color-veronna-grafite)]/60 max-w-md mx-auto">
          O cliente ainda não finalizou o formulário estratégico no Meu Espaço.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]">
            Documento Confidencial · {projectName}
          </span>
          <h2 className="font-elegant text-2xl text-[var(--color-veronna-grafite)]">
            Briefing Oficial & Inteligência de Marca
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onReturnBriefing}
            className="px-3.5 py-2 rounded-full bg-red-50 border border-red-200 text-red-700 text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 hover:bg-red-600 hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw size={12} />
            <span>Solicitar Revisão</span>
          </button>

          <button
            type="button"
            onClick={onGenerateInsight}
            disabled={isGeneratingInsight}
            className="px-3.5 py-2 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/20 text-[var(--color-veronna-navy)] text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 hover:bg-[var(--color-veronna-navy)] hover:text-white transition-colors cursor-pointer disabled:opacity-50"
          >
            {isGeneratingInsight ? <Loader2 size={12} className="animate-spin" /> : <BrainCircuit size={12} />}
            <span>Gerar Análise (IA)</span>
          </button>

          <button
            type="button"
            onClick={onSyncCompetitors}
            disabled={isSyncingCompetitors}
            className="px-3.5 py-2 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/20 text-[var(--color-veronna-navy)] text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 hover:bg-[var(--color-veronna-navy)] hover:text-white transition-colors cursor-pointer disabled:opacity-50"
          >
            {isSyncingCompetitors ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
            <span>Concorrentes (Apify)</span>
          </button>

          <button
            type="button"
            onClick={onDownloadPdf}
            disabled={isGeneratingPdf}
            className="px-4 py-2 rounded-full bg-[var(--color-veronna-navy)] text-white text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 hover:bg-[var(--color-veronna-royal)] transition-colors cursor-pointer disabled:opacity-50"
          >
            {isGeneratingPdf ? <Loader2 size={12} className="animate-spin" /> : <Download size={12} />}
            <span>Baixar PDF Oficial</span>
          </button>
        </div>
      </div>

      {briefingAiInsight && (
        <div className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/15 p-6 relative overflow-hidden">
          <div className="absolute left-0 top-0 bottom-0 w-1 bg-[var(--color-veronna-bordo)]" />
          <h3 className="text-[10.5px] uppercase tracking-[0.2em] font-bold text-[var(--color-veronna-bordo)] mb-3 flex items-center gap-2">
            <Compass size={14} /> Diagnóstico de Marca (Assistente IA)
          </h3>
          <p className="text-[13px] text-[var(--color-veronna-grafite)] leading-relaxed whitespace-pre-wrap">
            {briefingAiInsight}
          </p>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-6 sm:p-8 space-y-8">
        <section className="space-y-4">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)] border-b border-[var(--color-veronna-navy)]/10 pb-2">
            1. Dados & Contato
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <InfoBlock label="Nome do Responsável" value={clientBriefing.nome} />
            <InfoBlock label="WhatsApp" value={clientBriefing.whatsapp} />
            <InfoBlock label="E-mail de Contato" value={clientBriefing.email} />
          </div>
        </section>

        <section className="space-y-4">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)] border-b border-[var(--color-veronna-navy)]/10 pb-2">
            2. A Marca
          </h3>
          <InfoBlock label="Nome a ser utilizado no Logotipo" value={clientBriefing.nome_logo} />
          <InfoBlock label="Significado da Escolha do Nome" value={clientBriefing.significado_nome} />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <InfoBlock label="Tagline (Subtítulo)" value={clientBriefing.tagline} />
            <InfoBlock label="Slogan da Empresa" value={clientBriefing.slogan} />
          </div>
          <InfoBlock label="Produtos ou Serviços Oferecidos" value={clientBriefing.produtos_servicos} />
        </section>

        <section className="space-y-4">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)] border-b border-[var(--color-veronna-navy)]/10 pb-2">
            3. Essência & História
          </h3>
          <InfoBlock label="Motivação de Abertura" value={clientBriefing.motivo_abertura} />
          <InfoBlock label="Propósito Além do Lucro" value={clientBriefing.proposito} />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <InfoBlock label="Tempo de Mercado" value={clientBriefing.tempo_mercado} />
            <InfoBlock label="A Marca em Emojis" value={clientBriefing.emoji} />
            <InfoBlock label="Música que a Define" value={clientBriefing.musica} />
          </div>
          <InfoBlock label="O Sentimento que a Marca Vende" value={clientBriefing.sentimento} />
          <InfoBlock label="Visão de Futuro (5 Anos)" value={clientBriefing.visao_5_anos} />
        </section>

        <section className="space-y-4">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)] border-b border-[var(--color-veronna-navy)]/10 pb-2">
            4. Público Alvo
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <InfoBlock label="Gênero" value={clientBriefing.genero === 'Outro' ? clientBriefing.genero_outro : clientBriefing.genero} />
            <InfoBlock label="Classe Social" value={clientBriefing.classe === 'Outro' ? clientBriefing.classe_outro : clientBriefing.classe} />
            <InfoBlock label="Idade" value={clientBriefing.idade === 'Outro' ? clientBriefing.idade_outro : clientBriefing.idade} />
          </div>
          <InfoBlock label="Resumo Comportamental" value={clientBriefing.resumo_publico} />
        </section>

        <section className="space-y-4">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)] border-b border-[var(--color-veronna-navy)]/10 pb-2">
            5. Posicionamento & Concorrência
          </h3>
          <InfoBlock label="Principais Concorrentes" value={clientBriefing.concorrentes || clientBriefing.concorrentes_links} />
          <InfoBlock label="O que Fazem de Bom" value={clientBriefing.concorrentes_bom} />
          <InfoBlock label="Diferencial Competitivo" value={clientBriefing.diferencial} />
          <InfoBlock label="O que Evitar (Vícios do Mercado)" value={clientBriefing.nao_fazer || clientBriefing.evitar_mercado} />
          <InfoBlock label="Referências Visuais do Cliente" value={clientBriefing.referencias} />

          {competitorsData && competitorsData.length > 0 && (
            <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/12 space-y-3">
              <span className="text-[10px] uppercase tracking-widest font-bold text-[var(--color-veronna-navy)] flex items-center gap-1.5">
                <Sparkles size={12} /> Telemetria de Concorrentes (Apify)
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {competitorsData.map((comp: any, idx: number) => (
                  <div key={idx} className="p-3.5 rounded-xl bg-white border border-[var(--color-veronna-navy)]/10 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <strong className="text-[var(--color-veronna-navy)]">@{comp.username}</strong>
                      <span className="text-[10px] text-[var(--color-veronna-grafite)]/55 truncate max-w-[140px]">{comp.fullName}</span>
                    </div>
                    {comp.biography && <p className="text-[11px] text-[var(--color-veronna-grafite)]/70 line-clamp-2">{comp.biography}</p>}
                    <div className="flex items-center gap-2 text-[10px] font-semibold text-[var(--color-veronna-grafite)]/75 pt-1">
                      <span>{Number(comp.followersCount || 0).toLocaleString('pt-BR')} seg.</span>
                      <span>·</span>
                      <span>{comp.postsCount || 0} posts</span>
                      {comp.avgEngagementRate !== undefined && (
                        <>
                          <span>·</span>
                          <span className="text-[var(--color-veronna-bordo)]">{comp.avgEngagementRate}% eng.</span>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="space-y-4">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)] border-b border-[var(--color-veronna-navy)]/10 pb-2">
            6. Personalidade, Restrições & Notas Finais
          </h3>
          <InfoBlock label="Sentimento Exigido & Missão" value={[clientBriefing.sentimento_marca, clientBriefing.missao].filter(Boolean).join('\n\n')} />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#FAF7F2] p-4 rounded-xl border border-[var(--color-veronna-navy)]/10">
            <div>
              <p className="text-[10px] uppercase font-bold text-[#1F513F] mb-1 flex items-center gap-1">
                <CheckCircle2 size={12} /> Adjetivos Positivos
              </p>
              <p className="text-xs text-[var(--color-veronna-grafite)]">
                {[...(clientBriefing.adjetivos_positivos || []), clientBriefing.adjetivos_positivos_outro].filter(Boolean).join(', ')}
              </p>
              {clientBriefing.top_3_adjetivos && (
                <p className="text-xs text-[var(--color-veronna-grafite)] mt-2">
                  <strong>Top 3:</strong> {clientBriefing.top_3_adjetivos}
                </p>
              )}
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-[var(--color-veronna-bordo)] mb-1 flex items-center gap-1">
                <X size={12} /> Adjetivos Negativos
              </p>
              <p className="text-xs text-[var(--color-veronna-grafite)]">
                {[...(clientBriefing.adjetivos_negativos || []), clientBriefing.adjetivos_negativos_outro].filter(Boolean).join(', ')}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <InfoBlock label="Cores Desejadas" value={clientBriefing.cor_desejada} />
            <InfoBlock label="Cores Bloqueadas" value={clientBriefing.cor_nao_desejada} />
          </div>
          <InfoBlock label="Pedido de Símbolo / Aplicações" value={[clientBriefing.simbolo, clientBriefing.onde_verao].filter(Boolean).join(' · ')} />
          <InfoBlock label="Observações Finais" value={clientBriefing.ideias_livres || clientBriefing.motivo_escolha} />
        </section>
      </div>
    </div>
  );
}
