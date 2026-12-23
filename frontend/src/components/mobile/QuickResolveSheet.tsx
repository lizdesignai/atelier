// src/components/mobile/QuickResolveSheet.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  ArrowUpRight,
  BellRing,
  CheckCircle2,
  Loader2,
  Lock,
  MessageCircle,
  Play,
  RotateCcw,
  Send,
  Square,
  Unlock,
} from 'lucide-react';
import { triggerToast } from '@/app/ClientShell';
import { broadcastOpsSync } from '@/lib/ops/opsBroadcast';
import { computeWaitDurationLabel } from '@/lib/mobile/mobileBehavior';
import { MobileBottomSheet } from './MobileBottomSheet';
import { BlockReasonPanel, QaAdjustPanel } from './QuickResolvePanels';

export interface QuickResolveTarget {
  id: string;
  title: string;
  status_id: string;
  client_name: string;
  owner_id?: string | null;
  owner_name?: string | null;
  is_mine?: boolean;
  is_live?: boolean;
  is_blocked: boolean;
  blocked_at?: string | null;
  blocked_reason?: string | null;
  updated_at?: string | null;
  priority?: string;
}

interface QuickResolveSheetProps {
  target: QuickResolveTarget | null;
  viewerId: string;
  isManager: boolean;
  defaultPanel?: 'actions' | 'block' | 'adjust';
  onClose: () => void;
  onResolved: () => void;
  onOpenFullDrawer?: (itemId: string) => void;
}

