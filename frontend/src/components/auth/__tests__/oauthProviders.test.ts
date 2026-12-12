import { describe, expect, it } from 'vitest';
import {
  resolveActiveProviders,
  resolveConfiguredProviders,
} from '../oauthProviders';

describe('auth/oauthProviders', () => {
  const configured = resolveConfiguredProviders();

  it('retorna lista vazia quando environment do Clerk ainda nao foi carregado', () => {
    expect(resolveActiveProviders(configured, {})).toEqual([]);
    expect(resolveActiveProviders(configured, null)).toEqual([]);
  });

  it('retorna lista vazia quando producao nao possui estrategias sociais habilitadas', () => {
    const clerkProdEmpty = {
      __internal_environment: {
        userSettings: {
          authenticatableSocialStrategies: [],
        },
      },
    };
    expect(resolveActiveProviders(configured, clerkProdEmpty)).toEqual([]);
  });

  it('filtra apenas os provedores realmente habilitados em authenticatableSocialStrategies', () => {
    const clerkGoogleOnly = {
      __internal_environment: {
        userSettings: {
          authenticatableSocialStrategies: ['oauth_google'],
        },
      },
    };
    const active = resolveActiveProviders(configured, clerkGoogleOnly);
    expect(active.map(p => p.strategy)).toEqual(['oauth_google']);
  });

  it('suporta fallback via userSettings.social quando array nao esta presente', () => {
    const clerkLegacySocial = {
      __internal_environment: {
        userSettings: {
          social: {
            google: { enabled: true, authenticatable: true, strategy: 'oauth_google' },
            apple: { enabled: false, authenticatable: true, strategy: 'oauth_apple' },
            microsoft: { enabled: true, authenticatable: false, strategy: 'oauth_microsoft' },
          },
        },
      },
    };
    const active = resolveActiveProviders(configured, clerkLegacySocial);
    expect(active.map(p => p.strategy)).toEqual(['oauth_google']);
  });
});
