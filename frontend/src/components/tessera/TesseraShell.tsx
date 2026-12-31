// src/components/tessera/TesseraShell.tsx
'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  LayoutDashboard,
  CheckSquare,
  FolderKanban,
  Inbox,
  Users,
  Search,
  Plus,
  Activity,
} from 'lucide-react';
import { AtelierEditorialLoader } from '@/components/shared/AtelierEditorialLoader';
import { CommandPaletteModal } from './CommandPaletteModal';
import { NewWorkItemModal } from './NewWorkItemModal';
import VeronnaSymbol from '../brand/VeronnaSymbol';
import { TesseraChromeProvider, useTesseraChrome } from './TesseraChromeContext';

interface TesseraShellProps {
  children: React.ReactNode;
}

const ALLOWED_ROLES = ['admin', 'gestor', 'colaborador'];
const MANAGER_ROLES = new Set(['admin', 'gestor']);

// "Meu Dia" ocultado da barra da gestão para focar o cockpit gerencial.
const MANAGER_NAV_ITEMS = [
  { label: 'Central de Operações', shortLabel: 'Central', path: '/tessera', icon: LayoutDashboard },
  { label: 'Projetos e Clientes', shortLabel: 'Projetos', path: '/tessera/projects', icon: FolderKanban },
  { label: 'Equipe', shortLabel: 'Equipe', path: '/tessera/workload', icon: Users },
  { label: 'Revisões', shortLabel: 'Revisões', path: '/tessera/reviews', icon: Inbox },
  { label: 'Desempenho e Finanças', shortLabel: 'Finanças', path: '/tessera/productivity', icon: Activity },
];

const COLLABORATOR_NAV_ITEMS = [
  { label: 'Meu Dia', shortLabel: 'Meu Dia', path: '/tessera/focus', icon: CheckSquare },
  { label: 'Minhas Entregas', shortLabel: 'Entregas', path: '/tessera/projects', icon: FolderKanban },
];

const COLLABORATOR_ALLOWED_PREFIXES = ['/tessera/focus', '/tessera/projects'];

const LOCKED_SUBPAGES = [
  '/tessera',
  '/tessera/projects',
  '/tessera/workload',
  '/tessera/reviews',
  '/tessera/productivity',
  '/tessera/focus',
];

