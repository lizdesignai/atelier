// src/components/home/HomeSlideEditorModal.tsx
'use client';

import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { HomeSlideItem } from '@/lib/home/types';
import { HomeSlideListPanel } from './HomeSlideListPanel';
import { HomeSlideFormFields, type SlideFormValues } from './HomeSlideFormFields';

interface HomeSlideEditorModalProps {
  slides: HomeSlideItem[];
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}

const INITIAL_VALUES: SlideFormValues = {
  title: '',
  subtitle: '',
  eyebrow: 'Direção',
  mediaUrl: '',
  mediaFit: 'contain',
  accentTone: 'navy',
  ctaLabel: '',
  ctaHref: '',
  isPinned: false,
  isActive: true,
};

export function HomeSlideEditorModal({
  slides,
  onClose,
  onSaved,
}: HomeSlideEditorModalProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [values, setValues] = useState<SlideFormValues>(INITIAL_VALUES);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setValues(INITIAL_VALUES);
    setErrorMsg(null);
  };

  const loadForEdit = (slide: HomeSlideItem) => {
    setEditingId(slide.id);
    setValues({
      title: slide.title,
      subtitle: slide.subtitle || '',
      eyebrow: slide.eyebrow || 'Direção',
      mediaUrl: slide.media_url || '',
      mediaFit: slide.media_fit,
      accentTone: slide.accent_tone,
      ctaLabel: slide.cta_label || '',
      ctaHref: slide.cta_href || '',
      isPinned: slide.is_pinned,
      isActive: slide.is_active,
    });
    setErrorMsg(null);
  };

  const handleUploadImage = async (file: File) => {
    setUploading(true);
    setErrorMsg(null);
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const formData = new FormData();
      formData.append('bucket', 'atelier-home-slides');
      formData.append('path', `${Date.now()}-${safeName}`);
      formData.append('file', file);
      const res = await fetch('/api/storage/upload', { method: 'POST', body: formData });
      const json = await res.json();
      if (!res.ok || !json?.data?.publicUrl) {
        throw new Error(json?.error?.message || 'Falha ao enviar imagem.');
      }
      setValues(prev => ({ ...prev, mediaUrl: String(json.data.publicUrl) }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro no upload.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!values.title.trim()) {
      setErrorMsg('Informe um título para o card.');
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      const payload = {
        title: values.title.trim(),
        subtitle: values.subtitle.trim() || null,
        eyebrow: values.eyebrow.trim() || null,
        media_url: values.mediaUrl.trim() || null,
        media_fit: values.mediaFit,
        accent_tone: values.accentTone,
        cta_label: values.ctaLabel.trim() || null,
        cta_href: values.ctaHref.trim() || null,
        is_pinned: values.isPinned,
        is_active: values.isActive,
      };
      const url = editingId ? `/api/home/slides/${editingId}` : '/api/home/slides';
      const method = editingId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || 'Falha ao salvar card.');
      await onSaved();
      resetForm();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao salvar.');
    } finally {
      setSaving(false);
    }
  };

  const quickPatch = async (slide: HomeSlideItem, patch: Record<string, unknown>) => {
    const res = await fetch(`/api/home/slides/${slide.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) await onSaved();
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/home/slides/${id}`, { method: 'DELETE' });
    if (res.ok) {
      if (editingId === id) resetForm();
      await onSaved();
    }
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[10000] bg-black/45 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="tess-solid w-full max-w-4xl max-h-[88vh] rounded-[1.75rem] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--color-atelier-grafite)]/10">
          <div>
            <h2 className="font-elegant text-xl text-[var(--color-atelier-grafite)]">
              Curadoria do Deck Editorial
            </h2>
            <p className="text-[11px] text-[var(--color-atelier-grafite)]/60">
              Cards personalizados convivem com as últimas entregas de design aprovadas.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-[var(--color-atelier-grafite)]/[0.08] cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 overflow-hidden">
          <HomeSlideListPanel
            slides={slides}
            editingId={editingId}
            onResetNew={resetForm}
            onSelectEdit={loadForEdit}
            onQuickPatch={quickPatch}
            onDelete={handleDelete}
          />

          <form onSubmit={handleSubmit} className="md:col-span-7 p-5 overflow-y-auto custom-scrollbar space-y-3">
            {errorMsg && (
              <div className="text-xs px-3 py-2 rounded-xl bg-[var(--tess-danger)]/10 text-[var(--tess-danger)]">
                {errorMsg}
              </div>
            )}

            <HomeSlideFormFields
              values={values}
              uploading={uploading}
              onChange={patch => setValues(prev => ({ ...prev, ...patch }))}
              onUpload={handleUploadImage}
            />

            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--color-atelier-grafite)]/10">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-full text-xs font-medium hover:bg-[var(--color-atelier-grafite)]/[0.08] cursor-pointer"
              >
                Fechar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-1.5 rounded-full text-xs font-semibold bg-[var(--tess-accent)] text-[var(--tess-on-accent)] hover:bg-[var(--tess-accent-hover)] disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Salvando...' : editingId ? 'Atualizar Card' : 'Publicar no Deck'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>,
    document.body,
  );
}
