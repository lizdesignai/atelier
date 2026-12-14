import { describe, expect, it } from 'vitest';
import {
  resolveActiveProviders,
  resolveConfiguredProviders,
} from '../oauthProviders';

describe('auth/oauthProviders', () => {
  const configured = resolveConfiguredProviders();

  it('configura apenas Google (Gmail) como provedor OAuth', () => {
    expect(configured.map(p => p.strategy)).toEqual(['oauth_google']);
  });

  it('retorna lista vazia quando environment do Clerk ainda nao foi carregado ou Google esta inativo', () => {
    expect(resolveActiveProviders(configured, {})).toEqual([]);
    expect(resolveActiveProviders(configured, null)).toEqual([]);
    expect(
      resolveActiveProviders(configured, {
        __internal_environment: { userSettings: { authenticatableSocialStrategies: [] } },
      }),
    ).toEqual([]);
  });

  it('habilita apenas Google quando oauth_google esta ativo em authenticatableSocialStrategies', () => {
    const active = resolveActiveProviders(configured, {
      __internal_environment: {
        userSettings: {
          authenticatableSocialStrategies: ['oauth_google', 'oauth_apple', 'oauth_microsoft'],
        },
      },
    });
    expect(active.map(p => p.strategy)).toEqual(['oauth_google']);
  });

  it('suporta fallback via userSettings.social', () => {
    const active = resolveActiveProviders(configured, {
      __internal_environment: {
        userSettings: {
          social: {
            google: { enabled: true, authenticatable: true, strategy: 'oauth_google' },
            apple: { enabled: true, authenticatable: true, strategy: 'oauth_apple' },
          },
        },
      },
    });
    expect(active.map(p => p.strategy)).toEqual(['oauth_google']);
  });
});
