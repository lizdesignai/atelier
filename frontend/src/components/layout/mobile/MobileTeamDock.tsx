// src/components/layout/mobile/MobileTeamDock.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { BarChart3, Crosshair, Home, LayoutGrid, Plus } from 'lucide-react';
import { MobileAppsSheet } from './MobileAppsSheet';
import { QuickCaptureSheet, type QuickCaptureTab } from './QuickCaptureSheet';

interface MobileTeamDockProps {
  pathname: string;
  effectiveRole: string | null;
  unreadCount: number;
}

export function MobileTeamDock({
  pathname,
  effectiveRole,
  unreadCount,
}: MobileTeamDockProps) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [appsOpen, setAppsOpen] = useState(false);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [captureTab, setCaptureTab] = useState<QuickCaptureTab>('demand');
  const isManager = effectiveRole === 'admin' || effectiveRole === 'gestor';

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const onOpenCapture = (event: Event) => {
      const detail = (event as CustomEvent<{ tab?: QuickCaptureTab }>).detail;
      setCaptureTab(detail?.tab || 'demand');
      setAppsOpen(false);
      setCaptureOpen(true);
    };
    window.addEventListener('atelier:openQuickCapture', onOpenCapture);
    return () => window.removeEventListener('atelier:openQuickCapture', onOpenCapture);
  }, []);

  if (!mounted || typeof document === 'undefined') return null;

  const isHome = pathname === '/home' || pathname.startsWith('/home/');
  const isFocus =
    pathname === '/admin/jtbd' ||
    pathname.startsWith('/admin/jtbd/') ||
    pathname === '/tessera/focus';
  const isAnalytics =
    pathname === '/admin/analytics' || pathname.startsWith('/admin/analytics/');
  const isMenuActive = appsOpen || (!isHome && !isFocus && !isAnalytics);

  const items = [
    {
      id: 'home',
      label: 'Início',
      icon: Home,
      active: !appsOpen && isHome,
      onClick: () => router.push('/home'),
      badge: 0,
    },
    {
      id: 'focus',
      label: 'Focus',
      icon: Crosshair,
      active: !appsOpen && isFocus,
      onClick: () => router.push('/admin/jtbd'),
      badge: 0,
    },
    {
      id: 'analytics',
      label: 'Analytics',
      icon: BarChart3,
      active: !appsOpen && isAnalytics,
      onClick: () => router.push('/admin/analytics'),
      badge: 0,
    },
    {
      id: 'menu',
      label: 'Suite',
      icon: LayoutGrid,
      active: isMenuActive,
      onClick: () => setAppsOpen(true),
      badge: unreadCount,
    },
  ] as const;

  return createPortal(
    <>
      <div
        style={{ bottom: 'calc(0.625rem + env(safe-area-inset-bottom, 0px))' }}
        className="md:hidden fixed bottom-2.5 inset-x-0 z-[100] flex justify-center pointer-events-none px-3"
      >
        <motion.nav
          initial={{ y: 18, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 360, damping: 30 }}
          aria-label="Navegação mobile do Atelier"
          className="pointer-events-auto relative max-w-[calc(100vw-1.5rem)] flex items-center gap-1 p-1.5 rounded-full bg-[var(--panel-bg)] backdrop-blur-2xl border border-[var(--panel-border)] shadow-[inset_0_1px_0_var(--color-glass-specular),0_18px_44px_-12px_rgba(13,29,48,0.24)]"
        >
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                aria-label={item.label}
                className={`relative flex items-center justify-center rounded-full transition-colors cursor-pointer z-10 touch-press ${
                  item.active
                    ? 'px-3.5 py-2 text-[var(--tess-on-accent)]'
                    : 'p-2.5 text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-atelier-grafite)]'
                }`}
              >
                {item.active && (
                  <motion.span
                    layoutId="atelier-mobile-dock-pill"
                    className="absolute inset-0 rounded-full bg-[var(--tess-accent)] shadow-[0_6px_18px_-4px_rgba(13,29,48,0.4)] -z-10"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                )}
                <div className="relative flex items-center gap-1.5">
                  <Icon size={17} strokeWidth={item.active ? 2.15 : 1.85} />
                  {!item.active && item.badge > 0 && (
                    <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[var(--color-veronna-bordo)] ring-2 ring-[var(--color-atelier-creme)]" />
                  )}
                  <AnimatePresence initial={false}>
                    {item.active && (
                      <motion.span
                        initial={{ opacity: 0, width: 0 }}
                        animate={{ opacity: 1, width: 'auto' }}
                        exit={{ opacity: 0, width: 0 }}
                        transition={{ duration: 0.2, ease: 'easeOut' }}
                        className="font-roboto text-[12px] font-semibold tracking-wide whitespace-nowrap overflow-hidden flex items-center gap-1.5"
                      >
                        <span>{item.label}</span>
                        {item.badge > 0 && (
                          <span className="bg-[var(--tess-on-accent)]/20 text-[var(--tess-on-accent)] text-[9.5px] font-bold px-1.5 py-0.5 rounded-full leading-none tabular-nums">
                            {item.badge > 99 ? '99+' : item.badge}
                          </span>
                        )}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
              </button>
            );
          })}

          <span className="w-px h-5 bg-[var(--color-atelier-grafite)]/15 mx-0.5 shrink-0" />

          <button
            type="button"
            onClick={() => {
              setCaptureTab('demand');
              setCaptureOpen(true);
            }}
            aria-label="Captura rápida"
            title="Nova demanda, bloqueio ou despacho"
            className="w-9 h-9 rounded-full bg-[var(--color-veronna-bordo)] dark:bg-[var(--tess-accent)] text-[#FAF7F2] dark:text-[var(--tess-on-accent)] flex items-center justify-center shrink-0 touch-press cursor-pointer shadow-[0_6px_16px_-4px_rgba(100,6,6,0.42)]"
          >
            <Plus size={17} strokeWidth={2.2} />
          </button>
        </motion.nav>
      </div>

      <MobileAppsSheet
        open={appsOpen}
        effectiveRole={effectiveRole}
        unreadCount={unreadCount}
        onClose={() => setAppsOpen(false)}
      />

      <QuickCaptureSheet
        open={captureOpen}
        initialTab={captureTab}
        isManager={isManager}
        onClose={() => setCaptureOpen(false)}
      />
    </>,
    document.body,
  );
}
