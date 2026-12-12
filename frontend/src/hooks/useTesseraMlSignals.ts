'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { indexMlSignalsByItem, type ItemMlBadge } from '@/lib/tessera/mlInsightBridge';
import type { OperationalForecastPayload } from '@/lib/tessera/operationalForecast';

interface ForecastCacheEntry {
  expiresAt: number;
  payload: OperationalForecastPayload;
}

let clientForecastCache: ForecastCacheEntry | null = null;
let inFlightForecastPromise: Promise<OperationalForecastPayload | null> | null = null;

export function invalidateClientMlSignals() {
  clientForecastCache = null;
}

async function fetchForecastShared(force: boolean): Promise<OperationalForecastPayload | null> {
  if (!force && clientForecastCache && Date.now() < clientForecastCache.expiresAt) {
    return clientForecastCache.payload;
  }
  if (!force && inFlightForecastPromise) {
    return inFlightForecastPromise;
  }
  const req = fetch('/api/tessera/operations/forecast', { credentials: 'include' })
    .then(async res => {
      if (!res.ok) return null;
      const json = (await res.json()) as OperationalForecastPayload;
      clientForecastCache = { expiresAt: Date.now() + 60_000, payload: json };
      return json;
    })
    .catch(() => null)
    .finally(() => {
      inFlightForecastPromise = null;
    });

  inFlightForecastPromise = req;
  return req;
}

export function useTesseraMlSignals() {
  const [forecast, setForecast] = useState<OperationalForecastPayload | null>(() =>
    clientForecastCache && Date.now() < clientForecastCache.expiresAt
      ? clientForecastCache.payload
      : null,
  );
  const [isLoading, setIsLoading] = useState(false);

  const load = useCallback(async (force = false) => {
    setIsLoading(true);
    try {
      const json = await fetchForecastShared(force);
      if (json) setForecast(json);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const refresh = useCallback(() => load(true), [load]);

  useEffect(() => {
    void load(false);
  }, [load]);

  const byItemId = useMemo<Map<string, ItemMlBadge>>(
    () => indexMlSignalsByItem(forecast),
    [forecast],
  );

  return {
    forecast,
    byItemId,
    isLoading,
    refresh,
  };
}
