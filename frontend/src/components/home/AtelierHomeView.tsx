// src/components/home/AtelierHomeView.tsx
'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { HomeOverviewPayload } from '@/lib/home/types';
import { HomeMasthead } from './HomeMasthead';
import { HomeDemandsLedger } from './HomeDemandsLedger';
import { HomeCaptureAgendaCard } from './HomeCaptureAgendaCard';
import { HomeNotificationCenter } from './HomeNotificationCenter';
import { HomeVerticalShowcase } from './HomeVerticalShowcase';
import { HomeSlideEditorModal } from './HomeSlideEditorModal';

export function AtelierHomeView() {
  const [data, setData] = useState<HomeOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const inFlightRef = useRef(false);

  const loadOverview = useCallback(async (silent = false) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    if (!silent) setLoading(true);
    try {
      const res = await fetch('/api/home/overview', { credentials: 'include' });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || 'Não foi possível carregar a Home do Atelier.');
      }
      setData(json as HomeOverviewPayload);
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao carregar a Home.');
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview(false);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadOverview(true);
      }
    }, 20_000);

    if (typeof BroadcastChannel === 'undefined') {
      return () => window.clearInterval(timer);
    }
    const opsChannel = new BroadcastChannel('atelier-ops-sync');
    const sintoniaChannel = new BroadcastChannel('atelier-sintonia-sync');
    opsChannel.onmessage = () => loadOverview(true);
    sintoniaChannel.onmessage = () => loadOverview(true);
    return () => {
      window.clearInterval(timer);
      opsChannel.close();
      sintoniaChannel.close();
    };
  }, [loadOverview]);

  if (loading && !data) {
    return (
      <div className="flex flex-1 h-full items-center justify-center gap-3">
        <Loader2 size={22} className="animate-spin text-[var(--tess-accent-text)]" />
        <span className="tess-eyebrow">Preparando Painel do Atelier...</span>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex flex-1 h-full flex-col items-center justify-center gap-3 text-center px-4">
        <p className="font-elegant text-2xl text-[var(--color-atelier-grafite)]">
          {errorMsg || 'Conteúdo indisponível no momento.'}
        </p>
        <button
          type="button"
          onClick={() => loadOverview(false)}
          className="px-4 py-1.5 rounded-full text-xs font-semibold bg-[var(--tess-accent)] text-[var(--tess-on-accent)] cursor-pointer"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1480px] mx-auto flex-1 min-h-0 flex flex-col gap-3.5 overflow-hidden mobile-scroll-unlock pb-14 lg:pb-6">
      <HomeMasthead
        viewerName={data.viewer.name}
        isManager={data.viewer.is_manager}
        counts={data.counts}
        onOpenSlideEditor={() => setEditorOpen(true)}
      />

      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[1.58fr_0.86fr] gap-5 overflow-hidden mobile-scroll-unlock">
        <div className="min-h-0 flex flex-col gap-4 lg:gap-5 overflow-hidden mobile-scroll-unlock">
          <div className="flex-[1.15] min-h-[290px] lg:min-h-0 grid grid-cols-1 md:grid-cols-[1.28fr_1.02fr] gap-4 lg:gap-5 overflow-hidden mobile-scroll-unlock">
            <div className="min-h-[260px] lg:min-h-0 flex flex-col overflow-hidden">
              <HomeDemandsLedger
                mine={data.demands.mine}
                studio={data.demands.studio}
                studioPulse={data.studio_pulse || { live_sessions: [], team_members: [], completed_today: 0, minutes_today: 0 }}
                viewerId={data.viewer.id}
              />
            </div>

            <div className="min-h-[240px] lg:min-h-0 flex flex-col overflow-hidden">
              <HomeCaptureAgendaCard captures={data.captures || []} />
            </div>
          </div>

          <div className="flex-[0.92] min-h-[260px] lg:min-h-0 flex flex-col overflow-hidden">
            <HomeNotificationCenter
              items={data.notifications.items}
              counts={data.notifications.counts}
              isManager={data.viewer.is_manager}
              onMarkedSeen={() => loadOverview(true)}
            />
          </div>
        </div>

        <div className="min-h-[480px] lg:min-h-0 flex flex-col overflow-hidden">
          <HomeVerticalShowcase
            slides={data.deck}
            viewerName={data.viewer.name}
            viewerAvatar={data.viewer.avatar_url}
            isManager={data.viewer.is_manager}
            onOpenEditor={() => setEditorOpen(true)}
          />
        </div>
      </div>

      {editorOpen && data.viewer.is_manager && (
        <HomeSlideEditorModal
          slides={data.manageable_slides || []}
          viewerName={data.viewer.name}
          viewerAvatar={data.viewer.avatar_url}
          onClose={() => setEditorOpen(false)}
          onSaved={() => loadOverview(true)}
        />
      )}
    </div>
  );
}
