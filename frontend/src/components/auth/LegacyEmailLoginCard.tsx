// src/components/auth/LegacyEmailLoginCard.tsx
'use client';

import React, { useState } from 'react';
import { PasskeyLoginButton } from './PasskeyLoginButton';
import { PasswordLoginStep } from './PasswordLoginStep';

interface LegacyEmailLoginCardProps {
  onSuccess: (destination: string) => void;
  expectedDomain: string | null;
  actualHost: string | null;
}

export function LegacyEmailLoginCard({
  onSuccess,
  expectedDomain,
  actualHost,
}: LegacyEmailLoginCardProps) {
  const [email, setEmail] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  return (
    <div className="bg-[var(--panel-bg)] backdrop-blur-3xl border border-[var(--panel-border)] p-7 sm:p-8 md:p-10 rounded-[2.5rem] shadow-[inset_0_1px_1px_0_var(--color-glass-specular),0_30px_80px_rgba(13,29,48,0.14)]">
      <div className="text-center mb-7">
        <img
          src="/images/simbolo-veronna.svg"
          alt="Studio Veronna"
          className="w-10 h-10 mx-auto mb-4 object-contain"
        />
        <span className="text-[10px] font-bold uppercase tracking-[0.26em] text-[var(--color-atelier-grafite)]/50">
          Atelier · Acesso Editorial
        </span>
        <h1 className="font-elegant text-4xl text-[var(--color-atelier-grafite)] mt-1">
          Entrar no <span className="text-[var(--color-veronna-navy)] italic">Studio.</span>
        </h1>
      </div>

      {expectedDomain && (
        <div className="mb-4 rounded-2xl px-3.5 py-2.5 text-[11px] leading-relaxed bg-[var(--color-veronna-navy)]/[0.07] text-[var(--color-atelier-grafite)]/80 border border-[var(--color-veronna-navy)]/15">
          Login social Clerk (<code>pk_live_</code>) ativo apenas em{' '}
          <strong>*.{expectedDomain}</strong>
          {actualHost ? ` (host atual: ${actualHost})` : ''}. Use seu e-mail e senha abaixo ou configure <code>pk_test_</code> para dev/preview.
        </div>
      )}

      {errorMsg && (
        <div className="mb-4 rounded-2xl px-3.5 py-2.5 text-xs bg-[var(--color-veronna-bordo)]/10 text-[var(--color-veronna-bordo)] border border-[var(--color-veronna-bordo)]/20">
          {errorMsg}
        </div>
      )}

      <PasswordLoginStep
        email={email}
        onChangeEmail={setEmail}
        onSuccess={onSuccess}
        onError={setErrorMsg}
      />

      <div className="mt-3">
        <PasskeyLoginButton
          emailHint={email}
          disabled={false}
          onSuccess={onSuccess}
          onError={setErrorMsg}
        />
      </div>
    </div>
  );
}
