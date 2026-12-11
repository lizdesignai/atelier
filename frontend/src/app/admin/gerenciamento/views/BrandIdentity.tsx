'use client';

import React, { useEffect, useState } from 'react';
import { BrainCircuit, Download, FileText, Loader2, RotateCcw, Target } from 'lucide-react';
import { pdf } from '@react-pdf/renderer';
import { supabase } from '@/lib/supabase';
import { NotificationEngine } from '@/lib/NotificationEngine';
import InstagramBriefingPDF from '@/components/pdf/InstagramBriefingPDF';
import BrandbookPDF from '@/components/pdf/BrandbookPDF';

const SEMIOTICS_MAP: Record<string, { A: string; B: string }> = {
  lighting: { A: 'Luz Natural (Acolhedor)', B: 'Luz Dura & Sombras (Cinemático)' },
  framing: { A: 'Macro / Detalhe (Intimista)', B: 'Plano Aberto (Operacional)' },
  presence: { A: 'Movimento Real (Cândido)', B: 'Retrato Posado (Autoridade)' },
  temperature: { A: 'Tons Quentes (Tradição)', B: 'Tons Frios (Hiper-modernidade)' },
  composition: { A: 'Assimetria Editorial', B: 'Rigor Simétrico' },
  setting: { A: 'Urbano / Vivência', B: 'Interior Polido (Luxo)' },
  post_prod: { A: 'Granulação Analógica', B: 'Nitidez Cristalina' },
  negative_space: { A: 'Densidade Informativa', B: 'Espaço Negativo Minimalista' },
};

const VOICE_MAP: Record<string, string> = {
  A: 'Consultivo & Educativo',
  B: 'Estrategista Soberano',
  C: 'Direto & Provocativo',
};

const showToast = (msg: string) => window.dispatchEvent(new CustomEvent('showToast', { detail: msg }));

interface BrandIdentityProps {
  activeProjectId: string;
  currentProject: any;
}

