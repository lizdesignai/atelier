// src/components/focus/FocusPortraitDesk.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Eye, Search, Square, X } from 'lucide-react';
import { AssigneeAvatar } from '@/components/shared/AssigneeBadge';
import { getSafeAvatarUrl } from '@/lib/imageUtils';
import { formatTimer, type UnifiedFocusPayload } from './focusTypes';

interface FocusPortraitDeskProps {
  board: UnifiedFocusPayload;
  isViewingSelf: boolean;
  liveSeconds: number;
  ownerFilter: string;
  onOwnerChange: (ownerId: string) => void;
  onStopSession: () => void;
}

function getRoleLabel(role?: string | null): string {
  switch ((role || '').toLowerCase()) {
    case 'admin':
      return 'Diretor Criativo';
    case 'gestor':
      return 'Gestor de Projetos';
    case 'colaborador':
      return 'Designer';
    default:
      return role || 'Equipe Studio';
  }
}

export const FocusPortraitDesk: React.FC<FocusPortraitDeskProps> = ({
  board,
  isViewingSelf,
  liveSeconds,
  ownerFilter,
  onOwnerChange,
  onStopSession,
}) => {
  const [avatarError, setAvatarError] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [memberQuery, setMemberQuery] = useState('');

  const activeMember = board.members.find(m => m.id === board.target_owner_id);
  const userName = activeMember?.name || board.viewer.name || 'Equipe Veronna';
  const roleLabel = getRoleLabel(activeMember?.role || board.viewer.role);

  useEffect(() => {
    setAvatarError(false);
  }, [activeMember?.avatar_url, activeMember?.id]);

  const filteredMembers = board.members.filter(m =>
    m.name.toLowerCase().includes(memberQuery.trim().toLowerCase()),
  );

  return (
    <div className="relative rounded-[1.85rem] shrink-0 h-[44%] min-h-[250px] max-h-[385px] p-5 flex flex-col justify-between overflow-hidden border border-[var(--panel-border)]">
      {activeMember?.avatar_url && !avatarError ? (
        <>
          <img
            src={getSafeAvatarUrl(activeMember.avatar_url, userName)}
            alt={userName}
            referrerPolicy="no-referrer"
            onError={() => setAvatarError(true)}
            className="absolute inset-0 w-full h-full object-cover object-top pointer-events-none select-none"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/25 via-[#0D1D30]/40 to-[#0D1D30]/95 pointer-events-none" />
        </>
      ) : (
        <>
          <div className="absolute inset-0 bg-gradient-to-br from-[#0D1D30] via-[#142C48] to-[#4D0404] pointer-events-none" />
          <div className="absolute -right-10 -top-10 w-52 h-52 rounded-full bg-[#B9D1E3]/15 blur-3xl pointer-events-none" />
        </>
      )}

      {/* Topo: Modo (apenas Visão de Gestão) + Seletor God Mode */}
      <div className={`relative z-20 flex items-center gap-2 ${!isViewingSelf ? 'justify-between' : 'justify-end'}`}>
        {!isViewingSelf && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/40 backdrop-blur-md border border-white/15 text-[10px] font-bold uppercase tracking-[0.18em] text-[#E2ECF3]">
            <Eye className="w-3 h-3 text-[#70BFFF]" />
            Visão de Gestão
          </span>
        )}

        {board.viewer.isManager && (
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen(o => !o)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/15 text-[10.5px] font-medium text-white transition"
            >
              <span>Trocar</span>
              <ChevronDown className={`w-3 h-3 transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
            </button>

            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 6, scale: 0.97 }}
                  transition={{ duration: 0.16 }}
                  className="absolute right-0 top-full mt-2 w-60 rounded-2xl bg-[#0D1D30]/95 backdrop-blur-2xl border border-white/15 shadow-2xl overflow-hidden z-40"
                >
                  <div className="p-2 border-b border-white/10 flex items-center gap-2">
                    <Search className="w-3.5 h-3.5 text-white/50 shrink-0" />
                    <input
                      type="text"
                      value={memberQuery}
                      onChange={e => setMemberQuery(e.target.value)}
                      placeholder="Buscar membro..."
                      className="w-full bg-transparent text-[11px] text-white placeholder:text-white/40 outline-none"
                    />
                    {memberQuery && (
                      <button type="button" onClick={() => setMemberQuery('')} className="text-white/50">
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  <div className="max-h-56 overflow-y-auto custom-scrollbar p-1 space-y-0.5">
                    {filteredMembers.map(m => {
                      const active = (ownerFilter || board.viewer.id) === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            onOwnerChange(m.id === board.viewer.id ? '' : m.id);
                            setMenuOpen(false);
                            setMemberQuery('');
                          }}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left text-xs transition ${
                            active ? 'bg-white/15 text-white font-semibold' : 'text-white/80 hover:bg-white/10'
                          }`}
                        >
                          <AssigneeAvatar name={m.name} avatarUrl={m.avatar_url} size="xs" />
                          <span className="truncate flex-1">
                            {m.id === board.viewer.id ? `Eu (${m.name})` : m.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Base: Identidade Editorial + Cronômetro Vivo (apenas quando em execução) */}
      <div className="relative z-10 mt-auto pt-10 space-y-3">
        <div>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-medium bg-white/12 text-[#E8E3DD] backdrop-blur-md border border-white/15 mb-1.5">
            {roleLabel}
          </span>
          <h2 className="font-elegant text-2xl xl:text-[1.8rem] text-white tracking-wide leading-tight">
            {userName}
          </h2>
        </div>

        {board.active_session && (
          <div className="flex items-center justify-between gap-2.5 rounded-2xl bg-black/45 backdrop-blur-xl border border-emerald-400/25 px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="tabular-nums">{formatTimer(liveSeconds)}</span>
              </div>
              <p className="text-[11px] font-medium text-white/90 truncate mt-0.5">
                {board.active_session.item_title}
              </p>
            </div>
            {isViewingSelf && (
              <button
                type="button"
                onClick={onStopSession}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white text-[#0D1D30] text-[10px] font-bold hover:opacity-90 transition"
              >
                <Square className="w-2.5 h-2.5 fill-current" /> Parar
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
