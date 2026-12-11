'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowUpRight, Camera, Check, Download, ExternalLink,
  FileText, FolderUp, Link as LinkIcon, Loader2, Plus, Send, Trash2, X,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { NotificationEngine } from '@/lib/NotificationEngine';

interface MissionsViewProps {
  activeProjectId: string;
  activeSubclientId?: string | null;
  currentProject: any;
}

const showToast = (msg: string) => window.dispatchEvent(new CustomEvent('showToast', { detail: msg }));

const LINK_CATEGORY_LABELS: Record<string, string> = {
  design: 'Figma & Direção',
  drive_idv: 'Identidade Visual',
  drive_fotos: 'Acervo Fotográfico',
  direcionamento: 'Estratégia',
  referencia: 'Referências',
  other: 'Recurso Externo',
};

export default function MissionsView({ activeProjectId, activeSubclientId, currentProject }: MissionsViewProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [missions, setMissions] = useState<any[]>([]);
  const [assets, setAssets] = useState<any[]>([]);
  const [quickLinks, setQuickLinks] = useState<any[]>([]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newMissionTitle, setNewMissionTitle] = useState('');
  const [newMissionDesc, setNewMissionDesc] = useState('');
  const [isAddingLink, setIsAddingLink] = useState(false);
  const [isSubmittingLink, setIsSubmittingLink] = useState(false);
  const [linkForm, setLinkForm] = useState({ title: '', url: '', type: 'design' });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const applyScope = (q: any) =>
        activeSubclientId ? q.eq('subclient_id', activeSubclientId) : q.eq('project_id', activeProjectId).is('subclient_id', null);
      const [{ data: mData }, { data: aData }, { data: lData }] = await Promise.all([
        applyScope((supabase.from('asset_missions') as any).select('*').order('created_at', { ascending: false })),
        applyScope((supabase.from('project_assets') as any).select('*').order('created_at', { ascending: false })),
        applyScope((supabase.from('project_quick_links') as any).select('*').order('created_at', { ascending: false })),
      ]);
      setMissions(mData || []);
      setAssets(aData || []);
      setQuickLinks(lData || []);
    } catch {
      showToast('Erro ao carregar o cofre de ativos.');
    } finally {
      setIsLoading(false);
    }
  }, [activeProjectId, activeSubclientId]);

  useEffect(() => { if (activeProjectId) fetchData(); }, [activeProjectId, fetchData]);

  const handleCreateMission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMissionTitle.trim()) return;
    setIsSubmitting(true);
    try {
      const { data, error } = await (supabase.from('asset_missions') as any)
        .insert({
          project_id: activeProjectId, subclient_id: activeSubclientId || null,
          title: newMissionTitle.trim(), description: newMissionDesc.trim(),
          status: 'pending', client_id: currentProject?.client_id,
        })
        .select();
      if (error) throw error;
      if (data?.[0]) setMissions(prev => [data[0], ...prev]);
      if (currentProject?.client_id) {
        await NotificationEngine.notifyUserWithEmail(
          currentProject.client_id, 'Nova Captação Solicitada',
          `A direção de arte solicitou: "${newMissionTitle.trim()}". Acesse o Cofre no seu Cockpit para enviar.`,
          'vault_new_asset',
          { clientName: currentProject.profiles?.nome?.split(' ')[0] || 'Cliente', projectName: currentProject.profiles?.nome || 'Studio Veronna', link: '/cockpit' },
        );
      }
      setNewMissionTitle('');
      setNewMissionDesc('');
      showToast('Solicitação enviada ao Cockpit do cliente.');
    } catch {
      showToast('Não foi possível criar a solicitação.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApproveMission = async (missionId: string) => {
    await (supabase.from('asset_missions') as any).update({ status: 'approved' }).eq('id', missionId);
    setMissions(prev => prev.map(m => (m.id === missionId ? { ...m, status: 'approved' } : m)));
    showToast('Material validado para direção de arte.');
    if (currentProject?.client_id) {
      await NotificationEngine.notifyUser(currentProject.client_id, 'Material Validado', 'A direção de arte recebeu e aprovou o arquivo enviado no Cofre.', 'success', '/cockpit');
    }
  };

  const handleCreateQuickLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkForm.title.trim() || !linkForm.url.trim()) return;
    setIsSubmittingLink(true);
    try {
      const { data, error } = await (supabase.from('project_quick_links') as any)
        .insert({ project_id: activeProjectId, subclient_id: activeSubclientId || null, title: linkForm.title.trim(), url: linkForm.url.trim(), type: linkForm.type })
        .select();
      if (error) throw error;
      if (data?.[0]) setQuickLinks(prev => [data[0], ...prev]);
      setLinkForm({ title: '', url: '', type: 'design' });
      setIsAddingLink(false);
      showToast('Atalho adicionado ao projeto.');
    } finally {
      setIsSubmittingLink(false);
    }
  };

  const executeDelete = async (table: 'asset_missions' | 'project_assets' | 'project_quick_links', id: string) => {
    await (supabase.from(table) as any).delete().eq('id', id);
    if (table === 'asset_missions') setMissions(prev => prev.filter(m => m.id !== id));
    if (table === 'project_assets') setAssets(prev => prev.filter(a => a.id !== id));
    if (table === 'project_quick_links') setQuickLinks(prev => prev.filter(l => l.id !== id));
    setConfirmDeleteId(null);
    showToast('Item removido.');
  };

  if (isLoading) {
    return <div className="py-20 flex justify-center"><Loader2 size={26} className="animate-spin text-[var(--color-veronna-navy)]" /></div>;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
      <section className="lg:col-span-7 bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-6 sm:p-7 shadow-[0_10px_32px_rgba(20,44,72,0.035)] space-y-6">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]">Ponte Direta com o Cockpit</span>
          <h2 className="font-elegant text-3xl text-[var(--color-veronna-grafite)]">Solicitações de Captação & Mídia</h2>
        </div>

        <form onSubmit={handleCreateMission} className="p-5 rounded-2xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/10 space-y-3 text-xs">
          <input type="text" required value={newMissionTitle} onChange={e => setNewMissionTitle(e.target.value)} placeholder="O que o cliente deve gravar ou fotografar? (Ex: Bastidores de atendimento 15s)" className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[var(--color-veronna-navy)]/15 font-semibold text-[var(--color-veronna-grafite)] outline-none focus:border-[var(--color-veronna-navy)]" />
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input type="text" value={newMissionDesc} onChange={e => setNewMissionDesc(e.target.value)} placeholder="Direção de luz, enquadramento ou referência opcional..." className="flex-1 px-3.5 py-2.5 rounded-xl bg-white border border-[var(--color-veronna-navy)]/15 text-[var(--color-veronna-grafite)] outline-none focus:border-[var(--color-veronna-navy)]" />
            <button type="submit" disabled={isSubmitting || !newMissionTitle.trim()} className="px-5 py-2.5 rounded-full bg-[var(--color-veronna-navy)] hover:bg-[var(--color-veronna-royal)] text-white text-[10.5px] font-bold uppercase tracking-[0.14em] inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50">
              {isSubmitting ? <Loader2 size={13} className="animate-spin" /> : <Send size={12} />} <span>Solicitar no Cockpit</span>
            </button>
          </div>
        </form>

        {missions.length === 0 ? (
          <div className="py-12 text-center text-xs text-[var(--color-veronna-grafite)]/55">Nenhuma captação pendente com o cliente.</div>
        ) : (
          <div className="space-y-3">
            {missions.map(m => (
              <div key={m.id} className="p-4 rounded-2xl bg-[#FAF7F2]/70 border border-[var(--color-veronna-navy)]/10 space-y-3 text-xs">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <span className={`text-[9.5px] font-bold uppercase tracking-wider ${m.status === 'approved' ? 'text-[#1F513F]' : m.status === 'completed' ? 'text-[var(--color-veronna-navy)]' : 'text-[var(--color-veronna-bordo)]'}`}>
                      {m.status === 'approved' ? 'Validado' : m.status === 'completed' ? 'Arquivo Recebido' : 'Aguardando Cliente'}
                    </span>
                    <h4 className="font-elegant text-xl text-[var(--color-veronna-grafite)]">{m.title}</h4>
                    {m.description && <p className="text-[var(--color-veronna-grafite)]/65">{m.description}</p>}
                  </div>

                  {confirmDeleteId === m.id ? (
                    <button type="button" onClick={() => executeDelete('asset_missions', m.id)} className="px-2.5 py-1 rounded-full bg-[var(--color-veronna-bordo)] text-white text-[9.5px] font-bold uppercase cursor-pointer">Confirmar</button>
                  ) : (
                    <button type="button" onClick={() => setConfirmDeleteId(m.id)} className="p-1.5 text-[var(--color-veronna-grafite)]/35 hover:text-[var(--color-veronna-bordo)] cursor-pointer"><Trash2 size={13} /></button>
                  )}
                </div>

                {m.file_url && (
                  <div className="flex items-center gap-2 pt-2 border-t border-[var(--color-veronna-navy)]/8">
                    <a href={m.file_url} target="_blank" rel="noreferrer" className="px-4 py-2 rounded-full bg-white border border-[var(--color-veronna-navy)]/15 text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)] inline-flex items-center gap-1.5">
                      <Download size={12} /> Baixar Material
                    </a>
                    {m.status === 'completed' && (
                      <button type="button" onClick={() => handleApproveMission(m.id)} className="px-4 py-2 rounded-full bg-[#1F513F] text-white text-[10.5px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer">
                        <Check size={12} /> Validar Entrega
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="lg:col-span-5 space-y-6">
        <section className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-6 shadow-[0_10px_32px_rgba(20,44,72,0.035)] space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--color-veronna-navy)]">Recursos da Direção</span>
              <h3 className="font-elegant text-2xl text-[var(--color-veronna-grafite)]">Atalhos & Pastas</h3>
            </div>
            <button type="button" onClick={() => setIsAddingLink(v => !v)} className="w-8 h-8 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 flex items-center justify-center text-[var(--color-veronna-navy)] cursor-pointer">
              {isAddingLink ? <X size={14} /> : <Plus size={14} />}
            </button>
          </div>

          {isAddingLink && (
            <form onSubmit={handleCreateQuickLink} className="p-4 rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/12 space-y-2.5 text-xs">
              <input type="text" required value={linkForm.title} onChange={e => setLinkForm({ ...linkForm, title: e.target.value })} placeholder="Nome (Ex: Figma do Feed)" className="w-full px-3 py-2 rounded-xl bg-white border border-[var(--color-veronna-navy)]/15 outline-none" />
              <select value={linkForm.type} onChange={e => setLinkForm({ ...linkForm, type: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-white border border-[var(--color-veronna-navy)]/15 outline-none">
                {Object.entries(LINK_CATEGORY_LABELS).map(([k, lbl]) => <option key={k} value={k}>{lbl}</option>)}
              </select>
              <input type="url" required value={linkForm.url} onChange={e => setLinkForm({ ...linkForm, url: e.target.value })} placeholder="https://..." className="w-full px-3 py-2 rounded-xl bg-white border border-[var(--color-veronna-navy)]/15 outline-none" />
              <button type="submit" disabled={isSubmittingLink} className="w-full py-2.5 rounded-full bg-[var(--color-veronna-navy)] text-white text-[10.5px] font-bold uppercase tracking-wider cursor-pointer">Salvar Atalho</button>
            </form>
          )}

          {quickLinks.length === 0 ? (
            <p className="text-xs text-[var(--color-veronna-grafite)]/55">Nenhum link externo cadastrado.</p>
          ) : (
            <div className="space-y-2">
              {quickLinks.map(lk => (
                <div key={lk.id} className="p-3 rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/10 flex items-center justify-between gap-2 text-xs">
                  <a href={lk.url} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 min-w-0 flex-1 hover:text-[var(--color-veronna-navy)]">
                    <LinkIcon size={13} className="text-[var(--color-veronna-navy)] shrink-0" />
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--color-veronna-grafite)] truncate">{lk.title}</p>
                      <span className="text-[10px] text-[var(--color-veronna-grafite)]/50">{LINK_CATEGORY_LABELS[lk.type] || 'Recurso'}</span>
                    </div>
                    <ExternalLink size={11} className="shrink-0 ml-auto opacity-50" />
                  </a>
                  <button type="button" onClick={() => executeDelete('project_quick_links', lk.id)} className="p-1 text-[var(--color-veronna-grafite)]/35 hover:text-[var(--color-veronna-bordo)] cursor-pointer"><Trash2 size={12} /></button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-6 shadow-[0_10px_32px_rgba(20,44,72,0.035)] space-y-4">
          <div className="flex items-center gap-2">
            <FolderUp size={16} className="text-[var(--color-veronna-navy)]" />
            <h3 className="font-elegant text-2xl text-[var(--color-veronna-grafite)]">Acervo Enviado pelo Cliente ({assets.length})</h3>
          </div>

          {assets.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--color-veronna-grafite)]/50 flex flex-col items-center gap-2">
              <Camera size={22} className="opacity-35" />
              <span>Nenhum arquivo espontâneo enviado no Cofre.</span>
            </div>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1 custom-scrollbar">
              {assets.map(a => (
                <div key={a.id} className="p-3 rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/10 flex items-center justify-between gap-2 text-xs">
                  <a href={a.file_url} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 min-w-0 flex-1">
                    <FileText size={14} className="text-[var(--color-veronna-navy)] shrink-0" />
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--color-veronna-grafite)] truncate">{a.file_name}</p>
                      <span className="text-[10px] text-[var(--color-veronna-grafite)]/50 tabular-nums">{a.file_size} · {new Date(a.created_at).toLocaleDateString('pt-BR')}</span>
                    </div>
                  </a>
                  <div className="flex items-center gap-1 shrink-0">
                    <a href={a.file_url} target="_blank" rel="noreferrer" className="p-1.5 text-[var(--color-veronna-navy)]"><ArrowUpRight size={13} /></a>
                    <button type="button" onClick={() => executeDelete('project_assets', a.id)} className="p-1.5 text-[var(--color-veronna-grafite)]/35 hover:text-[var(--color-veronna-bordo)] cursor-pointer"><Trash2 size={12} /></button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
