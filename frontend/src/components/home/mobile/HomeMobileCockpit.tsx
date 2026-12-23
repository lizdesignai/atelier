// src/components/home/mobile/HomeMobileCockpit.tsx
'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { triggerToast } from '@/app/ClientShell';
import { broadcastOpsSync } from '@/lib/ops/opsBroadcast';
import type { HomeDemandItem, HomeNotificationItem, HomeOverviewPayload } from '@/lib/home/types';
import { buildUnblockQueue, selectHeroAction } from '@/lib/mobile/mobileBehavior';
import { QuickResolveSheet, type QuickResolveTarget } from '@/components/mobile/QuickResolveSheet';
import { TaskDrawer } from '@/components/tessera/TaskDrawer';
import { HomeCaptureAgendaCard } from '../HomeCaptureAgendaCard';
import { HomeNotificationCenter } from '../HomeNotificationCenter';
import { HomeVerticalShowcase } from '../HomeVerticalShowcase';
import { HomeMobileHeroCard } from './HomeMobileHeroCard';
import { HomeMobileRhythmStrip } from './HomeMobileRhythmStrip';
import { HomeMobileUnblockList } from './HomeMobileUnblockList';

interface HomeMobileCockpitProps {
  data: HomeOverviewPayload;
  onRefresh: () => void;
  onOpenStory: () => void;
  onOpenSlideEditor: () => void;
}

type SecondaryTab = 'captures' | 'notifications' | 'showcase';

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

export function HomeMobileCockpit({
  data,
  onRefresh,
  onOpenStory,
  onOpenSlideEditor,
}: HomeMobileCockpitProps) {
  const router = useRouter();
  const [secondaryTab, setSecondaryTab] = useState<SecondaryTab>('captures');
  const [resolveTarget, setResolveTarget] = useState<QuickResolveTarget | null>(null);
  const [drawerItemId, setDrawerItemId] = useState<string | null>(null);
  const [heroBusy, setHeroBusy] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const hero = useMemo(
    () => selectHeroAction(data.demands, data.viewer.id, data.viewer.is_manager),
    [data.demands, data.viewer.id, data.viewer.is_manager],
  );

  const liveSession = useMemo(() => {
    if (hero.kind !== 'live' || !hero.demand) return null;
    return (
      data.studio_pulse.live_sessions.find(
        (s) => s.work_item_id === hero.demand?.id && s.user_id === data.viewer.id,
      ) || null
    );
  }, [hero, data.studio_pulse.live_sessions, data.viewer.id]);

  useEffect(() => {
    if (!liveSession) return;
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [liveSession]);

  const unblockEntries = useMemo(
    () =>
      buildUnblockQueue(
        data.demands,
        data.notifications.items,
        data.viewer.id,
        data.viewer.is_manager,
      ),
    [data.demands, data.notifications.items, data.viewer.id, data.viewer.is_manager],
  );

  const handleHeroPrimary = async () => {
    if (!hero.demand) {
      router.push('/admin/jtbd');
      return;
    }
    if (hero.kind === 'unblock' || hero.kind === 'qa') {
      setResolveTarget(toResolveTarget(hero.demand));
      return;
    }
    setHeroBusy(true);
    try {
      const action = hero.kind === 'live' ? 'stop' : 'start';
      const res = await fetch('/api/tessera/focus/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action, work_item_id: hero.demand.id }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        triggerToast(json?.error || 'Não foi possível atualizar a sessão.');
        return;
      }
      broadcastOpsSync('focus', `mobile_hero_${action}`);
      triggerToast(action === 'stop' ? 'Sessão pausada · progresso salvo' : 'Foco iniciado · bom fluxo');
      onRefresh();
    } catch {
      triggerToast('Falha de conexão ao acionar foco.');
    } finally {
      setHeroBusy(false);
    }
  };

  const handleSelectNotification = (n: HomeNotificationItem) => {
    if (n.can_dismiss) {
      void fetch('/api/home/notifications/seen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        keepalive: true,
        body: JSON.stringify({ keys: [n.id] }),
      }).catch(() => {});
    }
    router.push(n.href);
  };

  return (
    <div className="flex lg:hidden flex-col gap-5 pb-dock-safe w-full pt-1">
      <HomeMobileRhythmStrip
        viewerName={data.viewer.name}
        pulse={data.studio_pulse}
        studioDemands={data.demands.studio}
        onOpenStory={onOpenStory}
      />

      <HomeMobileHeroCard
        hero={hero}
        elapsedLabel={liveSession ? formatElapsed(liveSession.started_at, nowMs) : null}
        busy={heroBusy}
        onPrimary={() => void handleHeroPrimary()}
        onOpenActions={() => hero.demand && setResolveTarget(toResolveTarget(hero.demand))}
        onQuickCapture={() =>
          window.dispatchEvent(new CustomEvent('atelier:openQuickCapture', { detail: { tab: 'demand' } }))
        }
      />

      <HomeMobileUnblockList
        entries={unblockEntries}
        onSelectDemand={(d) => setResolveTarget(toResolveTarget(d))}
        onSelectNotification={handleSelectNotification}
      />

      <section className="space-y-3.5 pt-1">
        <div className="flex items-center gap-6 border-b border-[var(--color-atelier-grafite)]/12 overflow-x-auto no-scrollbar">
          {([
            { id: 'captures', label: `Agenda`, count: data.captures?.length || 0 },
            { id: 'notifications', label: `Central`, count: data.notifications.counts.total_attention },
            { id: 'showcase', label: 'Vitrine', count: 0 },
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

        <div className={secondaryTab === 'captures' ? 'min-h-[260px]' : secondaryTab === 'notifications' ? 'min-h-[300px]' : 'min-h-[480px]'}>
          {secondaryTab === 'captures' ? (
            <HomeCaptureAgendaCard captures={data.captures || []} />
          ) : secondaryTab === 'notifications' ? (
            <HomeNotificationCenter
              items={data.notifications.items}
              counts={data.notifications.counts}
              isManager={data.viewer.is_manager}
              onMarkedSeen={onRefresh}
            />
          ) : (
            <HomeVerticalShowcase
              slides={data.deck}
              viewerName={data.viewer.name}
              viewerAvatar={data.viewer.avatar_url}
              isManager={data.viewer.is_manager}
              onOpenEditor={onOpenSlideEditor}
            />
          )}
        </div>
      </section>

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
