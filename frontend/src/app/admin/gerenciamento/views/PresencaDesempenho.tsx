'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { BarChart3, Loader2, Save } from 'lucide-react';
import {
  APPROVAL_SLA_BUSINESS_DAYS,
  OBJECTIVE_KINDS,
  PILLARS,
} from '@/lib/presenca/constants';
import {
  computeCycleTemporalState,
  hasCollectedCycleResults,
} from '@/lib/presenca/synthesisEligibility';

interface Props {
  activeProjectId: string;
  currentProject: any;
}

const showToast = (msg: string) =>
  window.dispatchEvent(new CustomEvent('showToast', { detail: msg }));

export default function PresencaDesempenho({ activeProjectId }: Props) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [selectedCycleId, setSelectedCycleId] = useState<string | null>(null);
  const [learnings, setLearnings] = useState('');
  const [nextDecision, setNextDecision] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  const fetchData = useCallback(async (cycleId?: string) => {
    try {
      const url = cycleId
        ? `/api/presenca?projectId=${activeProjectId}&cycleId=${cycleId}`
        : `/api/presenca?projectId=${activeProjectId}`;
      const res = await fetch(url);
      const json = await res.json();
      if (json.error) throw new Error(json.error);
      setData(json);
      if (json.cycle) {
        setSelectedCycleId(json.cycle.id);
        setLearnings(json.cycle.learnings || '');
        setNextDecision(json.cycle.next_decision || '');
      }
    } catch (e: any) {
      showToast('Erro ao carregar síntese do ciclo: ' + (e?.message || ''));
    } finally {
      setLoading(false);
    }
  }, [activeProjectId]);

  useEffect(() => {
    setLoading(true);
    fetchData();
  }, [fetchData]);

  const saveSynthesis = async () => {
    if (!data?.cycle?.id) return;
    setSavingNotes(true);
    try {
      const res = await fetch('/api/presenca/cycle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cycleId: data.cycle.id,
          learnings,
          next_decision: nextDecision,
        }),
      });
      const json = await res.json();
      if (json.error) throw new Error(json.error);
      showToast('Síntese editorial registrada com sucesso.');
    } catch (e: any) {
      showToast('Não foi possível salvar a síntese: ' + (e?.message || ''));
    } finally {
      setSavingNotes(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <Loader2 className="animate-spin text-[var(--color-veronna-navy)]" size={26} />
      </div>
    );
  }

  if (!data?.cycle || !data?.hasSynthesisData) {
    return (
      <div className="py-20 flex flex-col items-center justify-center gap-2 opacity-60 text-center">
        <BarChart3 size={30} className="text-[var(--color-veronna-navy)]" />
        <p className="font-elegant text-2xl text-[var(--color-veronna-grafite)]">
          Síntese aguardando coleta de dados do ciclo.
        </p>
      </div>
    );
  }

  const { cycle, allCycles = [], metrics, igProfile, igFeedPosts = [] } = data;
  const objectiveConfig = cycle.objective_kind ? OBJECTIVE_KINDS[cycle.objective_kind] : null;
  const execPct = metrics.totalPieces > 0 ? Math.round((metrics.published / metrics.totalPieces) * 100) : 0;

  // Cartões de Governança exibidos apenas quando há dados reais coletados (sem SLA fictício de 100%)
  const governanceCards: Array<{ label: string; value: string; sub: string }> = [];
  if (Number(metrics.published || 0) > 0) {
    governanceCards.push({
      label: 'Execução da Pauta',
      value: `${metrics.published}/${metrics.totalPieces}`,
      sub: `${execPct}% das entregas publicadas`,
    });
  }
  if (Number(metrics.approvalCount || 0) > 0) {
    governanceCards.push(
      {
        label: 'Aprovação no Prazo',
        value: `${metrics.onTimeRate}%`,
        sub: `SLA de ${APPROVAL_SLA_BUSINESS_DAYS} dias úteis (${metrics.approvalCount} decisões)`,
      },
      {
        label: 'Tempo de Decisão',
        value: `${metrics.avgApprovalDays}d`,
        sub: 'Média real em dias úteis por peça',
      },
    );
  }
  if (Number(metrics.published || 0) > 0 || Number(metrics.avgRevisions || 0) > 0) {
    governanceCards.push({
      label: 'Índice de Revisão',
      value: `${metrics.avgRevisions}`,
      sub: 'Rodadas médias de ajuste por peça',
    });
  }

  // Telemetria real sincronizada do Instagram (exibida apenas quando perfil e posts foram coletados)
  const hasRealIgTelemetry = Boolean(igProfile?.last_synced_at && igFeedPosts.length > 0);
  const totalLikes = igFeedPosts.reduce((s: number, p: any) => s + Number(p.likes_count || 0), 0);
  const totalComments = igFeedPosts.reduce((s: number, p: any) => s + Number(p.comments_count || 0), 0);
  const followers = Number(igProfile?.followers_count || 0);
  const avgEngagement =
    hasRealIgTelemetry && followers > 0
      ? Number((((totalLikes + totalComments) / igFeedPosts.length / followers) * 100).toFixed(2))
      : null;

  const hasPillarResults = hasCollectedCycleResults(cycle.results);

  return (
    <div className="space-y-8">
      <div className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-6 sm:p-7 shadow-[0_10px_32px_rgba(20,44,72,0.035)] flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]">
            Movimento 06 · Inteligência & Retrospectiva
          </span>
          <h2 className="font-elegant text-3xl sm:text-4xl text-[var(--color-veronna-grafite)] mt-0.5">
            Síntese Editorial do Ciclo
          </h2>
        </div>

        {allCycles.length > 0 && (
          <select
            value={selectedCycleId || cycle.id}
            onChange={e => {
              setSelectedCycleId(e.target.value);
              fetchData(e.target.value);
            }}
            className="px-4 py-2 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 text-xs font-medium text-[var(--color-veronna-grafite)] outline-none cursor-pointer"
          >
            {allCycles.map((c: any) => {
              const t = computeCycleTemporalState(c.period_start, c.period_end, c.status);
              return (
                <option key={c.id} value={c.id}>
                  Ciclo {String(c.cycle_number).padStart(2, '0')} · {t.formattedRange}
                </option>
              );
            })}
          </select>
        )}
      </div>

      {hasRealIgTelemetry && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Seguidores Auditados', value: followers.toLocaleString('pt-BR'), sub: `@${igProfile.username} sincronizado` },
            ...(avgEngagement !== null ? [{ label: 'Engajamento Médio', value: `${avgEngagement}%`, sub: `Base de ${igFeedPosts.length} publicações` }] : []),
            { label: 'Interações Coletadas', value: (totalLikes + totalComments).toLocaleString('pt-BR'), sub: `${totalLikes.toLocaleString('pt-BR')} curt. · ${totalComments.toLocaleString('pt-BR')} com.` },
            { label: 'Publicações no Perfil', value: Number(igProfile.posts_count || igFeedPosts.length).toLocaleString('pt-BR'), sub: 'Acervo público auditado' },
          ].map(card => (
            <div key={card.label} className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-5 shadow-[0_8px_24px_rgba(20,44,72,0.03)] space-y-1.5">
              <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-veronna-navy)]">{card.label}</span>
              <span className="block font-elegant text-4xl font-bold text-[var(--color-veronna-grafite)] tabular-nums leading-none">{card.value}</span>
              <p className="text-[11px] text-[var(--color-veronna-grafite)]/60 pt-1">{card.sub}</p>
            </div>
          ))}
        </div>
      )}

      {governanceCards.length > 0 && (
        <div className={`grid grid-cols-1 sm:grid-cols-2 gap-4 ${governanceCards.length >= 4 ? 'lg:grid-cols-4' : governanceCards.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'}`}>
          {governanceCards.map(card => (
            <div key={card.label} className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-5 shadow-[0_8px_24px_rgba(20,44,72,0.03)] space-y-1.5">
              <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-veronna-grafite)]/55">{card.label}</span>
              <span className="block font-elegant text-4xl font-bold text-[var(--color-veronna-grafite)] tabular-nums leading-none">{card.value}</span>
              <p className="text-[11px] text-[var(--color-veronna-grafite)]/60 pt-1">{card.sub}</p>
            </div>
          ))}
        </div>
      )}

      <section className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-6 sm:p-7 shadow-[0_10px_32px_rgba(20,44,72,0.035)] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--color-veronna-navy)]/10">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--color-veronna-navy)]">
              Memória Estratégica da Conta
            </span>
            <h3 className="font-elegant text-2xl sm:text-3xl text-[var(--color-veronna-grafite)]">
              Aprendizados & Próxima Rota
            </h3>
          </div>
          <button
            type="button"
            disabled={savingNotes}
            onClick={saveSynthesis}
            className="px-5 py-2.5 rounded-full bg-[var(--color-veronna-navy)] hover:bg-[var(--color-veronna-royal)] text-white text-[10.5px] font-bold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {savingNotes ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            <span>Salvar Síntese</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-veronna-grafite)]/60">
              Nossa Leitura (Sinais & Resposta da Audiência)
            </label>
            <textarea
              rows={4}
              value={learnings}
              onChange={e => setLearnings(e.target.value)}
              placeholder="Quais narrativas, ganchos e formatos elevaram retenção, salvamentos e demanda qualificada?"
              className="w-full p-4 rounded-2xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 text-[var(--color-veronna-grafite)] outline-none focus:border-[var(--color-veronna-navy)] resize-none leading-relaxed"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-veronna-grafite)]/60">
              Decisão Editorial para o Próximo Ciclo
            </label>
            <textarea
              rows={4}
              value={nextDecision}
              onChange={e => setNextDecision(e.target.value)}
              placeholder="O que manter, intensificar ou ajustar na arquitetura da próxima pauta mensal?"
              className="w-full p-4 rounded-2xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 text-[var(--color-veronna-grafite)] outline-none focus:border-[var(--color-veronna-navy)] resize-none leading-relaxed"
            />
          </div>
        </div>
      </section>

      {hasPillarResults && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {PILLARS.map(pillar => {
            const weight = cycle.pillars?.[pillar.id] ?? 25;
            const relMetrics = (
              objectiveConfig?.metrics || [
                { key: 'engagement', label: 'Engajamento' },
                { key: 'saves', label: 'Salvamentos' },
                { key: 'shares', label: 'Compartilhamentos' },
              ]
            ).filter(m => cycle.results?.[m.key] !== undefined && cycle.results?.[m.key] !== null);
            if (relMetrics.length === 0) return null;

            return (
              <div key={pillar.id} className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-2 font-elegant text-2xl text-[var(--color-veronna-grafite)]">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: pillar.color }} />
                    {pillar.label}
                  </span>
                  <span className="text-xs font-bold tabular-nums text-[var(--color-veronna-navy)]">{weight}%</span>
                </div>
                <div className="space-y-1.5 pt-2 border-t border-[var(--color-veronna-navy)]/8 text-xs">
                  {relMetrics.map(m => (
                    <div key={m.key} className="flex justify-between text-[var(--color-veronna-grafite)]/70">
                      <span>{m.label}</span>
                      <span className="font-semibold text-[var(--color-veronna-grafite)] tabular-nums">
                        {cycle.results[m.key]}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
