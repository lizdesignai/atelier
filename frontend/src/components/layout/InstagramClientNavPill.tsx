// src/components/layout/InstagramClientNavPill.tsx
'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Briefcase,
  CalendarDays,
  Compass,
  Crosshair,
  FileText,
  Globe2,
  Home,
  Landmark,
  ListChecks,
  MessageCircle,
} from 'lucide-react';
import { useProfile } from '../../hooks/useProfile';
import { useProjects } from '../../hooks/useProjects';
import { useSession } from '../../hooks/useSession';
import { isBookingActive } from '@/lib/featureFlags';
import { getProductTypeFromProject, hasActiveStudioProduct } from '@/lib/productHelper';
import { MobileTeamDock } from './mobile/MobileTeamDock';

interface DockNavItem {
  id: string;
  href: string;
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
  active: boolean;
  badge?: number;
}

export default function InstagramClientNavPill() {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();
  const { data: profile } = useProfile();
  const { data: projects } = useProjects();

  const [mounted, setMounted] = useState(false);
  const [globalUnreadCount, setGlobalUnreadCount] = useState(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  const userRole = profile?.role || session?.user?.role || null;
  const isTeamMember = userRole ? ['admin', 'gestor', 'colaborador'].includes(userRole) : false;
  const isManagerOrAdmin = userRole ? ['admin', 'gestor'].includes(userRole) : false;
  const isContador = userRole === 'contador';
  const isClient = userRole === 'client';
  const sessionUserId = session?.user?.id || profile?.id;

  useEffect(() => {
    if (!sessionUserId || !isTeamMember) return;
    let cancelled = false;
    const fetchUnread = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      try {
        const res = await fetch('/api/sintonia?action=unread_total', { credentials: 'include' });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && typeof data.total === 'number') setGlobalUnreadCount(data.total);
      } catch {}
    };
    void fetchUnread();
    const bc = typeof window !== 'undefined' && 'BroadcastChannel' in window
      ? new BroadcastChannel('atelier-sintonia-sync')
      : null;
    if (bc) bc.onmessage = () => { void fetchUnread(); };
    const interval = setInterval(() => { void fetchUnread(); }, 30_000);
    return () => {
      cancelled = true;
      clearInterval(interval);
      bc?.close();
    };
  }, [sessionUserId, isTeamMember]);

  const navItems: DockNavItem[] = useMemo(() => {
    if (isContador) {
      return [
        {
          id: 'bp',
          href: '/admin/financeiro',
          label: 'Bills & Payments',
          icon: Landmark,
          active: pathname === '/admin/financeiro' || pathname.startsWith('/admin/financeiro/'),
        },
        {
          id: 'veneto',
          href: '/comunidade',
          label: 'Vêneto',
          icon: Globe2,
          active: pathname === '/comunidade' || pathname.startsWith('/comunidade/'),
        },
      ];
    }

    if (isTeamMember) {
      return [
        {
          id: 'home',
          href: '/home',
          label: 'Início',
          icon: Home,
          active: pathname === '/home' || pathname.startsWith('/home/'),
        },
        {
          id: 'focus',
          href: '/admin/jtbd',
          label: 'Focus',
          icon: Crosshair,
          active: pathname === '/admin/jtbd' || pathname.startsWith('/admin/jtbd/'),
        },
        {
          id: 'sintonia',
          href: '/admin/fio',
          label: 'Sintonia',
          icon: MessageCircle,
          active: pathname === '/admin/fio' || pathname.startsWith('/admin/fio/'),
          badge: globalUnreadCount,
        },
        {
          id: 'veneto',
          href: '/comunidade',
          label: 'Vêneto',
          icon: Globe2,
          active: pathname === '/comunidade' || pathname.startsWith('/comunidade/'),
        },
        ...(isManagerOrAdmin
          ? [
              {
                id: 'analytics',
                href: '/admin/analytics',
                label: 'Analytics',
                icon: Briefcase,
                active: pathname === '/admin/analytics',
              },
            ]
          : []),
      ];
    }

    if (!isClient) return [];

    const hasActiveProduct =
      session?.hasActiveProduct ??
      session?.user?.hasActiveProduct ??
      hasActiveStudioProduct(projects);

    const project =
      projects?.find((p: any) => p.client_id === session?.user?.id && p.status === 'active') ||
      projects?.find((p: any) => p.client_id === session?.user?.id) ||
      projects?.[0];
    const productType = getProductTypeFromProject(project);
    const rawName = profile?.nome || (profile as any)?.name || project?.client_name || 'Projeto';
    const clientFirstName = rawName.trim().split(' ')[0] || 'Projeto';
    const isIdv = productType === 'idv';
    const homePath = isIdv ? '/' : '/cockpit';
    const bookingEnabled = isBookingActive();

    return [
      ...(hasActiveProduct
        ? [
            {
              id: 'home',
              href: homePath,
              label: clientFirstName,
              icon: Home,
              active: isIdv ? pathname === '/' : pathname === '/cockpit',
            },
          ]
        : []),
      ...(bookingEnabled
        ? [
            {
              id: 'agenda',
              href: '/agenda',
              label: 'Agenda',
              icon: CalendarDays,
              active: pathname === '/agenda' || pathname.startsWith('/agenda/'),
            },
          ]
        : []),
      {
        id: 'veneto',
        href: '/comunidade',
        label: 'Vêneto',
        icon: Globe2,
        active: pathname.startsWith('/comunidade'),
      },
      {
        id: 'mapa',
        href: '/mapa',
        label: 'O Mapa',
        icon: Compass,
        active: pathname === '/mapa' || pathname.startsWith('/mapa/'),
      },
    ];
  }, [isContador, isTeamMember, isManagerOrAdmin, isClient, pathname, globalUnreadCount, projects, session, profile]);

  const isAuthPage =
    pathname === '/login' ||
    pathname.startsWith('/sign-in') ||
    pathname.startsWith('/sign-up') ||
    pathname.startsWith('/auth/callback');

  if (isAuthPage || !mounted || typeof document === 'undefined' || !userRole || navItems.length === 0) {
    return null;
  }

  const openClientIdvSheet = (tab: 'cronograma' | 'documentos') => {
    window.dispatchEvent(new CustomEvent('openClientIdvSheet', { detail: tab }));
  };

  return (
    <>
      {isTeamMember && (
        <MobileTeamDock
          pathname={pathname}
          effectiveRole={userRole}
          unreadCount={globalUnreadCount}
        />
      )}
      {createPortal(
        <div
          style={!isTeamMember ? { bottom: 'calc(0.625rem + env(safe-area-inset-bottom, 0px))' } : undefined}
          className={`${isTeamMember ? 'hidden md:flex' : 'flex'} fixed bottom-2.5 inset-x-0 z-[100] justify-center pointer-events-none px-3`}
        >
          <motion.nav
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 360, damping: 30 }}
        className="pointer-events-auto relative flex items-center gap-1 p-1.5 rounded-full bg-[var(--panel-bg)] backdrop-blur-2xl border border-[var(--panel-border)] shadow-[inset_0_1px_0_var(--color-glass-specular),0_18px_44px_-12px_rgba(13,29,48,0.24)]"
      >
        {navItems.map(item => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => router.push(item.href)}
              title={`Ir para ${item.label}`}
              className={`relative flex items-center justify-center rounded-full transition-colors cursor-pointer z-10 ${
                item.active
                  ? 'px-3.5 py-2 text-[var(--tess-on-accent)]'
                  : 'p-2.5 text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-atelier-grafite)] hover:bg-[var(--color-atelier-grafite)]/[0.06]'
              }`}
            >
              {item.active && (
                <motion.span
                  layoutId="atelier-dock-active-pill"
                  className="absolute inset-0 rounded-full bg-[var(--tess-accent)] shadow-[0_6px_18px_-4px_rgba(13,29,48,0.4)] -z-10"
                  transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                />
              )}
              <div className="relative flex items-center gap-2">
                <Icon
                  size={17}
                  strokeWidth={item.active ? 2.15 : 1.85}
                  className={item.active ? 'text-[var(--tess-on-accent)]' : ''}
                />
                {!item.active && item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[var(--color-veronna-bordo)] ring-2 ring-[var(--color-atelier-creme)] animate-pulse" />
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
                      {item.badge !== undefined && item.badge > 0 && (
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

        {pathname === '/' && (
          <>
            <span className="w-px h-5 bg-[var(--color-atelier-grafite)]/15 mx-0.5" />
            <button
              type="button"
              onClick={() => openClientIdvSheet('cronograma')}
              className="p-2.5 rounded-full text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-veronna-navy)] hover:bg-[var(--color-atelier-grafite)]/[0.06] transition cursor-pointer"
              title="Abrir Cronograma"
            >
              <ListChecks size={16} strokeWidth={1.9} />
            </button>
            <button
              type="button"
              onClick={() => openClientIdvSheet('documentos')}
              className="p-2.5 rounded-full text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-veronna-navy)] hover:bg-[var(--color-atelier-grafite)]/[0.06] transition cursor-pointer"
              title="Abrir Documentos"
            >
              <FileText size={16} strokeWidth={1.9} />
            </button>
          </>
        )}
      </motion.nav>
        </div>,
        document.body,
      )}
    </>
  );
}
