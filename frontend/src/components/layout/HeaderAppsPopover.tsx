// src/components/layout/HeaderAppsPopover.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BrainCircuit,
  Calendar,
  Compass,
  Crown,
  DollarSign,
  Film,
  FolderKanban,
  LayoutGrid,
  List,
  Rocket,
  Users,
} from 'lucide-react';
import VeronnaSymbol from '../brand/VeronnaSymbol';

interface AppLauncherItem {
  id: string;
  href: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  managerOnly?: boolean;
  allowContador?: boolean;
  toneClass: string;
  renderIcon: (size: number) => React.ReactNode;
}

const STUDIO_APPS: AppLauncherItem[] = [
  {
    id: 'tessera',
    href: '/tessera',
    title: 'Tessera',
    shortTitle: 'Tessera',
    subtitle: 'Arquitetura & Comando do Studio',
    managerOnly: true,
    toneClass: 'bg-gradient-to-br from-[#2B0912] via-[#4A1220] to-[#1A050A] text-[#E5C98B] ring-1 ring-[#C5A059]/40',
    renderIcon: size => <VeronnaSymbol size={size} fillColor="#E5C98B" />,
  },
  {
    id: 'projetos',
    href: '/admin/projetos',
    title: 'Studio Veronna',
    shortTitle: 'Studio Veronna',
    subtitle: 'Projetos & Identidade Visual',
    toneClass: 'bg-[var(--color-veronna-bordo)]/12 text-[var(--color-veronna-bordo)]',
    renderIcon: size => <FolderKanban size={size} />,
  },
  {
    id: 'presenca',
    href: '/admin/gerenciamento',
    title: 'Gestão de Marca',
    shortTitle: 'Gestão de Marca',
    subtitle: 'Gestão de Ciclos & Conteúdo',
    toneClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    renderIcon: size => <Compass size={size} />,
  },
  {
    id: 'lancamentos',
    href: '/admin/lancamentos',
    title: 'Lançamentos',
    shortTitle: 'Lançamentos',
    subtitle: 'Fórmula & Arquitetura',
    toneClass: 'bg-orange-900/12 text-[#7C2D12] dark:text-orange-300',
    renderIcon: size => <Rocket size={size} />,
  },
  {
    id: 'motion',
    href: '/admin/motion-studio',
    title: 'Veronna Motion Studio',
    shortTitle: 'Motion Studio',
    subtitle: 'Composição SVG & Motion 5s',
    toneClass: 'bg-[var(--color-atelier-terracota)]/12 text-[var(--color-atelier-terracota)]',
    renderIcon: size => <Film size={size} />,
  },
  {
    id: 'analytics',
    href: '/admin/analytics',
    title: 'Analytics',
    shortTitle: 'Analytics',
    subtitle: 'Métricas & Estratégia',
    managerOnly: true,
    toneClass: 'bg-[var(--color-veronna-navy)]/12 text-[var(--color-veronna-navy)] dark:text-[#B9D1E3]',
    renderIcon: size => <BrainCircuit size={size} />,
  },
  {
    id: 'agenda',
    href: '/admin/agenda',
    title: 'Agenda',
    shortTitle: 'Agenda',
    subtitle: 'Reuniões & Captações',
    toneClass: 'bg-orange-500/15 text-orange-600 dark:text-orange-300',
    renderIcon: size => <Calendar size={size} />,
  },
  {
    id: 'clientes',
    href: '/admin/clientes',
    title: 'Clientes',
    shortTitle: 'Clientes',
    subtitle: 'Gestão & Carteira CRM',
    managerOnly: true,
    toneClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
    renderIcon: size => <Users size={size} />,
  },
  {
    id: 'qg',
    href: '/admin',
    title: 'QG da Direção',
    shortTitle: 'QG Direção',
    subtitle: 'Painel de Comando',
    managerOnly: true,
    toneClass: 'bg-purple-500/15 text-purple-700 dark:text-purple-300',
    renderIcon: size => <Crown size={size} />,
  },
  {
    id: 'bp',
    href: '/admin/financeiro',
    title: 'Bills & Payments',
    shortTitle: 'B&P',
    subtitle: 'Controle, Caixa & DRE',
    managerOnly: true,
    allowContador: true,
    toneClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    renderIcon: size => <DollarSign size={size} />,
  },
];

