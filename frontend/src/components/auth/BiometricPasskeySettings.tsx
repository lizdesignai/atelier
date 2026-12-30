// src/components/auth/BiometricPasskeySettings.tsx
'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Fingerprint, Loader2, ScanFace, Smartphone, Trash2 } from 'lucide-react';
import {
  isPlatformBiometricAvailable,
  isWebAuthnUsable,
  registerBiometricPasskey,
  type RegisteredPasskeyItem,
} from '@/lib/auth/passkeyClient';

const notify = (message: string) => {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('showToast', { detail: message }));
  }
};

function formatDatePt(iso: string | null | undefined): string {
  if (!iso) return 'nunca usado';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function BiometricPasskeySettings() {
  const [webAuthnUsable, setWebAuthnUsable] = useState<boolean | null>(null);
  const [platformReady, setPlatformReady] = useState<boolean | null>(null);
  const [isInsecureHttp, setIsInsecureHttp] = useState(false);
  const [passkeys, setPasskeys] = useState<RegisteredPasskeyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyRegister, setBusyRegister] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadPasskeys = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/auth/passkey', {
        credentials: 'include',
        signal: AbortSignal.timeout(10000),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data?.passkeys)) {
        setPasskeys(data.passkeys as RegisteredPasskeyItem[]);
      }
    } catch (err) {
      console.warn('[BiometricPasskeySettings] Falha ao carregar passkeys:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const insecure = typeof window !== 'undefined' && !window.isSecureContext;
    setIsInsecureHttp(insecure);
    setWebAuthnUsable(isWebAuthnUsable());

    isPlatformBiometricAvailable()
      .then((ok) => {
        if (active) setPlatformReady(ok);
      })
      .catch(() => {
        if (active) setPlatformReady(false);
      });
    void loadPasskeys();
    return () => {
      active = false;
    };
  }, [loadPasskeys]);

  const handleRegister = async () => {
    setBusyRegister(true);
    setErrorMsg(null);
    try {
      await registerBiometricPasskey();
      notify('Biometria ativada neste dispositivo.');
      await loadPasskeys();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Não foi possível ativar a biometria.';
      setErrorMsg(msg);
      notify(msg);
    } finally {
      setBusyRegister(false);
    }
  };

  const handleRemove = async (id: string) => {
    setRemovingId(id);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/auth/passkey', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({ id }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.error || 'Não foi possível remover este dispositivo.');
      }
      setPasskeys((prev) => prev.filter((p) => p.id !== id));
      notify('Acesso biométrico removido.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao remover dispositivo.';
      setErrorMsg(msg);
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <section aria-label="Acesso biométrico" className="max-w-xl space-y-4">
      <div className="space-y-1">
        <span className="tess-eyebrow block">Passkey · Dispositivo</span>
        <h3 className="font-elegant text-2xl sm:text-3xl leading-tight text-[var(--color-atelier-grafite)]">
          Face ID &amp; Impressão Digital
        </h3>
        <p className="text-[12.5px] leading-relaxed text-[var(--color-atelier-grafite)]/65">
          Entre no Atelier em 1 toque no celular ou computador usando a validação biométrica nativa do sistema.
        </p>
      </div>

      {errorMsg && (
        <p className="border-l-2 border-[var(--tess-danger)] pl-3 py-0.5 text-[12px] text-[var(--tess-danger)]">
          {errorMsg}
        </p>
      )}

      {isInsecureHttp && (
        <p className="border-l-2 border-[var(--color-veronna-bordo)]/60 pl-3 py-1 text-[12px] leading-relaxed text-[var(--color-veronna-bordo)]">
          Conexão não segura (HTTP). No celular, acesse via <strong>HTTPS</strong> (<code>atelier.studioveronna.com.br</code>) para ativar Face ID / Impressão Digital.
        </p>
      )}

      {!isInsecureHttp && webAuthnUsable === false && (
        <p className="border-l-2 border-[var(--color-veronna-navy)]/40 pl-3 py-1 text-[12px] leading-relaxed text-[var(--color-atelier-grafite)]/70">
          Este navegador não oferece suporte a Passkey / biometria nativa. No celular, tente abrir pelo Safari (iOS) ou Chrome (Android) em <strong>HTTPS</strong>.
        </p>
      )}

      {webAuthnUsable === true && platformReady === false && (
        <p className="border-l-2 border-[var(--color-veronna-navy)]/35 pl-3 py-1 text-[11.5px] leading-relaxed text-[var(--color-atelier-grafite)]/65">
          O navegador não confirmou automaticamente um leitor biométrico local, mas você ainda pode tocar abaixo para tentar cadastrar pelo gerenciador de chaves do sistema.
        </p>
      )}

      <div className="divide-y divide-[var(--color-atelier-grafite)]/10 border-y border-[var(--color-atelier-grafite)]/14">
        {loading ? (
          <div className="py-4 flex items-center gap-2 text-[12px] text-[var(--color-atelier-grafite)]/60">
            <Loader2 size={14} className="animate-spin" />
            <span>Verificando dispositivos cadastrados...</span>
          </div>
        ) : passkeys.length === 0 ? (
          <p className="py-4 font-elegant italic text-[1.05rem] text-[var(--color-atelier-grafite)]/65">
            Nenhum dispositivo biométrico vinculado ainda.
          </p>
        ) : (
          passkeys.map((pk) => (
            <div key={pk.id} className="py-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Smartphone size={16} strokeWidth={1.65} className="text-[var(--tess-accent-text)] shrink-0" />
                <div className="min-w-0">
                  <p className="text-[13.5px] font-medium text-[var(--color-atelier-grafite)] truncate">
                    {pk.label}
                  </p>
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/55 tabular-nums">
                    Último uso: {formatDatePt(pk.last_used_at || pk.created_at)}
                    {pk.backed_up ? ' · sincronizado' : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={removingId === pk.id}
                onClick={() => void handleRemove(pk.id)}
                aria-label={`Remover ${pk.label}`}
                className="p-2 text-[var(--color-atelier-grafite)]/50 hover:text-[var(--tess-danger)] transition cursor-pointer disabled:opacity-40"
              >
                {removingId === pk.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={15} strokeWidth={1.65} />}
              </button>
            </div>
          ))
        )}
      </div>

      {webAuthnUsable !== false && !isInsecureHttp && (
        <button
          type="button"
          disabled={busyRegister || webAuthnUsable === null}
          onClick={() => void handleRegister()}
          className="w-full sm:w-auto min-h-[46px] px-6 rounded-full bg-[var(--color-veronna-navy)] dark:bg-[var(--tess-accent)] text-[#FAF7F2] dark:text-[var(--tess-on-accent)] text-[12px] font-semibold inline-flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-50 cursor-pointer"
        >
          {busyRegister ? (
            <Loader2 size={15} className="animate-spin" />
          ) : (
            <span className="inline-flex items-center gap-1 shrink-0">
              <ScanFace size={15} strokeWidth={1.7} />
              <Fingerprint size={15} strokeWidth={1.7} />
            </span>
          )}
          <span className="truncate">
            {busyRegister ? 'Aguardando biometria...' : 'Ativar Face ID / Digital'}
          </span>
        </button>
      )}
    </section>
  );
}
