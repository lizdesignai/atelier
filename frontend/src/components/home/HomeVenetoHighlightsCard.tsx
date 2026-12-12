// src/components/home/HomeVenetoHighlightsCard.tsx
'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowUpRight, MessageSquare, Pin } from 'lucide-react';
import type { HomeCommunityPostItem } from '@/lib/home/types';

interface HomeVenetoHighlightsCardProps {
  posts: HomeCommunityPostItem[];
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'V';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function HomeVenetoHighlightsCard({ posts }: HomeVenetoHighlightsCardProps) {
  return (
    <section className="tess-card p-4 flex flex-col min-h-0 overflow-hidden gap-2.5">
      <div className="shrink-0 flex items-baseline justify-between gap-2 pb-2 border-b border-[var(--color-atelier-grafite)]/10">
        <div>
          <h3 className="font-elegant text-base leading-none text-[var(--color-atelier-grafite)]">
            Vêneto &amp; Comunicados
          </h3>
          <span className="tess-eyebrow mt-1 block">Comunidade do Studio</span>
        </div>
        <Link
          href="/comunidade"
          className="text-[11px] font-medium text-[var(--tess-accent-text)] hover:underline inline-flex items-center gap-0.5"
        >
          <span>Abrir Vêneto</span>
          <ArrowUpRight size={11} />
        </Link>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-1 divide-y divide-[var(--color-atelier-grafite)]/8">
        {posts.length === 0 ? (
          <div className="py-5 text-center text-[11px] text-[var(--color-atelier-grafite)]/60">
            Nenhuma publicação recente no Vêneto.
          </div>
        ) : (
          posts.map(post => (
            <Link
              key={post.id}
              href={post.href}
              className="flex items-start gap-2.5 py-2.5 px-1 rounded-lg hover:bg-[var(--color-atelier-grafite)]/[0.03] transition"
            >
              {post.author_avatar ? (
                <img
                  src={post.author_avatar}
                  alt={post.author_name}
                  className="w-7 h-7 rounded-full object-cover shrink-0 mt-0.5 border border-white/60"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-[var(--tess-accent)]/12 text-[var(--tess-accent-text)] flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">
                  {initialsOf(post.author_name)}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[var(--color-atelier-grafite)] truncate">
                    {post.title}
                  </p>
                  {post.is_pinned && (
                    <span className="shrink-0 inline-flex items-center gap-0.5 text-[9.5px] font-semibold text-[var(--tess-bordo)]">
                      <Pin size={9} />
                      Fixado
                    </span>
                  )}
                </div>
                {post.excerpt && (
                  <p className="text-[11px] text-[var(--color-atelier-grafite)]/65 line-clamp-1 mt-0.5">
                    {post.excerpt}
                  </p>
                )}
                <div className="flex items-center gap-2 mt-1 text-[10px] text-[var(--color-atelier-grafite)]/50">
                  <span>{post.author_name.split(' ')[0]}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <MessageSquare size={9.5} />
                    {post.comments_count}
                  </span>
                </div>
              </div>
            </Link>
          ))
        )}
      </div>
    </section>
  );
}
