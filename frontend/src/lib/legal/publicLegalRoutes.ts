// src/lib/legal/publicLegalRoutes.ts
// Definição pura das rotas públicas jurídicas (compatível com Edge Runtime e ClientShell).

export const LEGAL_CANONICAL_SLUGS = {
  terms: '/termos',
  privacy: '/privacidade',
} as const;

export const LEGAL_PUBLIC_ROUTES = [
  '/termos',
  '/termos-de-uso',
  '/privacidade',
  '/politica-de-privacidade',
  '/terms',
  '/privacy',
] as const;

export function isPublicLegalPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return LEGAL_PUBLIC_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}
