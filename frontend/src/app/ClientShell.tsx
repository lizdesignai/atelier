// src/app/ClientShell.tsx
"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSafeClerk } from "../components/auth/SafeClerkProvider";
import { motion } from "framer-motion";
import dynamic from "next/dynamic";

import AppHeader from "../components/layout/AppHeader"; 
import InstagramClientNavPill from "../components/layout/InstagramClientNavPill";
import VeronnaAmbientBackground from "../components/layout/VeronnaAmbientBackground";
import { GlobalStoreProvider } from "../contexts/GlobalStore";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "../lib/queryClient";
import { isContadorRouteAllowed } from "@/lib/rbac";
import { isPublicLegalPath } from "@/lib/legal/publicLegalRoutes";

// Carregamento dinâmico do CommandPalette para diminuir o bundle inicial
const CommandPalette = dynamic(() => import("../components/global/CommandPalette"), { ssr: false });
const ClientProjectChatWidget = dynamic(() => import("../components/chat/ClientProjectChatWidget"), { ssr: false });

export const triggerToast = (message: string) => {
  if (typeof window !== "undefined") {
    const event = new CustomEvent("showToast", { detail: message });
    window.dispatchEvent(event);
  }
};

function GlobalToast() {
  const [toast, setToast] = useState<{ message: string; visible: boolean }>({ message: "", visible: false });

  useEffect(() => {
    const handleToast = (e: Event) => {
      const customEvent = e as CustomEvent;
      setToast({ message: customEvent.detail, visible: true });
      setTimeout(() => setToast({ message: "", visible: false }), 3000);
    };
    window.addEventListener("showToast", handleToast);
    return () => window.removeEventListener("showToast", handleToast);
  }, []);

  if (!toast.visible) return null;

  return (
    <div className="fixed bottom-24 md:bottom-8 right-4 md:right-8 z-[9999] bg-[var(--color-atelier-creme)]/95 backdrop-blur-xl border border-[var(--panel-border)] text-[var(--color-atelier-grafite)] px-5 py-3 md:px-6 md:py-4 rounded-2xl shadow-[0_20px_40px_rgba(13,29,48,0.22)] animate-[fadeInUp_0.3s_ease-out] flex items-center gap-3">
      <div className="w-2 h-2 rounded-full bg-[var(--tess-bordo)] animate-pulse"></div>
      <span className="font-roboto text-[13px] font-bold tracking-wide">{toast.message}</span>
    </div>
  );
}

