// src/lib/auth/__tests__/passkeyServer.test.ts
import { describe, expect, it, vi } from 'vitest';
import {
  base64UrlToUint8Array,
  consumeChallenge,
  resolvePostLoginRedirect,
  resolveRpConfig,
  uint8ArrayToBase64Url,
  type SqlClient,
} from '../passkeyServer';

describe('passkeyServer', () => {
  it('resolve RP config corretamente para produção, proxy e localhost', () => {
    const prodReq = new Request('https://atelier.studioveronna.com.br/api/auth/passkey/authenticate/options', {
      headers: {
        'x-forwarded-host': 'atelier.studioveronna.com.br',
        'x-forwarded-proto': 'https',
        origin: 'https://atelier.studioveronna.com.br',
      },
    });
    expect(resolveRpConfig(prodReq)).toEqual({
      rpName: 'Atelier — Studio Veronna',
      rpID: 'atelier.studioveronna.com.br',
      expectedOrigin: 'https://atelier.studioveronna.com.br',
    });

    const localReq = new Request('http://localhost:3000/api/auth/passkey/register/options', {
      headers: {
        host: 'localhost:3000',
        origin: 'http://localhost:3000',
      },
    });
    expect(resolveRpConfig(localReq)).toEqual({
      rpName: 'Atelier — Studio Veronna',
      rpID: 'localhost',
      expectedOrigin: 'http://localhost:3000',
    });

    const spoofedReq = new Request('https://atelier.studioveronna.com.br/api/auth/passkey/authenticate/verify', {
      headers: {
        host: 'atelier.studioveronna.com.br',
        origin: 'https://evil.example.com',
      },
    });
    expect(resolveRpConfig(spoofedReq).expectedOrigin).toBe('https://atelier.studioveronna.com.br');
  });

  it('converte base64url <-> Uint8Array sem perda', () => {
    const input = new Uint8Array([1, 2, 3, 250, 251, 255]);
    const encoded = uint8ArrayToBase64Url(input);
    const decoded = base64UrlToUint8Array(encoded);
    expect(Array.from(decoded)).toEqual(Array.from(input));
  });

  it('consumeChallenge valida UUID e uso único atômico', async () => {
    const query = vi.fn().mockResolvedValueOnce([{ id: '11111111-1111-4111-8111-111111111111', challenge: 'abc', user_id: null }]);
    const sql = { query } as unknown as SqlClient;

    expect(await consumeChallenge(sql, { challengeId: 'invalido', flow: 'authenticate' })).toBeNull();
    expect(query).not.toHaveBeenCalled();

    const ok = await consumeChallenge(sql, {
      challengeId: '11111111-1111-4111-8111-111111111111',
      flow: 'authenticate',
    });
    expect(ok?.challenge).toBe('abc');
    expect(query).toHaveBeenCalledTimes(1);

    query.mockResolvedValueOnce([]);
    const reused = await consumeChallenge(sql, {
      challengeId: '11111111-1111-4111-8111-111111111111',
      flow: 'authenticate',
    });
    expect(reused).toBeNull();
  });

  it('resolvePostLoginRedirect segue RBAC e produto ativo', async () => {
    const query = vi.fn();
    const sql = { query } as unknown as SqlClient;

    expect(await resolvePostLoginRedirect(sql, { id: 'u-1', role: 'admin' })).toBe('/home');
    expect(await resolvePostLoginRedirect(sql, { id: 'u-2', role: 'colaborador' })).toBe('/home');
    expect(await resolvePostLoginRedirect(sql, { id: 'u-3', role: 'contador' })).toBe('/admin/financeiro');

    query.mockResolvedValueOnce([]);
    expect(await resolvePostLoginRedirect(sql, { id: 'u-4', role: 'client' })).toBe('/agenda');

    query.mockResolvedValueOnce([{ id: 'p-1', service_type: 'idv' }]);
    expect(await resolvePostLoginRedirect(sql, { id: 'u-5', role: 'client' })).toBe('/');
  });
});
