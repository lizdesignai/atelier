// src/components/sintonia/SintoniaModals.tsx
'use client';

import React, { useState } from 'react';
import { ChevronRight, Loader2, Music, Search, X } from 'lucide-react';
import { MOOD_OPTIONS, type SintoniaProfile } from '@/lib/sintonia/types';
import UserAvatar from '@/components/global/UserAvatar';

export function DailyJamModal({
  open,
  currentUser,
  onClose,
  onSave,
}: {
  open: boolean;
  currentUser: SintoniaProfile | null;
  onClose: () => void;
  onSave: (mood: string | null, songId: string | null) => Promise<void>;
}) {
  const [mood, setMood] = useState(currentUser?.current_mood || '');
  const [query, setQuery] = useState('');
  const [tracks, setTracks] = useState<Array<{ id: string; name: string; artist: string; albumArt?: string }>>([]);
  const [searching, setSearching] = useState(false);
  const [song, setSong] = useState<{ id: string; name: string; artist: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!open) return null;

  const searchSpotify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setErr(null);
    try {
      const res = await fetch(`/api/spotify/search?q=${encodeURIComponent(query)}`);
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || 'Erro ao buscar no Spotify.');
      setTracks(d.tracks || []);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Falha ao consultar Spotify.');
      setTracks([]);
    } finally {
      setSearching(false);
    }
  };

  const handleSave = async (clear = false) => {
    setSaving(true);
    setErr(null);
    try {
      if (clear) await onSave(null, null);
      else await onSave(mood || null, song?.id || currentUser?.current_song_id || null);
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Erro ao salvar vibe.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/45 backdrop-blur-xs z-[130] flex items-center justify-center p-4" onClick={onClose}>
      <div className="tess-card p-6 w-full max-w-md relative space-y-4" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={onClose} className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-[var(--color-atelier-grafite)]/[0.08] cursor-pointer">
          <X size={16} />
        </button>
        <div>
          <h3 className="font-elegant text-2xl text-[var(--color-atelier-grafite)]">Minha Vibe Hoje</h3>
          <p className="text-[12px] text-[var(--color-atelier-grafite)]/60">Compartilhe seu ritmo e trilha do dia com a equipe.</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {MOOD_OPTIONS.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMood(m.id)}
              className={`px-3 py-2 rounded-xl text-[13px] flex items-center gap-2 border cursor-pointer ${
                mood === m.id
                  ? 'border-[var(--tess-accent)] bg-[var(--tess-accent)]/12 text-[var(--tess-accent-text)] font-semibold'
                  : 'tess-surface text-[var(--color-atelier-grafite)]/80'
              }`}
            >
              <span>{m.icon}</span>
              <span className="truncate">{m.label}</span>
            </button>
          ))}
        </div>
        <div>
          <span className="tess-eyebrow block mb-1.5">Música no Spotify</span>
          {song ? (
            <div className="flex items-center justify-between tess-surface rounded-xl px-3 py-2">
              <div className="flex items-center gap-2 min-w-0">
                <Music size={14} className="text-[var(--tess-accent-text)] shrink-0" />
                <span className="text-[13px] font-medium truncate">{song.name} · {song.artist}</span>
              </div>
              <button type="button" onClick={() => setSong(null)} className="p-1 cursor-pointer"><X size={14} /></button>
            </div>
          ) : (
            <form onSubmit={searchSpotify} className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-atelier-grafite)]/45" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar faixa ou artista..."
                className="w-full tess-surface rounded-xl py-2 pl-9 pr-20 text-[13px] outline-none focus:border-[var(--tess-accent)]"
              />
              <button type="submit" disabled={searching} className="absolute right-1.5 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-[11px] font-semibold cursor-pointer">
                {searching ? <Loader2 size={12} className="animate-spin" /> : 'Buscar'}
              </button>
            </form>
          )}
          {tracks.length > 0 && !song && (
            <div className="mt-2 tess-surface rounded-xl max-h-36 overflow-y-auto custom-scrollbar divide-y divide-[var(--color-atelier-grafite)]/10">
              {tracks.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => { setSong({ id: t.id, name: t.name, artist: t.artist }); setTracks([]); }}
                  className="w-full flex items-center gap-2.5 p-2 text-left hover:bg-[var(--color-atelier-grafite)]/[0.05] cursor-pointer"
                >
                  {t.albumArt && <img src={t.albumArt} alt="" className="w-7 h-7 rounded object-cover" />}
                  <div className="min-w-0 flex-1">
                    <span className="block text-[12px] font-medium truncate">{t.name}</span>
                    <span className="block text-[11px] text-[var(--color-atelier-grafite)]/55 truncate">{t.artist}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
        {err && <p className="text-[12px] text-[var(--tess-danger)]">{err}</p>}
        <div className="flex gap-2">
          {(currentUser?.current_mood || currentUser?.current_song_id) && (
            <button type="button" disabled={saving} onClick={() => void handleSave(true)} className="px-3 py-2 rounded-xl tess-surface text-[12px] font-medium cursor-pointer">
              Limpar
            </button>
          )}
          <button type="button" disabled={saving} onClick={() => void handleSave(false)} className="flex-1 py-2 rounded-xl bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-[12px] font-semibold cursor-pointer">
            {saving ? 'Salvando...' : 'Salvar Vibe'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function MemberVibeModal({ member, onClose }: { member: SintoniaProfile | null; onClose: () => void }) {
  if (!member) return null;
  const mood = MOOD_OPTIONS.find((m) => m.id === member.current_mood);
  return (
    <div className="fixed inset-0 bg-black/45 backdrop-blur-xs z-[130] flex items-center justify-center p-4" onClick={onClose}>
      <div className="tess-card p-5 w-full max-w-sm relative space-y-4" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={onClose} className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-[var(--color-atelier-grafite)]/[0.08] cursor-pointer">
          <X size={15} />
        </button>
        <div className="flex items-center gap-3">
          <UserAvatar profile={member} size="md" className="!w-10 !h-10" />
          <div className="min-w-0">
            <h4 className="font-semibold text-[14px] text-[var(--color-atelier-grafite)] truncate">{member.nome}</h4>
            <p className="text-[12px] text-[var(--color-atelier-grafite)]/65">{mood ? `${mood.icon} ${mood.label}` : 'Sem humor definido'}</p>
          </div>
        </div>
        {member.current_song_id && member.current_song_id !== 'undefined' ? (
          <iframe
            src={`https://open.spotify.com/embed/track/${member.current_song_id}?utm_source=generator&theme=0`}
            width="100%"
            height="80"
            className="rounded-xl border-0"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
          />
        ) : (
          <p className="text-[13px] text-[var(--color-atelier-grafite)]/60 py-4 text-center tess-surface rounded-xl">
            Nenhuma música compartilhada hoje.
          </p>
        )}
      </div>
    </div>
  );
}

export function NewDmModal({
  open,
  teamMembers,
  currentUserId,
  onClose,
  onPick,
}: {
  open: boolean;
  teamMembers: SintoniaProfile[];
  currentUserId?: string;
  onClose: () => void;
  onPick: (id: string) => Promise<void>;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 bg-black/45 backdrop-blur-xs z-[130] flex items-center justify-center p-4" onClick={onClose}>
      <div className="tess-card p-6 w-full max-w-sm relative space-y-3" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={onClose} className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-[var(--color-atelier-grafite)]/[0.08] cursor-pointer">
          <X size={15} />
        </button>
        <h3 className="font-elegant text-2xl text-[var(--color-atelier-grafite)]">Nova Conversa</h3>
        <div className="max-h-64 overflow-y-auto custom-scrollbar space-y-1">
          {teamMembers.filter((m) => m.id !== currentUserId).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => void onPick(m.id).then(onClose)}
              className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-[var(--color-atelier-grafite)]/[0.05] text-left cursor-pointer"
            >
              <UserAvatar profile={m} size="sm" className="!w-8 !h-8" />
              <div className="min-w-0 flex-1">
                <span className="block text-[13px] font-semibold truncate">{m.nome}</span>
                <span className="block text-[11px] text-[var(--color-atelier-grafite)]/55 capitalize">{m.role}</span>
              </div>
              <ChevronRight size={14} className="opacity-45" />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function NewChannelModal({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string, description: string) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      await onCreate(name, desc);
      setName('');
      setDesc('');
      onClose();
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Erro ao criar canal.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/45 backdrop-blur-xs z-[130] flex items-center justify-center p-4" onClick={onClose}>
      <form onSubmit={submit} className="tess-card p-6 w-full max-w-sm relative space-y-4" onClick={(e) => e.stopPropagation()}>
        <button type="button" onClick={onClose} className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-[var(--color-atelier-grafite)]/[0.08] cursor-pointer">
          <X size={15} />
        </button>
        <h3 className="font-elegant text-2xl text-[var(--color-atelier-grafite)]">Novo Canal</h3>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="ex: captacoes-externas"
          className="w-full tess-surface rounded-xl px-3 py-2.5 text-[13px] outline-none focus:border-[var(--tess-accent)]"
        />
        <input
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          placeholder="Descrição breve (opcional)"
          className="w-full tess-surface rounded-xl px-3 py-2.5 text-[13px] outline-none focus:border-[var(--tess-accent)]"
        />
        {err && <p className="text-[12px] text-[var(--tess-danger)]">{err}</p>}
        <button type="submit" disabled={busy || name.trim().length < 2} className="w-full py-2.5 rounded-xl bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-[12px] font-semibold disabled:opacity-40 cursor-pointer">
          {busy ? 'Criando...' : 'Criar Canal'}
        </button>
      </form>
    </div>
  );
}
