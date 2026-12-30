// src/lib/auth/passkeyClient.ts
'use client';

import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
} from '@simplewebauthn/browser';
import { queryClient } from '@/lib/queryClient';

export interface RegisteredPasskeyItem {
  id: string;
  label: string;
  device_type: string;
  backed_up: boolean;
  last_used_at: string | null;
  created_at: string;
}

export function isWebAuthnUsable(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.isSecureContext && browserSupportsWebAuthn());
}

export async function isPlatformBiometricAvailable(): Promise<boolean> {
  if (!isWebAuthnUsable()) return false;
  try {
    if (
      typeof PublicKeyCredential !== 'undefined' &&
      typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
    ) {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
    return false;
  } catch (err) {
    console.warn('[passkeyClient] Falha ao consultar autenticador de plataforma:', err);
    return false;
  }
}

export function detectDevicePasskeyLabel(): string {
  if (typeof navigator === 'undefined') return 'Este dispositivo';
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iPhone / iPad · Face ID';
  if (/Android/i.test(ua)) return 'Android · Biometria';
  if (/Macintosh|Mac OS X/i.test(ua)) return 'Mac · Touch ID';
  if (/Windows/i.test(ua)) return 'Windows Hello';
  return 'Este dispositivo';
}

function translateWebAuthnError(err: unknown): string {
  const name = (err as { name?: string } | null)?.name || '';
  if (name === 'NotAllowedError') return 'Validação biométrica cancelada ou expirada.';
  if (name === 'InvalidStateError') return 'Este dispositivo já está cadastrado.';
  if (name === 'SecurityError') return 'A biometria exige HTTPS ou localhost.';
  if (name === 'NotSupportedError') return 'Este navegador não suporta biometria nativa.';
  if (err instanceof Error && err.message) return err.message;
  return 'Não foi possível concluir a validação biométrica.';
}

export async function registerBiometricPasskey(customLabel?: string): Promise<RegisteredPasskeyItem> {
  const optRes = await fetch('/api/auth/passkey/register/options', {
    method: 'POST',
    credentials: 'include',
  });
  const optJson = await optRes.json().catch(() => ({}));
  if (!optRes.ok || !optJson?.options || !optJson?.challengeId) {
    throw new Error(optJson?.error || 'Não foi possível iniciar o cadastro biométrico.');
  }

  let attestation;
  try {
    attestation = await startRegistration({ optionsJSON: optJson.options });
  } catch (err) {
    throw new Error(translateWebAuthnError(err));
  }

  const label = (customLabel || detectDevicePasskeyLabel()).trim().slice(0, 80);
  const verRes = await fetch('/api/auth/passkey/register/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({
      challengeId: optJson.challengeId,
      response: attestation,
      label,
    }),
  });
  const verJson = await verRes.json().catch(() => ({}));
  if (!verRes.ok || !verJson?.passkey) {
    throw new Error(verJson?.error || 'Não foi possível validar o dispositivo.');
  }
  return verJson.passkey as RegisteredPasskeyItem;
}

export async function authenticateWithBiometric(_emailHint?: string): Promise<{
  authenticated: true;
  redirectUrl: string;
  user: Record<string, unknown>;
}> {
  void _emailHint;
  const optRes = await fetch('/api/auth/passkey/authenticate/options', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({}),
  });
  const optJson = await optRes.json().catch(() => ({}));
  if (!optRes.ok || !optJson?.options || !optJson?.challengeId) {
    throw new Error(optJson?.error || 'Não foi possível iniciar a validação biométrica.');
  }

  let assertion;
  try {
    assertion = await startAuthentication({ optionsJSON: optJson.options });
  } catch (err) {
    throw new Error(translateWebAuthnError(err));
  }

  const verRes = await fetch('/api/auth/passkey/authenticate/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({
      challengeId: optJson.challengeId,
      response: assertion,
    }),
  });
  const verJson = await verRes.json().catch(() => ({}));
  if (!verRes.ok || !verJson?.authenticated) {
    throw new Error(verJson?.error || 'Biometria não reconhecida. Tente novamente ou use e-mail.');
  }

  if (verJson.user) {
    queryClient.setQueryData(['session'], verJson);
  }
  queryClient.invalidateQueries();

  return verJson as {
    authenticated: true;
    redirectUrl: string;
    user: Record<string, unknown>;
  };
}
