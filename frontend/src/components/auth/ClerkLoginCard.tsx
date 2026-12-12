'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, Loader2, Mail } from 'lucide-react';
import { useAuth, useClerk, useSignIn, useSignUp } from '@clerk/nextjs';
import { queryClient } from '@/lib/queryClient';
import {
  resolveActiveProviders,
  resolveConfiguredProviders,
  type OAuthStrategyKey,
} from './oauthProviders';
import { ClerkOtpForm } from './ClerkOtpForm';

function translateClerkMessage(msg: string): string {
  if (msg.includes('does not match one of the allowed values for parameter strategy')) {
    return 'Este provedor social ainda não está ativado na instância do Clerk. Entre com seu e-mail abaixo.';
  }
  return msg;
}

function readErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object') {
    const rec = err as Record<string, unknown>;
    if (typeof rec.longMessage === 'string' && rec.longMessage) return translateClerkMessage(rec.longMessage);
    if (typeof rec.message === 'string' && rec.message) return translateClerkMessage(rec.message);
    if (Array.isArray(rec.errors) && rec.errors[0] && typeof rec.errors[0] === 'object') {
      const first = rec.errors[0] as Record<string, unknown>;
      if (typeof first.longMessage === 'string' && first.longMessage) return translateClerkMessage(first.longMessage);
      if (typeof first.message === 'string' && first.message) return translateClerkMessage(first.message);
    }
  }
  return translateClerkMessage(err instanceof Error ? err.message : fallback);
}

