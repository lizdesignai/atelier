// src/components/layout/useHeaderTelemetry.ts
'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useOpsRealtimeSync } from '@/lib/ops/opsBroadcast';
import { supabase } from '@/lib/supabase';

export interface AtelierNotificationItem {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: string;
  link?: string | null;
  is_read: boolean;
  created_at: string;
}

export interface ActivityTelemetry {
  workedTodayMinutes: number;
  activeDaysCount: number;
  activeSession: {
    id: string;
    work_item_id: string | null;
    item_title: string;
    elapsed_seconds: number;
  } | null;
}

export function formatRoleLabel(role?: string | null, cargo?: string | null): string {
  if (cargo && cargo.trim()) return cargo.trim();
  switch ((role || '').toLowerCase()) {
    case 'admin':
      return 'Direção Criativa';
    case 'gestor':
      return 'Gestão de Projetos';
    case 'colaborador':
      return 'Especialista Atelier';
    case 'contador':
      return 'Contabilidade & Controladoria';
    case 'client':
      return 'Cliente Atelier';
    default:
      return 'Equipe Veronna';
  }
}

export function formatWorkedHours(minutes: number): string {
  const m = Math.max(0, Math.round(minutes || 0));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem}m`;
  if (rem === 0) return `${h}h`;
  return `${h}h ${String(rem).padStart(2, '0')}m`;
}

export function useHeaderTelemetry(userId?: string | null, isTeamMember = false) {
  const [notifications, setNotifications] = useState<AtelierNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activity, setActivity] = useState<ActivityTelemetry>({
    workedTodayMinutes: 0,
    activeDaysCount: 0,
    activeSession: null,
  });
  const [liveTickOffsetMin, setLiveTickOffsetMin] = useState(0);

  const fetchActivity = useCallback(async () => {
    if (!userId || !isTeamMember) return;
    try {
      const res = await fetch('/api/auth/activity', { credentials: 'include' });
      if (!res.ok) return;
      const data = await res.json();
      setActivity({
        workedTodayMinutes: Number(data.worked_today_minutes || 0),
        activeDaysCount: Number(data.active_days_count || 0),
        activeSession: data.active_session || null,
      });
      setLiveTickOffsetMin(0);
    } catch (err) {
      console.warn('[HeaderTelemetry] Falha ao buscar atividade:', err);
    }
  }, [userId, isTeamMember]);

  useEffect(() => {
    fetchActivity();
  }, [fetchActivity]);

  useOpsRealtimeSync(fetchActivity, { intervalMs: 45_000, enabled: Boolean(userId && isTeamMember) });

  useEffect(() => {
    if (!activity.activeSession) return;
    const t = window.setInterval(() => {
      setLiveTickOffsetMin(prev => prev + 1 / 60);
    }, 1000);
    return () => window.clearInterval(t);
  }, [activity.activeSession]);

  const fetchNotifications = useCallback(async (uid: string) => {
    const { data } = await (supabase.from('notifications') as any)
      .select('*')
      .eq('user_id', uid)
      .order('created_at', { ascending: false })
      .limit(25);
    if (Array.isArray(data)) {
      setNotifications(data);
      setUnreadCount(data.filter((n: any) => !n.is_read).length);
    }
  }, []);

  useEffect(() => {
    if (!userId) return;
    fetchNotifications(userId);
    const channel = supabase
      .channel(`atelier-notifications-${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        payload => {
          const item = payload.new as AtelierNotificationItem;
          setNotifications(prev => [item, ...prev]);
          setUnreadCount(prev => prev + 1);
          window.dispatchEvent(new CustomEvent('showToast', { detail: 'Nova notificação recebida!' }));
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, fetchNotifications]);

  const markAsRead = useCallback(async (notificationId: string) => {
    setNotifications(prev => prev.map(n => (n.id === notificationId ? { ...n, is_read: true } : n)));
    setUnreadCount(prev => Math.max(0, prev - 1));
    await (supabase.from('notifications') as any).update({ is_read: true }).eq('id', notificationId);
  }, []);

  const markAllAsRead = useCallback(async () => {
    if (!userId) return;
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    setUnreadCount(0);
    await (supabase.from('notifications') as any)
      .update({ is_read: true })
      .eq('user_id', userId)
      .eq('is_read', false);
  }, [userId]);

  const liveWorkedMinutes = useMemo(
    () => Math.round(activity.workedTodayMinutes + liveTickOffsetMin),
    [activity.workedTodayMinutes, liveTickOffsetMin],
  );

  return {
    notifications,
    unreadCount,
    liveWorkedMinutes,
    activeDaysCount: activity.activeDaysCount,
    activeSession: activity.activeSession,
    markAsRead,
    markAllAsRead,
  };
}
