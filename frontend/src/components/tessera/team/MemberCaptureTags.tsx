// src/components/tessera/team/MemberCaptureTags.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { Camera, Film } from 'lucide-react';

/**
 * Tags de captação do colaborador. Quem tem a tag aparece para o cliente na Agenda.
 * Visível só para gestão (a API devolve 403 para os demais e o componente some).
 */
export function MemberCaptureTags({ userId }: { userId: string }) {
  const [state, setState] = useState<{ photo: boolean; video: boolean } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch(`/api/tessera/team/capture?user_id=${userId}`)
      .then(r => (r.ok ? r.json() : null))
      .then(d => { if (alive && d) setState({ photo: d.photo === true, video: d.video === true }); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [userId]);

  if (!state) return null;

  const toggle = async (key: 'photo' | 'video') => {
    const next = { ...state, [key]: !state[key] };
    setState(next);
    setSaving(true);
    try {
      const res = await fetch('/api/tessera/team/capture', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId, ...next }),
      });
      if (!res.ok) throw new Error();
    } catch {
      setState(state);
    } finally {
      setSaving(false);
    }
  };

  const chip = (on: boolean) =>
    `inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border transition cursor-pointer disabled:opacity-60 ${
      on
        ? 'bg-[var(--tess-accent)] text-[var(--tess-on-accent)] border-transparent'
        : 'border-[var(--color-atelier-grafite)]/20 text-[var(--color-atelier-grafite)]/70 hover:border-[var(--tess-accent)]'
    }`;

  return (
    <div className="space-y-1.5 pt-2 border-t border-[var(--color-atelier-grafite)]/10">
      <p className="text-[11px] font-semibold text-[var(--color-atelier-grafite)]/75">Habilitado para captação</p>
      <div className="flex gap-1.5">
        <button type="button" disabled={saving} onClick={() => toggle('photo')} className={chip(state.photo)}>
          <Camera className="w-3 h-3" /> Fotografia
        </button>
        <button type="button" disabled={saving} onClick={() => toggle('video')} className={chip(state.video)}>
          <Film className="w-3 h-3" /> Vídeo
        </button>
      </div>
    </div>
  );
}