function TesseraShellInner({ children }: TesseraShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const chrome = useTesseraChrome();

  const [access, setAccess] = useState<'checking' | 'granted'>('checking');
  const [viewerRole, setViewerRole] = useState<string>('gestor');
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isNewTaskModalOpen, setIsNewTaskModalOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/me', { credentials: 'include' })
      .then(res => res.json())
      .then(data => {
        if (cancelled) return;
        const role = data?.user?.role;
        if (data?.authenticated && ALLOWED_ROLES.includes(role)) {
          setViewerRole(role);
          if (!MANAGER_ROLES.has(role)) {
            const allowedPath = COLLABORATOR_ALLOWED_PREFIXES.some(
              p => pathname === p || pathname.startsWith(p + '/'),
            );
            if (!allowedPath) {
              router.replace('/tessera/focus');
              return;
            }
          }
          setAccess('granted');
        } else if (data?.authenticated) {
          router.replace('/');
        } else {
          router.replace('/login');
        }
      })
      .catch(() => {
        if (!cancelled) router.replace('/login');
      });
    return () => {
      cancelled = true;
    };
  }, [router, pathname]);

  const isManager = MANAGER_ROLES.has(viewerRole);
  const navItems = isManager ? MANAGER_NAV_ITEMS : COLLABORATOR_NAV_ITEMS;
  const isActive = (path: string) =>
    path === '/tessera' ? pathname === '/tessera' : pathname.startsWith(path);
  const isViewportLocked = LOCKED_SUBPAGES.some(p =>
    p === '/tessera' ? pathname === '/tessera' : pathname.startsWith(p),
  );

  if (access === 'checking') {
    return <AtelierEditorialLoader fullHeight />;
  }

  return (
    <div className="tess-scope relative z-10 flex flex-col h-full w-full min-h-0 max-w-[1500px] mx-auto font-roboto text-[var(--color-atelier-grafite)] px-3 pt-2 md:px-8 md:pt-6">
      {/* Cabeçalho compacto mobile (trilho horizontal com rótulos) + header original desktop */}
      <header className="shrink-0 flex flex-col gap-2.5 pb-3 md:pb-4 border-b border-[var(--color-atelier-grafite)]/10">
        <div className="flex items-center justify-between gap-2.5 pr-12 md:pr-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="relative w-8 h-8 md:w-9 md:h-9 shrink-0 rounded-full tess-surface flex items-center justify-center shadow-[0_6px_18px_-6px_rgba(20,44,72,0.22)] ring-1 ring-[var(--color-atelier-grafite)]/10">
              <VeronnaSymbol
                size={18}
                fillColor="var(--color-atelier-terracota)"
                className="relative z-10"
              />
            </div>
            <div className="min-w-0 flex items-baseline gap-2.5">
              <h1 className="font-elegant text-2xl md:text-[26px] leading-none text-[var(--color-atelier-grafite)]">
                Tessera
              </h1>
              <span className="hidden md:inline tess-eyebrow truncate">Studio Veronna · Operação</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 md:gap-2 shrink-0">
            <nav
              aria-label="Navegação Tessera"
              className="hidden md:inline-flex items-center gap-1 p-1 rounded-full tess-surface border border-[var(--color-atelier-grafite)]/12 shadow-xs shrink-0"
            >
              {navItems.map(item => {
                const Icon = item.icon;
                const active = isActive(item.path);
                return (
                  <Link
                    key={item.path}
                    href={item.path}
                    title={item.label}
                    aria-label={item.label}
                    className={`relative flex items-center rounded-full text-xs whitespace-nowrap transition-all duration-300 outline-none ${
                      active
                        ? 'gap-1.5 px-3.5 py-1.5 text-[var(--tess-accent-text)] font-bold'
                        : 'px-2.5 py-1.5 text-[var(--color-atelier-grafite)]/55 font-medium hover:text-[var(--color-atelier-grafite)]'
                    }`}
                  >
                    {active && (
                      <motion.div
                        layoutId="tessera-nav-pill"
                        className="absolute inset-0 rounded-full bg-[var(--color-atelier-creme)] shadow-xs border border-[var(--color-atelier-grafite)]/10 -z-10"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      />
                    )}
                    <Icon className="w-4 h-4 shrink-0" strokeWidth={1.7} />
                    {active && <span>{item.label}</span>}
                  </Link>
                );
              })}
            </nav>

            <button
              type="button"
              onClick={() => setIsCommandPaletteOpen(true)}
              title="Busca universal (Ctrl K)"
              aria-label="Busca universal"
              className="inline-flex items-center justify-center gap-2 w-8 h-8 md:w-auto md:h-auto md:px-3 md:py-2 rounded-full tess-surface border border-[var(--color-atelier-grafite)]/12 text-xs text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-atelier-grafite)] transition-all cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <kbd className="hidden md:inline text-[10px] font-roboto tabular-nums opacity-70">
                Ctrl K
              </kbd>
            </button>

            {!chrome?.hideGlobalNewButton && (
              <button
                type="button"
                onClick={() => setIsNewTaskModalOpen(true)}
                aria-label="Nova Demanda"
                className="flex items-center justify-center gap-1.5 w-8 h-8 md:w-auto md:h-auto md:px-4 md:py-2 rounded-full bg-[var(--tess-accent)] hover:bg-[var(--tess-accent-hover)] text-[var(--tess-on-accent)] font-semibold text-xs transition-all shadow-xs active:scale-95 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.2]" />
                <span className="hidden sm:inline">Nova Demanda</span>
              </button>
            )}
          </div>
        </div>

        {/* Trilho horizontal mobile com rótulos claros — zero ícones mudos cortados */}
        <nav
          aria-label="Navegação mobile Tessera"
          className="md:hidden flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 -mx-0.5 px-0.5"
        >
          {navItems.map(item => {
            const Icon = item.icon;
            const active = isActive(item.path);
            return (
              <Link
                key={item.path}
                href={item.path}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11.5px] whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] font-semibold shadow-xs'
                    : 'bg-[var(--panel-bg)] border border-[var(--panel-border)] text-[var(--color-atelier-grafite)]/70 font-medium'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />
                <span>{item.shortLabel}</span>
              </Link>
            );
          })}
        </nav>
      </header>

      {/* Linha 2: Sub-barra contextual da página ativa (via React Portal) */}
      <div
        ref={chrome?.setSlotEl}
        className="shrink-0 py-2 md:py-2.5 border-b border-[var(--color-atelier-grafite)]/10 flex flex-nowrap md:flex-wrap items-center justify-between gap-2 overflow-x-auto no-scrollbar empty:hidden"
      />

      {/* Área de conteúdo */}
      <main
        className={
          isViewportLocked
            ? 'flex-1 min-h-0 overflow-y-auto custom-scrollbar lg:overflow-hidden flex flex-col pt-2.5 pb-24 lg:pb-0'
            : 'flex-1 min-h-0 overflow-y-auto custom-scrollbar pt-2.5 pb-24 lg:pb-16'
        }
      >
        {children}
      </main>

      <CommandPaletteModal
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onOpenNewTaskModal={() => setIsNewTaskModalOpen(true)}
      />

      <NewWorkItemModal
        isOpen={isNewTaskModalOpen}
        onClose={() => setIsNewTaskModalOpen(false)}
        onCreated={() => {
          window.dispatchEvent(new CustomEvent('tessera:itemCreated'));
        }}
      />
    </div>
  );
}

export const TesseraShell: React.FC<TesseraShellProps> = ({ children }) => (
  <TesseraChromeProvider>
    <TesseraShellInner>{children}</TesseraShellInner>
  </TesseraChromeProvider>
);
