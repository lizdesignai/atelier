// src/components/layout/mobile/QuickCaptureSheet.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, Lock, Plus, Send } from 'lucide-react';
import { triggerToast } from '@/app/ClientShell';
import { broadcastOpsSync } from '@/lib/ops/opsBroadcast';
import { BLOCK_REASON_CHIPS } from '@/lib/mobile/mobileBehavior';
import type { WorkItemPriority, WorkItemType } from '@/lib/tessera/types';
import { MobileBottomSheet } from '@/components/mobile/MobileBottomSheet';
import {
  DUE_CHIPS,
  PRIORITY_CHIPS,
  TYPE_CHIPS,
  computeDueIso,
  type QuickCaptureTab,
} from './quickCaptureConstants';

export type { QuickCaptureTab };

interface QuickCaptureSheetProps {
  open: boolean;
  initialTab?: QuickCaptureTab;
  isManager: boolean;
  onClose: () => void;
}

const tagClass = (active: boolean, tone: 'navy' | 'bordo' = 'navy') =>
  `px-2.5 py-1 rounded-md text-[11.5px] font-medium border transition cursor-pointer ${
    active
      ? tone === 'bordo'
        ? 'bg-[var(--color-veronna-bordo)] text-[#FAF7F2] border-[var(--color-veronna-bordo)]'
        : 'bg-[var(--color-veronna-navy)] dark:bg-[var(--tess-accent)] text-[#FAF7F2] dark:text-[var(--tess-on-accent)] border-transparent'
      : 'bg-transparent border-[var(--color-atelier-grafite)]/16 text-[var(--color-atelier-grafite)]/78'
  }`;

