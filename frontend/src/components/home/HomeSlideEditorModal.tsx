// src/components/home/HomeSlideEditorModal.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { HomeSlideItem } from '@/lib/home/types';
import { HomeSlideListPanel } from './HomeSlideListPanel';
import { HomeSlideFormFields, type SlideFormValues } from './HomeSlideFormFields';
import { HomeSlideLivePreview } from './HomeSlideLivePreview';

interface HomeSlideEditorModalProps {
  slides: HomeSlideItem[];
  viewerName?: string;
  viewerAvatar?: string | null;
  onClose: () => void;
  onSaved: () => Promise<void> | void;
}

const INITIAL_VALUES: SlideFormValues = {
  title: '',
  subtitle: '',
  eyebrow: 'Direção',
  mediaUrl: '',
  mediaFit: 'cover',
  accentTone: 'navy',
  ctaLabel: '',
  ctaHref: '',
  isPinned: false,
  isActive: true,
};

export function HomeSlideEditorModal({
  slides,
  viewerName = 'Direção Studio Veronna',
  viewerAvatar = null,
  onClose,
  onSaved,
}: HomeSlideEditorModalProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [values, setValues] = useState<SlideFormValues>(INITIAL_VALUES);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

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
      setValues((prev) => ({ ...prev, mediaUrl: String(json.data.publicUrl) }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro no upload.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!values.title.trim()) {
      setErrorMsg('Informe a manchete do aviso.');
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
      if (!res.ok) throw new Error(json?.error || 'Falha ao salvar aviso.');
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
    <div
      onClick={onClose}
      className="fixed inset-0 z-[10000] bg-black/55 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="tess-solid w-full max-w-5xl max-h-[88vh] rounded-[2rem] flex flex-col overflow-hidden shadow-[0_32px_90px_rgba(6,13,24,0.45)] border border-[var(--color-atelier-grafite)]/15"
      >
        <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-[var(--color-atelier-grafite)]/10">
          <div>
            <h2 className="font-elegant text-2xl leading-none text-[var(--color-atelier-grafite)]">
              Avisos da Direção
            </h2>
            <p className="text-[11.5px] text-[var(--color-atelier-grafite)]/65 mt-1">
              Publique comunicados ou artes verticais para toda a equipe acompanhar nos Stories.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-2 rounded-full hover:bg-[var(--color-atelier-grafite)]/[0.08] transition cursor-pointer"
          >
            <X size={17} />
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

          <form
            onSubmit={handleSubmit}
            className="md:col-span-8 lg:col-span-5 p-5 overflow-y-auto custom-scrollbar flex flex-col justify-between gap-4"
          >
            <div className="space-y-3.5">
              {errorMsg && (
                <div className="text-xs px-3.5 py-2.5 rounded-2xl bg-[var(--tess-danger)]/10 text-[var(--tess-danger)] border border-[var(--tess-danger)]/20">
                  {errorMsg}
                </div>
              )}

              <HomeSlideFormFields
                values={values}
                uploading={uploading}
                onChange={(patch) => setValues((prev) => ({ ...prev, ...patch }))}
                onUpload={handleUploadImage}
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--color-atelier-grafite)]/10">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-full text-xs font-medium hover:bg-[var(--color-atelier-grafite)]/[0.08] transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || uploading}
                className="px-5 py-2 rounded-full text-xs font-semibold bg-[var(--tess-accent)] text-[var(--tess-on-accent)] hover:bg-[var(--tess-accent-hover)] disabled:opacity-50 transition cursor-pointer"
              >
                {saving ? 'Salvando...' : editingId ? 'Salvar alterações' : 'Publicar aviso'}
              </button>
            </div>
          </form>

          <HomeSlideLivePreview
            values={values}
            viewerName={viewerName}
            viewerAvatar={viewerAvatar}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}
