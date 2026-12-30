// src/components/layout/HeaderProfilePopover.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BellRing,
  CheckCircle2,
  ChevronRight,
  Circle,
  Clock,
  Fingerprint,
  Info,
  LogOut,
  Music,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import UserAvatar from '../global/UserAvatar';
import { ThemeModeSwitcher } from './ThemeModeSwitcher';
import {
  isWebPushSupported,
  subscribeCurrentDevice,
} from '@/lib/notifications/webPushClient';
import {
  type AtelierNotificationItem,
  formatRoleLabel,
  formatWorkedHours,
} from './useHeaderTelemetry';

interface HeaderProfilePopoverProps {
  userProfile: any;
  effectiveRole?: string | null;
  isTeamMember: boolean;
  liveWorkedMinutes: number;
  activeDaysCount: number;
  activeSessionTitle?: string | null;
  notifications: AtelierNotificationItem[];
  unreadCount: number;
  onMarkAllRead: () => void;
  onNotificationClick: (notif: AtelierNotificationItem) => void;
  onOpenSettings: () => void;
  onOpenSecurity?: () => void;
  onOpenJam: () => void;
  onLogout: () => void;
}

function notifIcon(type: string) {
  switch (type) {
    case 'success':
      return <CheckCircle2 size={14} className="text-emerald-500" />;
    case 'warning':
      return <AlertTriangle size={14} className="text-amber-500" />;
    case 'action':
      return <ShieldCheck size={14} className="text-[var(--color-atelier-terracota)]" />;
    default:
      return <Info size={14} className="text-sky-500" />;
  }
}

