'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth, useClerk } from '@clerk/nextjs';
import { motion } from 'framer-motion';
import { Loader2, LogOut, RefreshCw } from 'lucide-react';
import { LoginLogoMosaic } from '@/components/auth/LoginLogoMosaic';
import { useSafeClerk } from '@/components/auth/SafeClerkProvider';
import {
  formatBridgeFailureMessage,
  readClerkErrorMessage,
  resolveBridgeFailureAction,
} from '@/components/auth/clerkRecoveryState';
import { queryClient } from '@/lib/queryClient';

interface InternalClerkProtectBridge {
  __internal_resolvePendingProtectCheck?: (flow?: 'signIn' | 'signUp') => Promise<void>;
  __internal_resumeAfterProtectCheck?: (
    params: Record<string, unknown>,
    customNavigate?: (to: string) => Promise<unknown>
  ) => Promise<void>;
}

function ClerkCallbackInner() {
  const clerk = useClerk();
  const { isLoaded, isSignedIn } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [statusText, setStatusText] = useState('Estamos sincronizando seu perfil e acesso ao Atelier.');
  const [isDone, setIsDone] = useState(false);
  const bridgedRef = useRef(false);
  const callbackHandledRef = useRef(false);
  const protectAttemptsRef = useRef(0);
  const autoClearedStaleRef = useRef(false);

  const handleSignOutToLogin = useCallback(async () => {
    setSigningOut(true);
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
    await clerk.signOut().catch(() => {});
    window.location.replace('/login');
  }, [clerk]);

  const bridgeToAtelier = useCallback(async () => {
    if (bridgedRef.current) return;
    bridgedRef.current = true;
    setError(null);
    try {
      const response = await fetch('/api/auth/clerk/session', {
        method: 'POST',
        credentials: 'include',
      });
      const body = await response.json().catch(() => ({} as Record<string, any>));
      if (!response.ok) {
        const code = typeof body.code === 'string' ? body.code : null;
        const message = formatBridgeFailureMessage(
          code,
          body.error || 'Não foi possível preparar seu acesso.'
        );
        if (
          resolveBridgeFailureAction({
            code,
            alreadyAutoCleared: autoClearedStaleRef.current,
          }) === 'auto_sign_out'
        ) {
          autoClearedStaleRef.current = true;
          await handleSignOutToLogin();
          return;
        }
        throw new Error(message);
      }
      if (body.user) queryClient.setQueryData(['session'], body);
      queryClient.invalidateQueries();
      setIsDone(true);
      setTimeout(() => {
        window.location.replace(body.redirectUrl || '/agenda');
      }, 650);
    } catch (cause) {
      bridgedRef.current = false;
      setRetrying(false);
      setError(cause instanceof Error ? cause.message : 'Erro ao vincular sua conta.');
    }
  }, [handleSignOutToLogin]);

  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;
    void bridgeToAtelier();
  }, [isLoaded, isSignedIn, bridgeToAtelier]);

  useEffect(() => {
    if (!isLoaded || !clerk.loaded || isSignedIn || callbackHandledRef.current) return;
    callbackHandledRef.current = true;

    const origin = window.location.origin;
    const callbackUrl = `${origin}/auth/callback`;
    const loginUrl = `${origin}/login`;
    const callbackParams = {
      transferable: true,
      signInUrl: loginUrl,
      signUpUrl: loginUrl,
      signInForceRedirectUrl: callbackUrl,
      signUpForceRedirectUrl: callbackUrl,
      signInProtectCheckUrl: `${callbackUrl}?protect=signIn`,
      signUpProtectCheckUrl: `${callbackUrl}?protect=signUp`,
      continueSignUpUrl: `${callbackUrl}?continue=signUp`,
    };

    const completeIfReady = async (): Promise<boolean> => {
      const signUp = clerk.client?.signUp;
      if (signUp?.status === 'complete' && signUp.createdSessionId) {
        await clerk.setActive({ session: signUp.createdSessionId });
        await bridgeToAtelier();
        return true;
      }
      const signIn = clerk.client?.signIn;
      if (signIn?.status === 'complete' && signIn.createdSessionId) {
        await clerk.setActive({ session: signIn.createdSessionId });
        await bridgeToAtelier();
        return true;
      }
      if (clerk.session) {
        await bridgeToAtelier();
        return true;
      }
      return false;
    };

    const formatMissingFieldsError = (): string => {
      const missing = clerk.client?.signUp?.missingFields;
      return missing && missing.length > 0
        ? `Faltam informações obrigatórias para concluir seu cadastro (${missing.join(', ')}). Tente entrar com seu e-mail.`
        : 'Não foi possível concluir o cadastro social automaticamente. Tente entrar com seu e-mail.';
    };

    const customNavigate = async (to: string): Promise<void> => {
      if (to === callbackUrl || to === '/auth/callback') {
        await bridgeToAtelier();
        return;
      }

      if (to.includes('protect-check') || to.includes('protect=')) {
        protectAttemptsRef.current += 1;
        if (protectAttemptsRef.current > 2) {
          setError('A verificação de segurança do Clerk não pôde ser concluída. Tente entrar novamente.');
          return;
        }

        setStatusText('Validando verificação de segurança…');
        const flow: 'signIn' | 'signUp' =
          to.includes('signUp') || to.includes('sign-up') ? 'signUp' : 'signIn';
        const wasTransferable =
          clerk.client?.signIn?.firstFactorVerification?.status === 'transferable';
        const internalClerk = clerk as unknown as InternalClerkProtectBridge;

        await internalClerk.__internal_resolvePendingProtectCheck?.(flow);
        if (await completeIfReady()) return;

        if (flow === 'signUp' && clerk.client?.signUp?.id) {
          await clerk.client.signUp.reload();
        } else if (flow === 'signIn' && clerk.client?.signIn?.id) {
          await clerk.client.signIn.reload();
        }
        if (await completeIfReady()) return;

        if (
          flow === 'signIn' &&
          (wasTransferable || clerk.client?.signIn?.firstFactorVerification?.status === 'transferable')
        ) {
          await internalClerk.__internal_resumeAfterProtectCheck?.(
            { ...callbackParams, continuation: 'transfer_to_sign_up' },
            customNavigate
          );
          if (await completeIfReady()) return;
        }

        setError(formatMissingFieldsError());
        return;
      }

      if (to.includes('continue=signUp')) {
        if (await completeIfReady()) return;
        setError(formatMissingFieldsError());
        return;
      }

      if (to.startsWith('/') || to.startsWith(origin)) {
        window.location.assign(to);
        return;
      }

      setError('O provedor solicitou uma verificação externa fora do Atelier. Tente entrar novamente pelo login.');
    };

    void (async () => {
      try {
        await clerk.handleRedirectCallback(callbackParams, customNavigate);
        await completeIfReady();
      } catch (cause) {
        setError(
          readClerkErrorMessage(
            cause,
            'Não foi possível concluir a autenticação social. Tente entrar com seu e-mail.'
          )
        );
      }
    })();
  }, [isLoaded, clerk, isSignedIn, bridgeToAtelier]);

  return (
    <main className="relative min-h-screen w-full overflow-hidden bg-[var(--color-atelier-creme)] flex items-center justify-center p-6 text-center">
      <LoginLogoMosaic isSuccess={isDone} />

      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 max-w-md w-full rounded-[2.5rem] bg-[var(--panel-bg)] backdrop-blur-3xl border border-[var(--panel-border)] p-9 shadow-[0_30px_80px_rgba(13,29,48,0.14)]"
      >
        <img src="/images/simbolo-veronna.svg" alt="Studio Veronna" className="w-10 h-10 mx-auto mb-5 object-contain" />
        <h1 className="font-elegant text-3xl text-[var(--color-atelier-grafite)]">
          Preparando seu <span className="text-[var(--color-atelier-terracota)] italic">espaço.</span>
        </h1>
        <p className="mt-3 text-sm text-[var(--color-atelier-grafite)]/70 leading-relaxed">
          {error || statusText}
        </p>

        <div id="clerk-captcha" className="mt-4 flex justify-center" />

        {!error && (
          <div className="mt-4 flex justify-center">
            <Loader2 size={20} className="animate-spin text-[var(--color-atelier-terracota)]" />
          </div>
        )}

        {error && (
          isSignedIn ? (
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                disabled={retrying || signingOut}
                onClick={() => {
                  setRetrying(true);
                  void bridgeToAtelier();
                }}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--color-veronna-navy)] px-5 py-3 text-xs font-bold uppercase tracking-[0.18em] text-[#FAF7F2] hover:opacity-90 transition disabled:opacity-50 cursor-pointer"
              >
                {retrying ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                <span>{retrying ? 'Sincronizando...' : 'Tentar sincronizar novamente'}</span>
              </button>
              <button
                type="button"
                disabled={retrying || signingOut}
                onClick={() => void handleSignOutToLogin()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-[var(--color-atelier-grafite)]/15 bg-white/75 px-5 py-2.5 text-xs font-semibold text-[var(--color-atelier-grafite)] hover:bg-white transition disabled:opacity-50 cursor-pointer"
              >
                {signingOut ? <Loader2 size={14} className="animate-spin" /> : <LogOut size={14} />}
                <span>{signingOut ? 'Saindo...' : 'Sair e trocar de conta'}</span>
              </button>
            </div>
          ) : (
            <a
              className="mt-6 inline-flex items-center justify-center rounded-2xl bg-[var(--color-veronna-navy)] px-5 py-2.5 text-xs font-bold uppercase tracking-[0.18em] text-[#FAF7F2]"
              href="/login"
            >
              Voltar ao login
            </a>
          )
        )}
      </motion.div>
    </main>
  );
}

export default function ClerkCallbackPage() {
  const safeClerk = useSafeClerk();

  useEffect(() => {
    if (!safeClerk.enabled) {
      window.location.replace('/login');
    }
  }, [safeClerk.enabled]);

  if (!safeClerk.enabled) {
    return (
      <main className="relative min-h-screen w-full overflow-hidden bg-[var(--color-atelier-creme)] flex items-center justify-center p-6 text-center">
        <Loader2 size={24} className="animate-spin text-[var(--color-atelier-terracota)]" />
      </main>
    );
  }

  return <ClerkCallbackInner />;
}