interface HeaderAppsPopoverProps {
  effectiveRole?: string | null;
  onNavigate: (href: string) => void;
}

export const HeaderAppsPopover: React.FC<HeaderAppsPopoverProps> = ({
  effectiveRole,
  onNavigate,
}) => {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const isManagerOrAdmin = effectiveRole === 'admin' || effectiveRole === 'gestor';
  const isContador = effectiveRole === 'contador';

  useEffect(() => {
    const saved = localStorage.getItem('atelier_apps_view_mode');
    if (saved === 'list' || saved === 'grid') setViewMode(saved);
  }, []);

  const changeMode = (mode: 'grid' | 'list') => {
    setViewMode(mode);
    localStorage.setItem('atelier_apps_view_mode', mode);
  };

  const visibleApps = STUDIO_APPS.filter(app => {
    if (!app.managerOnly) return !isContador;
    if (isManagerOrAdmin) return true;
    return Boolean(app.allowContador && isContador);
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: -8, scale: 0.98 }}
      animate={{ opacity: 1, y: 8, scale: 1 }}
      exit={{ opacity: 0, y: -4, scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      className="absolute right-0 top-full mt-1 w-[320px] rounded-[1.75rem] bg-[var(--color-atelier-creme)]/95 backdrop-blur-2xl border border-[var(--panel-border)] shadow-[0_24px_60px_-14px_rgba(13,29,48,0.28)] p-4 z-50 pointer-events-auto"
    >
      <div className="flex items-center justify-between pb-3 mb-2 border-b border-[var(--color-atelier-grafite)]/10 px-1">
        <div>
          <span className="font-elegant text-base text-[var(--color-atelier-grafite)] leading-none block">
            Aplicativos
          </span>
          <span className="text-[9px] uppercase tracking-[0.2em] text-[var(--color-atelier-grafite)]/45 font-bold mt-1 block">
            Studio Suite
          </span>
        </div>
        <div className="flex items-center gap-1 bg-black/[0.05] dark:bg-white/[0.08] p-1 rounded-xl">
          <button
            type="button"
            onClick={() => changeMode('grid')}
            className={`p-1.5 rounded-lg transition ${viewMode === 'grid' ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2]' : 'text-[var(--color-atelier-grafite)]/55'}`}
            title="Grade"
          >
            <LayoutGrid size={13} />
          </button>
          <button
            type="button"
            onClick={() => changeMode('list')}
            className={`p-1.5 rounded-lg transition ${viewMode === 'list' ? 'bg-[var(--color-veronna-navy)] text-[#FAF7F2]' : 'text-[var(--color-atelier-grafite)]/55'}`}
            title="Lista"
          >
            <List size={13} />
          </button>
        </div>
      </div>

      {viewMode === 'grid' ? (
        <div className="grid grid-cols-3 gap-2 pt-1">
          {visibleApps.map(app => (
            <button
              key={app.id}
              type="button"
              onClick={() => onNavigate(app.href)}
              className="flex flex-col items-center justify-center p-2.5 rounded-2xl hover:bg-[var(--color-atelier-grafite)]/[0.05] transition group cursor-pointer active:scale-95"
            >
              <div className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-transform group-hover:scale-105 shadow-2xs ${app.toneClass}`}>
                {app.renderIcon(app.id === 'tessera' ? 20 : 18)}
              </div>
              <span className="text-[10px] font-semibold text-[var(--color-atelier-grafite)] text-center leading-tight mt-1.5 w-full truncate">
                {app.shortTitle}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-1 pt-1 max-h-72 overflow-y-auto custom-scrollbar">
          {visibleApps.map(app => (
            <button
              key={app.id}
              type="button"
              onClick={() => onNavigate(app.href)}
              className="flex items-center gap-3 px-2.5 py-2 rounded-xl hover:bg-[var(--color-atelier-grafite)]/[0.05] transition text-left"
            >
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${app.toneClass}`}>
                {app.renderIcon(15)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[var(--color-atelier-grafite)] truncate">{app.title}</p>
                <p className="text-[10px] text-[var(--color-atelier-grafite)]/50 truncate">{app.subtitle}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </motion.div>
  );
};