export const HeaderProfilePopover: React.FC<HeaderProfilePopoverProps> = ({
  userProfile,
  effectiveRole,
  isTeamMember,
  liveWorkedMinutes,
  activeDaysCount,
  activeSessionTitle,
  notifications,
  unreadCount,
  onMarkAllRead,
  onNotificationClick,
  onOpenSettings,
  onOpenSecurity,
  onOpenJam,
  onLogout,
}) => {
  const [showNotifications, setShowNotifications] = useState(false);
  const [canPromptPush, setCanPromptPush] = useState(false);
  const [enablingPush, setEnablingPush] = useState(false);
  const displayName = userProfile?.nome || 'Membro Veronna';
  const roleSubtitle = formatRoleLabel(effectiveRole, userProfile?.cargo);

  useEffect(() => {
    setCanPromptPush(isWebPushSupported() && Notification.permission === 'default');
  }, []);

  const handleQuickEnablePush = async () => {
    setEnablingPush(true);
    try {
      await subscribeCurrentDevice();
      setCanPromptPush(false);
      window.dispatchEvent(
        new CustomEvent('showToast', { detail: 'Notificações push ativadas!' })
      );
    } catch (err) {
      window.dispatchEvent(
        new CustomEvent('showToast', {
          detail: err instanceof Error ? err.message : 'Não foi possível ativar push.',
        })
      );
    } finally {
      setEnablingPush(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -8, scale: 0.98 }}
      animate={{ opacity: 1, y: 8, scale: 1 }}
      exit={{ opacity: 0, y: -4, scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      className="absolute right-0 top-full mt-1 w-[min(320px,calc(100vw-1.5rem))] max-h-[calc(100dvh-5.5rem)] rounded-[1.75rem] bg-[var(--color-atelier-creme)]/95 backdrop-blur-2xl border border-[var(--panel-border)] shadow-[0_24px_60px_-14px_rgba(13,29,48,0.28)] overflow-y-auto overscroll-contain flex flex-col z-50 pointer-events-auto"
    >
      {/* Identidade: Avatar + Nome + Função + Telemetria em 1 linha */}
      <div className="px-4 py-3.5 border-b border-[var(--color-atelier-grafite)]/10 bg-[var(--color-atelier-grafite)]/[0.025]">
        <div className="flex items-center gap-3">
          <UserAvatar profile={userProfile} size="md" className="border border-white/60 shadow-xs" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-[var(--color-atelier-grafite)] truncate leading-tight">
              {displayName}
            </p>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--tess-accent-text)] truncate mt-0.5">
              {roleSubtitle}
            </p>
            {isTeamMember && (
              <p
                title="Conta apenas dias em que você entrou e executou ao menos uma atividade no Atelier"
                className="mt-1 inline-flex items-center gap-1.5 text-[10.5px] font-medium text-[var(--color-atelier-grafite)]/65 tabular-nums"
              >
                {activeSessionTitle ? (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                ) : (
                  <Clock className="w-3 h-3 text-[var(--color-atelier-grafite)]/45 shrink-0" />
                )}
                <span>{formatWorkedHours(liveWorkedMinutes)} hoje</span>
                <span className="opacity-40">·</span>
                <span>{activeDaysCount} dias ativos</span>
              </p>
            )}
          </div>
        </div>
      </div>

      {!showNotifications ? (
        <div className="p-2 space-y-0.5">
          <div className="px-1.5 pt-0.5 pb-1.5">
            <ThemeModeSwitcher variant="segmented" />
          </div>
          <div className="mb-1 border-t border-[var(--color-atelier-grafite)]/10" />
          <button
            type="button"
            onClick={() => setShowNotifications(true)}
            className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold text-[var(--color-atelier-grafite)] hover:bg-[var(--color-atelier-grafite)]/[0.05] hover:text-[var(--tess-accent-text)] transition flex items-center justify-between gap-2"
          >
            <span className="inline-flex items-center gap-2.5">
              <Bell size={15} className="text-[var(--color-veronna-navy)] dark:text-[#B9D1E3]" />
              <span>Notificações</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[9.5px] font-bold tabular-nums bg-[var(--color-veronna-bordo)] text-[#FAF7F2] leading-none">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
              <ChevronRight size={14} className="opacity-45" />
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenJam}
            className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold text-[var(--color-atelier-grafite)] hover:bg-[var(--color-atelier-grafite)]/[0.05] hover:text-[var(--tess-accent-text)] transition flex items-center gap-2.5"
          >
            <Music size={15} className="text-[var(--tess-accent-text)]" />
            <span>Trilha &amp; Humor</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold text-[var(--color-atelier-grafite)] hover:bg-[var(--color-atelier-grafite)]/[0.05] hover:text-[var(--tess-accent-text)] transition flex items-center gap-2.5"
          >
            <Settings size={15} className="opacity-70" />
            <span>Configurações</span>
          </button>

          {onOpenSecurity && (
            <button
              type="button"
              onClick={onOpenSecurity}
              className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold text-[var(--color-atelier-grafite)] hover:bg-[var(--color-atelier-grafite)]/[0.05] hover:text-[var(--tess-accent-text)] transition flex items-center gap-2.5"
            >
              <Fingerprint size={15} className="text-[var(--tess-accent-text)]" />
              <span>Face ID / Digital</span>
            </button>
          )}

          <div className="my-1 border-t border-[var(--color-atelier-grafite)]/10" />

          <button
            type="button"
            onClick={onLogout}
            className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold text-[var(--tess-bordo)] hover:bg-[var(--tess-bordo)]/12 transition flex items-center gap-2.5"
          >
            <LogOut size={15} />
            <span>Desconectar</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-col">
          <div className="px-3.5 py-2.5 border-b border-[var(--color-atelier-grafite)]/10 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowNotifications(false)}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--color-atelier-grafite)] hover:text-[var(--color-atelier-terracota)] transition cursor-pointer"
            >
              <ArrowLeft size={13} />
              <span>Voltar</span>
            </button>

            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-atelier-grafite)]/55">
              Notificações
            </span>

            {unreadCount > 0 ? (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-atelier-terracota)] hover:underline cursor-pointer"
              >
                Limpar
              </button>
            ) : (
              <span className="w-10" />
            )}
          </div>

          {canPromptPush && (
            <div className="px-3.5 py-2 border-b border-[var(--color-atelier-grafite)]/10 bg-[var(--color-veronna-navy)]/[0.06] flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--color-atelier-grafite)]/80">
                <BellRing size={12} className="text-[var(--color-veronna-navy)] shrink-0" />
                <span>Ativar alertas push?</span>
              </span>
              <button
                type="button"
                disabled={enablingPush}
                onClick={handleQuickEnablePush}
                className="px-2.5 py-1 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-[10px] font-bold uppercase tracking-wider hover:bg-[var(--color-veronna-royal)] transition cursor-pointer disabled:opacity-50"
              >
                {enablingPush ? 'Ativando...' : 'Ativar'}
              </button>
            </div>
          )}

          <div className="max-h-[300px] overflow-y-auto custom-scrollbar divide-y divide-[var(--color-atelier-grafite)]/[0.07]">
            {notifications.length === 0 ? (
              <div className="py-10 px-4 text-center opacity-50 flex flex-col items-center">
                <Bell size={22} className="mb-2 text-[var(--color-atelier-grafite)]" />
                <p className="text-[11px] font-semibold uppercase tracking-widest text-[var(--color-atelier-grafite)]">
                  Tudo em dia
                </p>
              </div>
            ) : (
              notifications.map(notif => (
                <button
                  key={notif.id}
                  type="button"
                  onClick={() => onNotificationClick(notif)}
                  className={`w-full text-left px-4 py-3 flex gap-2.5 transition hover:bg-[var(--color-atelier-grafite)]/[0.04] ${
                    !notif.is_read ? 'bg-[var(--color-atelier-terracota)]/[0.06]' : ''
                  }`}
                >
                  <span className="mt-1 shrink-0">
                    {!notif.is_read ? (
                      <Circle size={8} className="text-[var(--color-veronna-bordo)] fill-[var(--color-veronna-bordo)]" />
                    ) : (
                      notifIcon(notif.type)
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-xs leading-snug ${
                        !notif.is_read
                          ? 'font-semibold text-[var(--color-atelier-grafite)]'
                          : 'font-medium text-[var(--color-atelier-grafite)]/70'
                      }`}
                    >
                      {notif.title}
                    </p>
                    <p className="text-[11px] text-[var(--color-atelier-grafite)]/55 line-clamp-2 mt-0.5">
                      {notif.message}
                    </p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
};
