// src/lib/identity/clerkOriginGuard.ts
// Guard puro e Edge-safe para validar paridade entre chaves Clerk (pk_/sk_), host e JWT_SECRET.

export type ClerkCompatibilityReason =
  | 'missing_key'
  | 'dev_key'
  | 'domain_match'
  | 'domain_mismatch';

export type ClerkKeyMode = 'live' | 'test' | 'invalid' | 'missing';

export type ClerkServerReadinessReason =
  | ClerkCompatibilityReason
  | 'missing_secret_key'
  | 'invalid_secret_key'
  | 'key_mode_mismatch';

export interface ClerkHostCompatibility {
  enabled: boolean;
  reason: ClerkCompatibilityReason;
  expectedDomain: string | null;
  actualHost: string | null;
}

export interface ClerkServerReadiness {
  enabled: boolean;
  reason: ClerkServerReadinessReason;
  expectedDomain: string | null;
  actualHost: string | null;
  publishableMode: ClerkKeyMode;
  secretMode: ClerkKeyMode;
}

export interface JwtSecretReadiness {
  ready: boolean;
  reason: 'ok' | 'jwt_secret_missing' | 'jwt_secret_too_short';
}

const loggedMisconfigs = new Set<string>();

function decodeBase64Utf8(payload: string): string | null {
  try {
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
    const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
    const b64 = `${normalized}${pad}`;
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(b64, 'base64').toString('utf8');
    }
    if (typeof atob === 'function') {
      return atob(b64);
    }
    return null;
  } catch {
    return null;
  }
}

export function decodeClerkPublishableHost(publishableKey: string): string | null {
  const trimmed = publishableKey.trim();
  const match = trimmed.match(/^pk_(?:live|test)_([A-Za-z0-9+/=_-]+)$/);
  if (!match) return null;
  const decoded = decodeBase64Utf8(match[1]);
  if (!decoded) return null;
  const host = decoded.replace(/\$$/, '').trim().toLowerCase();
  return host && host.includes('.') ? host : null;
}

export function extractRootDomainFromClerkHost(clerkHost: string): string {
  const clean = clerkHost.trim().toLowerCase();
  if (clean.startsWith('clerk.')) return clean.slice('clerk.'.length);
  if (clean.startsWith('accounts.')) return clean.slice('accounts.'.length);
  return clean;
}

function normalizeHostHeader(hostHeader: string | null | undefined): string | null {
  if (!hostHeader || typeof hostHeader !== 'string') return null;
  const first = hostHeader.split(',')[0]?.trim().toLowerCase() || '';
  if (!first) return null;
  const withoutPort = first.replace(/:\d+$/, '');
  return withoutPort || null;
}

export function checkClerkHostCompatibility(
  publishableKey: string | undefined,
  hostHeader: string | null | undefined,
): ClerkHostCompatibility {
  const actualHost = normalizeHostHeader(hostHeader);
  const key = (publishableKey || '').trim();

  if (!key) {
    return { enabled: false, reason: 'missing_key', expectedDomain: null, actualHost };
  }

  if (key.startsWith('pk_test_')) {
    return { enabled: true, reason: 'dev_key', expectedDomain: null, actualHost };
  }

  if (key.startsWith('pk_live_')) {
    const clerkHost = decodeClerkPublishableHost(key);
    const expectedDomain = clerkHost ? extractRootDomainFromClerkHost(clerkHost) : null;

    if (!actualHost) {
      return { enabled: true, reason: 'domain_match', expectedDomain, actualHost: null };
    }

    const match = Boolean(
      expectedDomain &&
        (actualHost === expectedDomain || actualHost.endsWith(`.${expectedDomain}`)),
    );

    return {
      enabled: match,
      reason: match ? 'domain_match' : 'domain_mismatch',
      expectedDomain,
      actualHost,
    };
  }

  return { enabled: false, reason: 'missing_key', expectedDomain: null, actualHost };
}

export function getClerkKeyMode(
  key: string | undefined,
  prefix: 'pk' | 'sk',
): ClerkKeyMode {
  const trimmed = (key || '').trim();
  if (!trimmed) return 'missing';
  if (trimmed.startsWith(`${prefix}_live_`)) return 'live';
  if (trimmed.startsWith(`${prefix}_test_`)) return 'test';
  return 'invalid';
}

export function checkClerkServerReadiness(params: {
  publishableKey?: string;
  secretKey?: string;
  hostHeader?: string | null;
}): ClerkServerReadiness {
  const hostCompat = checkClerkHostCompatibility(params.publishableKey, params.hostHeader);
  const publishableMode = getClerkKeyMode(params.publishableKey, 'pk');
  const secretMode = getClerkKeyMode(params.secretKey, 'sk');

  if (!hostCompat.enabled) {
    return { ...hostCompat, publishableMode, secretMode };
  }

  if (secretMode === 'missing') {
    return {
      ...hostCompat,
      enabled: false,
      reason: 'missing_secret_key',
      publishableMode,
      secretMode,
    };
  }

  if (secretMode === 'invalid') {
    return {
      ...hostCompat,
      enabled: false,
      reason: 'invalid_secret_key',
      publishableMode,
      secretMode,
    };
  }

  if (publishableMode !== secretMode) {
    return {
      ...hostCompat,
      enabled: false,
      reason: 'key_mode_mismatch',
      publishableMode,
      secretMode,
    };
  }

  return {
    ...hostCompat,
    enabled: true,
    publishableMode,
    secretMode,
  };
}

export function checkJwtSecretReadiness(
  env: Record<string, string | undefined> = process.env,
): JwtSecretReadiness {
  const secret = (env.JWT_SECRET || env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!secret) return { ready: false, reason: 'jwt_secret_missing' };
  if (secret.length < 16) return { ready: false, reason: 'jwt_secret_too_short' };
  return { ready: true, reason: 'ok' };
}

export function logAuthEnvMisconfigurationOnce(
  scope: string,
  detail: Record<string, string | boolean | null | undefined>,
): void {
  const signature = `${scope}:${JSON.stringify(detail)}`;
  if (loggedMisconfigs.has(signature)) return;
  loggedMisconfigs.add(signature);
  console.error('[auth/env-guard]', scope, detail);
}
