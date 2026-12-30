'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth, useClerk, useSignIn, useSignUp } from '@clerk/nextjs';
import { queryClient } from '@/lib/queryClient';
import {
  resolveActiveProviders,
  resolveConfiguredProviders,
  type OAuthStrategyKey,
} from './oauthProviders';
import { Lock } from 'lucide-react';
import { ClerkEmailStep } from './ClerkEmailStep';
import { ClerkOtpForm } from './ClerkOtpForm';
import { ClerkSignedInSyncState } from './ClerkSignedInSyncState';
import { PasskeyLoginButton } from './PasskeyLoginButton';
import { PasswordLoginStep } from './PasswordLoginStep';
import {
  BridgeSyncError,
  formatBridgeFailureMessage,
  readClerkErrorMessage,
  resolveBridgeFailureAction,
  shouldShowSignedInSyncView,
  type BridgeFailureInfo,
} from './clerkRecoveryState';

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
  const [flowMode, setFlowMode] = useState<'email' | 'otp' | 'password'>('email');
  const [otpOrigin, setOtpOrigin] = useState<'sign_in' | 'sign_up'>('sign_in');
  const [busyProvider, setBusyProvider] = useState<string | null>(null);
  const [busySubmit, setBusySubmit] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [bridgeError, setBridgeError] = useState<BridgeFailureInfo | null>(null);
  const oauthTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoClearedStaleRef = useRef(false);

  const showSignedInSync = shouldShowSignedInSyncView({ authLoaded, isSignedIn });
  const isLocalLiveMismatch =
    typeof window !== 'undefined' &&
    window.location.hostname === 'localhost' &&
    (process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || '').startsWith('pk_live_');

  useEffect(() => () => { if (oauthTimeoutRef.current) clearTimeout(oauthTimeoutRef.current); }, []);
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((v) => Math.max(0, v - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const clearSessionsAndReset = useCallback(async (notice?: string) => {
    setSigningOut(true);
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    await clerk.signOut().catch(() => {});
    setBridgeError(null);
    setErrorMsg(null);
    setOtpCode('');
    setFlowMode('email');
    setNoticeMsg(notice ?? null);
    setBusySubmit(false);
    setSigningOut(false);
  }, [clerk]);

  const runBridgeSync = useCallback(async () => {
    setBridgeError(null);
    setErrorMsg(null);
    setNoticeMsg(null);
    setBusySubmit(true);
    try {
      const res = await fetch('/api/auth/clerk/session', { method: 'POST', credentials: 'include' });
      const body = await res.json().catch(() => ({} as Record<string, any>));
      if (!res.ok) {
        throw new BridgeSyncError(
          body.error || 'Não foi possível vincular sua conta ao Atelier.',
          typeof body.code === 'string' ? body.code : null,
          res.status,
        );
      }
      if (body.user) queryClient.setQueryData(['session'], body);
      queryClient.invalidateQueries();
      onSuccess(body.redirectUrl || '/agenda');
    } catch (err) {
      const code = err instanceof BridgeSyncError ? err.code : null;
      const status = err instanceof BridgeSyncError ? err.status : undefined;
      const formatted = formatBridgeFailureMessage(code, readClerkErrorMessage(err, 'Erro ao sincronizar sessão.'));
      if (resolveBridgeFailureAction({ code, alreadyAutoCleared: autoClearedStaleRef.current }) === 'auto_sign_out') {
        autoClearedStaleRef.current = true;
        await clearSessionsAndReset(formatted);
        return;
      }
      setBridgeError({ message: formatted, code, status });
      setBusySubmit(false);
    }
  }, [onSuccess, clearSessionsAndReset]);

  useEffect(() => {
    if (showSignedInSync) void runBridgeSync();
  }, [showSignedInSync, runBridgeSync]);

  const handleOAuth = async (strategy: OAuthStrategyKey) => {
    if (!clerk.loaded) return;
    if (!activeProviders.some((p) => p.strategy === strategy)) {
      setErrorMsg('Este provedor social ainda não está ativado na instância do Clerk. Entre com seu e-mail abaixo.');
      return;
    }
    if (oauthTimeoutRef.current) clearTimeout(oauthTimeoutRef.current);
    setErrorMsg(null);
    setNoticeMsg(null);
    setBusyProvider(strategy);
    try {
      if (!clerk.client) throw new Error('Cliente Clerk ainda não inicializado.');
      const callbackUrl = `${window.location.origin}/auth/callback`;
      oauthTimeoutRef.current = setTimeout(() => {
        setBusyProvider((cur) => {
          if (cur !== strategy) return cur;
          setErrorMsg('Este provedor social não redirecionou. Verifique se ele está ativado em SSO Connections no Clerk.');
          return null;
        });
      }, 10000);
      await clerk.client.signIn.authenticateWithRedirect({ strategy, redirectUrl: callbackUrl, redirectUrlComplete: callbackUrl });
    } catch (err) {
      if (oauthTimeoutRef.current) clearTimeout(oauthTimeoutRef.current);
      setErrorMsg(readClerkErrorMessage(err, 'Não foi possível iniciar o acesso social.'));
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
    const msg = readClerkErrorMessage(error, '');
    if (code !== 'form_identifier_not_found' && !/couldn.?t find|not found|does not exist/i.test(msg)) {
      throw new Error(msg || 'Não foi possível enviar o código de acesso.');
    }
    const created = await signUp.create({ emailAddress: targetEmail });
    if (created.error) throw new Error(readClerkErrorMessage(created.error, 'Não foi possível criar seu acesso.'));
    const sent = await signUp.verifications.sendEmailCode();
    if (sent.error) throw new Error(readClerkErrorMessage(sent.error, 'Não foi possível enviar o código.'));
    setOtpOrigin('sign_up');
    setFlowMode('otp');
    setResendCooldown(30);
  };

  const handleSubmitEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!clean) return;
    setErrorMsg(null);
    setNoticeMsg(null);
    setBusySubmit(true);
    try {
      await sendEmailCode(clean);
    } catch (err) {
      setErrorMsg(readClerkErrorMessage(err, 'Erro ao enviar código por e-mail.'));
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
        if (res.error) throw new Error(readClerkErrorMessage(res.error, 'Código inválido ou expirado.'));
        if (signIn.status !== 'complete') throw new Error('Verificação adicional pendente.');
        const fin = await signIn.finalize();
        if (fin.error) throw new Error(readClerkErrorMessage(fin.error, 'Não foi possível finalizar a sessão.'));
      } else if (signUp) {
        const res = await signUp.verifications.verifyEmailCode({ code: otpCode });
        if (res.error) throw new Error(readClerkErrorMessage(res.error, 'Código inválido ou expirado.'));
        if (signUp.status !== 'complete') throw new Error('Não foi possível concluir o cadastro.');
        const fin = await signUp.finalize();
        if (fin.error) throw new Error(readClerkErrorMessage(fin.error, 'Não foi possível ativar sua conta.'));
      }
      await runBridgeSync();
    } catch (err) {
      setErrorMsg(readClerkErrorMessage(err, 'Não foi possível validar o código.'));
      setBusySubmit(false);
    }
  };

  const isReady = Boolean(authLoaded && clerk.loaded && signIn && signUp);
  const displayedError = !showSignedInSync
    ? errorMsg || (signInErrors?.global?.[0] ? readClerkErrorMessage(signInErrors.global[0], '') : null)
    : null;
  const headingTitle = showSignedInSync
    ? <>Sessão <span className="text-[var(--color-atelier-terracota)] italic">Ativa.</span></>
    : flowMode === 'email'
      ? <>Acesso ao <span className="text-[var(--color-atelier-terracota)] italic">Atelier.</span></>
      : flowMode === 'password'
        ? <>Entrar com <span className="text-[var(--color-atelier-terracota)] italic">Senha.</span></>
        : <>Código de <span className="text-[var(--color-atelier-terracota)] italic">Acesso.</span></>;
  const subtitle = showSignedInSync
    ? 'Estamos preparando seu acesso ao Studio Veronna.'
    : flowMode === 'email'
      ? 'Entre com sua conta Google ou acesse com seu e-mail.'
      : flowMode === 'password'
        ? 'Use seu e-mail e senha cadastrados no Atelier.'
        : `Enviamos um código de 6 dígitos para ${email.trim()}.`;

  return (
    <div className="bg-[var(--panel-bg)] backdrop-blur-3xl border border-[var(--panel-border)] p-8 md:p-10 rounded-[2.75rem] shadow-[inset_0_1px_0_var(--color-glass-specular),0_30px_80px_rgba(13,29,48,0.16)] flex flex-col items-center">
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }} className="relative w-12 h-12 mb-6">
        <div className="absolute inset-0 bg-[var(--color-atelier-terracota)] blur-xl opacity-20" />
        <img src="/images/simbolo-veronna.svg" alt="Studio Veronna" className="w-full h-full object-contain relative z-10" />
      </motion.div>

      <div className="text-center mb-7 w-full">
        <h1 className="font-elegant text-4xl text-[var(--color-atelier-grafite)] tracking-tight leading-none">{headingTitle}</h1>
        <p className="mt-2.5 text-[13px] text-[var(--color-atelier-grafite)]/65 leading-relaxed">{subtitle}</p>
      </div>

      {isLocalLiveMismatch && (
        <div className="mb-4 w-full rounded-2xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-[11px] leading-snug text-amber-900 dark:text-amber-200">
          Chave <code className="font-mono font-bold">pk_live_</code> em localhost. Use chaves <code className="font-mono font-bold">pk_test_</code>/<code className="font-mono font-bold">sk_test_</code> no <code className="font-mono">.env.local</code>.
        </div>
      )}

      {noticeMsg && !displayedError && !showSignedInSync && (
        <div className="mb-4 w-full rounded-2xl border border-[var(--color-veronna-navy)]/20 bg-[var(--color-veronna-navy)]/[0.06] px-4 py-2.5 text-xs text-[var(--color-atelier-grafite)]/80 text-center font-medium">
          {noticeMsg}
        </div>
      )}

      {displayedError && (
        <div className="mb-4 w-full rounded-2xl border border-[var(--color-veronna-bordo)]/25 bg-[var(--color-veronna-bordo)]/8 px-4 py-2.5 text-xs text-[var(--color-veronna-bordo)] text-center font-medium">
          {displayedError}
        </div>
      )}

      {showSignedInSync ? (
        <ClerkSignedInSyncState syncing={busySubmit} signingOut={signingOut} error={bridgeError?.message ?? null} onRetry={() => void runBridgeSync()} onSignOut={() => void clearSessionsAndReset()} />
      ) : (
        <AnimatePresence mode="wait">
          {flowMode === 'email' ? (
            <div className="w-full flex flex-col gap-3">
              <ClerkEmailStep
                email={email}
                isReady={isReady}
                busySubmit={busySubmit}
                busyProvider={busyProvider}
                activeProviders={activeProviders}
                onChangeEmail={setEmail}
                onOAuth={(strategy) => void handleOAuth(strategy)}
                onSubmitEmail={handleSubmitEmail}
              />
              <PasskeyLoginButton
                emailHint={email}
                disabled={busySubmit || Boolean(busyProvider)}
                onSuccess={onSuccess}
                onError={setErrorMsg}
              />
              <button
                type="button"
                disabled={busySubmit || Boolean(busyProvider)}
                onClick={() => {
                  setErrorMsg(null);
                  setNoticeMsg(null);
                  setFlowMode('password');
                }}
                className="w-full py-2 flex items-center justify-center gap-1.5 text-[11.5px] font-medium text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-veronna-navy)] transition cursor-pointer disabled:opacity-50"
              >
                <Lock size={13} />
                <span>Entrar com e-mail e senha</span>
              </button>
            </div>
          ) : flowMode === 'password' ? (
            <PasswordLoginStep
              email={email}
              onChangeEmail={setEmail}
              onSuccess={onSuccess}
              onError={setErrorMsg}
              showBackLink
              onBackToClerk={() => {
                setFlowMode('email');
                setErrorMsg(null);
              }}
            />
          ) : (
            <ClerkOtpForm
              otpCode={otpCode}
              busySubmit={busySubmit}
              resendCooldown={resendCooldown}
              onChangeOtp={setOtpCode}
              onSubmit={handleVerifyOtp}
              onBack={() => { setFlowMode('email'); setOtpCode(''); setErrorMsg(null); }}
              onResend={async () => {
                setErrorMsg(null);
                setBusySubmit(true);
                try { await sendEmailCode(email.trim().toLowerCase()); }
                catch (err) { setErrorMsg(readClerkErrorMessage(err, 'Erro ao reenviar código.')); }
                finally { setBusySubmit(false); }
              }}
            />
          )}
        </AnimatePresence>
      )}

      <div id="clerk-captcha" className="mt-2" />
    </div>
  );
}
