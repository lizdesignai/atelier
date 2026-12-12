// src/lib/identity/clerkOriginGuard.ts
// Guard puro para detectar incompatibilidade entre chaves pk_live_ do Clerk e o host da requisição.

export type ClerkCompatibilityReason =
  | 'missing_key'
  | 'dev_key'
  | 'domain_match'
  | 'domain_mismatch';

export interface ClerkHostCompatibility {
  enabled: boolean;
  reason: ClerkCompatibilityReason;
  expectedDomain: string | null;
  actualHost: string | null;
}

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
