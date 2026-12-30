import { beforeEach, describe, expect, it } from 'vitest';
import {
  SESSION_REMEMBER_MAX_AGE,
  SESSION_SHORT_MAX_AGE,
  SESSION_SLIDING_REFRESH_AFTER_SECONDS,
  generateToken,
  getSessionCookieOptions,
  shouldRefreshSessionToken,
  verifyToken,
} from '../../auth';

describe('sessionPersistence (rememberMe & sliding refresh)', () => {
  beforeEach(() => {
    process.env.JWT_SECRET = 'super-secret-jwt-key-for-unit-tests-1234';
  });

  it('gera token de 30 dias quando rememberMe=true (padrão)', async () => {
    const token = await generateToken(
      { sub: 'u1', email: 'liz@studioveronna.com.br', role: 'admin' },
      'session',
      { rememberMe: true }
    );
    const payload = await verifyToken(token);
    expect(payload.remember).toBe(true);
    expect(payload.type).toBe('session');
    expect(payload.exp! - payload.iat!).toBe(SESSION_REMEMBER_MAX_AGE);
  });

  it('gera token curto de 24h quando rememberMe=false', async () => {
    const token = await generateToken(
      { sub: 'u1', email: 'liz@studioveronna.com.br', role: 'admin' },
      'session',
      { rememberMe: false }
    );
    const payload = await verifyToken(token);
    expect(payload.remember).toBe(false);
    expect(payload.exp! - payload.iat!).toBe(SESSION_SHORT_MAX_AGE);
  });

  it('preserva flag remember no token temporário mfa_pending', async () => {
    const mfaToken = await generateToken(
      { sub: 'u1', email: 'liz@studioveronna.com.br', role: 'admin', remember: false },
      'mfa_pending'
    );
    const payload = await verifyToken(mfaToken);
    expect(payload.type).toBe('mfa_pending');
    expect(payload.remember).toBe(false);
  });

  it('configura maxAge do cookie conforme rememberMe', () => {
    expect(getSessionCookieOptions(true, { rememberMe: true }).maxAge).toBe(
      SESSION_REMEMBER_MAX_AGE
    );
    expect(getSessionCookieOptions(true, { rememberMe: false }).maxAge).toBe(
      SESSION_SHORT_MAX_AGE
    );
    expect(getSessionCookieOptions(true).maxAge).toBe(SESSION_REMEMBER_MAX_AGE);
  });

  it('aplica regra de sliding refresh apenas para sessões persistentes >= 24h', () => {
    const now = 1_700_100_000;
    expect(
      shouldRefreshSessionToken(
        { type: 'session', remember: true, iat: now - SESSION_SLIDING_REFRESH_AFTER_SECONDS + 10 },
        now
      )
    ).toBe(false);

    expect(
      shouldRefreshSessionToken(
        { type: 'session', remember: true, iat: now - SESSION_SLIDING_REFRESH_AFTER_SECONDS },
        now
      )
    ).toBe(true);

    expect(
      shouldRefreshSessionToken(
        { type: 'session', remember: false, iat: now - SESSION_SLIDING_REFRESH_AFTER_SECONDS * 2 },
        now
      )
    ).toBe(false);

    expect(
      shouldRefreshSessionToken(
        { type: 'mfa_pending', remember: true, iat: now - SESSION_SLIDING_REFRESH_AFTER_SECONDS * 2 },
        now
      )
    ).toBe(false);
  });
});
