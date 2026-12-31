// src/components/tessera/mobile/TesseraMobileCommandView.tsx
'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  LockOpen,
  Search,
  X,
} from 'lucide-react';
import type { ItemMlBadge } from '@/lib/tessera/mlInsightBridge';
import type {
  OperationalDeskPayload,
  OperationalFlowAlert,
  OperationalRecommendation,
} from '@/lib/tessera/operationalDesk';
import type { TesseraWorkItem } from '@/lib/tessera/types';

type MobileTab = 'alerts' | 'queue' | 'recs' | 'team';
type QueueChip = 'all' | 'blocked' | 'review' | 'in_progress';

interface TesseraMobileCommandViewProps {
  ops: OperationalDeskPayload | null;
  workItems: TesseraWorkItem[];
  mlByItemId: Map<string, ItemMlBadge>;
  nudgedIds: Record<string, boolean>;
  onNudge: (alert: OperationalFlowAlert) => void;
  onOpenItem: (itemId: string) => void;
  onQuickQaApprove: (itemId: string) => void;
  onUnblockById: (itemId: string) => void;
  onEditMember: (memberId: string) => void;
  onChanged: (msg: string) => void;
  onError: (msg: string) => void;
}

export function TesseraMobileCommandView({
  ops,
  workItems,
  mlByItemId,
  nudgedIds,
  onNudge,
  onOpenItem,
  onQuickQaApprove,
  onUnblockById,
  onEditMember,
  onChanged,
  onError,
}: TesseraMobileCommandViewProps) {
  const [tab, setTab] = useState<MobileTab>('alerts');
  const [queueChip, setQueueChip] = useState<QueueChip>('all');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('');
  const [busyRecId, setBusyRecId] = useState<string | null>(null);

  const warningPct = ops?.policy.capacity_warning_pct ?? 85;
  const members = ops?.team ?? [];
  const q = query.trim().toLowerCase();

  const filteredAlerts = useMemo(() => {
    return (ops?.flow_alerts ?? []).filter(a => {
      if (ownerFilter && a.owner_id !== ownerFilter) return false;
      if (q) {
        const hay = `${a.title} ${a.detail} ${a.project_title || ''} ${a.owner_name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [ops?.flow_alerts, ownerFilter, q]);

  const filteredRecs = useMemo(() => {
    return (ops?.recommendations ?? []).filter(r => {
      if (ownerFilter && r.current_owner_id !== ownerFilter && r.suggested_owner_id !== ownerFilter) {
        return false;
      }
      if (q) {
        const hay = `${r.work_item_title} ${r.project_title} ${r.suggested_owner_name} ${r.current_owner_name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [ops?.recommendations, ownerFilter, q]);

  const openQueueItems = useMemo(() => {
    return workItems.filter(it => {
      if (it.status_id === 'done' || it.status_id === 'canceled') return false;
      if (ownerFilter && it.owner_id !== ownerFilter) return false;
      if (queueChip === 'blocked' && !it.blocked_at) return false;
      if (queueChip === 'review' && it.status_id !== 'internal_review') return false;
      if (queueChip === 'in_progress' && it.status_id !== 'in_progress') return false;
      if (q) {
        const hay = `${it.title} ${it.project_title || ''} ${it.client_name || ''} ${it.owner_name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [workItems, ownerFilter, queueChip, q]);

  const filteredTeam = useMemo(() => {
    return members.filter(m => {
      if (ownerFilter && m.id !== ownerFilter) return false;
      if (q && !`${m.name} ${m.cargo || ''} ${m.role}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [members, ownerFilter, q]);

  const handleRecAction = async (rec: OperationalRecommendation, mode: 'approve' | 'reject') => {
    setBusyRecId(rec.id);
    try {
      const endpoint =
        mode === 'approve' ? '/api/tessera/operations/approve' : '/api/tessera/operations/reject';
      const payload =
        mode === 'approve'
          ? {
              work_item_id: rec.work_item_id,
              suggested_owner_id: rec.suggested_owner_id,
              version: rec.work_item_version,
            }
          : {
              work_item_id: rec.work_item_id,
              work_item_title: rec.work_item_title,
              suggested_owner_id: rec.suggested_owner_id,
              suggested_owner_name: rec.suggested_owner_name,
              reason: 'Recusado na Central Mobile',
            };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Falha ao processar realocação.');
      onChanged(
        mode === 'approve'
          ? `Realocado para ${rec.suggested_owner_name}.`
          : 'Sugestão ocultada por 7 dias.',
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Erro ao processar sugestão.');
    } finally {
      setBusyRecId(null);
    }
  };

  const tabs: Array<{ id: MobileTab; label: string; count: number }> = [
    { id: 'alerts', label: 'Intervir', count: filteredAlerts.length },
    { id: 'queue', label: 'Fila & QA', count: openQueueItems.length },
    { id: 'recs', label: 'Realocação', count: filteredRecs.length },
    { id: 'team', label: 'Equipe', count: filteredTeam.length },
  ];

  return (
    <div className="flex lg:hidden flex-col gap-3.5 pb-6 w-full min-w-0">
      {/* Trilho horizontal único de foco rápido + busca compacta */}
      <div className="flex items-center gap-2 min-w-0">
        <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {tabs.map(t => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`shrink-0 px-3 py-1.5 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] shadow-xs'
                    : 'bg-[var(--panel-bg)] border border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/70'
                }`}
              >
                <span>{t.label}</span>
                <span
                  className={`text-[10px] tabular-nums ${
                    active ? 'opacity-85' : 'opacity-55'
                  }`}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          aria-label="Buscar e filtrar"
          onClick={() => setSearchOpen(o => !o)}
          className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center border transition cursor-pointer ${
            searchOpen || query || ownerFilter
              ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] border-transparent'
              : 'bg-[var(--panel-bg)] border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/70'
          }`}
        >
          <Search size={14} />
        </button>
      </div>

      {searchOpen && (
        <div className="flex flex-col gap-2 p-3 rounded-2xl bg-[var(--panel-bg)] border border-[var(--panel-border)]">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Buscar demanda, cliente ou pessoa..."
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--panel-border)] text-base sm:text-xs text-[var(--color-atelier-grafite)] outline-none"
            />
            {(query || ownerFilter) && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setOwnerFilter('');
                }}
                aria-label="Limpar filtros"
                className="w-8 h-8 rounded-full bg-[var(--color-atelier-creme)] border border-[var(--panel-border)] flex items-center justify-center text-[var(--color-atelier-grafite)]/65 cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>
          <select
            value={ownerFilter}
            onChange={e => setOwnerFilter(e.target.value)}
            aria-label="Filtrar por colaborador"
            className="w-full px-3 py-2 rounded-xl bg-[var(--color-atelier-creme)] border border-[var(--panel-border)] text-base sm:text-xs text-[var(--color-atelier-grafite)] outline-none"
          >
            <option value="">Todos os colaboradores</option>
            {members.map(m => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* ABA 1: INTERVIR HOJE */}
      {tab === 'alerts' && (
        filteredAlerts.length === 0 ? (
          <EmptyState text="Nenhum atraso ou gargalo crítico aberto agora." />
        ) : (
          <div className="flex flex-col gap-2.5">
            {filteredAlerts.map(alert => {
              const ml = alert.work_item_id ? mlByItemId.get(alert.work_item_id) : undefined;
              const critical = alert.severity === 'critical';
              return (
                <article
                  key={alert.id}
                  onClick={() => alert.work_item_id && onOpenItem(alert.work_item_id)}
                  className={`tess-card p-3.5 flex flex-col gap-2.5 ${alert.work_item_id ? 'cursor-pointer active:opacity-90' : ''}`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-start gap-2">
                      <span
                        className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                          critical ? 'bg-[var(--tess-bordo)]' : 'bg-[var(--tess-warn)]'
                        }`}
                      />
                      <h4 className="font-awesome text-[15px] leading-snug text-[var(--color-atelier-grafite)] flex-1 min-w-0">
                        {alert.title}
                      </h4>
                    </div>
                    <p className="text-[12px] text-[var(--color-atelier-grafite)]/65 leading-relaxed pl-4">
                      {alert.detail}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-[var(--color-atelier-grafite)]/10 flex items-center justify-between gap-2 pl-4">
                    <span className="text-[11px] text-[var(--color-atelier-grafite)]/65 truncate">
                      {alert.owner_name || alert.project_title || 'Sem responsável'}
                      {ml && ml.riskLevel === 'high' ? ` · ${ml.riskPct}% risco` : ''}
                    </span>
                    {alert.can_nudge && (
                      <button
                        type="button"
                        disabled={Boolean(nudgedIds[alert.id])}
                        onClick={e => {
                          e.stopPropagation();
                          onNudge(alert);
                        }}
                        className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--panel-bg)] border border-[var(--panel-border)] text-[11px] font-semibold text-[var(--color-atelier-grafite)] disabled:opacity-45 cursor-pointer"
                      >
                        <Bell size={11} />
                        <span>{nudgedIds[alert.id] ? 'Enviado' : 'Lembrar'}</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )
      )}

      {/* ABA 2: FILA & QA */}
      {tab === 'queue' && (
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {([
              ['all', 'Todos'],
              ['blocked', 'Bloqueados'],
              ['review', 'Em QA'],
              ['in_progress', 'Em Foco'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setQueueChip(key)}
                className={`shrink-0 px-2.5 py-1 rounded-full text-[10.5px] font-semibold transition cursor-pointer ${
                  queueChip === key
                    ? 'bg-[var(--color-veronna-bordo)] text-[#FAF7F2]'
                    : 'bg-[var(--panel-bg)] border border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/65'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {openQueueItems.length === 0 ? (
            <EmptyState text="Nenhuma demanda nesta fila agora." />
          ) : (
            <div className="flex flex-col gap-2.5">
              {openQueueItems.slice(0, 40).map(item => {
                const isBlocked = Boolean(item.blocked_at);
                const isQa = item.status_id === 'internal_review';
                return (
                  <article
                    key={item.id}
                    onClick={() => onOpenItem(item.id)}
                    className="tess-card p-3.5 flex flex-col gap-2.5 cursor-pointer active:opacity-90"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.12em]">
                        <span className="truncate text-[var(--color-atelier-grafite)]/55">
                          {item.subclient_name || item.project_title || item.client_name || 'Studio'}
                        </span>
                        <span
                          className={`shrink-0 ${
                            isBlocked
                              ? 'text-[var(--tess-bordo)]'
                              : isQa
                                ? 'text-[var(--tess-accent-text)]'
                                : 'text-[var(--color-atelier-grafite)]/55'
                          }`}
                        >
                          {isBlocked ? 'Bloqueado' : isQa ? 'QA' : item.status_id.replace('_', ' ')}
                        </span>
                      </div>
                      <h4 className="font-awesome text-[15px] leading-snug text-[var(--color-atelier-grafite)]">
                        {item.title}
                      </h4>
                    </div>

                    <div className="pt-2.5 border-t border-[var(--color-atelier-grafite)]/10 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-[var(--color-atelier-grafite)]/60 truncate">
                        {item.owner_name || 'Sem responsável'}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {isBlocked && (
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              onUnblockById(item.id);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--panel-bg)] border border-[var(--panel-border)] text-[10.5px] font-semibold text-[var(--color-atelier-grafite)] cursor-pointer"
                          >
                            <LockOpen size={11} />
                            <span>Destravar</span>
                          </button>
                        )}
                        {isQa && (
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              onQuickQaApprove(item.id);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-[10.5px] font-semibold cursor-pointer"
                          >
                            <Check size={11} />
                            <span>Aprovar QA</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ABA 3: REALOCAÇÃO */}
      {tab === 'recs' && (
        filteredRecs.length === 0 ? (
          <EmptyState text="Carga equilibrada sem realocações sugeridas." />
        ) : (
          <div className="flex flex-col gap-2.5">
            {filteredRecs.map(rec => {
              const busy = busyRecId === rec.id;
              return (
                <article
                  key={rec.id}
                  onClick={() => onOpenItem(rec.work_item_id)}
                  className="tess-card p-3.5 flex flex-col gap-2.5 cursor-pointer"
                >
                  <div className="space-y-1 min-w-0">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--color-atelier-grafite)]/55 truncate block">
                      {rec.project_title}
                    </span>
                    <h4 className="font-awesome text-[15px] leading-snug text-[var(--color-atelier-grafite)]">
                      {rec.work_item_title}
                    </h4>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-[var(--tess-success)] font-medium pt-0.5">
                      <span>{rec.current_owner_name || 'Sem dono'}</span>
                      <ArrowRight size={11} className="shrink-0" />
                      <strong className="text-[var(--color-atelier-grafite)]">
                        {rec.suggested_owner_name}
                      </strong>
                      <span className="text-[10.5px] opacity-75 tabular-nums">
                        ({rec.suggested_utilization_pct}% → {rec.suggested_utilization_after_pct}%)
                      </span>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-[var(--color-atelier-grafite)]/10 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={e => {
                        e.stopPropagation();
                        void handleRecAction(rec, 'reject');
                      }}
                      className="px-3 py-1.5 rounded-full bg-[var(--panel-bg)] border border-[var(--panel-border)] text-[11px] font-semibold text-[var(--color-atelier-grafite)]/70 disabled:opacity-45 cursor-pointer"
                    >
                      Ocultar
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={e => {
                        e.stopPropagation();
                        void handleRecAction(rec, 'approve');
                      }}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-[11px] font-semibold disabled:opacity-45 cursor-pointer"
                    >
                      <Check size={11} />
                      <span>{busy ? '...' : 'Aprovar'}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )
      )}

      {/* ABA 4: EQUIPE */}
      {tab === 'team' && (
        filteredTeam.length === 0 ? (
          <EmptyState text="Nenhum colaborador encontrado." />
        ) : (
          <div className="flex flex-col gap-2.5">
            {filteredTeam.map(member => {
              const high = member.utilization_pct >= warningPct;
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => onEditMember(member.id)}
                  className="tess-card p-3.5 w-full text-left flex flex-col gap-2.5 cursor-pointer active:opacity-90"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h4 className="font-awesome text-[15px] text-[var(--color-atelier-grafite)] truncate">
                        {member.name}
                      </h4>
                      <span className="text-[11px] text-[var(--color-atelier-grafite)]/60 truncate block">
                        {member.cargo || member.role} · {member.open_items_count} ativa(s)
                      </span>
                    </div>
                    <span
                      className={`text-sm font-bold tabular-nums shrink-0 ${
                        high ? 'text-[var(--tess-bordo)]' : 'text-[var(--tess-accent-text)]'
                      }`}
                    >
                      {member.utilization_pct}%
                    </span>
                  </div>

                  <div className="w-full h-1.5 rounded-full bg-[var(--color-atelier-grafite)]/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        high ? 'bg-[var(--tess-bordo)]' : 'bg-[var(--tess-accent)]'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, member.utilization_pct))}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )
      )}
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="tess-card px-4 py-8 flex flex-col items-center justify-center gap-2 text-center">
      <CheckCircle2 size={20} className="text-[var(--tess-success)]" />
      <span className="text-xs text-[var(--color-atelier-grafite)]/65">{text}</span>
    </div>
  );
}
