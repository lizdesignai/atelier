// src/components/auth/PasswordLoginStep.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck } from 'lucide-react';
import { queryClient } from '@/lib/queryClient';

const REMEMBERED_EMAIL_KEY = 'atelier_remembered_email';

interface PasswordLoginStepProps {
  email: string;
  onChangeEmail: (value: string) => void;
  onSuccess: (destination: string) => void;
  onError?: (message: string | null) => void;
  showBackLink?: boolean;
  onBackToClerk?: () => void;
}

export function PasswordLoginStep({
  email,
  onChangeEmail,
  onSuccess,
  onError,
  showBackLink = false,
  onBackToClerk,
}: PasswordLoginStepProps) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');

  useEffect(() => {
    if (email.trim()) return;
    try {
      const saved = window.localStorage.getItem(REMEMBERED_EMAIL_KEY);
      if (saved) onChangeEmail(saved);
    } catch (err) {
      console.warn('[PasswordLoginStep] localStorage indisponível:', err);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const reportError = (message: string | null) => {
    setLocalError(message);
    onError?.(message);
  };

  const finalizeSession = (body: any, submittedEmail: string) => {
    try {
      if (rememberMe) {
        window.localStorage.setItem(REMEMBERED_EMAIL_KEY, submittedEmail);
      } else {
        window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
      }
    } catch (err) {
      console.warn('[PasswordLoginStep] Falha ao persistir e-mail:', err);
    }
    if (body?.user) {
      queryClient.setQueryData(['session'], { authenticated: true, ...body });
    }
    queryClient.invalidateQueries();
    onSuccess(body?.redirectUrl || '/home');
  };

  const handleSubmitCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      reportError('Informe seu e-mail e senha de acesso.');
      return;
    }

    setBusy(true);
    reportError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email: cleanEmail, password, rememberMe }),
        signal: AbortSignal.timeout(15000),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body?.error || 'Não foi possível entrar. Verifique seus dados.');
      }
      if (body?.mfaRequired && body?.mfaToken) {
        setMfaToken(String(body.mfaToken));
        setBusy(false);
        return;
      }
      finalizeSession(body, cleanEmail);
    } catch (err) {
      reportError(err instanceof Error ? err.message : 'Erro ao autenticar.');
      setBusy(false);
    }
  };

  const handleSubmitMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = mfaCode.replace(/\D/g, '');
    if (cleanCode.length < 6 || !mfaToken) {
      reportError('Informe o código de 6 dígitos do autenticador.');
      return;
    }

    setBusy(true);
    reportError(null);
    try {
      const res = await fetch('/api/auth/login/mfa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ mfaToken, code: cleanCode, rememberMe }),
        signal: AbortSignal.timeout(15000),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body?.error || 'Código inválido ou expirado.');
      }
      finalizeSession(body, email.trim().toLowerCase());
    } catch (err) {
      reportError(err instanceof Error ? err.message : 'Erro ao validar MFA.');
      setBusy(false);
    }
  };

  if (mfaToken) {
    return (
      <form onSubmit={handleSubmitMfa} className="w-full space-y-3.5">
        {!onError && localError && (
          <div className="rounded-2xl px-3.5 py-2.5 text-xs bg-[var(--color-veronna-bordo)]/10 text-[var(--color-veronna-bordo)] border border-[var(--color-veronna-bordo)]/20">
            {localError}
          </div>
        )}
        <div className="relative">
          <ShieldCheck
            size={16}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--color-atelier-grafite)]/45 pointer-events-none"
          />
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={mfaCode}
            onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="000000"
            className="w-full h-12 rounded-2xl pl-11 pr-4 text-base md:text-sm tracking-[0.28em] text-center bg-[var(--color-atelier-grafite)]/[0.04] border border-[var(--panel-border)] text-[var(--color-atelier-grafite)] focus:outline-none focus:border-[var(--color-veronna-navy)]"
          />
        </div>
        <button
          type="submit"
          disabled={busy || mfaCode.length < 6}
          className="w-full h-12 rounded-2xl bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-[11px] font-bold uppercase tracking-[0.2em] flex items-center justify-center gap-2 hover:bg-[var(--color-veronna-royal)] transition disabled:opacity-55 cursor-pointer"
        >
          {busy ? <Loader2 size={15} className="animate-spin" /> : <ArrowRight size={15} />}
          <span>{busy ? 'Verificando...' : 'Confirmar código'}</span>
        </button>
        <button
          type="button"
          onClick={() => { setMfaToken(null); setMfaCode(''); reportError(null); }}
          className="w-full py-1.5 text-[11px] font-medium text-[var(--color-atelier-grafite)]/60 hover:text-[var(--color-atelier-grafite)] transition cursor-pointer"
        >
          Voltar para senha
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={handleSubmitCredentials} className="w-full space-y-3.5">
      {!onError && localError && (
        <div className="rounded-2xl px-3.5 py-2.5 text-xs bg-[var(--color-veronna-bordo)]/10 text-[var(--color-veronna-bordo)] border border-[var(--color-veronna-bordo)]/20">
          {localError}
        </div>
      )}

      <div className="relative">
        <Mail
          size={15}
          className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--color-atelier-grafite)]/45 pointer-events-none"
        />
        <input
          type="email"
          required
          value={email}
          onChange={(e) => onChangeEmail(e.target.value)}
          placeholder="seu@email.com"
          autoComplete="email"
          className="w-full h-12 rounded-2xl pl-11 pr-4 text-base md:text-sm bg-[var(--color-atelier-grafite)]/[0.04] border border-[var(--panel-border)] text-[var(--color-atelier-grafite)] focus:outline-none focus:border-[var(--color-veronna-navy)] transition-colors"
        />
      </div>

      <div className="relative">
        <Lock
          size={15}
          className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--color-atelier-grafite)]/45 pointer-events-none"
        />
        <input
          type={showPassword ? 'text' : 'password'}
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Sua senha"
          autoComplete="current-password"
          className="w-full h-12 rounded-2xl pl-11 pr-11 text-base md:text-sm bg-[var(--color-atelier-grafite)]/[0.04] border border-[var(--panel-border)] text-[var(--color-atelier-grafite)] focus:outline-none focus:border-[var(--color-veronna-navy)] transition-colors"
        />
        <button
          type="button"
          onClick={() => setShowPassword((prev) => !prev)}
          aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
          className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-[var(--color-atelier-grafite)]/50 hover:text-[var(--color-atelier-grafite)] transition cursor-pointer"
        >
          {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>
      </div>

      <label className="flex items-center gap-2.5 px-1 py-0.5 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={rememberMe}
          onChange={(e) => setRememberMe(e.target.checked)}
          className="w-4 h-4 rounded border border-[var(--panel-border)] accent-[var(--color-veronna-navy)] cursor-pointer"
        />
        <span className="text-[12px] text-[var(--color-atelier-grafite)]/75">
          Manter conectado neste dispositivo (30 dias)
        </span>
      </label>

      <button
        type="submit"
        disabled={busy}
        className="w-full h-12 mt-1 rounded-2xl bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-[11px] font-bold uppercase tracking-[0.2em] flex items-center justify-center gap-2 hover:bg-[var(--color-veronna-royal)] transition disabled:opacity-55 cursor-pointer"
      >
        {busy ? <Loader2 size={15} className="animate-spin" /> : <ArrowRight size={15} />}
        <span>{busy ? 'Autenticando...' : 'Entrar com senha'}</span>
      </button>

      {showBackLink && onBackToClerk && (
        <button
          type="button"
          onClick={onBackToClerk}
          className="w-full pt-1 flex items-center justify-center gap-1.5 text-[11.5px] font-medium text-[var(--color-atelier-grafite)]/60 hover:text-[var(--color-veronna-navy)] transition cursor-pointer"
        >
          <ArrowLeft size={13} />
          <span>Voltar para Google ou código por e-mail</span>
        </button>
      )}
    </form>
  );
}
