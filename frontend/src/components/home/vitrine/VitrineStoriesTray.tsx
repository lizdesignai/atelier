'use client';

import React from 'react';
import { Plus } from 'lucide-react';
import { groupHasUnseen, type HomeStoryGroup } from '@/lib/home/storyGroups';
import { HomeMiniAvatar } from '../HomeMiniAvatar';

interface VitrineStoriesTrayProps {
  groups: HomeStoryGroup[];
  activeGroupIndex: number;
  seenKeys: ReadonlySet<string>;
  isManager: boolean;
  viewerName: string;
  viewerAvatar: string | null;
  darkSurface?: boolean;
  onSelectGroup: (index: number) => void;
  onOpenEditor: () => void;
}

export function VitrineStoriesTray({
  groups,
  activeGroupIndex,
  seenKeys,
  isManager,
  viewerName,
  viewerAvatar,
  darkSurface = false,
  onSelectGroup,
  onOpenEditor,
}: VitrineStoriesTrayProps) {
  if (groups.length === 0 && !isManager) return null;

  const innerRingBg = darkSurface ? 'bg-[#07101B]' : 'bg-[var(--color-atelier-creme)]';
  const labelColor = darkSurface ? 'text-[#FAF7F2]' : 'text-[var(--color-atelier-grafite)]';

  return (
    <div
      aria-label="Stories do Studio"
      className="shrink-0 flex items-start gap-2.5 overflow-x-auto no-scrollbar py-1 px-0.5"
    >
      {isManager && (
        <button
          type="button"
          onClick={onOpenEditor}
          title="Publicar novo aviso da direção"
          className="group shrink-0 flex flex-col items-center gap-1 cursor-pointer focus:outline-none"
        >
          <div className="relative w-12 h-12 rounded-full p-[2px] border border-dashed border-[var(--tess-accent)]/60 group-hover:border-[var(--tess-accent)] transition">
            <div className={`w-full h-full rounded-full p-[2px] ${innerRingBg} flex items-center justify-center`}>
              <HomeMiniAvatar
                src={viewerAvatar}
                name={viewerName}
                sizeClass="w-full h-full text-[11px]"
                ringClass="border-0"
              />
            </div>
            <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] border-2 border-[var(--color-atelier-creme)] flex items-center justify-center shadow-sm">
              <Plus size={10} strokeWidth={3} />
            </span>
          </div>
          <span className={`text-[10px] font-semibold tracking-tight ${labelColor} opacity-80 group-hover:opacity-100 max-w-[58px] truncate`}>
            Novo
          </span>
        </button>
      )}

      {groups.map((group, idx) => {
        const isActive = idx === activeGroupIndex;
        const unseen = groupHasUnseen(group, seenKeys);
        const isDirection = group.kind === 'direction';

        const ringGradient = unseen
          ? isDirection
            ? 'bg-gradient-to-tr from-[#640606] via-[#C85A32] to-[#E8C07D]'
            : 'bg-gradient-to-tr from-[#142C48] via-[#2A68A8] to-[#C85A32]'
          : darkSurface
            ? 'bg-white/25'
            : 'bg-[var(--color-atelier-grafite)]/25';

        return (
          <button
            key={group.id}
            type="button"
            onClick={() => onSelectGroup(idx)}
            title={`${group.author_name} · ${isDirection ? 'Direção' : 'Anexos'} (${group.slides.length})`}
            className="group shrink-0 flex flex-col items-center gap-1 cursor-pointer focus:outline-none"
          >
            <div
              className={`relative w-12 h-12 rounded-full p-[2.5px] transition-transform duration-200 ${ringGradient} ${
                isActive ? 'scale-105 shadow-[0_6px_18px_-4px_rgba(20,44,72,0.45)]' : 'opacity-90 group-hover:opacity-100 group-hover:scale-[1.03]'
              }`}
            >
              <div className={`w-full h-full rounded-full p-[2px] ${innerRingBg} overflow-hidden flex items-center justify-center`}>
                <HomeMiniAvatar
                  src={group.author_avatar}
                  name={group.author_name}
                  sizeClass="w-full h-full text-[11px]"
                  ringClass="border-0"
                />
              </div>

              {!isDirection && group.slides.length > 1 && (
                <span className="absolute -bottom-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full text-[8.5px] font-bold tabular-nums bg-[#142C48] text-white border border-white/85 flex items-center justify-center shadow-sm">
                  {group.slides.length}
                </span>
              )}
            </div>

            <span
              className={`inline-flex items-center justify-center gap-1 text-[10px] tracking-tight max-w-[66px] transition ${labelColor} ${
                isActive
                  ? 'font-bold opacity-100'
                  : unseen
                    ? 'font-semibold opacity-85 group-hover:opacity-100'
                    : 'font-medium opacity-55 group-hover:opacity-85'
              }`}
            >
              <span className="truncate">{group.first_name}</span>
              {isDirection && (
                <img
                  src="/images/Ativo%205-1.svg"
                  alt="Direção"
                  className={`h-3 w-auto object-contain shrink-0 ${
                    darkSurface ? '' : 'brightness-[0.2] dark:brightness-100 theme-veronna:brightness-100'
                  }`}
                />
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