export function QuickCaptureSheet({
  open,
  initialTab = 'demand',
  isManager,
  onClose,
}: QuickCaptureSheetProps) {
  const [tab, setTab] = useState<QuickCaptureTab>(initialTab);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<WorkItemType>('task');
  const [priority, setPriority] = useState<WorkItemPriority>('medium');
  const [dueChoice, setDueChoice] = useState<'today' | 'tomorrow' | 'week' | 'none'>('today');
  const [projectId, setProjectId] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [projects, setProjects] = useState<Array<{ id: string; title: string }>>([]);
  const [members, setMembers] = useState<Array<{ id: string; name: string }>>([]);
  const [openItems, setOpenItems] = useState<Array<{ id: string; title: string; client_name?: string | null }>>([]);
  const [selectedBlockId, setSelectedBlockId] = useState('');
  const [blockReason, setBlockReason] = useState('');
  const [channels, setChannels] = useState<Array<{ id: string; name: string; type: string }>>([]);
  const [team, setTeam] = useState<Array<{ id: string; nome: string }>>([]);
  const [sintoniaTarget, setSintoniaTarget] = useState('');
  const [sintoniaText, setSintoniaText] = useState('');

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setErrorMsg(null);
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    if (tab === 'demand' && projects.length === 0) {
      fetch('/api/tessera/work-items?view=board&limit=1', { credentials: 'include' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (Array.isArray(d?.projects)) setProjects(d.projects);
          if (Array.isArray(d?.members)) setMembers(d.members);
        })
        .catch(() => {});
    }
    if (tab === 'block') {
      fetch('/api/tessera/work-items?limit=40&blocked=false', { credentials: 'include' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          const list = (Array.isArray(d?.items) ? d.items : []).filter((it: { status_id?: string }) => !['done', 'canceled'].includes(it.status_id || ''));
          setOpenItems(list);
          if (!selectedBlockId && list[0]?.id) setSelectedBlockId(list[0].id);
        })
        .catch(() => {});
    }
    if (tab === 'sintonia' && channels.length === 0) {
      fetch('/api/sintonia?action=init', { credentials: 'include' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          const corp = (Array.isArray(d?.channels) ? d.channels : []).filter((c: { type?: string }) => ['fio_geral', 'general', 'corporate_global'].includes(c.type || ''));
          setChannels(corp);
          setTeam(Array.isArray(d?.teamMembers) ? d.teamMembers : []);
          if (!sintoniaTarget && corp[0]?.id) setSintoniaTarget(`ch:${corp[0].id}`);
        })
        .catch(() => {});
    }
  }, [open, tab, projects.length, channels.length, selectedBlockId, sintoniaTarget]);

  const resetAndClose = () => {
    setTitle('');
    setBlockReason('');
    setSintoniaText('');
    setErrorMsg(null);
    onClose();
  };

  const submitDemand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3) return setErrorMsg('Informe um título curto para a demanda.');
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const dueDef = DUE_CHIPS.find((c) => c.id === dueChoice);
      const res = await fetch('/api/tessera/work-items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title: title.trim(),
          type,
          priority,
          estimate_minutes: type === 'video' ? 120 : type === 'reuniao' ? 45 : 60,
          due_at: dueDef ? computeDueIso(dueDef.days) : undefined,
          project_id: projectId || undefined,
          owner_id: isManager && ownerId ? ownerId : undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return setErrorMsg(json?.error || 'Não foi possível criar a demanda.');
      broadcastOpsSync('tessera', 'mobile_quick_create');
      triggerToast('Demanda criada · já está no fluxo');
      resetAndClose();
    } catch {
      setErrorMsg('Falha de rede ao criar demanda.');
    } finally {
      setSubmitting(false);
    }
  };

  const submitBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBlockId || blockReason.trim().length < 3) return setErrorMsg('Selecione a demanda e informe o motivo.');
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/tessera/work-items/${selectedBlockId}/block`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ is_blocked: true, reason: blockReason.trim() }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) return setErrorMsg(json?.error || 'Não foi possível registrar o bloqueio.');
      broadcastOpsSync('tessera', 'mobile_quick_block');
      triggerToast('Bloqueio sinalizado para a equipe');
      resetAndClose();
    } catch {
      setErrorMsg('Falha de rede ao registrar bloqueio.');
    } finally {
      setSubmitting(false);
    }
  };

  const submitSintonia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sintoniaTarget || !sintoniaText.trim()) return setErrorMsg('Escolha o destino e escreva a mensagem.');
    setSubmitting(true);
    setErrorMsg(null);
    try {
      let channelId = sintoniaTarget.startsWith('ch:') ? sintoniaTarget.slice(3) : '';
      if (sintoniaTarget.startsWith('dm:')) {
        const dmRes = await fetch('/api/sintonia', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ action: 'create_or_get_dm', targetUserId: sintoniaTarget.slice(3) }),
        });
        const dmJson = await dmRes.json().catch(() => ({}));
        if (!dmRes.ok || !dmJson?.channel?.id) return setErrorMsg(dmJson?.error || 'Não foi possível abrir conversa.');
        channelId = String(dmJson.channel.id);
      }
      const res = await fetch('/api/sintonia', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action: 'send_message', channelId, textContent: sintoniaText.trim() }),
      });
      if (!res.ok) return setErrorMsg('Não foi possível enviar a mensagem.');
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel('atelier-sintonia-sync');
        bc.postMessage({ type: 'sent', channelId });
        bc.close();
      }
      triggerToast('Mensagem enviada no Sintonia');
      resetAndClose();
    } catch {
      setErrorMsg('Falha de rede ao enviar mensagem.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MobileBottomSheet open={open} onClose={resetAndClose} eyebrow="Registro" title="Captura Rápida">
      <div className="space-y-5">
        <div className="flex items-center gap-6 border-b border-[var(--color-atelier-grafite)]/12">
          {([
            { id: 'demand', label: 'Demanda' },
            { id: 'block', label: 'Bloqueio' },
            { id: 'sintonia', label: 'Sintonia' },
          ] as const).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => { setTab(t.id); setErrorMsg(null); }}
                className={`pb-2 text-[13px] transition cursor-pointer ${
                  active
                    ? 'font-medium text-[var(--color-veronna-bordo)] dark:text-[var(--tess-accent-text)] border-b-2 border-current -mb-px'
                    : 'text-[var(--color-atelier-grafite)]/55'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {errorMsg && (
          <p className="text-[12px] text-[var(--tess-danger)] border-l-2 border-[var(--tess-danger)] pl-3 py-0.5">{errorMsg}</p>
        )}

        {tab === 'demand' && (
          <form onSubmit={submitDemand} className="space-y-4">
            <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="O que precisa ser feito?"
              className="w-full bg-transparent border-b border-[var(--color-atelier-grafite)]/22 pb-2.5 text-[16px] font-medium text-[var(--color-atelier-grafite)] placeholder:text-[var(--color-atelier-grafite)]/40 outline-none focus:border-[var(--color-veronna-navy)]" />

            <div className="space-y-2">
              <span className="tess-eyebrow block">Formato</span>
              <div className="flex flex-wrap gap-1.5">
                {TYPE_CHIPS.map((c) => (
                  <button key={c.id} type="button" onClick={() => setType(c.id)} className={tagClass(type === c.id)}>{c.label}</button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="tess-eyebrow block">Prioridade & Prazo</span>
              <div className="flex flex-wrap gap-1.5">
                {PRIORITY_CHIPS.map((c) => (
                  <button key={c.id} type="button" onClick={() => setPriority(c.id)} className={tagClass(priority === c.id, 'bordo')}>{c.label}</button>
                ))}
                {DUE_CHIPS.map((c) => (
                  <button key={c.id} type="button" onClick={() => setDueChoice(c.id)} className={tagClass(dueChoice === c.id)}>{c.label}</button>
                ))}
              </div>
            </div>

            <div className={`grid gap-3 pt-1 ${isManager ? 'grid-cols-2' : 'grid-cols-1'}`}>
              <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="bg-transparent border-b border-[var(--color-atelier-grafite)]/20 pb-2 text-[12.5px] outline-none">
                <option value="">Projeto (opcional)</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </select>
              {isManager && (
                <select value={ownerId} onChange={(e) => setOwnerId(e.target.value)} className="bg-transparent border-b border-[var(--color-atelier-grafite)]/20 pb-2 text-[12.5px] outline-none">
                  <option value="">Responsável (auto)</option>
                  {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              )}
            </div>

            <button type="submit" disabled={submitting} className="w-full min-h-[46px] mt-1 rounded-full bg-[var(--color-veronna-navy)] dark:bg-[var(--tess-accent)] text-[#FAF7F2] dark:text-[var(--tess-on-accent)] font-semibold text-[13px] inline-flex items-center justify-center gap-2 touch-press cursor-pointer disabled:opacity-50">
              {submitting ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />} Criar demanda
            </button>
          </form>
        )}

        {tab === 'block' && (
          <form onSubmit={submitBlock} className="space-y-4">
            <select value={selectedBlockId} onChange={(e) => setSelectedBlockId(e.target.value)} className="w-full bg-transparent border-b border-[var(--color-atelier-grafite)]/22 pb-2.5 text-[13.5px] outline-none">
              {openItems.length === 0 && <option value="">Nenhuma demanda aberta encontrada</option>}
              {openItems.map((it) => <option key={it.id} value={it.id}>{it.title}{it.client_name ? ` — ${it.client_name}` : ''}</option>)}
            </select>
            <div className="flex flex-wrap gap-1.5">
              {BLOCK_REASON_CHIPS.map((c) => (
                <button key={c.id} type="button" onClick={() => setBlockReason(c.reason)} className={tagClass(blockReason === c.reason, 'bordo')}>{c.label}</button>
              ))}
            </div>
            <textarea rows={2} value={blockReason} onChange={(e) => setBlockReason(e.target.value)} placeholder="Detalhe rápido do bloqueio..." className="w-full bg-transparent border-b border-[var(--color-atelier-grafite)]/20 py-2 text-[13.5px] outline-none resize-none" />
            <button type="submit" disabled={submitting} className="w-full min-h-[46px] rounded-full bg-[var(--color-veronna-bordo)] text-[#FAF7F2] font-semibold text-[13px] inline-flex items-center justify-center gap-2 touch-press cursor-pointer disabled:opacity-50">
              {submitting ? <Loader2 size={15} className="animate-spin" /> : <Lock size={14} />} Registrar bloqueio
            </button>
          </form>
        )}

        {tab === 'sintonia' && (
          <form onSubmit={submitSintonia} className="space-y-4">
            <select value={sintoniaTarget} onChange={(e) => setSintoniaTarget(e.target.value)} className="w-full bg-transparent border-b border-[var(--color-atelier-grafite)]/22 pb-2.5 text-[13.5px] outline-none">
              <option value="">Escolha canal ou pessoa</option>
              {channels.map((ch) => <option key={ch.id} value={`ch:${ch.id}`}># {ch.name}</option>)}
              {team.map((m) => <option key={m.id} value={`dm:${m.id}`}>DM · {m.nome.split(' ')[0]}</option>)}
            </select>
            <textarea rows={3} value={sintoniaText} onChange={(e) => setSintoniaText(e.target.value)} placeholder="Despacho direto para a equipe..." className="w-full bg-transparent border-b border-[var(--color-atelier-grafite)]/20 py-2 text-[14px] outline-none resize-none" />
            <button type="submit" disabled={submitting} className="w-full min-h-[46px] rounded-full bg-[var(--color-veronna-navy)] dark:bg-[var(--tess-accent)] text-[#FAF7F2] dark:text-[var(--tess-on-accent)] font-semibold text-[13px] inline-flex items-center justify-center gap-2 touch-press cursor-pointer disabled:opacity-50">
              {submitting ? <Loader2 size={15} className="animate-spin" /> : <Send size={14} />} Enviar no Sintonia
            </button>
          </form>
        )}
      </div>
    </MobileBottomSheet>
  );
}
