import { describe, expect, it } from 'vitest';
import {
  checkClerkHostCompatibility,
  checkClerkServerReadiness,
  checkJwtSecretReadiness,
  decodeClerkPublishableHost,
  extractRootDomainFromClerkHost,
} from '../clerkOriginGuard';

function makeFakeClerkKey(prefix: 'pk_live_' | 'pk_test_', host: string): string {
  const b64 = Buffer.from(`${host}$`, 'utf8').toString('base64');
  return `${prefix}${b64}`;
}

describe('identity/clerkOriginGuard', () => {
  const liveStudioKey = makeFakeClerkKey('pk_live_', 'clerk.studioveronna.com.br');
  const testDevKey = makeFakeClerkKey('pk_test_', 'settled-owl-10.clerk.accounts.dev');

  it('decodifica o host da publishable key e extrai dominio raiz', () => {
    expect(decodeClerkPublishableHost(liveStudioKey)).toBe('clerk.studioveronna.com.br');
    expect(extractRootDomainFromClerkHost('clerk.studioveronna.com.br')).toBe('studioveronna.com.br');
    expect(extractRootDomainFromClerkHost('accounts.atelier.com.br')).toBe('atelier.com.br');
  });

  it('permite pk_live_ no dominio principal e subdominios autorizados', () => {
    const rootRes = checkClerkHostCompatibility(liveStudioKey, 'studioveronna.com.br');
    expect(rootRes.enabled).toBe(true);
    expect(rootRes.reason).toBe('domain_match');
    expect(rootRes.expectedDomain).toBe('studioveronna.com.br');

    const subRes = checkClerkHostCompatibility(liveStudioKey, 'atelier.studioveronna.com.br:443');
    expect(subRes.enabled).toBe(true);
    expect(subRes.reason).toBe('domain_match');
  });

  it('bloqueia pk_live_ em localhost e previews vercel.app para evitar erro 400 do Clerk', () => {
    const localRes = checkClerkHostCompatibility(liveStudioKey, 'localhost:3001');
    expect(localRes.enabled).toBe(false);
    expect(localRes.reason).toBe('domain_mismatch');
    expect(localRes.expectedDomain).toBe('studioveronna.com.br');
    expect(localRes.actualHost).toBe('localhost');

    const vercelRes = checkClerkHostCompatibility(liveStudioKey, 'atelier-v2-abc.vercel.app');
    expect(vercelRes.enabled).toBe(false);
    expect(vercelRes.reason).toBe('domain_mismatch');
  });

  it('permite pk_test_ em qualquer host e desabilita quando chave esta ausente', () => {
    const devRes = checkClerkHostCompatibility(testDevKey, 'localhost:3001');
    expect(devRes.enabled).toBe(true);
    expect(devRes.reason).toBe('dev_key');

    const missingRes = checkClerkHostCompatibility('', 'localhost:3001');
    expect(missingRes.enabled).toBe(false);
    expect(missingRes.reason).toBe('missing_key');
  });

  it('valida paridade entre publishableKey e secretKey no servidor', () => {
    const liveReady = checkClerkServerReadiness({
      publishableKey: liveStudioKey,
      secretKey: 'sk_live_fake_secret_for_test',
      hostHeader: 'atelier.studioveronna.com.br',
    });
    expect(liveReady.enabled).toBe(true);
    expect(liveReady.reason).toBe('domain_match');

    const mismatchLiveTest = checkClerkServerReadiness({
      publishableKey: liveStudioKey,
      secretKey: 'sk_test_fake_secret_for_test',
      hostHeader: 'atelier.studioveronna.com.br',
    });
    expect(mismatchLiveTest.enabled).toBe(false);
    expect(mismatchLiveTest.reason).toBe('key_mode_mismatch');

    const mismatchTestLive = checkClerkServerReadiness({
      publishableKey: testDevKey,
      secretKey: 'sk_live_fake_secret_for_test',
      hostHeader: 'localhost:3001',
    });
    expect(mismatchTestLive.enabled).toBe(false);
    expect(mismatchTestLive.reason).toBe('key_mode_mismatch');

    const missingSk = checkClerkServerReadiness({
      publishableKey: liveStudioKey,
      secretKey: '',
      hostHeader: 'atelier.studioveronna.com.br',
    });
    expect(missingSk.enabled).toBe(false);
    expect(missingSk.reason).toBe('missing_secret_key');

    const invalidSk = checkClerkServerReadiness({
      publishableKey: liveStudioKey,
      secretKey: 'invalid_key',
      hostHeader: 'atelier.studioveronna.com.br',
    });
    expect(invalidSk.enabled).toBe(false);
    expect(invalidSk.reason).toBe('invalid_secret_key');
  });

  it('valida prontidao de JWT_SECRET sem expor o valor', () => {
    expect(checkJwtSecretReadiness({})).toEqual({
      ready: false,
      reason: 'jwt_secret_missing',
    });
    expect(checkJwtSecretReadiness({ JWT_SECRET: 'curto' })).toEqual({
      ready: false,
      reason: 'jwt_secret_too_short',
    });
    expect(checkJwtSecretReadiness({ JWT_SECRET: 'segredo-jwt-valido-2026' })).toEqual({
      ready: true,
      reason: 'ok',
    });
    expect(
      checkJwtSecretReadiness({ SUPABASE_SERVICE_ROLE_KEY: 'fallback-service-key-2026' })
    ).toEqual({
      ready: true,
      reason: 'ok',
    });
  });
});
