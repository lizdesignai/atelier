'use client';

import React from 'react';

export type OAuthStrategyKey = 'oauth_google' | 'oauth_apple' | 'oauth_facebook' | 'oauth_microsoft';

export interface ProviderSpec {
  strategy: OAuthStrategyKey;
  label: string;
  renderIcon: () => React.ReactNode;
}

const PROVIDER_CATALOG: Record<OAuthStrategyKey, ProviderSpec> = {
  oauth_google: {
    strategy: 'oauth_google',
    label: 'Google',
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
        <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.24 1.25-.96 2.31-2.04 3.02l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.48 0-.72-.06-1.41-.19-2.08H12z" />
        <path fill="#34A853" d="M6.53 14.32l-.74.57-2.63 2.05C4.82 20.23 8.15 22.5 12 22.5c2.7 0 4.96-.89 6.62-2.42l-3.3-2.56c-.9.6-2.06.96-3.32.96-2.56 0-4.73-1.73-5.47-4.16z" />
        <path fill="#4A90E2" d="M3.16 7.06C2.42 8.53 2 10.21 2 12s.42 3.47 1.16 4.94l3.37-2.62c-.2-.6-.31-1.24-.31-1.92s.11-1.32.31-1.92L3.16 7.06z" />
        <path fill="#FBBC05" d="M12 5.52c1.47 0 2.79.51 3.83 1.5l2.87-2.87C16.95 2.53 14.7 1.5 12 1.5 8.15 1.5 4.82 3.77 3.16 7.06l3.37 2.62C7.27 7.25 9.44 5.52 12 5.52z" />
      </svg>
    ),
  },
  oauth_apple: {
    strategy: 'oauth_apple',
    label: 'Apple',
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
        <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
      </svg>
    ),
  },
  oauth_facebook: {
    strategy: 'oauth_facebook',
    label: 'Facebook',
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
        <path fill="#1877F2" d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073c0 6.026 4.388 11.02 10.125 11.927v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.514c-1.491 0-1.956.93-1.956 1.886v2.268h3.328l-.532 3.49h-2.796v8.437C19.612 23.093 24 18.099 24 12.073z" />
      </svg>
    ),
  },
  oauth_microsoft: {
    strategy: 'oauth_microsoft',
    label: 'Microsoft',
    renderIcon: () => (
      <svg viewBox="0 0 24 24" className="w-4 h-4" aria-hidden="true">
        <path fill="#F25022" d="M1 1h10v10H1z" />
        <path fill="#7FBA00" d="M13 1h10v10H13z" />
        <path fill="#00A4EF" d="M1 13h10v10H1z" />
        <path fill="#FFB900" d="M13 13h10v10H13z" />
      </svg>
    ),
  },
};

export function resolveConfiguredProviders(): ProviderSpec[] {
  const raw = (process.env.NEXT_PUBLIC_CLERK_OAUTH_PROVIDERS || 'oauth_google,oauth_apple,oauth_microsoft')
    .split(',')
    .map((s) => s.trim())
    .filter((s): s is OAuthStrategyKey => s in PROVIDER_CATALOG)
    .slice(0, 3);
  return raw.length > 0
    ? raw.map((key) => PROVIDER_CATALOG[key])
    : [PROVIDER_CATALOG.oauth_google, PROVIDER_CATALOG.oauth_apple, PROVIDER_CATALOG.oauth_microsoft];
}

interface ClerkUserSettingsShape {
  authenticatableSocialStrategies?: unknown;
  socialProviderStrategies?: unknown;
  social?: Record<string, { enabled?: boolean; authenticatable?: boolean; strategy?: string }>;
}

export function extractEnabledClerkOAuthStrategies(clerkInstance: unknown): Set<string> | null {
  const env = (clerkInstance as { __internal_environment?: { userSettings?: ClerkUserSettingsShape } } | null | undefined)
    ?.__internal_environment;
  const userSettings = env?.userSettings;
  if (!userSettings) return null;

  if (Array.isArray(userSettings.authenticatableSocialStrategies)) {
    return new Set(
      userSettings.authenticatableSocialStrategies.filter((s): s is string => typeof s === 'string'),
    );
  }

  if (Array.isArray(userSettings.socialProviderStrategies)) {
    return new Set(
      userSettings.socialProviderStrategies.filter((s): s is string => typeof s === 'string'),
    );
  }

  if (userSettings.social && typeof userSettings.social === 'object') {
    const enabled = new Set<string>();
    for (const entry of Object.values(userSettings.social)) {
      if (entry?.enabled && entry.authenticatable !== false && typeof entry.strategy === 'string') {
        enabled.add(entry.strategy);
      }
    }
    return enabled;
  }

  return new Set<string>();
}

export function resolveActiveProviders(
  configured: ProviderSpec[],
  clerkInstance: unknown,
): ProviderSpec[] {
  const enabledSet = extractEnabledClerkOAuthStrategies(clerkInstance);
  if (enabledSet === null) return [];
  return configured.filter((p) => enabledSet.has(p.strategy));
}
