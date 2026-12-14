// src/components/admin/agenda/AgendaCaptureTab.tsx
'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { CaptureSpecialistItem } from '@/lib/bookings/captureSchema';
import { AgendaCollectiveManager } from './AgendaCollectiveManager';

export function AgendaCaptureTab() {
  const [team, setTeam] = useState<CaptureSpecialistItem[]>([]);
  const [types, setTypes] = useState({ photo: true, video: true });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const [t, c] = await Promise.all([
      fetch('/api/bookings/specialists?all=1').then(r => r.json()).catch(() => ({})),
      fetch('/api/bookings/capture-config').then(r => r.json()).catch(() => ({})),
    ]);
    setTeam(t.specialists || []);
    // Para o admin, mostra o estado salvo (não o "efetivo"): efetivo exige equipe tagueada.
    if (c.config) setTypes({ photo: !!c.config.photo, video: !!c.config.video });
    setLoading(false);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const saveTypes = async (next: { photo: boolean; video: boolean }) => {
    setTypes(next);
    await fetch('/api/bookings/capture-config', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(next),
    });
  };

  const setActive = async (sp: CaptureSpecialistItem, isActive: boolean) => {
    setTeam(prev => prev.map(x => (x.id === sp.id ? { ...x, is_active: isActive } : x)));
    await fetch('/api/bookings/specialists', {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profileId: sp.id, isActive, bioShort: sp.bio_short || '' }),
    });
  };

  if (loading) return <div className="flex-1 grid place-items-center"><Loader2 className="animate-spin" size={22} /></div>;

  const tagged = team.filter(t => t.tag_photo || t.tag_video);

  return (
    <section className="flex-1 min-h-0 overflow-y-auto custom-scrollbar space-y-12 pb-10 pr-1">
      <div>
        <h2 className="font-elegant text-xl">Tipos de captação oferecidos</h2>
        <p className="font-roboto text-base text-[var(--color-atelier-grafite)]/60 mt-1 mb-3">
          O cliente só vê o tipo ligado aqui e com ao menos um colaborador disponível.
        </p>
        <div className="flex gap-8 font-roboto text-lg">
          {([['photo', 'Fotografia'], ['video', 'Vídeo']] as const).map(([k, label]) => (
            <label key={k} className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={types[k]} onChange={e => saveTypes({ ...types, [k]: e.target.checked })} />
              {label}
            </label>
          ))}
        </div>
      </div>

      <div>
        <h2 className="font-elegant text-xl">Colaboradores</h2>
        <p className="font-roboto text-base text-[var(--color-atelier-grafite)]/60 mt-1 mb-3">
          Quem faz foto ou vídeo é definido no Tessera (Equipe → Captação). Aqui você liga ou desliga a disponibilidade.
        </p>
        {tagged.length === 0 ? (
          <p className="font-roboto text-base text-[var(--color-veronna-bordo)]">
            Nenhum colaborador com tag de captação. Marque no Tessera para que apareçam aos clientes.
          </p>
        ) : tagged.map(sp => (
          <label key={sp.id} className="flex items-baseline justify-between gap-4 py-3 border-t border-[var(--color-atelier-grafite)]/15 cursor-pointer">
            <span>
              <span className="font-elegant text-base">{sp.name}</span>
              <span className="font-roboto text-sm text-[var(--color-atelier-grafite)]/60 ml-3">
                {[sp.tag_photo && 'Fotografia', sp.tag_video && 'Vídeo'].filter(Boolean).join(' · ')}
              </span>
            </span>
            <span className="font-roboto text-base flex items-center gap-2">
              <input type="checkbox" checked={sp.is_active} onChange={e => setActive(sp, e.target.checked)} />
              Disponível
            </span>
          </label>
        ))}
      </div>

      <div>
        <h2 className="font-elegant text-xl mb-4">Captação coletiva</h2>
        <AgendaCollectiveManager team={team} />
      </div>
    </section>
  );
}

