// src/lib/auth/__tests__/passkeyAuthenticateOptions.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest';

const queryMock = vi.fn();
const ensurePasskeySchemaMock = vi.fn();

vi.mock('@/lib/db', () => ({
  getDb: () => ({ query: queryMock }),
}));

vi.mock('@/lib/auth/passkeySchema', () => ({
  ensurePasskeySchema: (...args: unknown[]) => ensurePasskeySchemaMock(...args),
}));

import { POST } from '@/app/api/auth/passkey/authenticate/options/route';

describe('POST /api/auth/passkey/authenticate/options', () => {
  beforeEach(() => {
    queryMock.mockReset();
    ensurePasskeySchemaMock.mockReset();
    ensurePasskeySchemaMock.mockResolvedValue(undefined);
    queryMock.mockImplementation(async (sqlText: string) => {
      if (sqlText.includes('INSERT INTO public.passkey_challenges')) {
        return [{ id: '11111111-1111-4111-8111-111111111111' }];
      }
      return [];
    });
  });

  it('retorna desafio discoverable puro mesmo quando e-mail é enviado (anti-enumeração)', async () => {
    const req = new Request('https://atelier.studioveronna.com.br/api/auth/passkey/authenticate/options', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-forwarded-host': 'atelier.studioveronna.com.br',
        'x-forwarded-proto': 'https',
        origin: 'https://atelier.studioveronna.com.br',
      },
      body: JSON.stringify({ email: 'alguem@studioveronna.com.br' }),
    });

    const res = await POST(req);
    const json = (await res.json()) as {
      challengeId: string;
      options: { rpId: string; allowCredentials?: unknown[] };
    };

    expect(res.status).toBe(200);
    expect(json.challengeId).toBe('11111111-1111-4111-8111-111111111111');
    expect(json.options.rpId).toBe('atelier.studioveronna.com.br');
    expect(json.options.allowCredentials).toEqual([]);

    const executedSql = queryMock.mock.calls.map(([sql]) => String(sql));
    expect(executedSql.some((sql) => sql.includes('user_passkeys'))).toBe(false);
    expect(executedSql.some((sql) => sql.includes('profiles'))).toBe(false);
  });
});
