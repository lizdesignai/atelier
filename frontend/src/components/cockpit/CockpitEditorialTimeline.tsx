'use client';

import React, { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronRight,
  LayoutGrid,
  List,
  PlayCircle,
  Lock,
  CheckCircle2,
  Clock,
  AlertCircle,
} from 'lucide-react';
import { classifyDemand, parseSafeLocalDate } from '@/lib/presenca/demandTypes';
import { normalizeImageUrl } from '@/lib/imageUtils';

const isVideoUrl = (url?: string | null) => Boolean(url && /\.(mp4|mov|webm|m4v)(\?|$)/i.test(url));

interface CockpitEditorialTimelineProps {
  monthTasks: any[];
  allPosts: any[];
  project: any;
  cycleMonthInfo: {
    monthName: string;
    periodLabel: string;
    cycleNumber: number;
  };
  allCycles: any[];
  selectedCycleId: string;
  isSwitchingCycle: boolean;
  onSwitchCycle: (cycleId: string) => void;
  onSelectTask: (taskId: string) => void;
  getClientTaskDate: (task: any, post: any) => Date;
  onBlockedClick: (daysUntilRelease: number) => void;
}

type StatusFilter = 'all' | 'pending' | 'production' | 'approved';

export function CockpitEditorialTimeline({
  monthTasks,
  allPosts,
  project,
  cycleMonthInfo,
  allCycles,
  selectedCycleId,
  isSwitchingCycle,
  onSwitchCycle,
  onSelectTask,
  getClientTaskDate,
  onBlockedClick,
}: CockpitEditorialTimelineProps) {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const enrichedTasks = useMemo(() => {
    const releaseDay = project?.content_release_day;
    const today = new Date();

    return monthTasks.map(task => {
      const post = allPosts.find(p => p.task_id === task.id);
      const meta = classifyDemand(task);
      const clientDate = getClientTaskDate(task, post);
      const taskCoverUrl = Array.isArray(task.media_assets) ? task.media_assets[0]?.url : null;
      const coverUrl = normalizeImageUrl(
        post?.media_assets?.[0]?.url || post?.image_url || task.attachment_url || taskCoverUrl,
      );
      const isVideo = isVideoUrl(coverUrl) || task.task_type === 'video' || /reels|video/i.test(task.title);

      let isLocked = false;
      let daysUntilRelease = 0;
      if (releaseDay && today.getDate() < releaseDay && task.deadline) {
        const taskDate = new Date(task.deadline);
        if (taskDate.getMonth() === today.getMonth() && taskDate.getFullYear() === today.getFullYear()) {
          if (taskDate.getDate() > releaseDay) {
            isLocked = true;
            daysUntilRelease = releaseDay - today.getDate();
          }
        }
      }

      const isApproved = task.status === 'completed' || post?.status === 'approved';
      const isRevision = task.status === 'review' || post?.status === 'needs_revision';
      const isPending =
        !isApproved &&
        (isRevision ||
          task.status === 'pending_client_approval' ||
          task.ig_publish_status === 'awaiting_approval' ||
          post?.status === 'pending_approval');

      const bucket: Exclude<StatusFilter, 'all'> = isApproved
        ? 'approved'
        : isPending
          ? 'pending'
          : 'production';

      const statusLabel = isLocked
        ? `Libera em ${daysUntilRelease}d`
        : isRevision
          ? 'Ajuste solicitado'
          : isApproved
            ? 'Aprovado'
            : isPending
              ? 'Aguardando você'
              : task.status === 'in_progress'
                ? 'Em criação'
                : 'Programado';

      return {
        task,
        post,
        meta,
        clientDate,
        coverUrl,
        isVideo,
        isLocked,
        daysUntilRelease,
        bucket,
        statusLabel,
      };
    });
  }, [monthTasks, allPosts, project?.content_release_day, getClientTaskDate]);

  const counts = useMemo(() => {
    return {
      all: enrichedTasks.length,
      pending: enrichedTasks.filter(t => t.bucket === 'pending').length,
      production: enrichedTasks.filter(t => t.bucket === 'production').length,
      approved: enrichedTasks.filter(t => t.bucket === 'approved').length,
    };
  }, [enrichedTasks]);

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return enrichedTasks;
    return enrichedTasks.filter(t => t.bucket === statusFilter);
  }, [enrichedTasks, statusFilter]);

  return (
    <section className="w-full space-y-6 pt-2">
      {/* Cabeçalho Tipográfico (Sem caixas) */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[var(--color-atelier-grafite)]/10">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5 flex-wrap font-roboto text-[10px] uppercase tracking-[0.2em]">
            <span className="font-bold text-[var(--color-atelier-terracota)]">Cronograma Editorial</span>
            <span className="text-[var(--color-atelier-grafite)]/25">·</span>
            <span className="font-semibold text-[var(--color-atelier-grafite)]/80">
              Ciclo {String(cycleMonthInfo.cycleNumber).padStart(2, '0')}
            </span>
            {cycleMonthInfo.periodLabel && (
              <>
                <span className="text-[var(--color-atelier-grafite)]/25">·</span>
                <span className="text-[var(--color-atelier-grafite)]/60 font-medium tracking-wider">
                  {cycleMonthInfo.periodLabel}
                </span>
              </>
            )}
          </div>

          <div className="flex items-baseline gap-4 flex-wrap">
            <h2 className="font-elegant text-4xl sm:text-5xl text-[var(--color-atelier-grafite)] font-bold tracking-tight capitalize leading-none">
              {cycleMonthInfo.monthName}
            </h2>

            {allCycles.length > 1 && (
              <select
                aria-label="Selecionar mês ou ciclo anterior"
                value={selectedCycleId}
                disabled={isSwitchingCycle}
                onChange={e => onSwitchCycle(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-white border border-[var(--color-atelier-grafite)]/15 text-xs font-medium text-[var(--color-atelier-grafite)] cursor-pointer hover:border-[var(--color-atelier-terracota)]/50 transition-colors"
              >
                {allCycles.map((c: any) => {
                  const s = parseSafeLocalDate(c.period_start);
                  const labelMes = s.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
                  return (
                    <option key={c.id} value={c.id}>
                      Ciclo {String(c.cycle_number).padStart(2, '0')} — {labelMes}
                    </option>
                  );
                })}
              </select>
            )}
          </div>
        </div>

        {/* Barra de Filtros & Alternância de Visualização */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 rounded-xl bg-white border border-[var(--color-atelier-grafite)]/10 text-[11px] font-medium">
            {(
              [
                ['all', `Todos (${counts.all})`],
                ['pending', `Aguardando (${counts.pending})`],
                ['production', `Produção (${counts.production})`],
                ['approved', `Aprovados (${counts.approved})`],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setStatusFilter(k)}
                className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                  statusFilter === k
                    ? 'bg-[var(--color-atelier-grafite)] text-white font-semibold'
                    : 'text-[var(--color-atelier-grafite)]/65 hover:text-[var(--color-atelier-grafite)]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center p-1 rounded-xl bg-white border border-[var(--color-atelier-grafite)]/10">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-lg transition cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-[var(--color-atelier-grafite)] text-white'
                  : 'text-[var(--color-atelier-grafite)]/55 hover:text-[var(--color-atelier-grafite)]'
              }`}
              title="Visualização em grade"
            >
              <LayoutGrid size={14} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-lg transition cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-[var(--color-atelier-grafite)] text-white'
                  : 'text-[var(--color-atelier-grafite)]/55 hover:text-[var(--color-atelier-grafite)]'
              }`}
              title="Visualização em lista"
            >
              <List size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Conteúdo */}
      {filtered.length === 0 ? (
        <div className="py-12 px-6 rounded-2xl bg-white/70 border border-[var(--color-atelier-grafite)]/10 text-center space-y-2">
          <p className="font-elegant text-2xl text-[var(--color-atelier-grafite)]">
            {counts.all === 0
              ? `Cronograma de ${cycleMonthInfo.monthName} em estruturação`
              : 'Nenhum conteúdo nesta filtragem'}
          </p>
          <p className="text-xs text-[var(--color-atelier-grafite)]/60 max-w-md mx-auto">
            {counts.all === 0
              ? 'As entregas previstas para este ciclo aparecerão aqui conforme a produção avançar.'
              : 'Altere o filtro acima para visualizar os demais itens do ciclo.'}
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map(item => {
            const { task, meta, clientDate, coverUrl, isVideo, isLocked, daysUntilRelease, bucket, statusLabel } = item;
            const dateStr = clientDate.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }).replace('.', '');
            const dotClass =
              bucket === 'approved'
                ? 'bg-emerald-600'
                : bucket === 'pending'
                  ? 'bg-[var(--color-atelier-terracota)]'
                  : 'bg-slate-400';

            return (
              <button
                key={task.id}
                type="button"
                onClick={() => {
                  if (isLocked) return onBlockedClick(daysUntilRelease);
                  onSelectTask(task.id);
                }}
                className={`group text-left rounded-2xl bg-white border transition-all duration-200 overflow-hidden flex flex-col justify-between cursor-pointer ${
                  bucket === 'pending'
                    ? 'border-[var(--color-atelier-terracota)]/45 shadow-[0_8px_24px_rgba(140,45,25,0.06)] hover:border-[var(--color-atelier-terracota)]'
                    : 'border-[var(--color-atelier-grafite)]/10 hover:border-[var(--color-atelier-grafite)]/30'
                } ${isLocked ? 'opacity-60' : ''}`}
              >
                {coverUrl && (
                  <div className="w-full aspect-[16/10] bg-[#FAF7F2] relative overflow-hidden border-b border-[var(--color-atelier-grafite)]/8">
                    {isVideo ? (
                      <video src={coverUrl} className="w-full h-full object-cover" />
                    ) : (
                      <img
                        src={coverUrl}
                        alt={task.title}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    )}
                    {isVideo && (
                      <span className="absolute bottom-2.5 left-2.5 w-7 h-7 rounded-full bg-white/90 text-[var(--color-atelier-grafite)] flex items-center justify-center shadow-xs">
                        <PlayCircle size={15} />
                      </span>
                    )}
                  </div>
                )}

                <div className="p-4 flex-1 flex flex-col justify-between gap-3 w-full">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                      <span className="text-[var(--color-atelier-grafite)]/55">{meta.typeLabel}</span>
                      <span className="inline-flex items-center gap-1.5 text-[var(--color-atelier-grafite)]/75">
                        <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
                        {statusLabel}
                      </span>
                    </div>
                    <h4 className="font-elegant text-lg font-bold text-[var(--color-atelier-grafite)] leading-snug line-clamp-2 group-hover:text-[var(--color-atelier-terracota)] transition-colors">
                      {task.title}
                    </h4>
                    {(item.post?.caption || task.description) && (
                      <p className="text-[11px] text-[var(--color-atelier-grafite)]/60 line-clamp-2 leading-relaxed">
                        {item.post?.caption || task.description}
                      </p>
                    )}
                  </div>

                  <div className="pt-2.5 border-t border-[var(--color-atelier-grafite)]/8 flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1.5 text-[var(--color-atelier-grafite)]/65 font-roboto tabular-nums">
                      <Calendar size={12} className="text-[var(--color-atelier-terracota)]" />
                      {dateStr}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[var(--color-atelier-grafite)] group-hover:text-[var(--color-atelier-terracota)]">
                      {isLocked ? <Lock size={12} /> : <>{bucket === 'pending' ? 'Revisar' : 'Abrir'} <ChevronRight size={12} /></>}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-[var(--color-atelier-grafite)]/10 divide-y divide-[var(--color-atelier-grafite)]/8 overflow-hidden">
          {filtered.map(item => {
            const { task, meta, clientDate, coverUrl, isLocked, daysUntilRelease, bucket, statusLabel } = item;
            const dateStr = clientDate.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
            const StatusIcon = isLocked
              ? Lock
              : bucket === 'approved'
                ? CheckCircle2
                : bucket === 'pending'
                  ? AlertCircle
                  : Clock;
            return (
              <button
                key={task.id}
                type="button"
                onClick={() => {
                  if (isLocked) return onBlockedClick(daysUntilRelease);
                  onSelectTask(task.id);
                }}
                className="w-full px-4 py-3 flex items-center justify-between gap-4 text-left hover:bg-[#FAF7F2]/70 transition cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {coverUrl && (
                    <img
                      src={coverUrl}
                      alt=""
                      className="w-10 h-10 rounded-lg object-cover border border-[var(--color-atelier-grafite)]/10 shrink-0"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-[var(--color-atelier-grafite)]/55 font-bold">
                      <span className="font-roboto tabular-nums text-[var(--color-atelier-terracota)]">{dateStr}</span>
                      <span>·</span>
                      <span>{meta.typeLabel}</span>
                    </div>
                    <p className="font-semibold text-sm text-[var(--color-atelier-grafite)] truncate">{task.title}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 text-xs">
                  <span className={`inline-flex items-center gap-1.5 font-medium ${
                    bucket === 'approved'
                      ? 'text-emerald-700'
                      : bucket === 'pending'
                        ? 'text-[var(--color-atelier-terracota)] font-semibold'
                        : 'text-[var(--color-atelier-grafite)]/60'
                  }`}>
                    <StatusIcon size={13} />
                    <span>{statusLabel}</span>
                  </span>
                  <ChevronRight size={14} className="text-[var(--color-atelier-grafite)]/40" />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