export default function BrandIdentity({ activeProjectId, currentProject }: BrandIdentityProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [briefing, setBriefing] = useState<any>(null);
  const [labData, setLabData] = useState<any>(null);
  const [confirmReturn, setConfirmReturn] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      try {
        const findRow = async (table: string, filterReturned = false) => {
          if (activeProjectId) {
            let q = supabase.from(table).select('*').eq('project_id', activeProjectId);
            if (filterReturned) q = q.not('status', 'eq', 'returned');
            const { data } = await q.order('created_at', { ascending: false }).limit(1).maybeSingle();
            if (data) return data;
          }
          if (currentProject?.client_id) {
            let q = supabase.from(table).select('*').eq('client_id', currentProject.client_id);
            if (filterReturned) q = q.not('status', 'eq', 'returned');
            const { data } = await q.order('created_at', { ascending: false }).limit(1).maybeSingle();
            if (data) return data;
          }
          return null;
        };
        const [b, l] = await Promise.all([
          findRow('instagram_briefings', true),
          findRow('brandbook_laboratory', false),
        ]);
        setBriefing(b);
        setLabData(l);
      } finally {
        setIsLoading(false);
      }
    };
    fetchData();
  }, [activeProjectId, currentProject]);

  const handleReturnBriefing = async () => {
    if (!briefing) return;
    setIsProcessing(true);
    try {
      await (supabase.from('instagram_briefings') as any).update({ status: 'returned' }).eq('id', briefing.id);
      if (currentProject?.client_id) {
        await NotificationEngine.notifyUserWithEmail(
          currentProject.client_id, 'Revisão de Briefing Solicitada',
          'A direção do Studio Veronna solicitou complementos no seu Dossiê de Marca.',
          'briefing_returned',
          { clientName: currentProject.profiles?.nome?.split(' ')[0] || 'Cliente', projectName: currentProject.profiles?.nome || 'Studio Veronna', link: '/cockpit' },
        );
      }
      setBriefing(null);
      setConfirmReturn(false);
      showToast('Briefing devolvido ao cliente com notificação enviada.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleGenerateSourceCode = async () => {
    if (!labData) return;
    setIsProcessing(true);
    try {
      const res = await fetch('/api/insights/instagram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientName: currentProject?.profiles?.nome,
          tilt: { technical: labData.tilt_technical, culture: labData.tilt_culture, status: labData.tilt_status, community: labData.tilt_community },
          semiotics: labData.semiotics_choices, voice: labData.voice_scenarios, synapses: labData.synapses_vault,
        }),
      });
      const json = await res.json();
      if (json.error) throw new Error(json.error);
      await (supabase.from('brandbook_laboratory') as any).update({ ai_source_code: json.insight }).eq('id', labData.id);
      await (supabase.from('projects') as any).update({ instagram_ai_insight: json.insight }).eq('id', activeProjectId);
      setLabData({ ...labData, ai_source_code: json.insight });
      showToast('Leitura estratégica compilada com sucesso.');
    } catch {
      showToast('Não foi possível compilar a síntese agora.');
    } finally {
      setIsProcessing(false);
    }
  };

  const downloadPdf = async (kind: 'briefing' | 'brandbook') => {
    const clientName = currentProject?.profiles?.nome || 'Cliente';
    const doc =
      kind === 'briefing' && briefing ? (
        <InstagramBriefingPDF data={briefing} clientName={clientName} />
      ) : kind === 'brandbook' && labData ? (
        <BrandbookPDF
          clientName={clientName}
          tilt={{ technical: labData.tilt_technical || 0, culture: labData.tilt_culture || 0, lifestyle: labData.tilt_status || 0, community: labData.tilt_community || 0 } as any}
          semiotics={labData.semiotics_choices}
          voice={labData.voice_scenarios}
          synapses={labData.synapses_vault}
          aiInsight={labData.ai_source_code}
        />
      ) : null;
    if (!doc) return;
    const blob = await pdf(doc).toBlob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${kind === 'briefing' ? 'Briefing' : 'Brandbook'}_${clientName}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return <div className="py-20 flex justify-center"><Loader2 size={26} className="animate-spin text-[var(--color-veronna-navy)]" /></div>;
  }

  const sections = briefing ? [
    {
      title: 'Essência & Visão de Futuro',
      body: briefing.answers?.produto_ancora
        ? `Produto Âncora: ${briefing.answers.produto_ancora}\n\nGatilho: ${briefing.answers.gatilho_compra === 'Outro' ? briefing.answers.gatilho_compra_outro : briefing.answers.gatilho_compra}\n\nVisão: ${briefing.answers.ponto_chegada}`
        : briefing.business_vision,
    },
    { title: 'Audiência Ideal', body: briefing.answers?.cliente_ideal || briefing.target_audience },
    { title: 'Fronteiras & O Que Evitar', body: briefing.answers?.inimigo_comum || briefing.competitors },
    { title: 'Padrão de Excelência', body: briefing.answers?.padrao_excelencia || briefing.unique_value },
    {
      title: 'Persona & Acervo Visual',
      body: briefing.answers?.persona_marca ? `Persona: ${briefing.answers.persona_marca}\n\nAcervo: ${briefing.answers.arsenal_visual}` : briefing.references,
    },
  ] : [];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-7 items-start">
      <section className="xl:col-span-6 bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-6 sm:p-7 shadow-[0_10px_32px_rgba(20,44,72,0.035)] space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-[var(--color-veronna-navy)]/10">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]">Fundação Verbal</span>
            <h2 className="font-elegant text-3xl text-[var(--color-veronna-grafite)]">Briefing da Conta</h2>
          </div>
          {briefing && (
            <div className="flex items-center gap-2">
              {confirmReturn ? (
                <button type="button" disabled={isProcessing} onClick={handleReturnBriefing} className="px-3.5 py-2 rounded-full bg-[var(--color-veronna-bordo)] text-white text-[10px] font-bold uppercase tracking-wider cursor-pointer">Confirmar Devolução</button>
              ) : (
                <button type="button" onClick={() => setConfirmReturn(true)} className="px-3.5 py-2 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-bordo)]/25 text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-bordo)] inline-flex items-center gap-1.5 cursor-pointer"><RotateCcw size={12} /> Pedir Complemento</button>
              )}
              <button type="button" onClick={() => downloadPdf('briefing')} className="px-4 py-2 rounded-full bg-[var(--color-veronna-navy)] text-white text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"><Download size={12} /> PDF</button>
            </div>
          )}
        </div>

        {!briefing ? (
          <div className="py-16 text-center space-y-2 opacity-55">
            <FileText size={32} className="mx-auto text-[var(--color-veronna-navy)]" />
            <p className="font-elegant text-2xl text-[var(--color-veronna-grafite)]">Briefing pendente</p>
            <p className="text-xs text-[var(--color-veronna-grafite)]/70">Aguardando envio pelo cliente.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {sections.map(s => (
              <div key={s.title} className="p-4 rounded-2xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/8 space-y-1.5">
                <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-veronna-navy)]">{s.title}</span>
                <p className="text-xs text-[var(--color-veronna-grafite)]/85 whitespace-pre-wrap leading-relaxed">{s.body || 'Não informado.'}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="xl:col-span-6 bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-6 sm:p-7 shadow-[0_10px_32px_rgba(20,44,72,0.035)] space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-[var(--color-veronna-navy)]/10">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]">Arquitetura Estética</span>
            <h2 className="font-elegant text-3xl text-[var(--color-veronna-grafite)]">Semiótica & Voz da Marca</h2>
          </div>
          {labData && (
            <div className="flex items-center gap-2">
              <button type="button" disabled={isProcessing} onClick={handleGenerateSourceCode} className="px-4 py-2 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)] inline-flex items-center gap-1.5 cursor-pointer">
                {isProcessing ? <Loader2 size={12} className="animate-spin" /> : <BrainCircuit size={12} />} Síntese IA
              </button>
              <button type="button" onClick={() => downloadPdf('brandbook')} className="px-4 py-2 rounded-full bg-[var(--color-veronna-navy)] text-white text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer">
                <Download size={12} /> Brandbook
              </button>
            </div>
          )}
        </div>

        {!labData ? (
          <div className="py-16 text-center space-y-2 opacity-55">
            <Target size={32} className="mx-auto text-[var(--color-veronna-navy)]" />
            <p className="font-elegant text-2xl text-[var(--color-veronna-grafite)]">Dossiê Semiótico Pendente</p>
            <p className="text-xs text-[var(--color-veronna-grafite)]/70">O cliente ainda não submeteu o laboratório estético.</p>
          </div>
        ) : (
          <div className="space-y-5 text-xs">
            {labData.ai_source_code && (
              <div className="p-5 rounded-2xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/12 space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--color-veronna-navy)]">Leitura Estratégica Consolidada</span>
                <p className="text-[var(--color-veronna-grafite)]/85 whitespace-pre-wrap leading-relaxed">{labData.ai_source_code}</p>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/8 space-y-2.5">
                <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-veronna-navy)]">Matriz de Alocação</span>
                {[['Autoridade Técnica', labData.tilt_technical], ['Cultura & Operação', labData.tilt_culture], ['Status & Lifestyle', labData.tilt_status], ['Comunidade', labData.tilt_community]].map(([lbl, v]) => (
                  <div key={String(lbl)} className="flex justify-between py-1 border-b border-[var(--color-veronna-navy)]/6 last:border-0">
                    <span className="text-[var(--color-veronna-grafite)]/75">{lbl}</span>
                    <span className="font-bold text-[var(--color-veronna-navy)] tabular-nums">{v ?? 0}%</span>
                  </div>
                ))}
              </div>
              <div className="p-4 rounded-2xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/8 space-y-2">
                <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-veronna-navy)]">Semiótica Visual</span>
                {Object.entries(labData.semiotics_choices || {}).map(([k, v]) => (
                  <div key={k} className="flex flex-col">
                    <span className="text-[9.5px] uppercase tracking-wider text-[var(--color-veronna-grafite)]/45">{k}</span>
                    <span className="font-semibold text-[var(--color-veronna-grafite)]">{SEMIOTICS_MAP[k]?.[v as 'A' | 'B'] || String(v)}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {Object.entries(labData.voice_scenarios || {}).map(([k, v]) => (
                <div key={k} className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/8">
                  <span className="block text-[9.5px] uppercase tracking-wider text-[var(--color-veronna-grafite)]/50">{k === 'price' ? 'Objeção de Preço' : k === 'failure' ? 'Gestão de Crise' : 'Celebração'}</span>
                  <span className="font-semibold text-[var(--color-veronna-navy)] mt-1 block">{VOICE_MAP[String(v)] || String(v)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
