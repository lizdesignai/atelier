// src/components/layout/AppHeader.tsx
'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { LayoutDashboard } from 'lucide-react';
import { useProfile } from '../../hooks/useProfile';
import UserAvatar from '../global/UserAvatar';
import DailyJamDropdown from './DailyJamDropdown';
import { HeaderAppsPopover } from './HeaderAppsPopover';
import { HeaderProfilePopover } from './HeaderProfilePopover';
import { useHeaderTelemetry } from './useHeaderTelemetry';

interface AppHeaderProps {
  handleLogout: () => void;
  userRole?: string | null;
}

export default function AppHeader({ handleLogout, userRole }: AppHeaderProps) {
  const router = useRouter();
  const { data: profile } = useProfile();
  const effectiveRole = profile?.role || userRole;
  const isTeamMember = ['admin', 'gestor', 'colaborador'].includes(effectiveRole || '');

  const telemetry = useHeaderTelemetry(profile?.id, isTeamMember);
  const [appsOpen, setAppsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [jamOpen, setJamOpen] = useState(false);

  const desktopRef = useRef<HTMLDivElement>(null);
  const mobileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      const insideDesktop = desktopRef.current?.contains(target);
      const insideMobile = mobileRef.current?.contains(target);
      if (!insideDesktop && !insideMobile) {
        setAppsOpen(false);
        setProfileOpen(false);
        setJamOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const popoverNode = (onClose: () => void) => (
    <HeaderProfilePopover
      userProfile={profile}
      effectiveRole={effectiveRole}
      isTeamMember={isTeamMember}
      liveWorkedMinutes={telemetry.liveWorkedMinutes}
      activeDaysCount={telemetry.activeDaysCount}
      activeSessionTitle={telemetry.activeSession?.item_title}
      notifications={telemetry.notifications}
      unreadCount={telemetry.unreadCount}
      onMarkAllRead={telemetry.markAllAsRead}
      onNotificationClick={n => {
        if (!n.is_read) telemetry.markAsRead(n.id);
        if (n.link) {
          onClose();
          router.push(n.link);
        }
      }}
      onOpenSettings={() => {
        onClose();
        router.push('/configuracoes');
      }}
      onOpenSecurity={() => {
        onClose();
        router.push('/configuracoes?tab=seguranca');
      }}
      onOpenJam={() => {
        onClose();
        setJamOpen(true);
      }}
      onLogout={() => {
        onClose();
        handleLogout();
      }}
    />
  );

  return (
    <>
      {/* HEADER MOBILE COMPACTO */}
      <div
        ref={mobileRef}
        style={{ top: 'calc(0.75rem + env(safe-area-inset-top, 0px))' }}
        className="md:hidden fixed top-3 right-3.5 z-[99999] pointer-events-auto"
      >
        <button
          type="button"
          onClick={() => {
            setProfileOpen(o => !o);
            setJamOpen(false);
          }}
          className="relative flex items-center justify-center rounded-full cursor-pointer active:scale-95 transition"
          title="Meu Perfil & Notificações"
        >
          <div className="relative">
            <UserAvatar profile={profile} size="sm" className="!w-9 !h-9 shadow-sm" />
            {telemetry.unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[var(--color-veronna-bordo)] ring-2 ring-[var(--color-atelier-creme)]" />
            )}
          </div>
        </button>

        <AnimatePresence>{profileOpen && popoverNode(() => setProfileOpen(false))}</AnimatePresence>
      </div>

      {/* HEADER PILL DESKTOP ULTRA-COMPACTO */}
      <header className="hidden md:flex absolute top-0 left-0 w-full h-14 items-start justify-end px-6 z-40 pointer-events-none">
        <div ref={desktopRef} className="relative mt-3.5">
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="pointer-events-auto flex items-center gap-1.5 rounded-full bg-[var(--panel-bg)] backdrop-blur-2xl border border-[var(--panel-border)] shadow-[inset_0_1px_0_var(--color-glass-specular),0_12px_28px_-10px_rgba(13,29,48,0.16)] p-1"
          >
            {isTeamMember && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setAppsOpen(o => !o);
                    setProfileOpen(false);
                    setJamOpen(false);
                  }}
                  title="Aplicativos Studio Suite"
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition cursor-pointer ${
                    appsOpen
                      ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)]'
                      : 'text-[var(--color-atelier-grafite)]/70 hover:bg-[var(--color-atelier-grafite)]/[0.06] hover:text-[var(--tess-accent-text)]'
                  }`}
                >
                  <LayoutDashboard size={15} />
                </button>
                <span className="w-px h-4 bg-[var(--color-atelier-grafite)]/12" />
              </>
            )}

            <button
              type="button"
              onClick={() => {
                setProfileOpen(o => !o);
                setAppsOpen(false);
                setJamOpen(false);
              }}
              title="Perfil, Horas & Notificações"
              className="relative flex items-center justify-center p-0.5 rounded-full hover:scale-105 transition cursor-pointer"
            >
              <UserAvatar profile={profile} size="sm" className="!w-8 !h-8 border border-[var(--panel-border)] shadow-2xs" />
              {telemetry.unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[var(--color-veronna-bordo)] ring-2 ring-[var(--color-atelier-creme)]" />
              )}
            </button>
          </motion.div>

          <AnimatePresence>
            {appsOpen && (
              <HeaderAppsPopover
                effectiveRole={effectiveRole}
                onNavigate={href => {
                  setAppsOpen(false);
                  router.push(href);
                }}
              />
            )}
          </AnimatePresence>

          <AnimatePresence>{profileOpen && popoverNode(() => setProfileOpen(false))}</AnimatePresence>

          <AnimatePresence>
            {jamOpen && <DailyJamDropdown userProfile={profile} onClose={() => setJamOpen(false)} />}
          </AnimatePresence>
        </div>
      </header>
    </>
  );
}
