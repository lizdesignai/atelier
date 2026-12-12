import { describe, expect, it } from 'vitest';
import {
  checkClerkHostCompatibility,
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
});
