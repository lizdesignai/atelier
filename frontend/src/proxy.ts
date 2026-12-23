// src/middleware.ts
// Middleware de autenticação + device detection.
// ⚠️ Roda em Edge Runtime — usar apenas jose (não importar lib/auth.ts que usa bcryptjs).

import { NextResponse } from 'next/server';
import type { NextFetchEvent, NextRequest } from 'next/server';
import { jwtVerify } from 'jose';
import { clerkMiddleware } from '@clerk/nextjs/server';
import {
  checkClerkServerReadiness,
  logAuthEnvMisconfigurationOnce,
} from '@/lib/identity/clerkOriginGuard';
import { LEGAL_PUBLIC_ROUTES } from '@/lib/legal/publicLegalRoutes';

const COOKIE_NAME = 'atelier_session';

// Rotas que NÃO requerem autenticação
const PUBLIC_ROUTES = [
  ...LEGAL_PUBLIC_ROUTES,
  '/login',
  '/sign-in',
  '/sign-up',
  '/auth/callback',
  '/api/auth/clerk/session',
  '/api/auth/login',
  '/api/auth/login/mfa',
  '/api/auth/passkey/authenticate',
  '/api/auth/me',
  '/api/auth/reset-password',
  '/api/auth/logout',
  '/api/forms',
  '/api/briefings',
  '/api/consultorias',
  '/api/cron',
  '/api/webhooks',
  '/api/public-onboarding',
  '/api/pesquisas',
  '/api/storage',
  '/api/bookings/receipt', // a rota valida token assinado (e-mail) ou sessão do dono/equipe
  '/api/sync-instagram',
  '/uploads',
];

function getJwtSecretBytes(): Uint8Array {
  const secret = (process.env.JWT_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!secret || secret.length < 16) {
    throw new Error(
      'Configuração crítica ausente: defina JWT_SECRET (mínimo 16 caracteres) no ambiente.'
    );
  }
  return new TextEncoder().encode(secret);
}

function isPublicRoute(pathname: string): boolean {
  return PUBLIC_ROUTES.some(route => pathname.startsWith(route));
}

function isStaticOrInternal(pathname: string): boolean {
  return (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/mobile') ||
    pathname.startsWith('/tablet') ||
    pathname.includes('.')
  );
}

