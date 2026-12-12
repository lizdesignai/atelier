'use client';

import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ClerkErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): State {
    const msg = error instanceof Error ? error.message : String(error || '');
    return { hasError: true, message: msg };
  }

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isSslOrLoadFailure =
      this.state.message.includes('failed_to_load_clerk_js') ||
      this.state.message.includes('Failed to load Clerk JS');

    return (
      <div className="bg-[var(--panel-bg)] backdrop-blur-3xl border border-[var(--panel-border)] p-8 md:p-10 rounded-[2.75rem] shadow-[0_30px_80px_rgba(13,29,48,0.16)] flex flex-col items-center text-center max-w-[440px] w-full">
        <div className="w-12 h-12 rounded-2xl bg-[var(--color-veronna-bordo)]/12 text-[var(--color-veronna-bordo)] flex items-center justify-center mb-5">
          <AlertTriangle size={22} />
        </div>
        <h2 className="font-elegant text-3xl text-[var(--color-atelier-grafite)]">
          Conexão de autenticação indisponível
        </h2>
        <p className="mt-3 text-xs leading-relaxed text-[var(--color-atelier-grafite)]/70">
          {isSslOrLoadFailure
            ? 'O script do Clerk não pôde ser carregado neste navegador (possível cache TLS de domínio ou chave de produção em localhost). Recarregue com Ctrl+Shift+R ou configure NEXT_PUBLIC_CLERK_JS_URL / chaves pk_test_ no .env.local.'
            : this.state.message || 'Não foi possível inicializar o portal de acesso.'}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-[var(--color-veronna-navy)] px-5 py-3 text-xs font-bold uppercase tracking-[0.18em] text-[#FAF7F2] hover:opacity-90 transition cursor-pointer"
        >
          <RefreshCw size={14} />
          Tentar novamente
        </button>
      </div>
    );
  }
}
