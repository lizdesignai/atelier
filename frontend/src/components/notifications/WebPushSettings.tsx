// src/components/notifications/WebPushSettings.tsx
'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Bell, BellOff, Loader2, Send, Smartphone, Trash2 } from 'lucide-react';
import {
  getCurrentEndpoint,
  isIosStandaloneNeeded,
  isWebPushSupported,
  subscribeCurrentDevice,
  unsubscribeCurrentDevice,
  type PushSubscriptionItem,
} from '@/lib/notifications/webPushClient';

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

export function WebPushSettings() {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [iosNeedsInstall, setIosNeedsInstall] = useState(false);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [currentEndpoint, setCurrentEndpoint] = useState<string | null>(null);
  const [devices, setDevices] = useState<PushSubscriptionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busySubscribe, setBusySubscribe] = useState(false);
  const [busyTest, setBusyTest] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadState = useCallback(async () => {
    setLoading(true);
    try {
      const [cfgRes, listRes, endpoint] = await Promise.all([
        fetch('/api/push/config', { credentials: 'include', signal: AbortSignal.timeout(10000) }),
        fetch('/api/push/subscriptions', { credentials: 'include', signal: AbortSignal.timeout(10000) }),
        getCurrentEndpoint().catch(() => null),
      ]);
      const cfg = await cfgRes.json().catch(() => ({}));
      const list = await listRes.json().catch(() => ({}));
      setConfigured(Boolean(cfg?.configured));
      setPublicKey(typeof cfg?.publicKey === 'string' ? cfg.publicKey : null);
      setCurrentEndpoint(endpoint);
      if (listRes.ok && Array.isArray(list?.subscriptions)) {
        setDevices(list.subscriptions as PushSubscriptionItem[]);
      }
    } catch (err) {
      console.warn('[WebPushSettings] Falha ao sincronizar dispositivos:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const ok = isWebPushSupported();
    setSupported(ok);
    setIosNeedsInstall(isIosStandaloneNeeded());
    if (ok) {
      setPermission(Notification.permission);
    }
    void loadState();
  }, [loadState]);

  const handleEnable = async () => {
    setBusySubscribe(true);
    setErrorMsg(null);
    try {
      await subscribeCurrentDevice({ publicKey });
      setPermission(Notification.permission);
      notify('Notificações push ativadas neste dispositivo.');
      await loadState();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Não foi possível ativar notificações push.';
      setErrorMsg(msg);
      notify(msg);
    } finally {
      setBusySubscribe(false);
    }
  };

  const handleTest = async () => {
    setBusyTest(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/push/test', {
        method: 'POST',
        credentials: 'include',
        signal: AbortSignal.timeout(15000),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || 'Não foi possível enviar notificação de teste.');
      }
      if (data.sent > 0) {
        notify(`Push enviado para ${data.sent} dispositivo(s).`);
      } else {
        notify('Nenhum dispositivo ativo encontrado para receber o push.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao testar push.';
      setErrorMsg(msg);
    } finally {
      setBusyTest(false);
    }
  };

  const handleRemove = async (item: PushSubscriptionItem) => {
    setRemovingId(item.id);
    setErrorMsg(null);
    try {
      if (item.endpoint === currentEndpoint) {
        await unsubscribeCurrentDevice(item.endpoint);
      } else {
        const res = await fetch('/api/push/subscriptions', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          signal: AbortSignal.timeout(10000),
          body: JSON.stringify({ id: item.id }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data?.error || 'Falha ao remover dispositivo.');
        }
      }
      setDevices((prev) => prev.filter((d) => d.id !== item.id));
      if (item.endpoint === currentEndpoint) setCurrentEndpoint(null);
      notify('Dispositivo removido das notificações push.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao remover dispositivo.');
    } finally {
      setRemovingId(null);
    }
  };

  const isCurrentActive = Boolean(
    currentEndpoint && devices.some((d) => d.endpoint === currentEndpoint)
  );

  return (
    <section aria-label="Notificações push" className="max-w-xl space-y-4">
      <div className="space-y-1">
        <span className="tess-eyebrow block">Alertas em tempo real · Push</span>
        <h3 className="font-elegant text-2xl sm:text-3xl leading-tight text-[var(--color-atelier-grafite)]">
          Notificações Push
        </h3>
        <p className="text-[12.5px] leading-relaxed text-[var(--color-atelier-grafite)]/65">
          Receba formulários, pagamentos, lembretes de cobrança, início/revisão/conclusão de demandas, feedbacks e aprovações de planejamento direto no dispositivo — mantendo seu e-mail apenas para comunicações formais.
        </p>
      </div>

      {iosNeedsInstall && (
        <div className="rounded-2xl border border-[var(--color-veronna-navy)]/20 bg-[var(--color-veronna-navy)]/[0.06] px-4 py-3 text-[12px] leading-relaxed text-[var(--color-atelier-grafite)]/80">
          No iPhone/iPad, toque em <strong>Compartilhar → Adicionar à Tela de Início</strong> e abra o Atelier pelo ícone instalado para ativar as notificações push.
        </div>
      )}

      {configured === false && (
        <div className="rounded-2xl border border-[var(--color-veronna-bordo)]/20 bg-[var(--color-veronna-bordo)]/[0.06] px-4 py-3 text-[12px] leading-relaxed text-[var(--color-veronna-bordo)]">
          As chaves VAPID ainda não estão configuradas neste ambiente (<code>NEXT_PUBLIC_VAPID_PUBLIC_KEY</code> e <code>VAPID_PRIVATE_KEY</code>).
        </div>
      )}

      {errorMsg && (
        <p className="border-l-2 border-[var(--tess-danger)] pl-3 py-0.5 text-[12px] text-[var(--tess-danger)]">
          {errorMsg}
        </p>
      )}

      <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
        {iosNeedsInstall && supported === false ? null : supported === false ? (
          <div className="inline-flex items-center gap-2 text-[12px] text-[var(--color-atelier-grafite)]/60">
            <BellOff size={15} />
            <span>Este navegador não suporta notificações push.</span>
          </div>
        ) : (
          <button
            type="button"
            disabled={busySubscribe || configured === false || permission === 'denied'}
            onClick={handleEnable}
            className="w-full sm:w-auto min-h-[46px] px-5 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-[11px] font-bold uppercase tracking-[0.14em] inline-flex items-center justify-center gap-2 hover:bg-[var(--color-veronna-royal)] transition disabled:opacity-50 cursor-pointer"
          >
            {busySubscribe ? <Loader2 size={14} className="animate-spin" /> : <Bell size={14} />}
            <span>
              {isCurrentActive ? 'Revalidar neste dispositivo' : 'Ativar notificações push'}
            </span>
          </button>
        )}

        {devices.length > 0 && (
          <button
            type="button"
            disabled={busyTest || configured === false}
            onClick={handleTest}
            className="w-full sm:w-auto min-h-[46px] px-5 rounded-full border border-[var(--panel-border)] bg-[var(--color-atelier-grafite)]/[0.04] text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--color-atelier-grafite)] inline-flex items-center justify-center gap-2 hover:bg-[var(--color-atelier-grafite)]/[0.08] transition disabled:opacity-50 cursor-pointer"
          >
            {busyTest ? <Loader2 size={14} className="animate-spin" /> : <Send size={13} />}
            <span>Enviar teste</span>
          </button>
        )}
      </div>

      {permission === 'denied' && (
        <p className="text-[11.5px] text-[var(--color-veronna-bordo)]">
          As notificações estão bloqueadas nas permissões do navegador para este site.
        </p>
      )}

      {loading ? (
        <div className="py-3 flex items-center gap-2 text-[12px] text-[var(--color-atelier-grafite)]/55">
          <Loader2 size={14} className="animate-spin" />
          <span>Carregando dispositivos...</span>
        </div>
      ) : devices.length > 0 ? (
        <ul className="divide-y divide-[var(--color-atelier-grafite)]/10 border-y border-[var(--color-atelier-grafite)]/10">
          {devices.map((item) => (
            <li key={item.id} className="py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Smartphone size={15} className="text-[var(--color-atelier-grafite)]/55 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-[var(--color-atelier-grafite)] truncate">
                    {item.device_label || 'Dispositivo Web'}
                    {item.endpoint === currentEndpoint && (
                      <span className="ml-2 text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)]">
                        este aparelho
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/55 tabular-nums">
                    Último envio: {formatDatePt(item.last_used_at || item.created_at)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={removingId === item.id}
                onClick={() => handleRemove(item)}
                className="p-2 rounded-full text-[var(--color-atelier-grafite)]/50 hover:text-[var(--color-veronna-bordo)] hover:bg-[var(--color-veronna-bordo)]/10 transition cursor-pointer"
                title="Remover dispositivo"
              >
                {removingId === item.id ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
