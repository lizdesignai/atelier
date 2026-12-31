// src/components/layout/mobile/MobileAppsSheet.tsx
'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowUpRight,
  BrainCircuit,
  Calendar,
  Compass,
  Crown,
  DollarSign,
  FolderKanban,
  Globe2,
  MessageCircle,
  Rocket,
  Settings,
  Users,
} from 'lucide-react';
import VeronnaSymbol from '@/components/brand/VeronnaSymbol';
import { MobileBottomSheet } from '@/components/mobile/MobileBottomSheet';

interface MobileAppEntry {
  id: string;
  label: string;
  subtitle: string;
  href: string;
  managerOnly?: boolean;
  renderIcon: (size: number) => React.ReactNode;
}

const OPERATION_APPS: MobileAppEntry[] = [
  {
    id: 'sintonia',
    label: 'Sintonia',
    subtitle: 'Canais, alinhamentos e mensagens',
    href: '/admin/fio',
    renderIcon: (s) => <MessageCircle size={s} strokeWidth={1.65} />,
  },
  {
    id: 'agenda',
    label: 'Agenda',
    subtitle: 'Captações, reuniões e disponibilidade',
    href: '/admin/agenda',
    renderIcon: (s) => <Calendar size={s} strokeWidth={1.65} />,
  },
  {
    id: 'tessera',
    label: 'Tessera',
    subtitle: 'Comando operacional e fluxo do estúdio',
    href: '/tessera',
    managerOnly: true,
    renderIcon: (s) => <VeronnaSymbol size={s} fillColor="currentColor" />,
  },
  {
    id: 'projetos',
    label: 'Studio Veronna',
    subtitle: 'Projetos e etapas de identidade visual',
    href: '/admin/projetos',
    renderIcon: (s) => <FolderKanban size={s} strokeWidth={1.65} />,
  },
  {
    id: 'presenca',
    label: 'Gestão de Marca',
    subtitle: 'Ciclos editoriais e entregas recorrentes',
    href: '/admin/gerenciamento',
    renderIcon: (s) => <Compass size={s} strokeWidth={1.65} />,
  },
  {
    id: 'lancamentos',
    label: 'Lançamentos',
    subtitle: 'Fórmula de lançamento e macrofases',
    href: '/admin/lancamentos',
    renderIcon: (s) => <Rocket size={s} strokeWidth={1.65} />,
  },
];

const STRATEGY_APPS: MobileAppEntry[] = [
  {
    id: 'qg',
    label: 'QG da Direção',
    subtitle: 'Briefings, orçamentos e despachos',
    href: '/admin',
    managerOnly: true,
    renderIcon: (s) => <Crown size={s} strokeWidth={1.65} />,
  },
  {
    id: 'analytics',
    label: 'Analytics',
    subtitle: 'Carteira ativa e acompanhamento em lote',
    href: '/admin/analytics',
    managerOnly: true,
    renderIcon: (s) => <BrainCircuit size={s} strokeWidth={1.65} />,
  },
  {
    id: 'clientes',
    label: 'Clientes CRM',
    subtitle: 'Contas, tags e campanhas',
    href: '/admin/clientes',
    managerOnly: true,
    renderIcon: (s) => <Users size={s} strokeWidth={1.65} />,
  },
  {
    id: 'bp',
    label: 'Bills & Payments',
    subtitle: 'Controle, caixa e fechamento',
    href: '/admin/financeiro',
    managerOnly: true,
    renderIcon: (s) => <DollarSign size={s} strokeWidth={1.65} />,
  },
  {
    id: 'veneto',
    label: 'Vêneto',
    subtitle: 'Comunidade e publicações',
    href: '/comunidade',
    renderIcon: (s) => <Globe2 size={s} strokeWidth={1.65} />,
  },
];

const SHORTCUT_APPS: MobileAppEntry[] = [
  {
    id: 'settings',
    label: 'Configurações',
    subtitle: 'Preferências da conta e segurança',
    href: '/configuracoes',
    renderIcon: (s) => <Settings size={s} strokeWidth={1.65} />,
  },
];

interface MobileAppsSheetProps {
  open: boolean;
  effectiveRole?: string | null;
  unreadCount?: number;
  onClose: () => void;
}

export function MobileAppsSheet({
  open,
  effectiveRole,
  unreadCount = 0,
  onClose,
}: MobileAppsSheetProps) {
  const router = useRouter();
  const isManager = effectiveRole === 'admin' || effectiveRole === 'gestor';

  const filterVisible = (list: MobileAppEntry[]) =>
    list.filter((app) => !app.managerOnly || isManager);

  const groups = [
    { title: 'Operação', items: filterVisible(OPERATION_APPS) },
    { title: 'Gestão & Estratégia', items: filterVisible(STRATEGY_APPS) },
    { title: 'Atalhos', items: SHORTCUT_APPS },
  ].filter((g) => g.items.length > 0);

  return (
    <MobileBottomSheet
      open={open}
      onClose={onClose}
      eyebrow="Índice"
      title="Studio Suite"
    >
      <div className="space-y-6 pb-3">
        {groups.map((group) => (
          <section key={group.title} className="space-y-1.5">
            <h4 className="tess-eyebrow px-0.5">{group.title}</h4>
            <div className="divide-y divide-[var(--color-atelier-grafite)]/10 border-y border-[var(--color-atelier-grafite)]/12">
              {group.items.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => {
                    onClose();
                    router.push(app.href);
                  }}
                  className="w-full py-3 flex items-center justify-between gap-3 text-left transition-opacity active:opacity-65 cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span className="w-5 shrink-0 flex items-center justify-center text-[var(--tess-accent-text)] opacity-85">
                      {app.renderIcon(app.id === 'tessera' ? 17 : 16)}
                    </span>
                    <div className="min-w-0">
                      <span className="flex items-center gap-2 font-awesome text-[15px] leading-tight tracking-[0.03em] text-[var(--color-atelier-grafite)] truncate">
                        <span className="truncate">{app.label}</span>
                        {app.id === 'sintonia' && unreadCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[var(--color-veronna-bordo)] text-[#FAF7F2] font-roboto text-[9.5px] font-bold leading-none tabular-nums shrink-0">
                            {unreadCount > 99 ? '99+' : unreadCount}
                          </span>
                        )}
                      </span>
                      <span className="block text-[11px] text-[var(--color-atelier-grafite)]/55 truncate mt-0.5">
                        {app.subtitle}
                      </span>
                    </div>
                  </div>
                  <ArrowUpRight
                    size={15}
                    className="shrink-0 text-[var(--color-atelier-grafite)]/40"
                  />
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </MobileBottomSheet>
  );
}