export function QuickResolveSheet({
  target,
  viewerId,
  isManager,
  defaultPanel = 'actions',
  onClose,
  onResolved,
  onOpenFullDrawer,
}: QuickResolveSheetProps) {
  const router = useRouter();
  const [panel, setPanel] = useState<'actions' | 'block' | 'adjust'>(defaultPanel);
  const [blockReason, setBlockReason] = useState('');
  const [adjustCategory, setAdjustCategory] = useState<'info' | 'text' | 'visual' | 'offer' | 'other'>('visual');
  const [adjustComment, setAdjustComment] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!target) return;
    setPanel(defaultPanel);
    setBlockReason('');
    setAdjustCategory('visual');
    setAdjustComment('');
    setErrorMsg(null);
    setBusyAction(null);
  }, [target, defaultPanel]);

  if (!target) return null;

  const isOwner = Boolean(target.is_mine || (target.owner_id && target.owner_id === viewerId));
  const canFocus = isOwner && !target.is_blocked && ['ready', 'in_progress', 'inbox'].includes(target.status_id);
  const canSendReview = (isOwner || isManager) && !target.is_blocked && (target.is_live || target.status_id === 'in_progress');
  const canReviewQa = isManager && target.status_id === 'internal_review';
  const canNudge = isManager && Boolean(target.owner_id) && target.owner_id !== viewerId;
  const wait = computeWaitDurationLabel(target.is_blocked ? target.blocked_at || target.updated_at : target.updated_at);

  const runAction = async (key: string, url: string, body: Record<string, unknown>, successToast: string) => {
    setBusyAction(key);
    setErrorMsg(null);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(typeof json?.error === 'string' ? json.error : 'Não foi possível concluir a ação.');
        return;
      }
      broadcastOpsSync('tessera', `mobile_resolve_${key}`);
      triggerToast(successToast);
      onResolved();
      onClose();
    } catch {
      setErrorMsg('Falha de conexão. Tente novamente.');
    } finally {
      setBusyAction(null);
    }
  };

  const openSintoniaDm = async () => {
    setBusyAction('sintonia');
    setErrorMsg(null);
    try {
      if (target.owner_id && target.owner_id !== viewerId) {
        const res = await fetch('/api/sintonia', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ action: 'create_or_get_dm', targetUserId: target.owner_id }),
        });
        const json = await res.json().catch(() => ({}));
        if (res.ok && json?.channel?.id) {
          onClose();
          router.push(`/admin/fio?channel=${encodeURIComponent(String(json.channel.id))}`);
          return;
        }
      }
      onClose();
      router.push('/admin/fio');
    } catch {
      onClose();
      router.push('/admin/fio');
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmBlock = () => {
    const clean = blockReason.trim();
    if (clean.length < 3) return setErrorMsg('Escolha um motivo ou escreva ao menos 3 caracteres.');
    void runAction('block', `/api/tessera/work-items/${target.id}/block`, { is_blocked: true, reason: clean }, 'Bloqueio registrado · visível para a equipe');
  };

  const handleRequestChanges = () => {
    const clean = adjustComment.trim();
    if (clean.length < 3) return setErrorMsg('Informe uma orientação curta para o ajuste.');
    void runAction('adjust', `/api/tessera/reviews/${target.id}/decide`, { decision: 'request_changes', reason_category: adjustCategory, comment: clean }, 'Ajuste solicitado · enviado ao responsável');
  };

  const primaryEyebrow = target.is_blocked
    ? `Bloqueado${wait ? ` · ${wait.label}` : ''}`
    : canReviewQa
      ? `Aguardando QA${wait ? ` · ${wait.label}` : ''}`
      : target.client_name;

  const rowClass =
    'w-full py-3.5 flex items-center justify-between gap-3 text-left text-[13.5px] transition-opacity active:opacity-60 cursor-pointer disabled:opacity-45';

  return (
    <MobileBottomSheet
      open={Boolean(target)}
      onClose={onClose}
      eyebrow={primaryEyebrow}
      title={target.title}
      subtitle={`${target.client_name}${target.owner_name ? ` · ${target.owner_name.split(' ')[0]}` : ''}`}
    >
      <div className="space-y-4">
        {target.is_blocked && target.blocked_reason && (
          <p className="border-l-2 border-[var(--color-veronna-bordo)] pl-3 py-0.5 text-[12.5px] leading-snug text-[var(--color-atelier-grafite)]/80">
            {target.blocked_reason}
          </p>
        )}

        {errorMsg && (
          <p className="text-[12px] text-[var(--tess-danger)] border-l-2 border-[var(--tess-danger)] pl-3 py-0.5">
            {errorMsg}
          </p>
        )}

        {panel === 'block' ? (
          <BlockReasonPanel reason={blockReason} busy={busyAction === 'block'} onChangeReason={setBlockReason} onBack={() => setPanel('actions')} onConfirm={handleConfirmBlock} />
        ) : panel === 'adjust' ? (
          <QaAdjustPanel category={adjustCategory} comment={adjustComment} busy={busyAction === 'adjust'} onChangeCategory={setAdjustCategory} onChangeComment={setAdjustComment} onBack={() => setPanel('actions')} onConfirm={handleRequestChanges} />
        ) : (
          <div className="space-y-4">
            {/* Ação primária única */}
            {target.is_blocked ? (
              <button type="button" disabled={Boolean(busyAction)}
                onClick={() => void runAction('unblock', `/api/tessera/work-items/${target.id}/block`, { is_blocked: false }, 'Gargalo destravado · fluxo liberado')}
                className="w-full min-h-[46px] rounded-full bg-[var(--color-veronna-navy)] dark:bg-[var(--tess-accent)] text-[#FAF7F2] dark:text-[var(--tess-on-accent)] font-semibold text-[13px] inline-flex items-center justify-center gap-2 touch-press cursor-pointer disabled:opacity-50">
                {busyAction === 'unblock' ? <Loader2 size={15} className="animate-spin" /> : <Unlock size={14} />} Desbloquear agora
              </button>
            ) : canReviewQa ? (
              <button type="button" disabled={Boolean(busyAction)}
                onClick={() => void runAction('approve', `/api/tessera/reviews/${target.id}/decide`, { decision: 'approved', comment: 'Aprovado no mobile' }, 'QA aprovado · fluxo avançou')}
                className="w-full min-h-[46px] rounded-full bg-[var(--color-veronna-navy)] dark:bg-[var(--tess-accent)] text-[#FAF7F2] dark:text-[var(--tess-on-accent)] font-semibold text-[13px] inline-flex items-center justify-center gap-2 touch-press cursor-pointer disabled:opacity-50">
                {busyAction === 'approve' ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={14} />} Aprovar QA
              </button>
            ) : canFocus ? (
              <button type="button" disabled={Boolean(busyAction)}
                onClick={() => void runAction('session', '/api/tessera/focus/session', { action: target.is_live ? 'stop' : 'start', work_item_id: target.id }, target.is_live ? 'Sessão pausada · progresso salvo' : 'Foco iniciado')}
                className="w-full min-h-[46px] rounded-full bg-[var(--color-veronna-navy)] dark:bg-[var(--tess-accent)] text-[#FAF7F2] dark:text-[var(--tess-on-accent)] font-semibold text-[13px] inline-flex items-center justify-center gap-2 touch-press cursor-pointer disabled:opacity-50">
                {busyAction === 'session' ? <Loader2 size={15} className="animate-spin" /> : target.is_live ? <Square size={12} className="fill-current" /> : <Play size={12} className="fill-current" />}
                {target.is_live ? 'Pausar foco' : 'Focar agora'}
              </button>
            ) : null}

            {/* Lista editorial de ações com filetes finos */}
            <div className="divide-y divide-[var(--color-atelier-grafite)]/10 border-y border-[var(--color-atelier-grafite)]/12">
              {canReviewQa && (
                <button type="button" onClick={() => setPanel('adjust')} className={rowClass}>
                  <span className="inline-flex items-center gap-3 font-medium">
                    <RotateCcw size={15} strokeWidth={1.65} className="opacity-70" /> Pedir ajuste na revisão
                  </span>
                  <ArrowRight size={14} className="opacity-40" />
                </button>
              )}

              {canSendReview && (
                <button type="button" disabled={Boolean(busyAction)}
                  onClick={() => void runAction('review', `/api/tessera/work-items/${target.id}/transition`, { to_status: 'internal_review', reason: 'Enviado pelo mobile' }, 'Enviado para revisão interna')}
                  className={rowClass}>
                  <span className="inline-flex items-center gap-3 font-medium">
                    {busyAction === 'review' ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} strokeWidth={1.65} className="opacity-70" />}
                    Enviar para revisão interna
                  </span>
                  <ArrowRight size={14} className="opacity-40" />
                </button>
              )}

              {!target.is_blocked && !['done', 'canceled'].includes(target.status_id) && (
                <button type="button" onClick={() => setPanel('block')} className={`${rowClass} text-[var(--tess-bordo)]`}>
                  <span className="inline-flex items-center gap-3 font-medium">
                    <Lock size={15} strokeWidth={1.65} /> Reportar bloqueio
                  </span>
                  <ArrowRight size={14} className="opacity-55" />
                </button>
              )}

              {canNudge && (
                <button type="button" disabled={Boolean(busyAction)}
                  onClick={() => void runAction('nudge', '/api/tessera/operations/nudge', { work_item_id: target.id, target_user_id: target.owner_id, alert_kind: target.is_blocked ? 'blocked' : 'acompanhamento', title: target.title }, 'Lembrete enviado no Atelier')}
                  className={rowClass}>
                  <span className="inline-flex items-center gap-3 font-medium">
                    {busyAction === 'nudge' ? <Loader2 size={15} className="animate-spin" /> : <BellRing size={15} strokeWidth={1.65} className="opacity-70" />}
                    Cutucar responsável
                  </span>
                  <ArrowRight size={14} className="opacity-40" />
                </button>
              )}

              <button type="button" disabled={Boolean(busyAction)} onClick={() => void openSintoniaDm()} className={rowClass}>
                <span className="inline-flex items-center gap-3 font-medium">
                  {busyAction === 'sintonia' ? <Loader2 size={15} className="animate-spin" /> : <MessageCircle size={15} strokeWidth={1.65} className="opacity-70" />}
                  Chamar no Sintonia
                </span>
                <ArrowRight size={14} className="opacity-40" />
              </button>

              {onOpenFullDrawer && (
                <button type="button" onClick={() => { const id = target.id; onClose(); onOpenFullDrawer(id); }} className={rowClass}>
                  <span className="inline-flex items-center gap-3 font-medium text-[var(--tess-accent-text)]">
                    <ArrowUpRight size={15} strokeWidth={1.65} /> Abrir ficha completa
                  </span>
                  <span className="text-[10.5px] uppercase tracking-[0.14em] opacity-45">detalhes</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </MobileBottomSheet>
  );
}
