// src/components/home/AtelierHomeView.tsx
'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { HomeOverviewPayload } from '@/lib/home/types';
import { HomeMasthead } from './HomeMasthead';
import { HomeEditorialDeck } from './HomeEditorialDeck';
import { HomeDayPulseCard } from './HomeDayPulseCard';
import { HomeStudioRadarCard } from './HomeStudioRadarCard';
import { HomeDeliveryTimeline } from './HomeDeliveryTimeline';
import { HomeVenetoHighlightsCard } from './HomeVenetoHighlightsCard';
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
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel('atelier-ops-sync');
    ch.onmessage = () => {
      loadOverview(true);
    };
    return () => ch.close();
  }, [loadOverview]);

  if (loading && !data) {
    return (
      <div className="flex flex-1 h-full items-center justify-center gap-3">
        <Loader2 size={22} className="animate-spin text-[var(--tess-accent-text)]" />
        <span className="tess-eyebrow">Preparando Home do Atelier...</span>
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
    <div className="w-full max-w-[1480px] mx-auto flex-1 min-h-0 flex flex-col gap-4 overflow-hidden mobile-scroll-unlock pb-14 lg:pb-16">
      <HomeMasthead
        viewerName={data.viewer.name}
        isManager={data.viewer.is_manager}
        scoreboard={data.scoreboard}
        onOpenSlideEditor={() => setEditorOpen(true)}
      />

      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 overflow-hidden mobile-scroll-unlock">
        <div className="lg:col-span-8 flex flex-col gap-4 min-h-0 overflow-hidden mobile-scroll-unlock">
          <div className="flex-[1.65] min-h-[320px] lg:min-h-0 flex flex-col overflow-hidden">
            <HomeEditorialDeck
              slides={data.deck}
              isManager={data.viewer.is_manager}
              onOpenEditor={() => setEditorOpen(true)}
            />
          </div>

          <div className="flex-1 min-h-[200px] lg:min-h-0 grid grid-cols-1 md:grid-cols-2 gap-4 overflow-hidden mobile-scroll-unlock">
            <HomeDayPulseCard
              agenda={data.agenda}
              focusTasks={data.focus_tasks}
              isManager={data.viewer.is_manager}
            />
            <HomeStudioRadarCard radar={data.radar} />
          </div>
        </div>

        <div className="lg:col-span-4 flex flex-col gap-4 min-h-0 overflow-hidden mobile-scroll-unlock">
          <div className="flex-[1.55] min-h-[280px] lg:min-h-0 flex flex-col overflow-hidden">
            <HomeDeliveryTimeline items={data.timeline} />
          </div>
          <div className="flex-1 min-h-[190px] lg:min-h-0 flex flex-col overflow-hidden">
            <HomeVenetoHighlightsCard posts={data.veneto_highlights} />
          </div>
        </div>
      </div>

      {editorOpen && data.viewer.is_manager && (
        <HomeSlideEditorModal
          slides={data.manageable_slides || []}
          onClose={() => setEditorOpen(false)}
          onSaved={() => loadOverview(true)}
        />
      )}
    </div>
  );
}
