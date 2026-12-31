// src/components/home/AtelierHomeView.tsx
'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { HomeOverviewPayload } from '@/lib/home/types';
import { AtelierEditorialLoader } from '@/components/shared/AtelierEditorialLoader';
import { HomeMasthead } from './HomeMasthead';
import { HomeDemandsLedger } from './HomeDemandsLedger';
import { HomeCaptureAgendaCard } from './HomeCaptureAgendaCard';
import { HomeNotificationCenter } from './HomeNotificationCenter';
import { HomeVerticalShowcase } from './HomeVerticalShowcase';
import { HomeSlideEditorModal } from './HomeSlideEditorModal';
import { HomeStoryView } from './story/HomeStoryView';
import { HomeMobileCockpit } from './mobile/HomeMobileCockpit';

export function AtelierHomeView() {
  const [data, setData] = useState<HomeOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [storyMode, setStoryMode] = useState(false);
  const storyQueryReadyRef = useRef(false);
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

  // Lê `?view=story` apenas em Desktop (>= 1024px); mobile não possui Modo Story.
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('view') === 'story' && window.innerWidth >= 1024) {
        setStoryMode(true);
      }
    } catch (err) {
      console.warn('[AtelierHomeView] URL inválida ao ler view=story:', err);
    } finally {
      storyQueryReadyRef.current = true;
    }

    const onResize = () => {
      if (window.innerWidth < 1024) setStoryMode(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Mantém `?view=story` sincronizado sem recarregar a página.
  useEffect(() => {
    if (!storyQueryReadyRef.current) return;
    try {
      const url = new URL(window.location.href);
      if (storyMode) url.searchParams.set('view', 'story');
      else url.searchParams.delete('view');
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    } catch (err) {
      console.warn('[AtelierHomeView] Falha ao sincronizar query view=story:', err);
    }
  }, [storyMode]);

  // Atalho global Shift+S para alternar Modo Story (somente Desktop >= 1024px).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (window.innerWidth < 1024) return;
      if (editorOpen || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }
      if (e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        setStoryMode((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editorOpen]);

  if (loading && !data) {
    return <AtelierEditorialLoader fullHeight />;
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
    <AnimatePresence mode="wait">
      {storyMode ? (
        <motion.div
          key="home-story-mode"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-30"
        >
          <HomeStoryView overview={data} onExit={() => setStoryMode(false)} />
        </motion.div>
      ) : (
        <motion.div
          key="home-operational-mode"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="w-full max-w-[1480px] mx-auto flex-1 lg:min-h-0 flex flex-col gap-3.5 lg:overflow-hidden"
        >
          <HomeMobileCockpit
            data={data}
            onRefresh={() => void loadOverview(true)}
          />

          <div className="hidden lg:flex flex-1 min-h-0 flex-col gap-3.5 overflow-hidden pb-6">
            <HomeMasthead
              viewerName={data.viewer.name}
              isManager={data.viewer.is_manager}
              counts={data.counts}
              onOpenSlideEditor={() => setEditorOpen(true)}
              onOpenStoryView={() => setStoryMode(true)}
            />

            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[1.58fr_0.86fr] gap-5 overflow-hidden">
              <div className="min-h-0 flex flex-col gap-4 lg:gap-5 overflow-hidden">
                <div className="flex-[1.15] min-h-[290px] lg:min-h-0 grid grid-cols-1 md:grid-cols-[1.28fr_1.02fr] gap-4 lg:gap-5 overflow-hidden">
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
        </motion.div>
      )}
    </AnimatePresence>
  );
}
