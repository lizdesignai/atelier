// src/components/analytics/UnifiedWorkComposerModal.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Camera, Plus, Video, X } from 'lucide-react';
import type { WorkItemPriority, WorkItemType } from '@/lib/tessera/types';
import type {
  AnalyticsSubclient,
  AnalyticsTeamMember,
  ComposerMode,
  ComposerSubmission,
  WalletEntity,
} from './analyticsTypes';
import { ComposerDeliverablesField } from './ComposerDeliverablesField';

interface UnifiedWorkComposerModalProps {
  isOpen: boolean;
  initialMode: ComposerMode;
  wallet: WalletEntity[];
  subclients: AnalyticsSubclient[];
  team: AnalyticsTeamMember[];
  selectedEntity: WalletEntity | null;
  selectedSubclientId: string;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (submission: ComposerSubmission) => Promise<boolean>;
}

const DEMAND_TYPES: Array<{ id: WorkItemType; label: string }> = [
  { id: 'design', label: 'Design / Peça Gráfica' },
  { id: 'video', label: 'Vídeo / Reels' },
  { id: 'copy', label: 'Copywriting / Roteiro' },
  { id: 'planning', label: 'Planejamento Editorial' },
  { id: 'setup', label: 'Setup & Estratégia' },
  { id: 'task', label: 'Tarefa Operacional' },
];