export function ClerkLoginCard({ onSuccess }: { onSuccess: (destination: string) => void }) {
  const clerk = useClerk();
  const { isLoaded: authLoaded, isSignedIn } = useAuth();
  const { signIn, errors: signInErrors } = useSignIn();
  const { signUp } = useSignUp();

  const configuredProviders = useMemo(() => resolveConfiguredProviders(), []);
  const activeProviders = useMemo(
    () => (clerk.loaded ? resolveActiveProviders(configuredProviders, clerk) : []),
    [configuredProviders, clerk, clerk.loaded],
  );
  const [email, setEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [flowMode, setFlowMode] = useState<'email' | 'otp'>('email');
  const [otpOrigin, setOtpOrigin] = useState<'sign_in' | 'sign_up'>('sign_in');
  const [busyProvider, setBusyProvider] = useState<string | null>(null);
  const [busySubmit, setBusySubmit] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const oauthTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isLocalLiveMismatch =
    typeof window !== 'undefined' &&
    window.location.hostname === 'localhost' &&
    (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || '').startsWith('pk_live_');

  useEffect(() => {
    return () => {
      if (oauthTimeoutRef.current) clearTimeout(oauthTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((v) => Math.max(0, v - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const bridgeSessionAndRedirect = async () => {
    const res = await fetch('/api/auth/clerk/session', { method: 'POST', credentials: 'include' });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || 'Não foi possível vincular sua conta ao Atelier.');
    if (body.user) queryClient.setQueryData(['session'], body);
    queryClient.invalidateQueries();
    onSuccess(body.redirectUrl || '/agenda');
  };

  useEffect(() => {
    if (!authLoaded || !isSignedIn) return;
    setBusySubmit(true);
    bridgeSessionAndRedirect().catch((err) => {
      setErrorMsg(readErrorMessage(err, 'Erro ao sincronizar sessão.'));
      setBusySubmit(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoaded, isSignedIn]);

  const handleOAuth = async (strategy: OAuthStrategyKey) => {
    if (!clerk.loaded) return;
    if (!activeProviders.some((p) => p.strategy === strategy)) {
      setErrorMsg('Este provedor social ainda não está ativado na instância do Clerk. Entre com seu e-mail abaixo.');
      return;
    }
    if (oauthTimeoutRef.current) clearTimeout(oauthTimeoutRef.current);
    setErrorMsg(null);
    setBusyProvider(strategy);

    try {
      if (!clerk.client) {
        throw new Error('Cliente Clerk ainda não inicializado.');
      }
      const callbackUrl = `${window.location.origin}/auth/callback`;
      oauthTimeoutRef.current = setTimeout(() => {
        setBusyProvider((current) => {
          if (current !== strategy) return current;
          setErrorMsg(
            'Este provedor social não redirecionou. Verifique se ele está ativado em SSO Connections no Clerk.'
          );
          return null;
        });
      }, 10000);

      await clerk.client.signIn.authenticateWithRedirect({
        strategy,
        redirectUrl: callbackUrl,
        redirectUrlComplete: callbackUrl,
      });
    } catch (err) {
      if (oauthTimeoutRef.current) clearTimeout(oauthTimeoutRef.current);
      setErrorMsg(readErrorMessage(err, 'Não foi possível iniciar o acesso social.'));
      setBusyProvider(null);
    }
  };

  const sendEmailCode = async (targetEmail: string) => {
    if (!signIn || !signUp) return;
    const { error } = await signIn.emailCode.sendCode({ emailAddress: targetEmail });
    if (!error) {
      setOtpOrigin('sign_in');
      setFlowMode('otp');
      setResendCooldown(30);
      return;
    }

    const code = (error as unknown as { code?: string })?.code;
    const msg = readErrorMessage(error, '');
    const isMissing =
      code === 'form_identifier_not_found' || /couldn.?t find|not found|does not exist/i.test(msg);
    if (!isMissing) throw new Error(msg || 'Não foi possível enviar o código de acesso.');

    const created = await signUp.create({ emailAddress: targetEmail });
    if (created.error) throw new Error(readErrorMessage(created.error, 'Não foi possível criar seu acesso.'));
    const sent = await signUp.verifications.sendEmailCode();
    if (sent.error) throw new Error(readErrorMessage(sent.error, 'Não foi possível enviar o código.'));
    setOtpOrigin('sign_up');
    setFlowMode('otp');
    setResendCooldown(30);
  };

  const handleSubmitEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!clean) return;
    setErrorMsg(null);
    setBusySubmit(true);
    try {
      await sendEmailCode(clean);
    } catch (err) {
      setErrorMsg(readErrorMessage(err, 'Erro ao enviar código por e-mail.'));
    } finally {
      setBusySubmit(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpCode.length < 6) {
      setErrorMsg('Informe o código de 6 dígitos enviado ao seu e-mail.');
      return;
    }
    setErrorMsg(null);
    setBusySubmit(true);
    try {
      if (otpOrigin === 'sign_in' && signIn) {
        const res = await signIn.emailCode.verifyCode({ code: otpCode });
        if (res.error) throw new Error(readErrorMessage(res.error, 'Código inválido ou expirado.'));
        if (signIn.status !== 'complete') throw new Error('Verificação adicional pendente.');
        const fin = await signIn.finalize();
        if (fin.error) throw new Error(readErrorMessage(fin.error, 'Não foi possível finalizar a sessão.'));
      } else if (signUp) {
        const res = await signUp.verifications.verifyEmailCode({ code: otpCode });
        if (res.error) throw new Error(readErrorMessage(res.error, 'Código inválido ou expirado.'));
        if (signUp.status !== 'complete') throw new Error('Não foi possível concluir o cadastro.');
        const fin = await signUp.finalize();
        if (fin.error) throw new Error(readErrorMessage(fin.error, 'Não foi possível ativar sua conta.'));
      }
      await bridgeSessionAndRedirect();
    } catch (err) {
      setErrorMsg(readErrorMessage(err, 'Não foi possível validar o código.'));
      setBusySubmit(false);
    }
  };

  const isReady = Boolean(authLoaded && clerk.loaded && signIn && signUp);
  const displayedError = errorMsg || (signInErrors?.global?.[0] ? readErrorMessage(signInErrors.global[0], '') : null);

  return (
    <div className="bg-[var(--panel-bg)] backdrop-blur-3xl border border-[var(--panel-border)] p-8 md:p-10 rounded-[2.75rem] shadow-[inset_0_1px_0_var(--color-glass-specular),0_30px_80px_rgba(13,29,48,0.16)] flex flex-col items-center">
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-12 h-12 mb-6"
      >
        <div className="absolute inset-0 bg-[var(--color-atelier-terracota)] blur-xl opacity-20" />
        <img src="/images/simbolo-veronna.svg" alt="Studio Veronna" className="w-full h-full object-contain relative z-10" />
      </motion.div>

      <div className="text-center mb-7 w-full">
        <h1 className="font-elegant text-4xl text-[var(--color-atelier-grafite)] tracking-tight leading-none">
          {flowMode === 'email' ? (
            <>Acesso ao <span className="text-[var(--color-atelier-terracota)] italic">Atelier.</span></>
          ) : (
            <>Código de <span className="text-[var(--color-atelier-terracota)] italic">Acesso.</span></>
          )}
        </h1>
        <p className="mt-2.5 text-[13px] text-[var(--color-atelier-grafite)]/65 leading-relaxed">
          {flowMode === 'email'
            ? 'Entre com sua conta vinculada ou acesse com seu e-mail.'
            : `Enviamos um código de 6 dígitos para ${email.trim()}.`}
        </p>
      </div>

      {isLocalLiveMismatch && (
        <div className="mb-4 w-full rounded-2xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-[11px] leading-snug text-amber-900 dark:text-amber-200">
          Chave <code className="font-mono font-bold">pk_live_</code> em localhost. Use chaves <code className="font-mono font-bold">pk_test_</code>/<code className="font-mono font-bold">sk_test_</code> no <code className="font-mono">.env.local</code>.
        </div>
      )}

      {displayedError && (
        <div className="mb-4 w-full rounded-2xl border border-[var(--color-veronna-bordo)]/25 bg-[var(--color-veronna-bordo)]/8 px-4 py-2.5 text-xs text-[var(--color-veronna-bordo)] text-center font-medium">
          {displayedError}
        </div>
      )}

      <AnimatePresence mode="wait">
        {flowMode === 'email' ? (
          <motion.div
            key="email-step"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className="w-full flex flex-col gap-5"
          >
            {activeProviders.length > 0 && (
              <>
                <div
                  className={`grid gap-2.5 w-full ${
                    activeProviders.length === 1
                      ? 'grid-cols-1'
                      : activeProviders.length === 2
                        ? 'grid-cols-2'
                        : 'grid-cols-3'
                  }`}
                >
                  {activeProviders.map((provider) => {
                    const isBusy = busyProvider === provider.strategy;
                    return (
                      <button
                        key={provider.strategy}
                        type="button"
                        disabled={!isReady || Boolean(busyProvider) || busySubmit}
                        onClick={() => handleOAuth(provider.strategy)}
                        className="h-12 rounded-2xl border border-[var(--color-atelier-grafite)]/10 bg-white/75 dark:bg-white/[0.06] hover:bg-white dark:hover:bg-white/[0.12] hover:border-[var(--color-atelier-terracota)]/40 flex items-center justify-center gap-2 text-xs font-semibold text-[var(--color-atelier-grafite)] transition-all shadow-2xs active:scale-[0.98] disabled:opacity-50 cursor-pointer"
                      >
                        {isBusy ? <Loader2 size={16} className="animate-spin" /> : provider.renderIcon()}
                        <span className={activeProviders.length === 1 ? 'inline' : 'hidden sm:inline'}>
                          {activeProviders.length === 1 ? `Continuar com ${provider.label}` : provider.label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-3 w-full">
                  <span className="flex-1 h-px bg-[var(--color-atelier-grafite)]/10" />
                  <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-atelier-grafite)]/40">
                    ou por e-mail
                  </span>
                  <span className="flex-1 h-px bg-[var(--color-atelier-grafite)]/10" />
                </div>
              </>
            )}

            <form onSubmit={handleSubmitEmail} className="w-full flex flex-col gap-3.5">
              <div className="relative group">
                <Mail
                  size={17}
                  strokeWidth={1.6}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--color-atelier-grafite)]/40 group-focus-within:text-[var(--color-atelier-terracota)] transition-colors pointer-events-none"
                />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu@email.com"
                  autoComplete="email"
                  className="w-full h-13 rounded-2xl bg-white/80 dark:bg-white/[0.06] border border-[var(--color-atelier-grafite)]/10 focus:bg-white dark:focus:bg-white/[0.1] focus:border-[var(--color-atelier-terracota)]/50 pl-11 pr-4 text-sm text-[var(--color-atelier-grafite)] outline-none transition-all shadow-2xs"
                />
              </div>

              <button
                type="submit"
                disabled={!isReady || busySubmit || Boolean(busyProvider)}
                className="w-full h-13 rounded-2xl bg-[var(--color-veronna-navy)] text-[#FAF7F2] hover:bg-[var(--color-atelier-terracota)] font-bold uppercase tracking-[0.2em] text-[11px] flex items-center justify-center gap-2.5 transition-all duration-300 shadow-[0_12px_26px_-8px_rgba(20,44,72,0.4)] hover:-translate-y-0.5 disabled:opacity-50 cursor-pointer"
              >
                {busySubmit ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Conectando...</span>
                  </>
                ) : (
                  <>
                    <span>Entrar</span>
                    <ArrowRight size={15} />
                  </>
                )}
              </button>
            </form>
          </motion.div>
        ) : (
          <ClerkOtpForm
            otpCode={otpCode}
            busySubmit={busySubmit}
            resendCooldown={resendCooldown}
            onChangeOtp={setOtpCode}
            onSubmit={handleVerifyOtp}
            onBack={() => {
              setFlowMode('email');
              setOtpCode('');
              setErrorMsg(null);
            }}
            onResend={async () => {
              setErrorMsg(null);
              setBusySubmit(true);
              try {
                await sendEmailCode(email.trim().toLowerCase());
              } catch (err) {
                setErrorMsg(readErrorMessage(err, 'Erro ao reenviar código.'));
              } finally {
                setBusySubmit(false);
              }
            }}
          />
        )}
      </AnimatePresence>

      <div id="clerk-captcha" className="mt-2" />
    </div>
  );
}
