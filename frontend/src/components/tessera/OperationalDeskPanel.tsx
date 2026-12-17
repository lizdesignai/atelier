'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  Bell,
  CheckCircle2,
  Download,
  RefreshCw,
  ShieldCheck,
  Sliders,
  Users,
} from 'lucide-react';
import type { OperationalDeskPayload, OperationalFlowAlert } from '@/lib/tessera/operationalDesk';
import { SIMPLE_HEALTH_LABELS } from '@/lib/tessera/simpleLexicon';
import { MemberWorkProfileModal } from './MemberWorkProfileModal';
import { OperationalSuggestionCard } from './OperationalSuggestionCard';

const READINESS_STYLES = {
  ok: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  attention: 'text-amber-700 bg-amber-50 border-amber-200',
  blocked: 'text-rose-700 bg-rose-50 border-rose-200',
};

export function OperationalDeskPanel() {
  const [data, setData] = useState<OperationalDeskPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [nudgedIds, setNudgedIds] = useState<Record<string, boolean>>({});
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/tessera/operations');
      if (response.ok) setData(await response.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const notifyUser = (tone: 'ok' | 'error', text: string) => {
    setFeedback({ tone, text });
    setTimeout(() => setFeedback(null), 4500);
  };

  const handleNudge = async (alert: OperationalFlowAlert) => {
    try {
      const res = await fetch('/api/tessera/operations/nudge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          work_item_id: alert.work_item_id,
          target_user_id: alert.owner_id,
          alert_kind: alert.kind,
          title: alert.title,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Não foi possível enviar o lembrete.');
      setNudgedIds(prev => ({ ...prev, [alert.id]: true }));
      notifyUser('ok', `Lembrete enviado para ${alert.owner_name || 'o responsável'}.`);
    } catch (err: any) {
      notifyUser('error', err?.message || 'Erro ao enviar lembrete.');
    }
  };

  const exportPdf = async () => {
    if (!data) return;
    setExporting(true);
    try {
      const [{ pdf }, forecastRes, governanceRes, intelRes] = await Promise.all([
        import('@react-pdf/renderer'),
        fetch('/api/tessera/operations/forecast').catch(() => null),
        fetch('/api/tessera/operations/governance?days=60').catch(() => null),
        fetch('/api/tessera/intelligence?period=month').catch(() => null),
      ]);
      const forecast = forecastRes && forecastRes.ok ? await forecastRes.json() : null;
      const governance = governanceRes && governanceRes.ok ? await governanceRes.json() : null;
      const intelligence = intelRes && intelRes.ok ? await intelRes.json() : null;
      const OperationalReportPDF = (await import('@/components/pdf/OperationalReportPDF')).default;
      const blob = await pdf(
        <OperationalReportPDF
          payload={data}
          forecast={forecast}
          governance={governance}
          intelligence={intelligence}
        />,
      ).toBlob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `studio-veronna-relatorio-executivo-${new Date().toISOString().slice(0, 7)}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      notifyUser('error', err instanceof Error ? err.message : 'Não foi possível gerar o PDF.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-elegant text-lg text-[var(--color-atelier-grafite)] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--tess-accent-text)]" />
            Central de Operações
          </h2>
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/65 mt-0.5">
            O que precisa de atenção hoje, carga da equipe e sugestões explicadas (nada muda sem sua aprovação).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {feedback && (
            <span className={`text-[11px] font-medium px-2.5 py-1 rounded-full ${feedback.tone === 'ok' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
              {feedback.text}
            </span>
          )}
          <button type="button" onClick={exportPdf} disabled={!data || exporting} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl tess-card text-xs">
            <Download className="w-3.5 h-3.5" /> {exporting ? 'Gerando PDF...' : 'Baixar PDF executivo'}
          </button>
          <button type="button" onClick={load} disabled={loading} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl tess-card text-xs">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Atualizar
          </button>
        </div>
      </div>

      {loading && !data ? (
        <div className="p-5 tess-card text-xs text-[var(--color-atelier-grafite)]/60">Lendo a operação...</div>
      ) : null}

      {data ? (
        <>
          {/* Bloco 1: Intervir hoje */}
          <div className="p-4 tess-card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <p className="text-xs font-bold text-[var(--color-atelier-grafite)]">Intervir hoje</p>
              </div>
              <span className="text-[11px] text-[var(--color-atelier-grafite)]/60">
                {data.flow_alerts.length} ponto(s) de atenção
              </span>
            </div>
            {data.flow_alerts.length === 0 ? (
              <div className="py-2 text-xs text-[var(--color-atelier-grafite)]/65 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Nenhum gargalo ou atraso crítico aberto agora.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {data.flow_alerts.slice(0, 6).map(alert => (
                  <div key={alert.id} className={`rounded-xl border p-3 flex items-start justify-between gap-3 ${alert.severity === 'critical' ? 'border-rose-300 bg-rose-50/70' : 'border-amber-200 bg-amber-50/60'}`}>
                    <div className="min-w-0">
                      <Link href={alert.project_id ? `/tessera/projects?project_id=${alert.project_id}` : '/tessera/workload'} className="text-xs font-bold text-[var(--color-atelier-grafite)] hover:underline block truncate">
                        {alert.title}
                      </Link>
                      <p className="text-[11px] text-[var(--color-atelier-grafite)]/75 mt-0.5">{alert.detail}</p>
                      {alert.owner_name && <p className="text-[10px] text-[var(--color-atelier-grafite)]/60 mt-1">Com: {alert.owner_name}</p>}
                    </div>
                    {alert.can_nudge && (
                      <button
                        type="button"
                        disabled={Boolean(nudgedIds[alert.id])}
                        onClick={() => handleNudge(alert)}
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/80 hover:bg-white border border-[var(--color-atelier-grafite)]/15 text-[11px] font-medium disabled:opacity-50"
                      >
                        <Bell className="w-3 h-3" /> {nudgedIds[alert.id] ? 'Enviado' : 'Lembrar'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Bloco 2: Sugestões de apoio (antes -> depois) */}
          <div className="p-4 tess-card space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[var(--tess-accent-text)]" />
                <div>
                  <p className="text-xs font-bold text-[var(--color-atelier-grafite)]">Sugestões de apoio e realocação</p>
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/60">Veja o efeito na carga da semana antes de aprovar.</p>
                </div>
              </div>
            </div>
            {data.recommendations.length === 0 ? (
              <div className="py-3 text-center text-xs text-[var(--color-atelier-grafite)]/60 flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Não há realocações necessárias no momento.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {data.recommendations.map(suggestion => (
                  <OperationalSuggestionCard
                    key={suggestion.id}
                    suggestion={suggestion}
                    onApproved={() => {
                      notifyUser('ok', `Mudança aplicada para ${suggestion.suggested_owner_name}.`);
                      load();
                    }}
                    onRejected={() => {
                      notifyUser('ok', 'Sugestão recusada; não repetiremos por 7 dias.');
                      load();
                    }}
                    onError={msg => notifyUser('error', msg)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Bloco 3: Carga da equipe + Saúde & Prontidão */}
          <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-4">
            <div className="p-4 tess-card space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-[var(--tess-accent-text)]" />
                  <p className="text-xs font-bold text-[var(--color-atelier-grafite)]">Carga da equipe nesta semana</p>
                </div>
                <Link href="/tessera/workload" className="text-[11px] text-[var(--tess-accent-text)] hover:underline">Ver equipe completa</Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {data.team.map(member => (
                  <div key={member.id} className="rounded-xl border border-[var(--color-atelier-grafite)]/10 p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <strong className="truncate">{member.name}</strong>
                      <span className={member.utilization_pct >= data.policy.capacity_warning_pct ? 'text-rose-700 font-bold' : 'text-[var(--color-atelier-grafite)]/70'}>
                        {member.utilization_pct}%
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--color-atelier-grafite)]/10 overflow-hidden">
                      <div className={member.utilization_pct >= data.policy.capacity_warning_pct ? 'h-full bg-rose-500' : 'h-full bg-[var(--tess-accent)]'} style={{ width: `${Math.min(member.utilization_pct, 100)}%` }} />
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[var(--color-atelier-grafite)]/60">
                      <span>{Math.round(member.planned_minutes / 60)}h/{member.weekly_capacity_hours}h · {member.active_wip}/{member.max_wip} ativas</span>
                      <button type="button" onClick={() => setEditingMemberId(member.id)} className="inline-flex items-center gap-1 text-[var(--tess-accent-text)] hover:underline">
                        <Sliders className="w-2.5 h-2.5" /> Perfil
                      </button>
                    </div>
                    {member.is_absent_today && <p className="text-[10px] text-amber-700 font-medium">{member.absence_label}</p>}
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 tess-card space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[var(--color-atelier-grafite)]">Qualidade dos dados e projetos</p>
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/60">Prontidão {data.readiness.score}/100</p>
                </div>
                <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${data.readiness.prediction_ready ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                  {data.readiness.prediction_ready ? 'Pronto para prever' : 'Calibrando base'}
                </span>
              </div>
              <div className="space-y-1.5">
                {data.projects_health.filter(p => p.health !== 'green').slice(0, 3).map(proj => (
                  <Link key={proj.id} href={`/tessera/projects?project_id=${proj.id}`} className="block rounded-xl border border-[var(--color-atelier-grafite)]/10 p-2 hover:bg-[var(--color-atelier-grafite)]/[0.04]">
                    <div className="flex items-center justify-between text-[11px]">
                      <strong className="truncate">{proj.title}</strong>
                      <span className={proj.health === 'red' ? 'text-rose-700 font-semibold' : 'text-amber-700 font-semibold'}>
                        {SIMPLE_HEALTH_LABELS[proj.health]}
                      </span>
                    </div>
                    <p className="text-[10px] text-[var(--color-atelier-grafite)]/65 truncate mt-0.5">{proj.summary}</p>
                  </Link>
                ))}
                {data.readiness.checks.filter(c => c.status !== 'ok').slice(0, 2).map(check => (
                  <div key={check.id} className={`border rounded-xl p-2 ${READINESS_STYLES[check.status]}`}>
                    <p className="text-[11px] font-bold">{check.title}</p>
                    <p className="text-[10px] mt-0.5 opacity-85">{check.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      ) : null}

      <MemberWorkProfileModal
        isOpen={Boolean(editingMemberId)}
        memberId={editingMemberId}
        onClose={() => setEditingMemberId(null)}
        onSaved={load}
      />
    </section>
  );
}
