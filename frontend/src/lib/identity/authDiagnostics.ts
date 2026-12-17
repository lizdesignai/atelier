// src/lib/identity/authDiagnostics.ts
// Classificação segura de falhas de autenticação sem expor segredos, SQL ou stack traces.

export interface AuthErrorDiagnostic {
  status: number;
  code: string;
  publicMessage: string;
}

const STALE_CLERK_CODES = new Set([
  'resource_not_found',
  'session_not_found',
  'authentication_invalid',
  'token_invalid',
  'client_not_found',
  'user_not_found',
]);

export function isPgUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  return (error as { code?: unknown }).code === '23505';
}

export function isStaleClerkSessionError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const rec = error as {
    status?: unknown;
    code?: unknown;
    errors?: Array<{ code?: unknown }>;
  };

  if (rec.status === 401 || rec.status === 404) {
    return true;
  }

  if (typeof rec.code === 'string' && STALE_CLERK_CODES.has(rec.code)) {
    return true;
  }

  if (Array.isArray(rec.errors)) {
    return rec.errors.some(
      (item) => typeof item?.code === 'string' && STALE_CLERK_CODES.has(item.code)
    );
  }

  return false;
}

export function classifyAuthError(error: unknown): AuthErrorDiagnostic {
  const rec =
    error && typeof error === 'object'
      ? (error as {
          code?: unknown;
          status?: unknown;
          clerkError?: unknown;
          message?: unknown;
        })
      : {};
  const message =
    error instanceof Error
      ? error.message
      : typeof rec.message === 'string'
        ? rec.message
        : '';

  if (message.includes('JWT_SECRET')) {
    return {
      status: 503,
      code: 'jwt_secret_missing',
      publicMessage: 'Serviço de autenticação temporariamente indisponível. Tente novamente em instantes.',
    };
  }

  if (rec.code === '42P01' || rec.code === '42703') {
    return {
      status: 503,
      code: 'db_schema_mismatch',
      publicMessage: 'Serviço em atualização. Tente novamente em instantes.',
    };
  }

  const isUpstreamStatus = typeof rec.status === 'number' && rec.status >= 500;
  const isNetworkFailure = /fetch failed|econnrefused|etimedout|enotfound/i.test(message);

  if (rec.clerkError === true || isUpstreamStatus || isNetworkFailure) {
    return {
      status: 502,
      code: 'clerk_upstream_error',
      publicMessage: 'Não foi possível validar sua conta no provedor de acesso. Tente novamente.',
    };
  }

  return {
    status: 500,
    code: 'auth_internal_error',
    publicMessage: 'Erro interno ao preparar sua sessão. Tente novamente.',
  };
}
