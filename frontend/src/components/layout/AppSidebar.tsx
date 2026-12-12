// src/components/layout/AppSidebar.tsx
"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Home, Lock, MessageSquare, ChevronLeft, ChevronRight, 
  Compass, LayoutDashboard, FolderKanban, Users, MessageCircle, 
  Globe2, CheckCircle2, DollarSign, Palette, Briefcase, 
  Crosshair, LogOut, Activity, Crown, Grid, Menu, X, FileText,
  Eye, Target, TrendingUp, Archive,
  Search, Hammer, Presentation, Package, Calendar
} from "lucide-react";
import { supabase } from "../../lib/supabase"; 
import { useDynamicTitle } from "../../hooks/useDynamicTitle"; 
import { usePresenceTracker } from "../../hooks/usePresenceTracker";
import { useSession } from "../../hooks/useSession";
import { useProfile } from "../../hooks/useProfile";
import { useProjects } from "../../hooks/useProjects";
import { useGlobalStore } from "../../contexts/GlobalStore";
import { getProductTypeFromProject, getClientServiceLabel } from "@/lib/productHelper";
import VeronnaSymbol from "./../brand/VeronnaSymbol";

interface AppSidebarProps {
  userRole: string;
  handleLogout?: () => void;
  onHideSidebar: (hidden: boolean) => void;
}

// Dicionário de Rotas para os Títulos das Abas do Navegador
const ROUTE_NAMES: Record<string, string> = {
  '/projeto/descobrir': 'Descobrir',
  '/projeto/direcionar': 'Direcionar',
  '/projeto/construir': 'Construir',
  '/projeto/revelar': 'Revelar',
  '/projeto/refinar': 'Refinar',
  '/projeto/ativar': 'Ativar',
  '/admin': 'QG da Liziane',
  '/cockpit': 'Inicial',
  '/brandbook': 'Curadoria Visual',
  '/curadoria': 'Curadoria',
  '/': 'Inicial',
  '/cofre': 'O Cofre',
  '/referencias': 'Curadoria Visual',
  '/canais': 'Canais',
  '/comunidade': 'Vêneto',
  '/admin/jtbd': 'Focus',
  '/tessera': 'Tessera',
  '/tessera/focus': 'Tessera · Meu Focus',
  '/tessera/projects': 'Tessera · Projetos',
  '/tessera/productivity': 'Tessera · Produtividade',
  '/tessera/idv-intel': 'Tessera · IDV Intel',
  '/tessera/reviews': 'Tessera · Revisão & QA',
  '/tessera/templates': 'Tessera · Templates',
  '/tessera/workload': 'Tessera · Capacidade',
  '/admin/gestao': 'Produtividade',
  '/admin/projetos': 'Studio Veronna',
  '/admin/motion-studio': 'Veronna Motion Studio',
  '/admin/agenda': 'Agenda',
  '/admin/fio': 'Sintonia',
  '/admin/clientes': 'Clientes',
  '/admin/analytics': 'Analytics',
  '/admin/financeiro': 'Financeiro',
  '/admin/gerenciamento': 'Gestão de Marca'
};