async function legacyProxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Ignorar rotas internas, assets e arquivos estáticos
  if (isStaticOrInternal(pathname)) {
    return NextResponse.next();
  }

  // 2. Rotas públicas — permitir acesso direto
  if (isPublicRoute(pathname)) {
    // Se o usuário já está logado e tenta acessar /login, redirecionar
    if (pathname === '/login' || pathname === '/login/') {
      const token = request.cookies.get(COOKIE_NAME)?.value;
      if (token) {
        try {
          const { payload } = await jwtVerify(token, getJwtSecretBytes());
          if (payload.type === 'session') {
            const role = payload.role as string;
            const url = request.nextUrl.clone();
            url.pathname = role === 'client' ? '/' : role === 'contador' ? '/admin/financeiro' : '/home';
            return NextResponse.redirect(url);
          }
        } catch {
          // Token inválido — continuar para a página de login
        }
      }
    }

    return NextResponse.next();
  }

  // 3. Rotas de API — verificar cookie mas não redirecionar (retornar 401)
  if (pathname.startsWith('/api/')) {
    const token = request.cookies.get(COOKIE_NAME)?.value;
    if (!token) {
      return NextResponse.json({ error: 'Não autenticado.' }, { status: 401 });
    }

    try {
      const { payload } = await jwtVerify(token, getJwtSecretBytes());
      if (payload.type !== 'session') {
        return NextResponse.json({ error: 'Sessão inválida.' }, { status: 401 });
      }

      // Proteger rotas financeiras de API server-side
      if (pathname.startsWith('/api/finance')) {
        const isFin = payload.role === 'admin' || payload.role === 'gestor' || payload.role === 'contador';
        if (!isFin) {
          return NextResponse.json({ error: 'Acesso negado ao financeiro.' }, { status: 403 });
        }
      }

      return NextResponse.next();
    } catch {
      return NextResponse.json({ error: 'Sessão expirada.' }, { status: 401 });
    }
  }

  // 4. Rotas protegidas — verificar cookie e redirecionar para login
  const token = request.cookies.get(COOKIE_NAME)?.value;

  if (!token) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    return NextResponse.redirect(url);
  }

  try {
    const { payload } = await jwtVerify(token, getJwtSecretBytes());

    if (payload.type !== 'session') {
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      return NextResponse.redirect(url);
    }

    // 5. Proteção de rotas por role
    const role = payload.role as string;

    // Clientes não podem acessar /admin, /tessera nem /home
    if (
      role === 'client' &&
      (pathname.startsWith('/admin') ||
        pathname.startsWith('/tessera') ||
        pathname === '/home' ||
        pathname.startsWith('/home/'))
    ) {
      const url = request.nextUrl.clone();
      url.pathname = '/';
      return NextResponse.redirect(url);
    }

    // Apenas financeiro (admin, gestor, contador) pode acessar /admin/financeiro
    if (pathname.startsWith('/admin/financeiro')) {
      const isFin = role === 'admin' || role === 'gestor' || role === 'contador';
      if (!isFin) {
        const url = request.nextUrl.clone();
        url.pathname = role === 'client' ? '/' : '/home';
        return NextResponse.redirect(url);
      }
    }

    // Contador: acesso estritamente delimitado a financeiro, sintonia (fio), comunidade e configuracoes
    if (role === 'contador') {
      if (pathname === '/') {
        const url = request.nextUrl.clone();
        url.pathname = '/admin/financeiro';
        return NextResponse.redirect(url);
      }

      if (pathname.startsWith('/admin') || pathname.startsWith('/tessera')) {
        const isAllowed =
          pathname === '/admin/financeiro' ||
          pathname.startsWith('/admin/financeiro/') ||
          pathname === '/admin/fio' ||
          pathname.startsWith('/admin/fio/');
        if (!isAllowed) {
          const url = request.nextUrl.clone();
          url.pathname = '/admin/financeiro';
          return NextResponse.redirect(url);
        }
      }
    }

    // Admin/Gestor/Colaborador acessando / são redirecionados para /home (exceto em modo preview de cliente)
    if (
      (role === 'admin' || role === 'gestor' || role === 'colaborador') &&
      pathname === '/' &&
      !request.nextUrl.searchParams.has('previewClientId')
    ) {
      const url = request.nextUrl.clone();
      url.pathname = '/home';
      return NextResponse.redirect(url);
    }

    return NextResponse.next();
  } catch {
    // Token inválido ou expirado — redirecionar para login
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    const response = NextResponse.redirect(url);
    // Limpar o cookie inválido
    response.cookies.set(COOKIE_NAME, '', { maxAge: 0, path: '/' });
    return response;
  }
}

export const config = {
  matcher: [
    // Roda o middleware em todas as rotas, exceto estáticos e imagens
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};

// O Clerk valida e disponibiliza sua sessão; a aplicação mantém o guard legado
// até que cada API seja migrada para o principal unificado.
const clerkProxy = clerkMiddleware(async (_auth, request) => legacyProxy(request as NextRequest));

export function proxy(request: NextRequest, event: NextFetchEvent) {
  const readiness = checkClerkServerReadiness({
    publishableKey: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
    secretKey: process.env.CLERK_SECRET_KEY,
    hostHeader: request.headers.get('x-forwarded-host') || request.headers.get('host'),
  });
  if (!readiness.enabled) {
    if (
      readiness.reason === 'missing_secret_key' ||
      readiness.reason === 'invalid_secret_key' ||
      readiness.reason === 'key_mode_mismatch'
    ) {
      logAuthEnvMisconfigurationOnce('proxy', {
        reason: readiness.reason,
        publishableMode: readiness.publishableMode,
        secretMode: readiness.secretMode,
        actualHost: readiness.actualHost,
      });
    }
    return legacyProxy(request);
  }
  return clerkProxy(request, event);
}

export default proxy;
