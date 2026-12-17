'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Loader2, Mail } from 'lucide-react';
import type { OAuthStrategyKey, ProviderSpec } from './oauthProviders';

interface ClerkEmailStepProps {
  email: string;
  isReady: boolean;
  busySubmit: boolean;
  busyProvider: string | null;
  activeProviders: ProviderSpec[];
  onChangeEmail: (value: string) => void;
  onOAuth: (strategy: OAuthStrategyKey) => void;
  onSubmitEmail: (e: React.FormEvent) => void;
}

export function ClerkEmailStep({
  email,
  isReady,
  busySubmit,
  busyProvider,
  activeProviders,
  onChangeEmail,
  onOAuth,
  onSubmitEmail,
}: ClerkEmailStepProps) {
  const google = activeProviders[0];

  return (
    <motion.div
      key="email-step"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25 }}
      className="w-full flex flex-col gap-5"
    >
      {google && (
        <>
          <button
            type="button"
            disabled={!isReady || Boolean(busyProvider) || busySubmit}
            onClick={() => onOAuth(google.strategy)}
            className="w-full h-12 rounded-2xl border border-[var(--color-atelier-grafite)]/10 bg-white/80 dark:bg-white/[0.06] hover:bg-white dark:hover:bg-white/[0.12] hover:border-[var(--color-atelier-terracota)]/40 flex items-center justify-center gap-2.5 text-xs font-semibold text-[var(--color-atelier-grafite)] transition-all shadow-2xs active:scale-[0.98] disabled:opacity-50 cursor-pointer"
          >
            {busyProvider === google.strategy ? <Loader2 size={16} className="animate-spin" /> : google.renderIcon()}
            <span>Continuar com Google</span>
          </button>

          <div className="flex items-center gap-3 w-full">
            <span className="flex-1 h-px bg-[var(--color-atelier-grafite)]/10" />
            <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-atelier-grafite)]/40">
              ou por e-mail
            </span>
            <span className="flex-1 h-px bg-[var(--color-atelier-grafite)]/10" />
          </div>
        </>
      )}

      <form onSubmit={onSubmitEmail} className="w-full flex flex-col gap-3.5">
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
            onChange={(e) => onChangeEmail(e.target.value)}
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
  );
}
