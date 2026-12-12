'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Copy, KeyRound, Link2, Loader2, RefreshCw, Unplug, XCircle } from 'lucide-react';

interface StudioGoogleStatus {
  mode: 'oauth' | 'service_account' | 'unconfigured';
  calendarId: string;
  connectedAccountEmail: string | null;
  connectionStatus: string | null;
  lastError: string | null;
  envFlags: {
    hasOAuthClientId: boolean;
    hasOAuthClientSecret: boolean;
    hasEncryptionKey: boolean;
    hasSiteUrl: boolean;
    hasServiceAccount: boolean;
    hasCalendarId: boolean;
  };
}

const ENV_TEMPLATE = `# Google Calendar — Adicione em frontend/.env.local
GOOGLE_CALENDAR_ID=primary

# Opção A — OAuth2 (botão Conectar com Google abaixo)
GOOGLE_CALENDAR_CLIENT_ID=
GOOGLE_CALENDAR_CLIENT_SECRET=
CALENDAR_TOKEN_ENCRYPTION_KEY=

# Opção B — Service Account (sem expiração; compartilhe a agenda com o client_email)
GOOGLE_CALENDAR_SERVICE_ACCOUNT_JSON=`;

export function AgendaGoogleCalendarTab() {
  const [status, setStatus] = useState<StudioGoogleStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/calendar/studio/status');
      if (res.ok) setStatus(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const connectOAuth = async () => {
    setTestResult(null);
    const res = await fetch('/api/calendar/connections', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: 'google' }),
    });
    const data = await res.json();
    if (!res.ok) {
      setTestResult({ ok: false, message: data.error || 'Adicione as credenciais OAuth no .env.local primeiro.' });
      return;
    }
    window.location.assign(data.authorizationUrl);
  };

  const disconnectOAuth = async () => {
    if (!window.confirm('Desconectar a conta Google OAuth desta agenda?')) return;
    await fetch('/api/calendar/connections?provider=google', { method: 'DELETE' });
    await load();
  };

  const testConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/calendar/studio/test', { method: 'POST' });
      const data = await res.json();
      setTestResult({
        ok: Boolean(data.ok),
        message: data.ok
          ? `Conectado com sucesso à agenda "${data.calendarSummary}" (${data.timeZone}) via ${data.mode}.`
          : data.error || 'Falha ao testar conexão.',
      });
    } finally {
      setTesting(false);
    }
  };

  const copyTemplate = async () => {
    await navigator.clipboard.writeText(ENV_TEMPLATE);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="py-16 grid place-items-center">
        <Loader2 className="animate-spin text-[var(--color-atelier-terracota)]" />
      </div>
    );
  }

  const checklist = [
    { label: 'GOOGLE_CALENDAR_ID', ok: status?.envFlags.hasCalendarId },
    { label: 'GOOGLE_CALENDAR_CLIENT_ID', ok: status?.envFlags.hasOAuthClientId },
    { label: 'GOOGLE_CALENDAR_CLIENT_SECRET', ok: status?.envFlags.hasOAuthClientSecret },
    { label: 'CALENDAR_TOKEN_ENCRYPTION_KEY', ok: status?.envFlags.hasEncryptionKey },
    { label: 'NEXT_PUBLIC_SITE_URL', ok: status?.envFlags.hasSiteUrl },
    { label: 'Service Account (fallback)', ok: status?.envFlags.hasServiceAccount },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <section className="lg:col-span-6 rounded-3xl border border-[var(--panel-border)] bg-[var(--panel-bg)] p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-atelier-terracota)]">
              Agenda Central do Studio
            </p>
            <h3 className="font-elegant text-2xl text-[var(--color-atelier-grafite)] mt-1">
              Google Calendar
            </h3>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
              status?.mode !== 'unconfigured'
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
            }`}
          >
            {status?.mode === 'oauth'
              ? 'OAuth2 Ativo'
              : status?.mode === 'service_account'
                ? 'Service Account Ativa'
                : 'Aguardando Chaves'}
          </span>
        </div>

        <p className="text-xs leading-relaxed text-[var(--color-atelier-grafite)]/70">
          Eventos no Google Calendar bloqueiam horários automaticamente na Agenda e eventos cujo título contenha <strong>&ldquo;Captação&rdquo;</strong> bloqueiam o dia inteiro. Reuniões confirmadas também são criadas automaticamente na agenda conectada.
        </p>

        {status?.connectedAccountEmail && (
          <div className="rounded-2xl border border-[var(--panel-border)] bg-white/70 dark:bg-white/[0.04] p-4 text-xs space-y-1">
            <p className="font-bold text-[var(--color-atelier-grafite)]">
              Conta conectada: {status.connectedAccountEmail}
            </p>
            <p className="text-[var(--color-atelier-grafite)]/60">Agenda alvo: {status.calendarId}</p>
            {status.lastError && <p className="text-[var(--color-veronna-bordo)]">{status.lastError}</p>}
          </div>
        )}

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={connectOAuth}
            className="inline-flex items-center gap-2 rounded-2xl bg-[var(--color-veronna-navy)] hover:bg-[var(--color-atelier-terracota)] text-[#FAF7F2] px-4 py-2.5 text-xs font-bold transition cursor-pointer"
          >
            <Link2 size={14} /> Conectar com Google (OAuth2)
          </button>

          {status?.mode === 'oauth' && (
            <button
              type="button"
              onClick={disconnectOAuth}
              className="inline-flex items-center gap-2 rounded-2xl border border-[var(--color-veronna-bordo)]/30 text-[var(--color-veronna-bordo)] px-4 py-2.5 text-xs font-bold hover:bg-[var(--color-veronna-bordo)]/10 transition cursor-pointer"
            >
              <Unplug size={14} /> Desconectar
            </button>
          )}

          <button
            type="button"
            disabled={testing}
            onClick={testConnection}
            className="inline-flex items-center gap-2 rounded-2xl border border-[var(--panel-border)] bg-white/70 dark:bg-white/[0.06] text-[var(--color-atelier-grafite)] px-4 py-2.5 text-xs font-bold hover:border-[var(--color-atelier-terracota)] transition cursor-pointer disabled:opacity-50"
          >
            {testing ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
            Testar Conexão
          </button>
        </div>

        {testResult && (
          <div
            className={`rounded-2xl border px-4 py-3 text-xs font-semibold flex items-start gap-2 ${
              testResult.ok
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                : 'border-[var(--color-veronna-bordo)]/30 bg-[var(--color-veronna-bordo)]/10 text-[var(--color-veronna-bordo)]'
            }`}
          >
            {testResult.ok ? <CheckCircle2 size={15} className="shrink-0 mt-0.5" /> : <XCircle size={15} className="shrink-0 mt-0.5" />}
            <span>{testResult.message}</span>
          </div>
        )}
      </section>

      <section className="lg:col-span-6 rounded-3xl border border-[var(--panel-border)] bg-[var(--panel-bg)] p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound size={16} className="text-[var(--color-atelier-terracota)]" />
            <h3 className="font-elegant text-2xl text-[var(--color-atelier-grafite)]">
              Espaço de Chaves (.env.local)
            </h3>
          </div>
          <button
            type="button"
            onClick={copyTemplate}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--panel-border)] px-3 py-1.5 text-[11px] font-bold text-[var(--color-atelier-grafite)] hover:bg-[var(--color-atelier-grafite)]/[0.05] cursor-pointer"
          >
            <Copy size={12} /> {copied ? 'Copiado!' : 'Copiar Template'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {checklist.map((item) => (
            <div
              key={item.label}
              className="flex items-center gap-2 rounded-xl border border-[var(--panel-border)] bg-white/60 dark:bg-white/[0.04] px-3 py-2 text-[11px] font-mono"
            >
              {item.ok ? (
                <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />
              ) : (
                <span className="w-3 h-3 rounded-full border border-[var(--color-atelier-grafite)]/30 shrink-0" />
              )}
              <span className="truncate text-[var(--color-atelier-grafite)]/80">{item.label}</span>
            </div>
          ))}
        </div>

        <pre className="rounded-2xl bg-[var(--color-veronna-navy)] text-[#FAF7F2]/90 p-4 text-[11px] font-mono overflow-x-auto leading-relaxed">
          {ENV_TEMPLATE}
        </pre>
      </section>
    </div>
  );
}
