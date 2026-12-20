// src/components/home/story/StoryGalleryWidget.tsx
'use client';

import React, { useRef, useState } from 'react';
import { motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { Check, ImagePlus, Link2, Maximize, Minimize, X } from 'lucide-react';
import type { StoryGalleryItem } from '@/lib/home/storyGalleryHelpers';

interface StoryGalleryWidgetProps {
  variant?: string;
  isEditMode?: boolean;
  isDarkSurface?: boolean;
  items: StoryGalleryItem[];
  activeItem: StoryGalleryItem | null;
  fitMode: 'cover' | 'contain';
  error: string | null;
  isUploading: boolean;
  onUploadFile: (file: File) => void;
  onAddUrl: (url: string) => boolean;
  onSelectImage: (id: string) => void;
  onRemoveImage: (id: string) => void;
  onToggleFit: () => void;
  onClearError: () => void;
}

export function StoryGalleryWidget({
  variant = 'passe_partout', isEditMode = false, isDarkSurface = false,
  items, activeItem, fitMode, error, isUploading,
  onUploadFile, onAddUrl, onSelectImage, onRemoveImage, onToggleFit, onClearError,
}: StoryGalleryWidgetProps) {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [urlOpen, setUrlOpen] = useState(false);
  const [urlValue, setUrlValue] = useState('');

  const mouseX = useMotionValue(0.5);
  const mouseY = useMotionValue(0.5);
  const glareX = useMotionValue(180);
  const glareY = useMotionValue(220);
  const rotateX = useSpring(useTransform(mouseY, [0, 1], [1.8, -1.8]), { stiffness: 160, damping: 24 });
  const rotateY = useSpring(useTransform(mouseX, [0, 1], [-1.8, 1.8]), { stiffness: 160, damping: 24 });
  const glareBg = useMotionTemplate`radial-gradient(280px circle at ${glareX}px ${glareY}px, rgba(255,255,255,0.13), transparent 72%)`;

  const outerFrameClass =
    variant === 'full_bleed'
      ? 'group/plate relative flex-1 h-full min-h-[240px] w-full rounded-[1rem] overflow-hidden flex flex-col shadow-[0_28px_64px_-24px_rgba(8,18,30,0.44)]'
      : variant === 'polaroid_clean'
        ? `group/plate relative flex-1 h-full min-h-[240px] w-full p-2.5 pb-8 sm:p-3 sm:pb-10 rounded-[0.85rem] border border-[var(--color-atelier-grafite)]/15 shadow-[0_32px_70px_-28px_rgba(8,18,30,0.42)] overflow-hidden flex flex-col ${isDarkSurface ? 'bg-white/[0.08]' : 'bg-white/90'}`
        : 'group/plate relative flex-1 h-full min-h-[240px] w-full p-2.5 sm:p-3 rounded-[1.2rem] bg-[var(--color-atelier-grafite)]/[0.045] border border-[var(--color-atelier-grafite)]/15 shadow-[0_32px_72px_-28px_rgba(8,18,30,0.44)] overflow-hidden flex flex-col';
  const innerRadiusClass = variant === 'full_bleed' ? 'rounded-[1rem]' : variant === 'polaroid_clean' ? 'rounded-[0.35rem]' : 'rounded-[0.75rem]';

  const triggerPicker = (e?: React.MouseEvent) => { e?.stopPropagation(); onClearError(); fileInputRef.current?.click(); };
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; if (f) onUploadFile(f); e.target.value = ''; };
  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (onAddUrl(urlValue)) { setUrlValue(''); setUrlOpen(false); }
  };

  const hasFiles = (dt: DataTransfer) => Array.from(dt.types || []).includes('Files');
  const handleDragOver = (e: React.DragEvent) => { if (!hasFiles(e.dataTransfer)) return; e.preventDefault(); e.stopPropagation(); setIsDragOver(true); };
  const handleDragLeave = (e: React.DragEvent) => { if (!outerRef.current?.contains(e.relatedTarget as Node | null)) setIsDragOver(false); };
  const handleDrop = (e: React.DragEvent) => {
    if (!hasFiles(e.dataTransfer)) return;
    e.preventDefault(); e.stopPropagation(); setIsDragOver(false);
    const file = Array.from(e.dataTransfer.files).find((f) => f.type.startsWith('image/'));
    if (file) onUploadFile(file);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !outerRef.current) return;
    const rect = outerRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    mouseX.set(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)));
    mouseY.set(Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)));
    glareX.set(e.clientX - rect.left);
    glareY.set(e.clientY - rect.top);
  };

  const toolbarVisibleClass = isEditMode || urlOpen
    ? 'opacity-100 pointer-events-auto'
    : 'opacity-0 group-hover/plate:opacity-100 focus-within:opacity-100 pointer-events-none group-hover/plate:pointer-events-auto';

  return (
    <aside aria-label="Galeria de imagem do Story" style={{ perspective: 1200 }} className="h-full min-h-0 flex flex-col overflow-hidden">
      <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" tabIndex={-1} aria-hidden="true" />

      <motion.div
        ref={outerRef} onPointerMove={handlePointerMove}
        onPointerLeave={() => { mouseX.set(0.5); mouseY.set(0.5); }}
        onDragOver={handleDragOver} onDragLeave={handleDragLeave} onDrop={handleDrop}
        style={isEditMode ? undefined : { rotateX, rotateY, transformStyle: 'preserve-3d' }}
        className={`${outerFrameClass} ${isDragOver ? 'ring-2 ring-[var(--tess-accent)]' : ''}`}
      >
        <div
          className={`relative flex-1 min-h-0 w-full ${innerRadiusClass} overflow-hidden select-none flex items-center justify-center ${
            activeItem ? 'bg-[#0A1320]' : 'border border-dashed border-[var(--color-atelier-grafite)]/20 bg-[var(--color-atelier-grafite)]/[0.03]'
          }`}
        >
          {activeItem ? (
            <>
              <motion.div aria-hidden="true" style={{ background: glareBg }} className="pointer-events-none absolute inset-0 z-20 opacity-0 group-hover/plate:opacity-100 transition-opacity duration-300" />
              {fitMode === 'contain' && (
                <img src={activeItem.src} alt="" aria-hidden="true" className="absolute inset-0 w-full h-full object-cover scale-110 blur-2xl opacity-40 pointer-events-none" />
              )}
              <img
                src={activeItem.src} alt={activeItem.name}
                className={fitMode === 'cover' ? 'relative z-10 w-full h-full object-cover pointer-events-none' : 'relative z-10 max-w-[92%] max-h-[88%] w-auto h-auto object-contain rounded-md shadow-[0_24px_50px_rgba(0,0,0,0.45)] pointer-events-none'}
              />

              {/* Barra discreta visível apenas no hover ou Modo Edição */}
              <div onClick={(e) => e.stopPropagation()} className={`absolute inset-x-3 bottom-3 z-30 flex flex-col items-center gap-1.5 transition-opacity duration-200 ${toolbarVisibleClass}`}>
                {urlOpen && (
                  <form onSubmit={handleUrlSubmit} className="w-full max-w-[280px] flex items-center gap-1 px-2 py-1 rounded-full bg-[#0A1320]/88 backdrop-blur-xl border border-white/18 text-white shadow-lg">
                    <input type="url" value={urlValue} onChange={(e) => setUrlValue(e.target.value)} placeholder="https://..." autoFocus className="flex-1 min-w-0 bg-transparent text-[10.5px] px-1 outline-none placeholder:text-white/45" />
                    <button type="submit" aria-label="Aplicar link" className="w-6 h-6 rounded-full inline-flex items-center justify-center bg-white text-[#0A1320] cursor-pointer"><Check size={11} /></button>
                    <button type="button" onClick={() => setUrlOpen(false)} aria-label="Fechar link" className="w-6 h-6 rounded-full inline-flex items-center justify-center hover:bg-white/15 cursor-pointer"><X size={11} /></button>
                  </form>
                )}

                <div className="inline-flex items-center gap-1 px-1.5 py-1 rounded-full bg-[#0A1320]/82 backdrop-blur-xl border border-white/15 text-white shadow-lg">
                  <button type="button" onClick={triggerPicker} disabled={isUploading} className="inline-flex items-center gap-1 px-2.5 h-6 rounded-full text-[10px] font-roboto font-medium hover:bg-white/15 transition cursor-pointer disabled:opacity-50">
                    <ImagePlus size={11} />
                    <span>{isUploading ? 'Carregando...' : 'Trocar foto'}</span>
                  </button>
                  <button type="button" onClick={(e) => { e.stopPropagation(); setUrlOpen((p) => !p); onClearError(); }} title="Usar link de imagem" aria-label="Usar link de imagem" className="w-6 h-6 rounded-full inline-flex items-center justify-center hover:bg-white/15 transition cursor-pointer">
                    <Link2 size={11} />
                  </button>
                  <button type="button" onClick={(e) => { e.stopPropagation(); onToggleFit(); }} title={fitMode === 'cover' ? 'Mostrar imagem inteira' : 'Preencher moldura'} aria-label={fitMode === 'cover' ? 'Mostrar imagem inteira' : 'Preencher moldura'} className="w-6 h-6 rounded-full inline-flex items-center justify-center hover:bg-white/15 transition cursor-pointer">
                    {fitMode === 'cover' ? <Minimize size={11} /> : <Maximize size={11} />}
                  </button>
                </div>

                {items.length > 1 && (
                  <div className="flex items-center gap-1 px-1.5 py-1 rounded-full bg-[#0A1320]/76 backdrop-blur-xl border border-white/12">
                    {items.slice(0, 6).map((item) => (
                      <div key={item.id} className="relative group/thumb">
                        <button type="button" onClick={() => onSelectImage(item.id)} title={item.name} className={`w-7 h-7 rounded-md overflow-hidden border transition cursor-pointer block ${item.id === activeItem.id ? 'border-white scale-105' : 'border-white/20 opacity-65 hover:opacity-100'}`}>
                          <img src={item.src} alt={item.name} className="w-full h-full object-cover" />
                        </button>
                        <button type="button" onClick={(e) => { e.stopPropagation(); onRemoveImage(item.id); }} aria-label={`Remover ${item.name}`} className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-black/85 text-white inline-flex items-center justify-center opacity-0 group-hover/thumb:opacity-100 transition cursor-pointer">
                          <X size={8} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 p-6 text-center max-w-[260px]">
              <div className="w-11 h-11 rounded-full border border-[var(--color-atelier-grafite)]/18 flex items-center justify-center text-[var(--color-atelier-grafite)]/70"><ImagePlus size={18} /></div>
              <div className="flex flex-col gap-1">
                <p className="font-awesome text-lg leading-tight text-[var(--color-atelier-grafite)]">Galeria</p>
                <p className="text-[11px] font-roboto leading-snug text-[var(--color-atelier-grafite)]/60">{isDragOver ? 'Solte a imagem aqui' : 'Adicione uma imagem específica para o Story'}</p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <button type="button" onClick={triggerPicker} disabled={isUploading} className="px-3.5 py-1.5 rounded-full text-[10.5px] font-roboto font-semibold bg-[var(--tess-accent)] text-[var(--tess-on-accent)] hover:bg-[var(--tess-accent-hover)] transition cursor-pointer disabled:opacity-50">
                  {isUploading ? 'Carregando...' : 'Escolher imagem'}
                </button>
                <button type="button" onClick={(e) => { e.stopPropagation(); setUrlOpen((p) => !p); onClearError(); }} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[10.5px] font-roboto border border-[var(--color-atelier-grafite)]/20 text-[var(--color-atelier-grafite)]/80 hover:border-[var(--tess-accent)] transition cursor-pointer">
                  <Link2 size={11} />
                  <span>Usar link</span>
                </button>
              </div>
              {urlOpen && (
                <form onSubmit={handleUrlSubmit} onClick={(e) => e.stopPropagation()} className="w-full flex items-center gap-1 px-2.5 py-1 rounded-full border border-[var(--color-atelier-grafite)]/22 bg-[var(--color-atelier-creme)]/90">
                  <input type="url" value={urlValue} onChange={(e) => setUrlValue(e.target.value)} placeholder="https://..." autoFocus className="flex-1 min-w-0 bg-transparent text-[10.5px] text-[var(--color-atelier-grafite)] outline-none placeholder:text-[var(--color-atelier-grafite)]/40" />
                  <button type="submit" aria-label="Adicionar link" className="w-5 h-5 rounded-full inline-flex items-center justify-center bg-[var(--tess-accent)] text-[var(--tess-on-accent)] cursor-pointer"><Check size={10} /></button>
                </form>
              )}
              {items.length > 0 && (
                <div className="flex items-center justify-center gap-1.5 pt-1">
                  {items.slice(0, 5).map((item) => (
                    <button key={item.id} type="button" onClick={(e) => { e.stopPropagation(); onSelectImage(item.id); }} title={item.name} className="w-8 h-8 rounded-md overflow-hidden border border-[var(--color-atelier-grafite)]/20 hover:border-[var(--tess-accent)] transition cursor-pointer">
                      <img src={item.src} alt={item.name} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {error && (
            <div onClick={(e) => e.stopPropagation()} className="absolute top-3 inset-x-3 z-40 px-3 py-1.5 rounded-lg bg-[#7A121C]/92 text-white text-[10px] font-roboto flex items-center justify-between gap-2 shadow-md">
              <span className="truncate">{error}</span>
              <button type="button" onClick={onClearError} aria-label="Fechar aviso" className="shrink-0 cursor-pointer"><X size={11} /></button>
            </div>
          )}
          {isDragOver && (
            <div className="pointer-events-none absolute inset-0 z-40 bg-[var(--tess-accent)]/12 backdrop-blur-[2px] flex items-center justify-center">
              <span className="px-3.5 py-1.5 rounded-full bg-[var(--tess-accent)] text-[var(--tess-on-accent)] text-[11px] font-roboto font-semibold shadow-lg">Solte para adicionar na Galeria</span>
            </div>
          )}
        </div>
      </motion.div>
    </aside>
  );
}
