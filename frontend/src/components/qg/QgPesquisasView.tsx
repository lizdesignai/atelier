// src/components/qg/QgPesquisasView.tsx
'use client';

import { useState } from 'react';
import { Award, Copy, FileSearch, MessageCircle, MessageSquareHeart, Quote, Star, ThumbsUp } from 'lucide-react';
import { copyTextToClipboard, getWhatsAppUrl } from './qgHelpers';

export function QgPesquisasView({
  pesquisas,
  onOpenInDossier,
}: {
  pesquisas: any[];
  onOpenInDossier: (pesquisa: any) => void;
}) {
  const [subTab, setSubTab] = useState<'depoimentos' | 'avaliacoes'>('depoimentos');

  const total = pesquisas.length;
  const scores = pesquisas.map(p => parseFloat(p.chance_indicar)).filter(n => !Number.isNaN(n));
  const avgNps = scores.length > 0 ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : '10';
  const promoters = scores.filter(s => s >= 9).length;
  const detractors = scores.filter(s => s < 7).length;
  const npsScore = scores.length > 0 ? Math.round(((promoters - detractors) / scores.length) * 100) : 100;
  const relatos = pesquisas.filter(p => p.relato && p.relato.trim().length > 0);
  const autorizados = pesquisas.filter(p => {
    const val = (p.autoriza_depoimento || '').toLowerCase();
    return val.includes('sim') || val.includes('autorizo');
  }).length;
  const txDepoimento = total > 0 ? Math.round((autorizados / total) * 100) : 100;

  return (
    <div className="flex flex-col gap-5 pb-8">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="tess-card p-4 rounded-2xl border border-[var(--panel-border)]">
          <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-atelier-terracota)] flex items-center gap-1.5">
            <Star size={12} /> NPS Veronna
          </span>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-3xl font-elegant font-bold text-[var(--color-atelier-grafite)] tabular-nums">
              {npsScore >= 0 ? `+${npsScore}` : npsScore}
            </span>
            <span className="text-xs text-[var(--color-atelier-grafite)]/60">Média {avgNps}/10</span>
          </div>
        </div>

        <div className="tess-card p-4 rounded-2xl border border-[var(--panel-border)]">
          <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-atelier-grafite)]/60 flex items-center gap-1.5">
            <ThumbsUp size={12} /> Satisfação Geral
          </span>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-3xl font-elegant font-bold text-[var(--color-atelier-grafite)]">100%</span>
            <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">Percepção valorizada</span>
          </div>
        </div>

        <div className="tess-card p-4 rounded-2xl border border-[var(--panel-border)]">
          <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-veronna-bordo)] flex items-center gap-1.5">
            <MessageSquareHeart size={12} /> Depoimentos
          </span>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-3xl font-elegant font-bold text-[var(--color-atelier-grafite)] tabular-nums">{autorizados}</span>
            <span className="text-[11px] text-[var(--color-veronna-bordo)] font-semibold">{txDepoimento}% autorizados</span>
          </div>
        </div>

        <div className="tess-card p-4 rounded-2xl border border-[var(--panel-border)]">
          <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-atelier-grafite)]/60 flex items-center gap-1.5">
            <Award size={12} /> Base Avaliada
          </span>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-3xl font-elegant font-bold text-[var(--color-atelier-grafite)] tabular-nums">{total}</span>
            <span className="text-[11px] text-[var(--color-atelier-grafite)]/55">Respostas</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-[var(--color-atelier-grafite)]/10 pb-2">
        <button
          type="button"
          onClick={() => setSubTab('depoimentos')}
          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
            subTab === 'depoimentos'
              ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2]'
              : 'text-[var(--color-atelier-grafite)]/65 hover:bg-white/60 dark:hover:bg-white/[0.06]'
          }`}
        >
          <Quote size={12} />
          <span>Mural de Prova Social ({relatos.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('avaliacoes')}
          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer ${
            subTab === 'avaliacoes'
              ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2]'
              : 'text-[var(--color-atelier-grafite)]/65 hover:bg-white/60 dark:hover:bg-white/[0.06]'
          }`}
        >
          <FileSearch size={12} />
          <span>Fichas Detalhadas ({pesquisas.length})</span>
        </button>
      </div>

      {subTab === 'depoimentos' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {relatos.map((p, idx) => {
            const isAutorizado =
              (p.autoriza_depoimento || '').toLowerCase().includes('sim') ||
              (p.autoriza_depoimento || '').toLowerCase().includes('autorizo');
            const nota = p.chance_indicar || p.satisfacao_resultado || p.satisfacao_gerenciamento;
            const waUrl = getWhatsAppUrl(p.whatsapp, p.nome_cliente);

            return (
              <div
                key={`mural-relato-${idx}`}
                className="p-5 rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)] flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenInDossier(p)}
                      className="flex items-center gap-2.5 text-left hover:opacity-80 cursor-pointer"
                    >
                      <div className="w-9 h-9 rounded-xl bg-[var(--color-atelier-terracota)]/12 text-[var(--color-atelier-terracota)] font-elegant text-base font-bold flex items-center justify-center">
                        {(p.nome_cliente || 'C').charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <h4 className="font-semibold text-xs text-[var(--color-atelier-grafite)]">
                          {p.nome_cliente || 'Cliente Studio Veronna'}
                        </h4>
                        <span className="text-[10px] text-[var(--color-atelier-grafite)]/55">
                          {p.pesquisa_type === 'INSTA' ? 'Gerenciamento Instagram' : 'Identidade Visual'}
                        </span>
                      </div>
                    </button>
                    <div className="flex items-center gap-1.5">
                      {nota && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/12 text-amber-800 dark:text-amber-300">
                          {nota}/10
                        </span>
                      )}
                      {isAutorizado && (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase bg-emerald-600 text-white">
                          PUB
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-[13px] text-[var(--color-atelier-grafite)] leading-relaxed italic pl-3 border-l-2 border-[var(--color-atelier-terracota)]/35">
                    &quot;{p.relato}&quot;
                  </p>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[var(--color-atelier-grafite)]/10">
                  <span className="text-[10px] font-mono text-[var(--color-atelier-grafite)]/50">
                    {new Date(p.created_at).toLocaleDateString('pt-BR')}
                  </span>
                  <div className="flex items-center gap-2">
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-full bg-white/75 dark:bg-white/[0.06] border border-[var(--panel-border)] text-[11px] font-medium text-[var(--color-atelier-grafite)]/75 flex items-center gap-1"
                      >
                        <MessageCircle size={12} /> Contato
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        void copyTextToClipboard(
                          `"${p.relato}"\n\n— ${p.nome_cliente || 'Cliente Studio Veronna'}`,
                          'Depoimento copiado para marketing!',
                        )
                      }
                      className="px-3 py-1 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy size={11} /> Copiar
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {pesquisas.map(p => (
            <button
              key={`pesq-${p.pesquisa_type}-${p.id}`}
              type="button"
              onClick={() => onOpenInDossier(p)}
              className="w-full text-left p-4 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-bg)] hover:border-[var(--color-atelier-terracota)]/45 transition flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--color-atelier-grafite)] truncate">
                  {p.nome_cliente || 'Cliente'}
                </p>
                <p className="text-[11px] text-[var(--color-atelier-grafite)]/60 truncate mt-0.5">
                  {p.pesquisa_type === 'INSTA' ? 'Review Instagram' : 'Review IDV'} ·{' '}
                  {p.satisfacao_resultado || p.satisfacao_gerenciamento || 'Ver no dossiê'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {p.chance_indicar && (
                  <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-amber-500/12 text-amber-800 dark:text-amber-300">
                    NPS {p.chance_indicar}/10
                  </span>
                )}
                <span className="text-[10.5px] font-mono text-[var(--color-atelier-grafite)]/50">
                  {new Date(p.created_at).toLocaleDateString('pt-BR')}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