export default function ClientShell({ children }: { children: React.ReactNode }) {
  const [isInitializing, setIsInitializing] = useState(true);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [hasActiveProduct, setHasActiveProduct] = useState<boolean>(true);
  const [isSidebarHidden] = useState(false);

  const safeClerk = useSafeClerk();
  const pathname = usePathname();
  const router = useRouter();

  const isAuthenticationRoute =
    pathname === "/login" ||
    pathname.startsWith("/sign-in") ||
    pathname.startsWith("/sign-up") ||
    pathname.startsWith("/auth/callback");

  const isPublicLegalRoute = isPublicLegalPath(pathname);
  const isStandalonePublicRoute = isAuthenticationRoute || isPublicLegalRoute;

  const isMobileInternalScrollRoute =
    pathname === "/" ||
    pathname === "/admin/jtbd" ||
    pathname.startsWith("/admin/jtbd/") ||
    pathname === "/tessera/focus" ||
    pathname === "/admin/fio" ||
    pathname.startsWith("/admin/fio/") ||
    pathname === "/admin/sintonia";

  const isViewportLockedRoute =
    isMobileInternalScrollRoute ||
    pathname === "/home" ||
    pathname.startsWith("/home/") ||
    pathname === "/agenda" ||
    pathname.startsWith("/agenda/") ||
    pathname === "/admin/agenda" ||
    pathname.startsWith("/admin/agenda/") ||
    pathname === "/admin/projetos" ||
    pathname.startsWith("/admin/projetos/") ||
    pathname === "/tessera" ||
    pathname.startsWith("/tessera/");

  useEffect(() => {
    const checkAuth = async () => {
      if (isStandalonePublicRoute) {
        setIsInitializing(false);
        return;
      }
      if (typeof document !== "undefined") {
        document.title = "Atelier";
      }

      // Verificar sessão via API (cookie HttpOnly JWT)
      try {
        const response = await fetch("/api/auth/me", { credentials: "include" });
        const data = await response.json();
        
        if (!response.ok || data.authenticated === false || !data.user) {
          // Não autenticado
          queryClient.setQueryData(["session"], null);
          if (!isAuthenticationRoute) {
            window.location.href = "/login";
          }
          setIsInitializing(false);
          return;
        }

        const { user } = data;
        const role = user?.role || 'client';
        const activeProd = Boolean(data.hasActiveProduct ?? user?.hasActiveProduct ?? true);
        setUserRole(role);
        setHasActiveProduct(activeProd);

        // Bloqueio rigoroso de rota para contadora: apenas Bills & Payments e Comunidade
        if (role === 'contador' && !isAuthenticationRoute && !isContadorRouteAllowed(pathname)) {
          window.location.href = '/admin/financeiro';
          return;
        }

        // Atelier Aberto: cliente sem produto ativo não entra em / ou /cockpit — vai para /agenda
        if (
          role === 'client' &&
          !activeProd &&
          (pathname === '/' || pathname === '/cockpit' || pathname.startsWith('/cockpit/'))
        ) {
          router.replace('/agenda');
          return;
        }

        // Home do Atelier (/home) é exclusiva para Equipe e Gestão; clientes retornam ao portal próprio
        if (role === 'client' && (pathname === '/home' || pathname.startsWith('/home/'))) {
          router.replace(activeProd ? '/' : '/agenda');
          return;
        }

        // Sincronizar autoritativamente o cache de sessão do React Query
        queryClient.setQueryData(["session"], data);

        if (isAuthenticationRoute) {
          const destination = data.redirectUrl || data.user?.redirectUrl || (role === "client" ? (activeProd ? "/" : "/agenda") : role === "contador" ? "/admin/financeiro" : "/home");
          window.location.href = destination;
          return;
        }

        setIsInitializing(false);
      } catch {
        // Erro de rede — se não está em rota pública standalone, redirecionar
        if (!isStandalonePublicRoute) {
          window.location.href = "/login";
        }
        setIsInitializing(false);
      }
    };

    checkAuth();
  }, [pathname, router, isAuthenticationRoute, isStandalonePublicRoute]);

  const handleLogout = async () => {
    triggerToast("A encerrar sessão com segurança...");
    queryClient.setQueryData(["session"], null);
    queryClient.clear();
    setTimeout(async () => {
      try {
        await fetch("/api/auth/logout", { method: "POST", credentials: "include", signal: AbortSignal.timeout(10000) });
      } catch (err) {
        console.warn('[ClientShell] Falha ao encerrar sessão no servidor:', err);
      }
      try {
        await safeClerk.signOut();
      } catch (err) {
        console.warn('[ClientShell] Falha ao encerrar sessão Clerk:', err);
      }
      window.location.href = "/login";
    }, 600);
  };

  return (
    <QueryClientProvider client={queryClient}>
      <GlobalStoreProvider>
        <GlobalToast />
        
        {!isStandalonePublicRoute && !isInitializing && userRole && <InstagramClientNavPill />}
        {!isStandalonePublicRoute && !isInitializing && userRole === 'client' && hasActiveProduct && (
          <ClientProjectChatWidget />
        )}

        <div className="flex flex-1 w-full h-full relative">
          <VeronnaAmbientBackground />

          {/* Barra vertical de sidebar oculta — o sistema opera exclusivamente via barra de navegação horizontal (pílula) */}

          <motion.div 
            initial={!isStandalonePublicRoute ? { opacity: 0 } : false}
            animate={isInitializing && !isStandalonePublicRoute ? { opacity: 0 } : { opacity: 1 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="flex-1 flex flex-col h-full min-h-0 min-w-0 overflow-hidden relative z-10 w-full"
          >
            {!isStandalonePublicRoute && userRole && !isSidebarHidden && (
              <AppHeader handleLogout={handleLogout} userRole={userRole} />
            )}

            <main
              className={`flex-1 min-h-0 min-w-0 overflow-hidden flex flex-col ${
                isStandalonePublicRoute || isSidebarHidden
                  ? "p-0"
                  : pathname === "/" || pathname === "/agenda"
                    ? "px-3 md:px-10 pt-[calc(3.5rem+env(safe-area-inset-top,0px))] md:pt-4 pb-[calc(5.25rem+env(safe-area-inset-bottom,0px))] md:py-5"
                    : userRole && ["admin", "gestor", "colaborador"].includes(userRole)
                      ? "px-3.5 md:px-12 pt-[calc(0.875rem+env(safe-area-inset-top,0px))] md:pt-4 pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))] md:py-8"
                      : "px-3.5 md:px-12 pt-[calc(3.5rem+env(safe-area-inset-top,0px))] md:pt-4 pb-[calc(5.75rem+env(safe-area-inset-bottom,0px))] md:py-8"
              }`}
            >
              <div
                className={
                  isStandalonePublicRoute || isSidebarHidden
                    ? isPublicLegalRoute
                      ? "w-full h-full min-w-0 overflow-y-auto overscroll-contain custom-scrollbar"
                      : "w-full h-full min-w-0 overflow-y-auto overscroll-contain"
                    : isMobileInternalScrollRoute
                      ? "flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden"
                      : isViewportLockedRoute
                        ? "flex-1 min-h-0 min-w-0 flex flex-col overflow-y-auto overscroll-contain md:overflow-hidden custom-scrollbar"
                        : "flex-1 min-h-0 min-w-0 overflow-y-auto overscroll-contain custom-scrollbar"
                }
              >
                {children}
              </div>
            </main>
          </motion.div>
        </div>
      </GlobalStoreProvider>
    </QueryClientProvider>
  );
}
