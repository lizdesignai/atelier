// src/components/home/HomeNotificationCard.tsx
'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Calendar, Check, Download, Loader2, MessageCircle } from 'lucide-react';
import { emitQgToast, getWhatsAppUrl } from '@/components/qg/qgHelpers';
import type { HomeNotificationItem } from '@/lib/home/types';
import { formatRelativeBrief, formatShortDateTime } from './homeFormatters';
import { HomeMiniAvatar } from './HomeMiniAvatar';

interface HomeNotificationCardProps {
  item: HomeNotificationItem;
  accentBar: string;
  pillClass: string;
  isManager: boolean;
  onDismiss: (id: string) => void;
}

export function HomeNotificationCard({
  item,
  accentBar,
  pillClass,
  isManager,
  onDismiss,
}: HomeNotificationCardProps) {
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const formActions = isManager && item.channel === 'forms' ? item.form_actions : null;
  const waUrl = formActions?.whatsapp
    ? getWhatsAppUrl(formActions.whatsapp, item.actor_name)
    : null;
  const showPdf = Boolean(formActions?.can_download_pdf && formActions?.record_id);

  const handleDownloadPdf = async () => {
    if (!formActions?.record_id || downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      const params = new URLSearchParams({
        source: formActions.source_key,
        id: formActions.record_id,
      });
      const res = await fetch(`/api/home/forms/export?${params.toString()}`, {
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || 'Não foi possível carregar o formulário.');
      }

      const actions = await import('@/components/qg/qgPdfActions');
      if (json.pdfKind === 'briefing') {
        await actions.downloadBriefingPdf(json.payload);
      } else if (json.pdfKind === 'mapa') {
        await actions.downloadMapaPdf(json.payload);
      } else {
        await actions.downloadFormularioPdf(json.payload);
      }
    } catch (err) {
      emitQgToast(err instanceof Error ? err.message : 'Erro ao exportar PDF do formulário.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 18 }}
      transition={{ duration: 0.16 }}
      className="relative rounded-2xl pl-3 pr-2 py-2 flex flex-col gap-1.5 bg-white/85 hover:bg-white dark:bg-white/[0.06] dark:hover:bg-white/[0.11] border border-[#142C48]/10 dark:border-white/12 shadow-[0_2px_10px_-5px_rgba(13,29,48,0.14)] transition"
    >
      <span
        aria-hidden="true"
        className={`absolute left-1 top-2.5 bottom-2.5 w-[3px] rounded-full ${accentBar}`}
      />

      <div className="flex items-start gap-2">
        <Link
          href={item.href}
          onClick={() => {
            if (item.can_dismiss) onDismiss(item.id);
          }}
          className="flex-1 min-w-0 flex items-start gap-2.5 pl-1"
        >
          <HomeMiniAvatar
            src={item.actor_avatar}
            name={item.actor_name}
            sizeClass="w-6 h-6 text-[9px] mt-0.5"
          />

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className={`px-1.5 py-[1px] rounded-md text-[8.5px] font-bold uppercase tracking-[0.08em] truncate ${pillClass}`}>
                  {item.source_badge}
                </span>
                {item.attention_label && (
                  <span className="text-[9px] font-bold shrink-0 text-[#8E0B1A] dark:text-[#F49AA3]">
                    · {item.attention_label}
                  </span>
                )}
              </div>
              <span className="text-[9.5px] text-[#142C48]/55 dark:text-[#E8E3DD]/55 tabular-nums shrink-0">
                {formatRelativeBrief(item.created_at)}
              </span>
            </div>

            <p className="text-xs font-semibold text-[#142C48] dark:text-[#F2ECE3] truncate mt-0.5">
              {item.title}
            </p>

            {item.preview && (
              <p className="text-[10.5px] text-[#142C48]/65 dark:text-[#E8E3DD]/65 truncate mt-0.5">
                {item.preview}
              </p>
            )}

            {item.meta_time && (
              <p className="text-[9.5px] text-[#142C48]/60 dark:text-[#E8E3DD]/60 inline-flex items-center gap-1 tabular-nums mt-0.5">
                <Calendar size={9.5} />
                <span>{formatShortDateTime(item.meta_time)}</span>
              </p>
            )}
          </div>
        </Link>

        {item.can_dismiss && (
          <button
            type="button"
            title="Marcar como visto"
            aria-label="Marcar notificação como vista"
            onClick={() => onDismiss(item.id)}
            className="shrink-0 mt-1 p-1.5 rounded-full text-[#142C48]/40 dark:text-[#E8E3DD]/45 hover:text-[#142C48] dark:hover:text-white hover:bg-[#142C48]/8 dark:hover:bg-white/10 transition cursor-pointer"
          >
            <Check size={12.5} />
          </button>
        )}
      </div>

      {(waUrl || showPdf) && (
        <div
          className="pl-9 flex flex-wrap items-center gap-1.5 pt-0.5"
          onClick={(e) => e.stopPropagation()}
        >
          {waUrl && (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-semibold hover:opacity-90 transition"
            >
              <MessageCircle size={11} />
              <span>WhatsApp</span>
            </a>
          )}
          {showPdf && (
            <button
              type="button"
              disabled={downloadingPdf}
              onClick={() => void handleDownloadPdf()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#142C48]/8 hover:bg-[#142C48]/14 dark:bg-white/10 dark:hover:bg-white/16 border border-[#142C48]/15 dark:border-white/15 text-[10px] font-semibold text-[#142C48] dark:text-[#F2ECE3] transition cursor-pointer disabled:opacity-55"
            >
              {downloadingPdf ? (
                <Loader2 size={11} className="animate-spin" />
              ) : (
                <Download size={11} />
              )}
              <span>{downloadingPdf ? 'PDF...' : 'Baixar PDF'}</span>
            </button>
          )}
        </div>
      )}
    </motion.div>
  );
}
