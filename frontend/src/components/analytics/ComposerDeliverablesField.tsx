// src/components/analytics/ComposerDeliverablesField.tsx
'use client';

import React, { useState } from 'react';
import { Loader2, Trash2, Upload } from 'lucide-react';

interface ComposerDeliverablesFieldProps {
  deliverables: Array<{ label: string; url: string }>;
  onChange: React.Dispatch<React.SetStateAction<Array<{ label: string; url: string }>>>;
  onUploadingChange?: (uploading: boolean) => void;
}

export const ComposerDeliverablesField: React.FC<ComposerDeliverablesFieldProps> = ({
  deliverables,
  onChange,
  onUploadingChange,
}) => {
  const [isUploading, setIsUploading] = useState(false);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setIsUploading(true);
    onUploadingChange?.(true);
    try {
      for (const file of files) {
        const isVideo = file.type.startsWith('video/');
        const bucket = isVideo ? 'community_videos' : 'community_images';
        const ext = file.name.split('.').pop() || 'bin';
        const path = `demands/hub_${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
        const fd = new FormData();
        fd.append('bucket', bucket);
        fd.append('path', path);
        fd.append('file', file);
        fd.append('contentType', file.type);
        const res = await fetch('/api/storage/upload', { method: 'POST', body: fd });
        const json = await res.json();
        const url = json?.data?.publicUrl || `/api/storage/file/${bucket}/${path}`;
        onChange(prev => [...prev, { label: file.name, url }]);
      }
    } finally {
      setIsUploading(false);
      onUploadingChange?.(false);
      e.target.value = '';
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)]/70">
          Anexos &amp; Referências
        </span>
        <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[var(--color-veronna-navy)]/15 cursor-pointer font-semibold text-[var(--color-veronna-navy)] hover:border-[var(--color-veronna-navy)]/40">
          {isUploading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
          Anexar arquivo
          <input type="file" multiple className="hidden" onChange={handleUpload} />
        </label>
      </div>
      {deliverables.length > 0 && (
        <div className="space-y-1">
          {deliverables.map((d, idx) => (
            <div
              key={`${d.url}-${idx}`}
              className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-white border border-[var(--color-veronna-navy)]/10"
            >
              <span className="truncate">{d.label}</span>
              <button
                type="button"
                onClick={() => onChange(prev => prev.filter((_, i) => i !== idx))}
                className="text-[var(--color-veronna-bordo)] p-0.5"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
