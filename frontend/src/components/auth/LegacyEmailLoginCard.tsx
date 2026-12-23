// src/components/auth/LegacyEmailLoginCard.tsx
'use client';

import React, { useState } from 'react';
import { ArrowRight, Loader2, Lock, Mail } from 'lucide-react';
import { queryClient } from '@/lib/queryClient';
import { PasskeyLoginButton } from './PasskeyLoginButton';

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
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setErrorMsg('Informe seu e-mail e senha de acesso.');
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body?.error || 'Não foi possível entrar. Verifique seus dados.');
      }
      if (body?.user) {
        queryClient.setQueryData(['session'], { authenticated: true, ...body });
      }
      queryClient.invalidateQueries();
      onSuccess(body?.redirectUrl || '/home');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao autenticar.');
      setBusy(false);
    }
  };

  return (
    <div className="bg-[var(--panel-bg)] backdrop-blur-3xl border border-[var(--panel-border)] p-8 md:p-10 rounded-[2.75rem] shadow-[inset_0_1px_1px_0_var(--color-glass-specular),0_30px_80px_rgba(13,29,48,0.14)]">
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

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="relative">
          <Mail size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--color-atelier-grafite)]/45" />
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="seu@email.com"
            autoComplete="email"
            className="w-full rounded-2xl pl-11 pr-4 py-3 text-sm bg-white/75 dark:bg-black/20 border border-[var(--color-atelier-grafite)]/15 text-[var(--color-atelier-grafite)] focus:outline-none focus:border-[var(--color-veronna-navy)]"
          />
        </div>

        <div className="relative">
          <Lock size={15} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--color-atelier-grafite)]/45" />
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Sua senha"
            autoComplete="current-password"
            className="w-full rounded-2xl pl-11 pr-4 py-3 text-sm bg-white/75 dark:bg-black/20 border border-[var(--color-atelier-grafite)]/15 text-[var(--color-atelier-grafite)] focus:outline-none focus:border-[var(--color-veronna-navy)]"
          />
        </div>

        <button
          type="submit"
          disabled={busy}
          className="w-full mt-2 rounded-2xl bg-[var(--color-veronna-navy)] text-[#FAF7F2] py-3.5 px-5 text-xs font-bold uppercase tracking-[0.2em] flex items-center justify-center gap-2 hover:bg-[var(--color-veronna-royal)] transition disabled:opacity-55 cursor-pointer"
        >
          {busy ? <Loader2 size={15} className="animate-spin" /> : <ArrowRight size={15} />}
          <span>{busy ? 'Autenticando...' : 'Entrar no Atelier'}</span>
        </button>
      </form>

      <div className="mt-3">
        <PasskeyLoginButton
          emailHint={email}
          disabled={busy}
          onSuccess={onSuccess}
          onError={setErrorMsg}
        />
      </div>
    </div>
  );
}
