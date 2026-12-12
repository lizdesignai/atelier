'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, KeyRound, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';

interface ClerkOtpFormProps {
  otpCode: string;
  busySubmit: boolean;
  resendCooldown: number;
  onChangeOtp: (code: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onBack: () => void;
  onResend: () => void;
}

export function ClerkOtpForm({
  otpCode,
  busySubmit,
  resendCooldown,
  onChangeOtp,
  onSubmit,
  onBack,
  onResend,
}: ClerkOtpFormProps) {
  return (
    <motion.form
      key="otp-step"
      onSubmit={onSubmit}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.25 }}
      className="w-full flex flex-col gap-4"
    >
      <div className="relative group">
        <KeyRound
          size={17}
          strokeWidth={1.6}
          className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--color-atelier-grafite)]/40 group-focus-within:text-[var(--color-atelier-terracota)] transition-colors pointer-events-none"
        />
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={6}
          autoFocus
          required
          value={otpCode}
          onChange={(e) => onChangeOtp(e.target.value.replace(/\D/g, ''))}
          placeholder="000000"
          className="w-full h-14 rounded-2xl bg-white/85 dark:bg-white/[0.06] border border-[var(--color-atelier-grafite)]/10 focus:border-[var(--color-atelier-terracota)]/50 pl-12 pr-4 text-center font-mono text-xl font-bold tracking-[0.45em] text-[var(--color-atelier-grafite)] outline-none transition-all"
        />
      </div>

      <button
        type="submit"
        disabled={busySubmit}
        className="w-full h-13 rounded-2xl bg-[var(--color-veronna-navy)] text-[#FAF7F2] hover:bg-[var(--color-atelier-terracota)] font-bold uppercase tracking-[0.2em] text-[11px] flex items-center justify-center gap-2 transition-all shadow-[0_12px_26px_-8px_rgba(20,44,72,0.4)] disabled:opacity-50 cursor-pointer"
      >
        {busySubmit ? (
          <>
            <Loader2 size={16} className="animate-spin" />
            <span>Validando...</span>
          </>
        ) : (
          <>
            <ShieldCheck size={16} />
            <span>Confirmar Acesso</span>
          </>
        )}
      </button>

      <div className="flex items-center justify-between pt-1 text-[11px] font-semibold">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 text-[var(--color-atelier-grafite)]/60 hover:text-[var(--color-atelier-terracota)] transition cursor-pointer"
        >
          <ArrowLeft size={13} />
          Alterar e-mail
        </button>

        <button
          type="button"
          disabled={resendCooldown > 0 || busySubmit}
          onClick={onResend}
          className="inline-flex items-center gap-1 text-[var(--color-atelier-terracota)] disabled:opacity-45 cursor-pointer"
        >
          <RefreshCw size={12} />
          {resendCooldown > 0 ? `Reenviar em ${resendCooldown}s` : 'Reenviar código'}
        </button>
      </div>
    </motion.form>
  );
}