export const UnifiedWorkComposerModal: React.FC<UnifiedWorkComposerModalProps> = ({
  isOpen,
  initialMode,
  wallet,
  subclients,
  team,
  selectedEntity,
  selectedSubclientId,
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const [mode, setMode] = useState<ComposerMode>(initialMode);
  const [title, setTitle] = useState('');
  const [entityKey, setEntityKey] = useState('');
  const [subclientId, setSubclientId] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [type, setType] = useState<WorkItemType>('design');
  const [priority, setPriority] = useState<WorkItemPriority>('medium');
  const [dueAt, setDueAt] = useState('');
  const [estimateMinutes, setEstimateMinutes] = useState(60);
  const [description, setDescription] = useState('');
  const [caption, setCaption] = useState('');
  const [meetingLink, setMeetingLink] = useState('');
  const [location, setLocation] = useState('');
  const [deliverables, setDeliverables] = useState<Array<{ label: string; url: string }>>([]);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    setTitle('');
    setDescription('');
    setCaption('');
    setMeetingLink('');
    setLocation('');
    setDeliverables([]);
    setEstimateMinutes(initialMode === 'meeting' ? 45 : initialMode === 'shooting' ? 120 : 60);
    setPriority('medium');
    if (selectedEntity) {
      setEntityKey(`${selectedEntity.kind}:${selectedEntity.id}`);
      setSubclientId(selectedEntity.kind === 'agency' ? selectedSubclientId : '');
    } else if (wallet[0]) {
      setEntityKey(`${wallet[0].kind}:${wallet[0].id}`);
      setSubclientId('');
    }
  }, [isOpen, initialMode, selectedEntity, selectedSubclientId, wallet]);

  if (!isOpen) return null;

  const [targetKind, targetId] = (entityKey || 'project:').split(':') as ['project' | 'agency', string];
  const agencySubclients = targetKind === 'agency' ? subclients.filter(s => s.agency_id === targetId) : [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const ok = await onSubmit({
      mode,
      title,
      targetKind: targetKind === 'agency' ? 'agency' : 'project',
      projectId: targetKind === 'project' ? targetId : '',
      agencyId: targetKind === 'agency' ? targetId : '',
      subclientId: targetKind === 'agency' ? subclientId : '',
      ownerId,
      type,
      priority,
      dueAt,
      estimateMinutes,
      description,
      caption: mode === 'demand' ? caption : undefined,
      meetingLink: mode === 'meeting' ? meetingLink : undefined,
      location: mode === 'shooting' ? location : undefined,
      deliverables: deliverables.length ? deliverables : undefined,
    });
    if (ok) onClose();
  };

  const inputCls = 'w-full rounded-xl border border-[var(--color-atelier-grafite)]/15 bg-white/75 dark:bg-white/[0.06] px-3 py-2 text-[var(--color-atelier-grafite)] outline-none focus:border-[var(--color-atelier-terracota)]/50';
  const labelCls = 'block text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-atelier-terracota)]/80 mb-1';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md" onClick={onClose}>
      <form
        onSubmit={handleSubmit}
        onClick={e => e.stopPropagation()}
        className="w-full max-w-xl max-h-[90vh] flex flex-col rounded-[1.75rem] bg-[var(--color-atelier-creme)] border border-[var(--panel-border)] shadow-2xl overflow-hidden"
      >
        <div className="shrink-0 px-6 py-4 border-b border-[var(--color-atelier-grafite)]/10 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--color-atelier-terracota)]">
              Studio Veronna · Tessera
            </span>
            <h3 className="font-elegant text-2xl text-[var(--color-atelier-grafite)] leading-none mt-1">
              Despachar <span className="italic">Operação.</span>
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar p-6 space-y-3.5 text-xs">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] border border-[var(--color-atelier-grafite)]/10">
            {([
              { id: 'demand', label: 'Demanda', icon: Plus },
              { id: 'meeting', label: 'Reunião', icon: Video },
              { id: 'shooting', label: 'Captação', icon: Camera },
            ] as const).map(tab => {
              const Icon = tab.icon;
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={`relative py-1.5 rounded-lg font-semibold flex items-center justify-center gap-1.5 transition-colors z-10 ${
                    active ? 'text-[#FAF7F2]' : 'text-[var(--color-atelier-grafite)]/70'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="composer-mode-pill"
                      className="absolute inset-0 rounded-lg bg-[var(--color-veronna-navy)] -z-10"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    />
                  )}
                  <Icon className="w-3.5 h-3.5" /> {tab.label}
                </button>
              );
            })}
          </div>

          <div>
            <label className={labelCls}>Título *</label>
            <input
              required
              minLength={3}
              maxLength={200}
              value={title}
              onChange={e => setTitle(e.target.value)}
              placeholder={
                mode === 'meeting'
                  ? 'Ex.: Alinhamento de Campanha Mensal'
                  : mode === 'shooting'
                  ? 'Ex.: Captação Externa · Coleção Outono'
                  : 'Ex.: Carrossel 5 Motivos + Capa'
              }
              className={inputCls}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Cliente / Agência</label>
              <select
                value={entityKey}
                onChange={e => {
                  setEntityKey(e.target.value);
                  setSubclientId('');
                }}
                className={inputCls}
              >
                <option value="project:">Interno / Studio Veronna</option>
                {wallet.map(w => (
                  <option key={`${w.kind}:${w.id}`} value={`${w.kind}:${w.id}`}>
                    [{w.label}] {w.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelCls}>Responsável</label>
              <select value={ownerId} onChange={e => setOwnerId(e.target.value)} className={inputCls}>
                <option value="">Roteamento automático / Entrada</option>
                {team.map(m => (
                  <option key={m.id} value={m.id}>{m.nome}</option>
                ))}
              </select>
            </div>
          </div>

          {agencySubclients.length > 0 && (
            <div>
              <label className={labelCls}>Subcliente da Agência</label>
              <select value={subclientId} onChange={e => setSubclientId(e.target.value)} className={inputCls}>
                <option value="">Geral da Agência</option>
                {agencySubclients.map(sc => (
                  <option key={sc.id} value={sc.id}>{sc.name}</option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {mode === 'demand' && (
              <div className="col-span-2 sm:col-span-1">
                <label className={labelCls}>Tipo</label>
                <select value={type} onChange={e => setType(e.target.value as WorkItemType)} className={inputCls}>
                  {DEMAND_TYPES.map(t => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className={labelCls}>Prioridade</label>
              <select value={priority} onChange={e => setPriority(e.target.value as WorkItemPriority)} className={inputCls}>
                <option value="low">Baixa</option>
                <option value="medium">Média</option>
                <option value="high">Alta</option>
                <option value="urgent">Urgente</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Prazo</label>
              <input type="date" value={dueAt} onChange={e => setDueAt(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Est. (min)</label>
              <input type="number" min={5} max={2400} step={5} value={estimateMinutes} onChange={e => setEstimateMinutes(Number(e.target.value) || 60)} className={inputCls} />
            </div>
          </div>

          {mode === 'meeting' && (
            <div>
              <label className={labelCls}>Link da Reunião (Meet / Zoom)</label>
              <input type="url" value={meetingLink} onChange={e => setMeetingLink(e.target.value)} placeholder="https://meet.google.com/..." className={inputCls} />
            </div>
          )}

          {mode === 'shooting' && (
            <div>
              <label className={labelCls}>Local / Endereço da Captação</label>
              <input value={location} onChange={e => setLocation(e.target.value)} placeholder="Ex.: Estúdio Central · Rua ..." className={inputCls} />
            </div>
          )}

          <div>
            <label className={labelCls}>Briefing / Notas</label>
            <textarea rows={3} value={description} onChange={e => setDescription(e.target.value)} placeholder="Instruções, referências ou pauta..." className={inputCls} />
          </div>

          {mode === 'demand' && (
            <div>
              <label className={labelCls}>Legenda / Copy (opcional)</label>
              <textarea rows={2} value={caption} onChange={e => setCaption(e.target.value)} placeholder="Texto de apoio ou legenda..." className={inputCls} />
            </div>
          )}

          <ComposerDeliverablesField
            deliverables={deliverables}
            onChange={setDeliverables}
            onUploadingChange={setIsUploading}
          />
        </div>

        <div className="shrink-0 px-6 py-4 border-t border-[var(--color-atelier-grafite)]/10 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-full text-xs font-medium text-[var(--color-atelier-grafite)]/70">
            Cancelar
          </button>
          <button type="submit" disabled={isSubmitting || isUploading} className="px-5 py-2 rounded-full bg-[var(--color-veronna-navy)] text-[#FAF7F2] text-xs font-semibold disabled:opacity-50">
            {isSubmitting ? 'Despachando...' : 'Confirmar & Despachar'}
          </button>
        </div>
      </form>
    </div>
  );
};
