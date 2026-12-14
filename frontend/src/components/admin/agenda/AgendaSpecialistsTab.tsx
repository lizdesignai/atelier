// src/components/admin/agenda/AgendaSpecialistsTab.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { Camera, Film, Loader2, Save } from 'lucide-react';
import type { CaptureSpecialistItem } from '@/lib/bookings/captureSchema';

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AgendaSpecialistsTab() {
  const [items, setItems] = useState<CaptureSpecialistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [bios, setBios] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/bookings/specialists?all=1');
      if (res.ok) {
        const data = await res.json();
        const list: CaptureSpecialistItem[] = data.specialists || [];
        setItems(list);
        const nextBios: Record<string, string> = {};
        for (const sp of list) nextBios[sp.id] = sp.bio_short || '';
        setBios(nextBios);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const persist = async (sp: CaptureSpecialistItem, nextVideo: boolean, nextPhoto: boolean, bioText: string) => {
    setSavingId(sp.id);
    setFeedback(null);
    setItems(prev =>
      prev.map(item =>
        item.id === sp.id
          ? { ...item, can_video: nextVideo, can_photo: nextPhoto, bio_short: bioText || null, configured: true }
          : item,
      ),
    );
    try {
      const res = await fetch('/api/bookings/specialists', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileId: sp.id,
          canVideo: nextVideo,
          canPhoto: nextPhoto,
          bioShort: bioText,
          isActive: nextVideo || nextPhoto,
        }),
      });
      if (!res.ok) throw new Error('Falha ao salvar especialista.');
      setFeedback(`Especialidade de ${sp.name.split(' ')[0]} atualizada.`);
    } catch {
      setFeedback('Não foi possível salvar a alteração.');
      await loadAll();
    } finally {
      setSavingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="animate-spin text-[var(--tess-accent-text)]" size={22} />
      </div>
    );
  }

  return (
    <section className="flex-1 min-h-0 flex flex-col gap-2 overflow-hidden">
      <div className="shrink-0 flex flex-wrap items-baseline justify-between gap-2 px-1">
        <div>
          <h2 className="font-elegant text-xl text-[var(--color-atelier-grafite)] leading-none">
            Especialistas de Captação
          </h2>
          <p className="text-[11px] text-[var(--color-atelier-grafite)]/55 mt-1">
            Defina quais colaboradores aparecem para o cliente em Vídeo e Fotografia na tela /agenda.
          </p>
        </div>
        {feedback && (
          <span className="text-[11px] font-medium text-[var(--tess-success)]">{feedback}</span>
        )}
      </div>

      <div className="tess-card p-4 flex-1 min-h-0 overflow-y-auto custom-scrollbar divide-y divide-[var(--color-atelier-grafite)]/8">
        {items.map(sp => {
          const isSaving = savingId === sp.id;
          return (
            <div
              key={sp.id}
              className="py-3 first:pt-1 flex flex-col md:flex-row md:items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-full overflow-hidden bg-[var(--tess-accent)]/12 text-[var(--tess-accent-text)] flex items-center justify-center text-xs font-bold shrink-0">
                  {sp.avatar_url ? (
                    <img src={sp.avatar_url} alt={sp.name} className="w-full h-full object-cover" />
                  ) : (
                    initialsOf(sp.name)
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--color-atelier-grafite)] truncate">
                    {sp.name}
                  </p>
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/55 truncate">
                    {sp.cargo || 'Equipe Atelier'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={bios[sp.id] ?? ''}
                  onChange={e => setBios(prev => ({ ...prev, [sp.id]: e.target.value }))}
                  placeholder="Especialidade curta (ex.: Direção de Vídeo)"
                  maxLength={100}
                  className="w-56 rounded-xl px-2.5 py-1.5 text-xs bg-white/70 dark:bg-black/20 border border-[var(--color-atelier-grafite)]/15"
                />

                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => persist(sp, !sp.can_video, sp.can_photo, bios[sp.id] ?? '')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold transition cursor-pointer ${
                    sp.can_video
                      ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)]'
                      : 'tess-surface border border-[var(--color-atelier-grafite)]/15 text-[var(--color-atelier-grafite)]/60'
                  }`}
                >
                  <Film size={12} />
                  <span>Vídeo</span>
                </button>

                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => persist(sp, sp.can_video, !sp.can_photo, bios[sp.id] ?? '')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold transition cursor-pointer ${
                    sp.can_photo
                      ? 'bg-[var(--tess-bordo)] text-white'
                      : 'tess-surface border border-[var(--color-atelier-grafite)]/15 text-[var(--color-atelier-grafite)]/60'
                  }`}
                >
                  <Camera size={12} />
                  <span>Fotografia</span>
                </button>

                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => persist(sp, sp.can_video, sp.can_photo, bios[sp.id] ?? '')}
                  title="Salvar descrição"
                  className="p-1.5 rounded-full tess-surface border border-[var(--color-atelier-grafite)]/15 hover:border-[var(--tess-accent)]/40 transition cursor-pointer"
                >
                  <Save size={13} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
