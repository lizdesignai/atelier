// src/lib/ops/opsBroadcast.ts
'use client';

import { useEffect, useRef } from 'react';

export type OpsSyncSource = 'analytics' | 'focus' | 'tessera';
export type OpsSyncReason = 'poll' | 'visibility' | 'broadcast';

const CHANNEL_NAME = 'atelier-ops-sync';

export function broadcastOpsSync(source: OpsSyncSource, reason: string): void {
  if (typeof window === 'undefined') return;
  try {
    if ('BroadcastChannel' in window) {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      ch.postMessage({ source, reason, ts: Date.now() });
      ch.close();
    }
  } catch (err) {
    console.warn('[opsBroadcast] BroadcastChannel indisponível:', err);
  }
  window.dispatchEvent(new CustomEvent('tessera:itemCreated', { detail: { source, reason } }));
}

export function useOpsRealtimeSync(
  onTick: (reason: OpsSyncReason) => void,
  options: { intervalMs?: number; enabled?: boolean } = {},
): void {
  const { intervalMs = 30_000, enabled = true } = options;
  const callbackRef = useRef(onTick);
  const lastSyncRef = useRef<number>(0);

  useEffect(() => {
    callbackRef.current = onTick;
  }, [onTick]);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    const trigger = (reason: OpsSyncReason, minGapMs = 0) => {
      const now = Date.now();
      if (minGapMs > 0 && now - lastSyncRef.current < minGapMs) return;
      lastSyncRef.current = now;
      callbackRef.current(reason);
    };

    const timer = window.setInterval(() => {
      if (!document.hidden) {
        trigger('poll', 5_000);
      }
    }, intervalMs);

    const onVisibility = () => {
      if (!document.hidden) {
        trigger('visibility', 5_000);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    let channel: BroadcastChannel | null = null;
    try {
      if ('BroadcastChannel' in window) {
        channel = new BroadcastChannel(CHANNEL_NAME);
        channel.onmessage = () => trigger('broadcast');
      }
    } catch (err) {
      console.warn('[useOpsRealtimeSync] BroadcastChannel falhou:', err);
    }

    const onLocalEvent = () => trigger('broadcast');
    window.addEventListener('tessera:itemCreated', onLocalEvent);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('tessera:itemCreated', onLocalEvent);
      if (channel) channel.close();
    };
  }, [enabled, intervalMs]);
}
