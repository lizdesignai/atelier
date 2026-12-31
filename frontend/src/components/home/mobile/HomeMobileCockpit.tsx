// src/components/home/mobile/HomeMobileCockpit.tsx
'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { triggerToast } from '@/app/ClientShell';
import { broadcastOpsSync } from '@/lib/ops/opsBroadcast';
import type { HomeDemandItem, HomeNotificationItem, HomeOverviewPayload } from '@/lib/home/types';
import {
  buildActionDeckSlides,
  buildCollaboratorFocusQueue,
} from '@/lib/mobile/mobileActionDeck';
import { QuickResolveSheet, type QuickResolveTarget } from '@/components/mobile/QuickResolveSheet';
import { TaskDrawer } from '@/components/tessera/TaskDrawer';
import { HomeCaptureAgendaCard } from '../HomeCaptureAgendaCard';
import { HomeNotificationCenter } from '../HomeNotificationCenter';
import { HomeMobileActionDeck } from './HomeMobileActionDeck';
import { HomeMobileMyQueue } from './HomeMobileMyQueue';
import { HomeMobileRhythmStrip } from './HomeMobileRhythmStrip';

interface HomeMobileCockpitProps {
  data: HomeOverviewPayload;
  onRefresh: () => void;
}

type SecondaryTab = 'captures' | 'notifications';

function formatElapsed(startedIso: string, nowMs: number): string {
  const start = new Date(startedIso).getTime();
  if (Number.isNaN(start)) return '00:00';
  const secs = Math.max(0, Math.floor((nowMs - start) / 1000));
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) return `${h}h${String(m).padStart(2, '0')}m`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function toResolveTarget(d: HomeDemandItem): QuickResolveTarget {
  return {
    id: d.id,
    title: d.title,
    status_id: d.status_id,
    client_name: d.client_name,
    owner_id: d.owner_id,
    owner_name: d.owner_name,
    is_mine: d.is_mine,
    is_live: d.is_live,
    is_blocked: d.is_blocked,
    blocked_at: d.blocked_at,
    blocked_reason: d.blocked_reason,
    updated_at: d.updated_at,
    priority: d.priority,
  };
}

