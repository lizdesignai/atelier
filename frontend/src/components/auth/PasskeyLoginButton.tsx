// src/components/auth/PasskeyLoginButton.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { Fingerprint, Loader2, ScanFace } from 'lucide-react';
import {
  authenticateWithBiometric,
  isPlatformBiometricAvailable,
} from '@/lib/auth/passkeyClient';

interface PasskeyLoginButtonProps {
  emailHint?: string;
  disabled?: boolean;
  onSuccess: (destination: string) => void;
  onError?: (message: string) => void;
}

export function PasskeyLoginButton({
  emailHint,
  disabled = false,
  onSuccess,
  onError,
}: PasskeyLoginButtonProps) {
  const [supported, setSupported] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    isPlatformBiometricAvailable()
      .then((ok) => {
        if (active) setSupported(ok);
      })
      .catch(() => {
        if (active) setSupported(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (!supported) return null;

  const handleClick = async () => {
    if (busy || disabled) return;
    setBusy(true);
    try {
      const result = await authenticateWithBiometric(emailHint);
      onSuccess(result.redirectUrl || '/home');
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Não foi possível validar sua biometria.';
      onError?.(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full flex flex-col gap-3 mt-1">
      <div className="flex items-center gap-3 w-full">
        <span className="flex-1 h-px bg-[var(--color-atelier-grafite)]/10" />
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-atelier-grafite)]/40">
          ou biometria
        </span>
        <span className="flex-1 h-px bg-[var(--color-atelier-grafite)]/10" />
      </div>

      <button
        type="button"
        disabled={disabled || busy}
        onClick={() => void handleClick()}
        className="w-full h-12 rounded-2xl border border-[var(--color-atelier-grafite)]/16 bg-transparent hover:bg-[var(--color-atelier-grafite)]/[0.04] hover:border-[var(--color-atelier-terracota)]/45 flex items-center justify-center gap-2 text-xs font-semibold text-[var(--color-atelier-grafite)] transition-all active:scale-[0.98] disabled:opacity-50 cursor-pointer"
      >
        {busy ? (
          <Loader2 size={15} className="animate-spin" />
        ) : (
          <span className="inline-flex items-center gap-1 text-[var(--tess-accent-text)]">
            <ScanFace size={15} strokeWidth={1.7} />
            <Fingerprint size={15} strokeWidth={1.7} />
          </span>
        )}
        <span>{busy ? 'Validando...' : 'Entrar com Face ID / Digital'}</span>
      </button>
    </div>
  );
}
