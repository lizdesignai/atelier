// src/components/qg/useQgInstagramPulse.ts
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { emitQgToast } from './qgHelpers';
import type { QgWorkspaceView } from './qgTypes';

export type ProductivitySortOption = 'recent' | 'engagement' | 'likes';

export function useQgInstagramPulse(activeView: QgWorkspaceView) {
  const [productivityData, setProductivityData] = useState<any>(null);
  const [isSyncingProductivity, setIsSyncingProductivity] = useState(false);
  const [syncingUsername, setSyncingUsername] = useState<string | null>(null);
  const [selectedProductivityClient, setSelectedProductivityClient] = useState<string>('all');
  const [productivitySort, setProductivitySort] = useState<ProductivitySortOption>('recent');
  const [productivityViewMode, setProductivityViewMode] = useState<'feed' | 'insights' | 'marcas'>('feed');

  const fetchProductivityData = useCallback(async () => {
    try {
      setIsSyncingProductivity(true);
      const res = await fetch('/api/admin/studio-productivity', { cache: 'no-store' });
      if (res.ok) setProductivityData(await res.json());
    } catch (err) {
      console.error('Falha ao carregar produtividade:', err);
    } finally {
      setIsSyncingProductivity(false);
    }
  }, []);

  const syncApifyLive = useCallback(
    async (username?: string) => {
      try {
        setIsSyncingProductivity(true);
        if (username) setSyncingUsername(username);
        emitQgToast(
          username
            ? `Sincronizando @${username} via Apify...`
            : 'Conectando à Apify para coletar métricas reais das marcas...',
        );
        const res = await fetch('/api/admin/studio-productivity', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(username ? { username } : {}),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          emitQgToast(data?.error || 'Não foi possível sincronizar via Apify.');
        } else {
          emitQgToast(data?.message || 'Sincronização via Apify concluída!');
          await fetchProductivityData();
        }
      } catch {
        emitQgToast('Erro ao comunicar com a Apify.');
      } finally {
        setIsSyncingProductivity(false);
        setSyncingUsername(null);
      }
    },
    [fetchProductivityData],
  );

  useEffect(() => {
    if (activeView === 'instagram' && !productivityData) {
      void fetchProductivityData();
    }
  }, [activeView, productivityData, fetchProductivityData]);

  const filteredProductivityPosts = useMemo(() => {
    if (!productivityData?.posts) return [];
    let list = [...productivityData.posts];
    if (selectedProductivityClient !== 'all') {
      list = list.filter((p: any) => p.clientUsername === selectedProductivityClient);
    }
    if (productivitySort === 'engagement') {
      list.sort((a: any, b: any) => b.likes + b.comments * 2 - (a.likes + a.comments * 2));
    } else if (productivitySort === 'likes') {
      list.sort((a: any, b: any) => b.likes - a.likes);
    } else {
      list.sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }
    return list;
  }, [productivityData, selectedProductivityClient, productivitySort]);

  return {
    productivityData,
    isSyncingProductivity,
    syncingUsername,
    selectedProductivityClient,
    setSelectedProductivityClient,
    productivitySort,
    setProductivitySort,
    productivityViewMode,
    setProductivityViewMode,
    filteredProductivityPosts,
    fetchProductivityData,
    syncApifyLive,
  };
}