export function HomeMobileCockpit({ data, onRefresh }: HomeMobileCockpitProps) {
  const router = useRouter();
  const [secondaryTab, setSecondaryTab] = useState<SecondaryTab>('captures');
  const [resolveTarget, setResolveTarget] = useState<QuickResolveTarget | null>(null);
  const [drawerItemId, setDrawerItemId] = useState<string | null>(null);
  const [busyDemandId, setBusyDemandId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const deckSlides = useMemo(
    () =>
      buildActionDeckSlides(
        data.demands,
        data.notifications.items,
        data.viewer.id,
        data.viewer.is_manager,
      ),
    [data.demands, data.notifications.items, data.viewer.id, data.viewer.is_manager],
  );

  const myLiveSessions = useMemo(
    () => data.studio_pulse.live_sessions.filter((s) => s.user_id === data.viewer.id),
    [data.studio_pulse.live_sessions, data.viewer.id],
  );

  useEffect(() => {
    if (myLiveSessions.length === 0) return;
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [myLiveSessions.length]);

  const elapsedByDemandId = useMemo(() => {
    const map: Record<string, string> = {};
    for (const s of myLiveSessions) {
      map[s.work_item_id] = formatElapsed(s.started_at, nowMs);
    }
    return map;
  }, [myLiveSessions, nowMs]);

  const collaboratorQueue = useMemo(
    () =>
      buildCollaboratorFocusQueue(
        data.demands.mine,
        deckSlides[0]?.demand?.id ?? null,
        6,
      ),
    [data.demands.mine, deckSlides],
  );

  const handleToggleFocus = async (demand: HomeDemandItem) => {
    setBusyDemandId(demand.id);
    try {
      const action = demand.is_live ? 'stop' : 'start';
      const res = await fetch('/api/tessera/focus/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({ action, work_item_id: demand.id }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        triggerToast(json?.error || 'Não foi possível atualizar a sessão.');
        return;
      }
      broadcastOpsSync('focus', `mobile_deck_${action}`);
      triggerToast(action === 'stop' ? 'Sessão pausada · progresso salvo' : 'Foco iniciado · bom fluxo');
      onRefresh();
    } catch {
      triggerToast('Falha de conexão ao acionar foco.');
    } finally {
      setBusyDemandId(null);
    }
  };

  const handleSelectNotification = (n: HomeNotificationItem) => {
    if (n.can_dismiss) {
      void fetch('/api/home/notifications/seen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        keepalive: true,
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({ keys: [n.id] }),
      }).catch((err) => {
        console.warn('[HomeMobileCockpit] Falha ao marcar notificação como vista:', err);
      });
    }
    router.push(n.href);
  };

  return (
    <div className="flex lg:hidden flex-col gap-6 pb-10 w-full pt-1">
      <HomeMobileRhythmStrip viewerName={data.viewer.name} />

      <HomeMobileActionDeck
        slides={deckSlides}
        elapsedByDemandId={elapsedByDemandId}
        busyDemandId={busyDemandId}
        onToggleFocus={(d) => void handleToggleFocus(d)}
        onQuickResolve={(d) => setResolveTarget(toResolveTarget(d))}
        onOpenNotification={handleSelectNotification}
        onQuickCapture={() =>
          window.dispatchEvent(
            new CustomEvent('atelier:openQuickCapture', { detail: { tab: 'demand' } }),
          )
        }
      />

      {data.viewer.is_manager ? (
        <section className="space-y-3.5 pt-1">
          <div className="flex items-center gap-6 border-b border-[var(--color-atelier-grafite)]/12 overflow-x-auto no-scrollbar">
            {([
              { id: 'captures', label: 'Agenda', count: data.captures?.length || 0 },
              {
                id: 'notifications',
                label: 'Central',
                count: data.notifications.counts.total_attention,
              },
            ] as const).map((t) => {
              const active = secondaryTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSecondaryTab(t.id)}
                  className={`pb-2 text-[13px] whitespace-nowrap transition inline-flex items-baseline gap-1.5 cursor-pointer ${
                    active
                      ? 'font-medium text-[var(--color-veronna-bordo)] dark:text-[var(--tess-accent-text)] border-b-2 border-current -mb-px'
                      : 'text-[var(--color-atelier-grafite)]/55'
                  }`}
                >
                  <span>{t.label}</span>
                  {t.count > 0 && (
                    <span className="text-[10px] font-analog tabular-nums opacity-75">
                      {String(t.count).padStart(2, '0')}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="min-w-0">
            {secondaryTab === 'captures' ? (
              <HomeCaptureAgendaCard captures={data.captures || []} />
            ) : (
              <HomeNotificationCenter
                items={data.notifications.items}
                counts={data.notifications.counts}
                isManager={data.viewer.is_manager}
                mobileUnconstrained
                onMarkedSeen={onRefresh}
              />
            )}
          </div>
        </section>
      ) : (
        <HomeMobileMyQueue
          items={collaboratorQueue}
          busyDemandId={busyDemandId}
          onToggleFocus={(d) => void handleToggleFocus(d)}
          onSelectDemand={(d) => setResolveTarget(toResolveTarget(d))}
        />
      )}

      <QuickResolveSheet
        target={resolveTarget}
        viewerId={data.viewer.id}
        isManager={data.viewer.is_manager}
        onClose={() => setResolveTarget(null)}
        onResolved={onRefresh}
        onOpenFullDrawer={(id) => setDrawerItemId(id)}
      />

      <TaskDrawer
        itemId={drawerItemId}
        onClose={() => setDrawerItemId(null)}
        onUpdated={onRefresh}
      />
    </div>
  );
}
