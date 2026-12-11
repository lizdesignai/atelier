'use client';

import React, { useState } from 'react';
import { Camera, Loader2, Sparkles, X } from 'lucide-react';
import { CLIENT_IDV_STAGES } from '@/lib/idv/clientIdvStages';
import { supabase } from '@/lib/supabase';

interface IdvStudioUpdateModalProps {
  open: boolean;
  projectId: string;
  currentPhase: string;
  onClose: () => void;
  onPublished: () => void;
}

export function IdvStudioUpdateModal({
  open,
  projectId,
  currentPhase,
  onClose,
  onPublished,
}: IdvStudioUpdateModalProps) {
  const [stageId, setStageId] = useState(currentPhase || 'develop');
  const [caption, setCaption] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setErrorMsg(null);
    try {
      const ext = file.name.split('.').pop() || 'jpg';
      const path = `bastidores/${projectId}_${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from('moodboard').upload(path, file);
      if (error) throw error;
      const { data } = supabase.storage.from('moodboard').getPublicUrl(path);
      setImageUrl(data.publicUrl);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao enviar imagem.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim() || saving) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/studio-updates`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stage_id: stageId, caption: caption.trim(), image_url: imageUrl }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Erro ao publicar bastidor.');
      setCaption('');
      setImageUrl(null);
      onPublished();
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao publicar bastidor.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={e => e.stopPropagation()}
        className="w-full max-w-md bg-white rounded-2xl border border-[var(--color-veronna-navy)]/15 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[var(--color-veronna-navy)]/10 flex items-center justify-between">
          <div>
            <span className="text-[9.5px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)] block">
              Portal do Cliente · Bastidor
            </span>
            <h3 className="font-elegant text-xl text-[var(--color-veronna-grafite)]">
              Compartilhar Avanço da Bancada
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full hover:bg-[#FAF7F2] cursor-pointer">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {errorMsg}
            </p>
          )}

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)]/65 mb-1">
              Capítulo da Jornada
            </label>
            <select
              value={stageId}
              onChange={e => setStageId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 text-xs text-[var(--color-veronna-grafite)] outline-none"
            >
              {CLIENT_IDV_STAGES.map(st => (
                <option key={st.id} value={st.id}>
                  {st.num} · {st.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)]/65 mb-1">
              Imagem Editorial (ideal 9:16 ou vertical, opcional)
            </label>
            <label className="w-full h-32 rounded-xl border border-dashed border-[var(--color-veronna-navy)]/25 bg-[#FAF7F2] hover:bg-[#FAF7F2]/70 flex flex-col items-center justify-center gap-1.5 cursor-pointer overflow-hidden relative">
              <input type="file" accept="image/*" onChange={handleUploadImage} disabled={uploading} className="hidden" />
              {imageUrl ? (
                <img src={imageUrl} alt="Prévia" className="w-full h-full object-cover" />
              ) : uploading ? (
                <Loader2 size={18} className="animate-spin text-[var(--color-veronna-navy)]" />
              ) : (
                <>
                  <Camera size={18} className="text-[var(--color-veronna-navy)]" />
                  <span className="text-[11px] font-medium text-[var(--color-veronna-grafite)]/70">
                    Anexar foto de processo / esboço
                  </span>
                </>
              )}
            </label>
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)]/65 mb-1">
              Nota Editorial para o Cliente
            </label>
            <textarea
              rows={3}
              maxLength={400}
              required
              value={caption}
              onChange={e => setCaption(e.target.value)}
              placeholder="Ex: Hoje refinamos as curvas do monograma buscando equilíbrio em tamanhos reduzidos."
              className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/15 text-xs text-[var(--color-veronna-grafite)] outline-none resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-full text-[10.5px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)]/65 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || uploading || !caption.trim()}
              className="px-4 py-2 rounded-full bg-[var(--color-veronna-navy)] text-white text-[10.5px] font-bold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {saving ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
              <span>Publicar Bastidor</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
