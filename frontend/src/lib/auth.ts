// src/lib/auth.ts
// Módulo central de autenticação — JWT + Bcrypt + TOTP (Google Authenticator)
// ⚠️ Este arquivo usa Node.js APIs (bcryptjs) — NÃO importar no Edge Runtime (middleware).
//    Para verificação JWT no middleware, usar jose diretamente.

import { SignJWT, jwtVerify, type JWTPayload } from 'jose';
import bcrypt from 'bcryptjs';
import { TOTP, Secret } from 'otpauth';
import QRCode from 'qrcode';

// ============================================
// TIPOS
// ============================================

export interface AuthPayload extends JWTPayload {
  sub: string;
  email: string;
  role: string;
  type: 'session' | 'mfa_pending';
  remember?: boolean;
}

export interface SessionUser {
  id: string;
  email: string;
  role: string;
  nome: string | null;
  avatar_url: string | null;
  empresa: string | null;
  cargo: string | null;
  mfa_enabled: boolean;
}

// ============================================
// CONSTANTES
// ============================================

const BCRYPT_ROUNDS = 12;
const SESSION_REMEMBER_MAX_AGE = 60 * 60 * 24 * 30; // 30 dias em segundos
const SESSION_SHORT_MAX_AGE = 60 * 60 * 24; // 24 horas em segundos
const SESSION_SLIDING_REFRESH_AFTER_SECONDS = 60 * 60 * 24; // renova após 24h de uso
const JWT_EXPIRES_REMEMBER = '30d';
const JWT_EXPIRES_SHORT = '24h';
const MFA_TOKEN_EXPIRES_IN = '5m';
const COOKIE_NAME = 'atelier_session';
const COOKIE_MAX_AGE = SESSION_REMEMBER_MAX_AGE;

export function resolveJwtSecretString(
  env: Record<string, string | undefined> = process.env
): string {
  const secret = (env.JWT_SECRET || env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!secret || secret.length < 16) {
    throw new Error(
      'Configuração crítica ausente: defina JWT_SECRET (mínimo 16 caracteres) nas variáveis de ambiente do servidor.'
    );
  }
  return secret;
}

function getJwtSecret(): Uint8Array {
  return new TextEncoder().encode(resolveJwtSecretString(process.env));
}

// ============================================
// SENHA (BCRYPT)
// ============================================

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// ============================================
// JWT
// ============================================

export async function generateToken(
  payload: { sub: string; email: string; role: string; remember?: boolean },
  type: 'session' | 'mfa_pending' = 'session',
  options?: { rememberMe?: boolean }
): Promise<string> {
  const remember = options?.rememberMe ?? payload.remember ?? true;
  const expiresIn =
    type === 'mfa_pending'
      ? MFA_TOKEN_EXPIRES_IN
      : remember
        ? JWT_EXPIRES_REMEMBER
        : JWT_EXPIRES_SHORT;

  return new SignJWT({ ...payload, remember, type })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(getJwtSecret());
}

export function shouldRefreshSessionToken(
  payload: Pick<AuthPayload, 'type' | 'iat' | 'remember'>,
  nowSeconds: number = Math.floor(Date.now() / 1000)
): boolean {
  if (payload.type !== 'session') return false;
  if (payload.remember === false) return false;
  if (typeof payload.iat !== 'number' || !Number.isFinite(payload.iat)) return false;
  return nowSeconds - payload.iat >= SESSION_SLIDING_REFRESH_AFTER_SECONDS;
}

export async function verifyToken(token: string): Promise<AuthPayload> {
  const { payload } = await jwtVerify(token, getJwtSecret());
  return payload as AuthPayload;
}

// ============================================
// COOKIE HELPERS
// ============================================

export {
  COOKIE_NAME,
  COOKIE_MAX_AGE,
  SESSION_REMEMBER_MAX_AGE,
  SESSION_SHORT_MAX_AGE,
  SESSION_SLIDING_REFRESH_AFTER_SECONDS,
};

export function getSessionCookieOptions(
  isProduction: boolean = process.env.NODE_ENV === 'production',
  options?: { rememberMe?: boolean }
) {
  const remember = options?.rememberMe ?? true;
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: remember ? SESSION_REMEMBER_MAX_AGE : SESSION_SHORT_MAX_AGE,
  };
}

// ============================================
// MFA / TOTP (Google Authenticator)
// ============================================

export function generateMfaSecret(email: string): { secret: string; uri: string } {
  const totp = new TOTP({
    issuer: 'Atelier',
    label: email,
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: new Secret(),
  });

  return {
    secret: totp.secret.base32,
    uri: totp.toString(),
  };
}

export function verifyMfaCode(secret: string, code: string): boolean {
  const totp = new TOTP({
    issuer: 'Atelier',
    label: 'verify',
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: Secret.fromBase32(secret),
  });

  // window: 1 permite códigos do período anterior/seguinte (±30s de tolerância)
  const delta = totp.validate({ token: code, window: 1 });
  return delta !== null;
}

export async function generateMfaQrCode(uri: string): Promise<string> {
  return QRCode.toDataURL(uri, {
    width: 280,
    margin: 2,
    color: {
      dark: '#0D1D30',   // cor do grafite do Atelier
      light: '#FFFFFF',
    },
  });
}