export default function AppSidebar({ userRole, handleLogout, onHideSidebar }: AppSidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [clientServiceType, setClientServiceType] = useState<string>("Identidade Visual");
  const [idvPhase, setIdvPhase] = useState<string>("onboarding");
  const [isProjectArchived, setIsProjectArchived] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  
  // Estado para capturar o nome do cliente logado
  const [clientName, setClientName] = useState<string>("");
  
  // 🟢 NOVA LÓGICA: Contagem global de mensagens não lidas
  const [globalUnreadCount, setGlobalUnreadCount] = useState<number>(0);

  const pathname = usePathname();
  const router = useRouter();
  
  // HIERARQUIA DE ACESSO
  const isTeamMember = ['admin', 'gestor', 'colaborador'].includes(userRole);
  const isContador = userRole === 'contador';
  const isClient = !isTeamMember && !isContador;
  const isManagerOrAdmin = ['admin', 'gestor'].includes(userRole);
  const isAdminOnly = userRole === 'admin';

  // ==========================================
  // ATIVAÇÃO DO TÍTULO DINÂMICO
  // ==========================================
  useDynamicTitle({
    projectName: (isTeamMember || isContador) ? "Studio Veronna" : (clientName || "Atelier"), 
    tabName: ROUTE_NAMES[pathname] || "Portal"
  });

  // 🟢 INJEÇÃO DO MOTOR DE PRESENÇA USANDO REACT QUERY
  const { data: session } = useSession();
  const { data: profile } = useProfile();
  const { data: projects } = useProjects();
  const { navMode } = useGlobalStore();
  const sessionUserId = session?.user?.id;

  const presenceStatus = usePresenceTracker((isTeamMember || isContador) ? sessionUserId : null);

  useEffect(() => {
    if (profile) {
      setClientName(profile.nome || "");
    }
  }, [profile]);

  // LÓGICA CORE REATIVA
  useEffect(() => {
    if (!session || !projects) return;

    const fetchSidebarData = async () => {
      if (isClient) {
        // Obter o projeto correspondente ao cliente (priorizando projeto ativo)
        const project = projects?.find(p => p.client_id === session?.user?.id && p.status === 'active')
                     || projects?.find(p => p.client_id === session?.user?.id)
                     || projects?.[0];
        let shouldArchive = false;

        const productType = getProductTypeFromProject(project);
        const isInstagram = productType === 'instagram';
        const isMapa = productType === 'mapa';
        const isIdv = productType === 'idv';
        const service = getClientServiceLabel(productType);

        setClientServiceType(service);

        if (isIdv && project?.idv_phase) {
          setIdvPhase(project.idv_phase);
        }

        if (project) {
          if (project.status === 'archived' && !isIdv) {
            shouldArchive = true;
          } else if (project.status === 'delivered' && project.delivered_at && !isIdv) {
            const deliveredDate = new Date(project.delivered_at);
            const diffDays = Math.ceil(Math.abs(new Date().getTime() - deliveredDate.getTime()) / (1000 * 60 * 60 * 24));
            if (diffDays >= 15) {
              shouldArchive = true;
              await (supabase.from('projects') as any).update({ status: 'archived' }).eq('id', project.id);
            }
          }
        } else {
          shouldArchive = false;
        }

        setIsProjectArchived(shouldArchive);
        onHideSidebar(shouldArchive);

        // BLINDAGEM DE ROTAS PARA CLIENTES
        if (shouldArchive) {
          const lockedRoutes = ['/', '/cofre', '/referencias', '/cockpit', '/curadoria', '/cofre-missoes', '/brandbook', '/mapa', '/simulador-feed'];
          if (lockedRoutes.includes(pathname) || pathname.startsWith('/projeto') || pathname.startsWith('/mapa')) {
            router.replace('/comunidade');
          }
        } else {
          if (isMapa) {
            if (!pathname.startsWith('/mapa') && pathname !== '/comunidade' && pathname !== '/canais') {
              router.replace('/mapa');
            }
          } else if (isInstagram) {
            // Cliente de Gestão de Instagram: SÓ vê Cockpit, Canais e Vêneto
            const isAllowedInstagramRoute = pathname === '/cockpit' || pathname === '/canais' || pathname === '/comunidade';
            if (!isAllowedInstagramRoute) {
              router.replace('/cockpit');
            }
          } else if (isIdv) {
            // Cliente de Identidade Visual: NÃO pode ver Cockpit, Simulador de Feed ou Mapa
            const isBlockedForIdv = pathname === '/cockpit' || pathname === '/simulador-feed' || pathname.startsWith('/mapa');
            if (isBlockedForIdv) {
              router.replace('/');
            }
          }
        }
      } else if (isContador) {
        // 🟢 BLINDAGEM DE ROTAS PARA O CONTADOR
        const isAllowed =
          pathname === '/admin/financeiro' ||
          pathname.startsWith('/admin/financeiro/') ||
          pathname === '/admin/fio' ||
          pathname.startsWith('/admin/fio/') ||
          pathname === '/comunidade' ||
          pathname.startsWith('/comunidade/') ||
          pathname === '/configuracoes' ||
          pathname.startsWith('/configuracoes/');
        if (!isAllowed) {
          router.replace('/admin/financeiro');
        }
      } else {
        // 🟢 BLINDAGEM DE ROTAS PARA A EQUIPA
        const clientRoutes = ['/', '/cofre', '/referencias', '/cockpit', '/curadoria', '/cofre-missoes', '/brandbook', '/mapa', '/canais', '/simulador-feed'];
        if (clientRoutes.includes(pathname)) {
          router.replace(isAdminOnly ? '/admin/analytics' : '/admin/jtbd');
        } else if (pathname === '/admin' && !isManagerOrAdmin) {
          router.replace('/admin/jtbd');
        }
      }
      
      setIsReady(true);
    };

    fetchSidebarData();
  }, [pathname, isClient, isContador, isTeamMember, isManagerOrAdmin, isAdminOnly, session, projects, router, onHideSidebar]);

  // Contagem de unread messages reativa via sub
  useEffect(() => {
    if (!sessionUserId) return;

    const fetchGlobalUnread = async () => {
      const { data, error } = await supabase.rpc('get_unread_message_count');
      if (!error && typeof data === 'number') {
        setGlobalUnreadCount(data);
      }
    };

    fetchGlobalUnread();

    const channelSub = supabase
      .channel('global-messages-sidebar')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        () => {
          fetchGlobalUnread();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channelSub);
    };
  }, [sessionUserId]);

  const activeClientProject = projects?.find((p: any) => p.client_id === sessionUserId && p.status === 'active')
                           || projects?.find((p: any) => p.client_id === sessionUserId)
                           || projects?.[0];
  const isInstagramClient = isClient && (clientServiceType === "Gestão de Instagram" || getProductTypeFromProject(activeClientProject) === 'instagram');

  // Barra vertical de sidebar oculta conforme diretriz do estúdio: uso exclusivo da barra horizontal (pílula)
  return null;

  // 🟢 Definição inteligente da rota Home (Logo) com base na patente
  const homeRoute = isContador 
    ? '/admin/financeiro' 
    : isTeamMember 
      ? (isAdminOnly ? '/admin/analytics' : '/admin/jtbd') 
      : (clientServiceType === "O Mapa" ? '/mapa' : (clientServiceType === "Gestão de Instagram" ? '/cockpit' : '/'));

  // ====================================================
  // 🟢 MOBILE BOTTOM NAVIGATION CONFIGURATION
  // ====================================================

  const IDV_PHASE_ORDER = ['onboarding', 'discover', 'define', 'develop', 'qa', 'present', 'client_review', 'refine', 'deliver', 'activate'];
  const isStageUnlocked = (stageKey: string) => {
    const currentIndex = IDV_PHASE_ORDER.indexOf(idvPhase);
    const stageIndex = IDV_PHASE_ORDER.indexOf(stageKey);
    if (stageIndex === -1) return false;
    return currentIndex >= stageIndex;
  };

  const mobileMainItems: Array<{ href: string; icon: React.ReactNode; label: string; badge?: number }> = isContador ? [
    { href: '/admin/financeiro', icon: <DollarSign size={20} strokeWidth={1.5} />, label: 'B&P' },
    { href: '/admin/fio', icon: <MessageCircle size={20} strokeWidth={1.5} />, label: 'Sintonia', badge: globalUnreadCount },
    { href: '/comunidade', icon: <Globe2 size={20} strokeWidth={1.5} />, label: 'Vêneto' }
  ] : isTeamMember ? [
    { href: '/admin/analytics', icon: <Activity size={20} strokeWidth={1.5} />, label: 'Analytics' },
    { href: '/admin/jtbd', icon: <Crosshair size={20} strokeWidth={1.5} />, label: 'Focus' },
    { href: '/admin/clientes', icon: <Users size={20} strokeWidth={1.5} />, label: 'Clientes' },
    { href: '/admin/fio', icon: <MessageCircle size={20} strokeWidth={1.5} />, label: 'Sintonia', badge: globalUnreadCount },
    { href: '/comunidade', icon: <Globe2 size={20} strokeWidth={1.5} />, label: 'Vêneto' }
  ] : clientServiceType === "O Mapa" ? [
    { href: '/mapa', icon: <Home size={20} strokeWidth={1.5} />, label: 'Inicial' },
    { href: '/mapa/cofre', icon: <Archive size={20} strokeWidth={1.5} />, label: 'Cofre' },
    { href: '/comunidade', icon: <Globe2 size={20} strokeWidth={1.5} />, label: 'Vêneto' }
  ] : clientServiceType === "Gestão de Instagram" ? [
    { href: '/cockpit', icon: <Home size={20} strokeWidth={1.5} />, label: 'Inicial' },

    { href: '/canais', icon: <MessageSquare size={20} strokeWidth={1.5} />, label: 'Canais', badge: globalUnreadCount },
    { href: '/comunidade', icon: <Globe2 size={20} strokeWidth={1.5} />, label: 'Vêneto' }
  ] : [
    { href: '/', icon: <Home size={20} strokeWidth={1.5} />, label: 'Meu Projeto' },
    { href: '/projeto/descobrir', icon: <Search size={20} strokeWidth={1.5} />, label: 'Fases' },
    
    { href: '/canais', icon: <MessageSquare size={20} strokeWidth={1.5} />, label: 'Canais', badge: globalUnreadCount },
    { href: '/comunidade', icon: <Globe2 size={20} strokeWidth={1.5} />, label: 'Vêneto' }
  ];

  const mobileDrawerItems: Array<{ href: string; icon: React.ReactNode; label: string; badge?: number }> = isContador ? [
    { href: '/admin/financeiro', icon: <DollarSign size={20} strokeWidth={1.5} />, label: 'Bills & Payments (B&P)' },
    { href: '/admin/fio', icon: <MessageCircle size={20} strokeWidth={1.5} />, label: 'Sintonia', badge: globalUnreadCount },
    { href: '/comunidade', icon: <Globe2 size={20} strokeWidth={1.5} />, label: 'Vêneto' }
  ] : isTeamMember ? [
    { href: '/admin/jtbd', icon: <Crosshair size={20} strokeWidth={1.5} />, label: 'Focus' },
    { href: '/admin/projetos', icon: <FolderKanban size={20} strokeWidth={1.5} />, label: 'Studio Veronna' },
    { href: '/admin/fio', icon: <MessageCircle size={20} strokeWidth={1.5} />, label: 'Sintonia', badge: globalUnreadCount },
    { href: '/comunidade', icon: <Globe2 size={20} strokeWidth={1.5} />, label: 'Vêneto' },
    ...(isManagerOrAdmin ? [
      { href: '/admin', icon: <FileText size={20} strokeWidth={1.5} />, label: 'QG da Liziane' },
      { href: '/tessera', icon: <VeronnaSymbol size={18} fillColor="currentColor" className="text-[var(--color-veronna-bordo)]" />, label: 'Tessera' },
      { href: '/admin/analytics', icon: <Briefcase size={20} strokeWidth={1.5} />, label: 'Analytics' }
    ] : [])
  ] : clientServiceType === "O Mapa" ? [
    { href: '/mapa', icon: <Home size={20} strokeWidth={1.5} />, label: 'Visão Geral' },
    { href: '/mapa/sprint/0', icon: <Target size={20} strokeWidth={1.5} />, label: 'Baseline' },
    { href: '/mapa/sprint/1', icon: <Crosshair size={20} strokeWidth={1.5} />, label: 'Clareza' },
    { href: '/mapa/sprint/2', icon: <Eye size={20} strokeWidth={1.5} />, label: 'Percepção' },
    { href: '/mapa/sprint/3', icon: <Crown size={20} strokeWidth={1.5} />, label: 'Autoridade' },
    { href: '/mapa/sprint/4', icon: <Target size={20} strokeWidth={1.5} />, label: 'Conversão' },
    { href: '/mapa/sprint/5', icon: <TrendingUp size={20} strokeWidth={1.5} />, label: 'Revalidação' },
    { href: '/mapa/cofre', icon: <Archive size={20} strokeWidth={1.5} />, label: 'Cofre de Evidências' },
    { href: '/comunidade', icon: <Globe2 size={20} strokeWidth={1.5} />, label: 'Vêneto' }
  ] : clientServiceType === "Gestão de Instagram" ? [
    { href: '/cockpit', icon: <Home size={20} strokeWidth={1.5} />, label: 'Inicial' },

    { href: '/canais', icon: <MessageSquare size={20} strokeWidth={1.5} />, label: 'Canais', badge: globalUnreadCount },
    { href: '/comunidade', icon: <Globe2 size={20} strokeWidth={1.5} />, label: 'Vêneto' }
  ] : [
    { href: '/', icon: <Home size={20} strokeWidth={1.5} />, label: 'Meu Projeto' },
    ...(isStageUnlocked('define') ? [{ href: '/projeto/direcionar', icon: <Compass size={20} strokeWidth={1.5} />, label: 'Direcionar' }] : []),
    ...(isStageUnlocked('present') ? [{ href: '/projeto/revelar', icon: <Presentation size={20} strokeWidth={1.5} />, label: 'Revelar' }] : []),
    ...(isStageUnlocked('deliver') ? [{ href: '/projeto/ativar', icon: <Package size={20} strokeWidth={1.5} />, label: 'Ativar' }] : []),
    { href: '/brandbook', icon: <Palette size={20} strokeWidth={1.5} />, label: 'Curadoria Visual' },
    { href: '/canais', icon: <MessageSquare size={20} strokeWidth={1.5} />, label: 'Canais', badge: globalUnreadCount },
    { href: '/comunidade', icon: <Globe2 size={20} strokeWidth={1.5} />, label: 'Vêneto' }
  ];

  return (
    <motion.aside 
      initial={false}
      animate={{ width: isCollapsed ? 88 : 280 }}
      transition={{ type: "spring", stiffness: 350, damping: 35, mass: 1 }}
      className={`
        hidden md:flex relative z-50 flex-col shrink-0 
        h-[calc(100vh-2rem)] my-4 ml-4 rounded-[2.5rem]
        bg-white/40 backdrop-blur-2xl border border-white/60 
        shadow-[8px_8px_32px_rgba(20, 44, 72,0.04)]
      `}
    >
      {/* CABEÇALHO DA SIDEBAR: LOGO E BRANDING */}
      <div className={`pt-10 pb-6 px-6 flex items-center h-28 shrink-0 ${isCollapsed ? 'justify-center px-0' : 'justify-start gap-4'}`}>
        
        {/* LOGO AGORA É UM BOTÃO HOME ESTRATÉGICO */}
        <Link href={homeRoute} className="w-10 h-10 shrink-0 relative group cursor-pointer flex items-center justify-center">
          <div className="absolute inset-0 bg-[var(--color-atelier-terracota)]/20 rounded-full blur-xl group-hover:scale-150 transition-transform duration-700 opacity-0 group-hover:opacity-100"></div>
          <img src="/images/simbolo-veronna.svg" alt="Studio Veronna" className="w-8 h-8 object-contain relative z-10 drop-shadow-sm transition-transform duration-500 group-hover:scale-105" />
        </Link>
        
        <AnimatePresence mode="wait">
          {!isCollapsed && (
            <motion.div 
              initial={{ opacity: 0, x: -10 }} 
              animate={{ opacity: 1, x: 0 }} 
              exit={{ opacity: 0, x: -10, transition: { duration: 0.1 } }}
              className="flex flex-col overflow-hidden whitespace-nowrap"
            >
              <span className="font-elegant text-3xl text-[var(--color-veronna-navy)] leading-none mb-0.5 tracking-tight">Atelier</span>
              <span className="text-[11px] text-[var(--color-veronna-bordo)] tracking-wider uppercase font-bold truncate max-w-[140px]">
                {isContador ? 'Bills & Payments' : isTeamMember ? 'Studio Veronna' : (clientName || 'Portal do Cliente')}
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* BOTÃO DE COLAPSO FLUTUANTE */}
      <button 
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="absolute -right-3.5 top-14 bg-white/90 backdrop-blur-md border border-[var(--color-atelier-grafite)]/10 shadow-[0_4px_12px_rgba(0,0,0,0.06)] text-[var(--color-atelier-grafite)]/60 rounded-full w-7 h-7 flex items-center justify-center cursor-pointer z-50 hover:bg-[var(--color-atelier-terracota)] hover:text-white transition-all duration-300 hover:scale-110 hover:border-transparent"
      >
        {isCollapsed ? <ChevronRight size={14} strokeWidth={2.5} /> : <ChevronLeft size={14} strokeWidth={2.5} />}
      </button>

      {/* ÁREA DE NAVEGAÇÃO LÍMPIDA */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden px-4 py-2 custom-scrollbar relative flex flex-col">
        <AnimatePresence>
          {!isCollapsed && (
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="text-[0.6rem] uppercase font-bold text-[var(--color-atelier-grafite)]/30 tracking-[0.2em] mb-4 pl-4 mt-2"
            >
              {isContador ? 'Auditoria' : isTeamMember ? 'Operacional' : 'Visão Geral'}
            </motion.div>
          )}
        </AnimatePresence>
        
        <nav className="flex flex-col gap-1.5 relative pb-8 flex-1">
          
          {/* MENU PARA CLIENTES */}
          {isClient && (
            <>
              {clientServiceType === "Gestão de Instagram" ? (
                <>
                  <NavItem href="/cockpit" icon={<Home size={18} strokeWidth={1.5} />} label="Inicial" collapsed={isCollapsed} active={pathname === '/cockpit'} />

                </>
              ) : clientServiceType === "O Mapa" ? (
                <>
                  <NavItem href="/mapa" icon={<Home size={18} strokeWidth={1.5} />} label="Visão Geral" collapsed={isCollapsed} active={pathname === '/mapa'} />
                  

                  
                  <NavItem href="/mapa/sprint/0" icon={<Target size={18} strokeWidth={1.5} />} label="Baseline" collapsed={isCollapsed} active={pathname === '/mapa/sprint/0'} />
                  <NavItem href="/mapa/sprint/1" icon={<Crosshair size={18} strokeWidth={1.5} />} label="Clareza" collapsed={isCollapsed} active={pathname === '/mapa/sprint/1'} />
                  <NavItem href="/mapa/sprint/2" icon={<Eye size={18} strokeWidth={1.5} />} label="Percepção" collapsed={isCollapsed} active={pathname === '/mapa/sprint/2'} />
                  <NavItem href="/mapa/sprint/3" icon={<Crown size={18} strokeWidth={1.5} />} label="Autoridade" collapsed={isCollapsed} active={pathname === '/mapa/sprint/3'} />
                  <NavItem href="/mapa/sprint/4" icon={<Target size={18} strokeWidth={1.5} />} label="Conversão" collapsed={isCollapsed} active={pathname === '/mapa/sprint/4'} />
                  <NavItem href="/mapa/sprint/5" icon={<TrendingUp size={18} strokeWidth={1.5} />} label="Revalidação" collapsed={isCollapsed} active={pathname === '/mapa/sprint/5'} />
                  

                  
                  <NavItem href="/mapa/cofre" icon={<Archive size={18} strokeWidth={1.5} />} label="Cofre de Evidências" collapsed={isCollapsed} active={pathname === '/mapa/cofre'} />
                </>
              ) : (
                <>
                  <NavItem href="/" icon={<Home size={18} strokeWidth={1.5} />} label="Meu Projeto" collapsed={isCollapsed} active={pathname === '/'} />
                  <NavItem href="/brandbook" icon={<Palette size={18} strokeWidth={1.5} />} label="Curadoria Visual" collapsed={isCollapsed} active={pathname === '/brandbook'} />
                  <NavItem href="/canais" icon={<MessageSquare size={18} strokeWidth={1.5} />} label="Canais" collapsed={isCollapsed} active={pathname === '/canais'} badge={globalUnreadCount} />
                  
                  
                  {/* Stages unlock progressively based on idv_phase */}
                  
                  
                  
                  
                  
                  
                  
                  
                  
                                    
                </>
              )}
              

              
              
              <NavItem href="/comunidade" icon={<Globe2 size={18} strokeWidth={1.5} />} label="Vêneto" collapsed={isCollapsed} active={pathname === '/comunidade'} />
            </>
          )}

          {/* MENU PARA CONTADOR */}
          {isContador && (
            <>
              <NavItem href="/admin/financeiro" icon={<DollarSign size={18} strokeWidth={1.5} />} label="Bills & Payments (B&P)" collapsed={isCollapsed} active={pathname === '/admin/financeiro' || pathname.startsWith('/admin/financeiro/')} />
              <NavItem href="/admin/fio" icon={<MessageCircle size={18} strokeWidth={1.5} />} label="Sintonia" collapsed={isCollapsed} active={pathname === '/admin/fio'} badge={globalUnreadCount} />
              


              <NavItem href="/comunidade" icon={<Globe2 size={18} strokeWidth={1.5} />} label="Vêneto" collapsed={isCollapsed} active={pathname === '/comunidade'} />
            </>
          )}

          {/* MENU PARA EQUIPA DO ESTÚDIO */}
          {isTeamMember && (
            <>
              <NavItem
                href={isManagerOrAdmin ? '/tessera' : '/tessera/focus'}
                icon={<VeronnaSymbol size={17} fillColor="currentColor" />}
                label={isManagerOrAdmin ? 'Tessera' : 'Tessera · Focus'}
                collapsed={isCollapsed}
                active={pathname.startsWith('/tessera')}
              />
              <NavItem href="/admin/jtbd" icon={<Crosshair size={18} strokeWidth={1.5} />} label="Focus" collapsed={isCollapsed} active={pathname === '/admin/jtbd' || pathname.startsWith('/admin/jtbd/')} />
              <NavItem href="/admin/gerenciamento" icon={<Compass size={18} strokeWidth={1.5} />} label="Gestão de Marca" collapsed={isCollapsed} active={pathname === '/admin/gerenciamento' || pathname.startsWith('/admin/gerenciamento') || pathname === '/cockpit'} />
              <NavItem href="/admin/projetos" icon={<FolderKanban size={18} strokeWidth={1.5} />} label="Studio Veronna" collapsed={isCollapsed} active={pathname === '/admin/projetos' || pathname.startsWith('/admin/projetos/')} />
              
              {/* DIVISÓRIA SUTIL */}
              <div className="py-2 flex items-center justify-center opacity-10">
                <div className="w-1/2 h-px bg-gradient-to-r from-transparent via-[var(--color-atelier-grafite)] to-transparent"></div>
              </div>

              <NavItem href="/admin/fio" icon={<MessageCircle size={18} strokeWidth={1.5} />} label="Sintonia" collapsed={isCollapsed} active={pathname === '/admin/fio' || pathname.startsWith('/admin/fio/')} badge={globalUnreadCount} />
              <NavItem href="/comunidade" icon={<Globe2 size={18} strokeWidth={1.5} />} label="Vêneto" collapsed={isCollapsed} active={pathname === '/comunidade' || pathname.startsWith('/comunidade/')} />
              
              {/* DIVISÓRIA SUTIL */}
              <div className="py-2 flex items-center justify-center opacity-10">
                <div className="w-1/2 h-px bg-gradient-to-r from-transparent via-[var(--color-atelier-grafite)] to-transparent"></div>
              </div>

              <NavItem href="/admin/analytics" icon={<Briefcase size={18} strokeWidth={1.5} />} label="Analytics" collapsed={isCollapsed} active={pathname === '/admin/analytics'} />
              {isManagerOrAdmin && (
                <NavItem href="/admin/financeiro" icon={<DollarSign size={18} strokeWidth={1.5} />} label="Bills & Payments (B&P)" collapsed={isCollapsed} active={pathname === '/admin/financeiro' || pathname.startsWith('/admin/financeiro/')} />
              )}
            </>
          )}

          {/* BOTÃO DE DESCONECTAR */}
          <button 
            onClick={() => handleLogout && handleLogout()}
            title={isCollapsed ? "Desconectar" : ""} 
            className={`
              mt-auto relative flex items-center ${isCollapsed ? 'justify-center' : 'justify-start pl-4'} gap-4 p-3 rounded-[1.2rem] 
              font-roboto text-[13px] transition-colors duration-300 group outline-none cursor-pointer
              text-red-500/80 font-medium hover:text-red-600
            `}
          >
            <div className="absolute inset-0 bg-red-50 opacity-0 group-hover:opacity-100 transition-opacity rounded-[1.2rem] -z-10"></div>
            <div className="relative z-10 flex items-center justify-center transition-transform duration-300 group-hover:scale-110">
              <LogOut size={18} strokeWidth={1.5} />
            </div>
            <AnimatePresence mode="wait">
              {!isCollapsed && (
                <motion.span 
                  initial={{ opacity: 0, x: -5 }} 
                  animate={{ opacity: 1, x: 0 }} 
                  exit={{ opacity: 0, x: -5, transition: { duration: 0.1 } }}
                  className="relative z-10 tracking-wide whitespace-nowrap pt-0.5 font-bold"
                >
                  Desconectar
                </motion.span>
              )}
            </AnimatePresence>
          </button>

        </nav>
      </div>
    </motion.aside>
  );
}

// ==========================================
// COMPONENTE DE ITEM DE NAVEGAÇÃO COM FÍSICA E UX PREMIUM
// ==========================================
function NavItem({ href, icon, label, collapsed, active, badge }: { href: string, icon: React.ReactNode, label: string, collapsed: boolean, active: boolean, badge?: number }) {
  return (
    <Link 
      href={href} 
      title={collapsed ? label : ""} 
      className={`
        relative flex items-center ${collapsed ? 'justify-center' : 'justify-start pl-4'} gap-4 p-3 rounded-[1.2rem] 
        font-roboto text-[13px] transition-colors duration-300 group outline-none
        ${active ? "text-[var(--color-atelier-terracota)] font-bold" : "text-[var(--color-atelier-grafite)]/60 font-medium hover:text-[var(--color-atelier-grafite)]"}
      `}
    >
      {/* PÍLULA MAGNÉTICA (Active State Glassmorphism) */}
      {active && (
        <motion.div
          layoutId="sidebar-active-pill"
          className="absolute inset-0 bg-white/80 shadow-[0_4px_16px_rgba(0,0,0,0.03)] border border-white rounded-[1.2rem] -z-10"
          transition={{ type: "spring", stiffness: 400, damping: 35 }}
        />
      )}
      
      {/* EFEITO HOVER SECUNDÁRIO */}
      {!active && (
        <div className="absolute inset-0 bg-white/30 opacity-0 group-hover:opacity-100 transition-opacity rounded-[1.2rem] -z-10"></div>
      )}

      {/* ÍCONE COM MICRO-INTERAÇÃO (Scale e Color Shift) */}
      <div className={`relative z-10 flex items-center justify-center transition-transform duration-300 ${!active && 'group-hover:scale-110 group-hover:text-[var(--color-atelier-terracota)]/80'}`}>
        {icon}
      </div>

      {/* LABEL DO MENU */}
      <AnimatePresence mode="wait">
        {!collapsed && (
          <motion.span 
            initial={{ opacity: 0, x: -5 }} 
            animate={{ opacity: 1, x: 0 }} 
            exit={{ opacity: 0, x: -5, transition: { duration: 0.1 } }}
            className="relative z-10 tracking-wide whitespace-nowrap pt-0.5 flex-1 flex items-center justify-between pr-2"
          >
            <span>{label}</span>
            {badge !== undefined && badge > 0 && (
              <span className="bg-red-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-sm animate-pulse-slow">
                {badge > 99 ? '99+' : badge}
              </span>
            )}
          </motion.span>
        )}
      </AnimatePresence>

      {/* BADGE PARA MODO COLAPSADO (Flutuante no Ícone) */}
      {collapsed && badge !== undefined && badge > 0 && (
         <div className="absolute top-2 right-2.5 w-2 h-2 bg-red-500 rounded-full border border-white shadow-sm animate-pulse-slow"></div>
      )}
    </Link>
  );
}