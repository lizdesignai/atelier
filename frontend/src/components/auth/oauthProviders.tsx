'use client';

import React from 'react';

export type OAuthStrategyKey = 'oauth_google';

export interface ProviderSpec {
  strategy: OAuthStrategyKey;
  label: string;
  renderIcon: () => React.ReactNode;
}

const GOOGLE_PROVIDER: ProviderSpec = {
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
};

export function resolveConfiguredProviders(): ProviderSpec[] {
  return [GOOGLE_PROVIDER];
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
