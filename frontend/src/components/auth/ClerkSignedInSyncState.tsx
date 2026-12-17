'use client';

import React from 'react';
import { AlertCircle, Loader2, LogOut, RefreshCw } from 'lucide-react';

interface ClerkSignedInSyncStateProps {
  syncing: boolean;
  signingOut: boolean;
  error: string | null;
  onRetry: () => void;
  onSignOut: () => void;
}

export function ClerkSignedInSyncState({
  syncing,
  signingOut,
  error,
  onRetry,
  onSignOut,
}: ClerkSignedInSyncStateProps) {
  const busy = syncing || signingOut;

  if (!error) {
    return (
      <div className="w-full py-8 flex flex-col items-center justify-center gap-3 text-center">
        <Loader2 size={24} className="animate-spin text-[var(--color-atelier-terracota)]" />
        <p className="text-xs font-medium text-[var(--color-atelier-grafite)]/70">
          {signingOut
            ? 'Encerrando sessão anterior...'
            : 'Sincronizando sua sessão com o Atelier...'}
        </p>
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col gap-3.5">
      <div className="w-full rounded-2xl border border-[var(--color-veronna-bordo)]/25 bg-[var(--color-veronna-bordo)]/8 px-4 py-3 text-xs text-[var(--color-veronna-bordo)] flex items-start gap-2.5 text-left">
        <AlertCircle size={16} className="shrink-0 mt-0.5" />
        <span className="leading-relaxed font-medium">{error}</span>
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={onRetry}
        className="w-full h-12 rounded-2xl bg-[var(--color-veronna-navy)] text-[#FAF7F2] hover:bg-[var(--color-atelier-terracota)] font-bold uppercase tracking-[0.18em] text-[11px] flex items-center justify-center gap-2 transition-all duration-300 shadow-[0_12px_26px_-8px_rgba(20,44,72,0.4)] disabled:opacity-50 cursor-pointer"
      >
        {syncing ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
        <span>{syncing ? 'Sincronizando...' : 'Tentar sincronizar novamente'}</span>
      </button>

      <button
        type="button"
        disabled={busy}
        onClick={onSignOut}
        className="w-full h-11 rounded-2xl border border-[var(--color-atelier-grafite)]/15 bg-white/75 dark:bg-white/[0.06] hover:bg-white dark:hover:bg-white/[0.12] hover:border-[var(--color-veronna-bordo)]/35 text-xs font-semibold text-[var(--color-atelier-grafite)] flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer"
      >
        {signingOut ? <Loader2 size={15} className="animate-spin" /> : <LogOut size={15} />}
        <span>{signingOut ? 'Saindo...' : 'Sair e trocar de conta'}</span>
      </button>
    </div>
  );
}
