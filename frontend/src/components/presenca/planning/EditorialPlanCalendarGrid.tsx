'use client';

import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, FolderKanban, Plus } from 'lucide-react';
import {
  EDITORIAL_CONTENT_TYPE_MAP,
  type EditorialPlanItemInput,
} from '@/lib/presenca/editorialPlanTypes';

interface EditorialPlanCalendarGridProps {
  items: EditorialPlanItemInput[];
  onAddOnDate: (isoDate: string) => void;
  onEditItem: (index: number) => void;
  onOpenTesseraItem: (workItemId: string) => void;
}

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function EditorialPlanCalendarGrid({
  items,
  onAddOnDate,
  onEditItem,
  onOpenTesseraItem,
}: EditorialPlanCalendarGridProps) {
  const initialRefDate = useMemo(() => {
    const first = items.find(i => i.publish_date)?.publish_date;
    if (first) {
      const [y, m] = first.split('-').map(Number);
      if (y && m) return new Date(y, m - 1, 1);
    }
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }, [items]);

  const [cursor, setCursor] = useState<Date>(initialRefDate);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startOffset = new Date(year, month, 1).getDay();
  const monthLabel = cursor.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

  const itemsByDay = useMemo(() => {
    const map = new Map<number, Array<{ item: EditorialPlanItemInput; index: number }>>();
    items.forEach((item, index) => {
      if (!item.publish_date) return;
      const [y, m, d] = item.publish_date.split('-').map(Number);
      if (y === year && m - 1 === month && d) {
        const list = map.get(d) ?? [];
        list.push({ item, index });
        map.set(d, list);
      }
    });
    return map;
  }, [items, year, month]);

  return (
    <div className="bg-white rounded-2xl border border-[var(--color-veronna-navy)]/10 p-6 shadow-[0_10px_32px_rgba(20,44,72,0.035)] space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--color-veronna-navy)]">
            Espelho do Calendário no Cockpit
          </span>
          <h3 className="font-elegant text-2xl sm:text-3xl capitalize text-[var(--color-veronna-grafite)]">
            {monthLabel}
          </h3>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#FAF7F2] border border-[var(--color-veronna-navy)]/12">
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            className="p-1.5 rounded-full hover:bg-white text-[var(--color-veronna-grafite)] cursor-pointer"
          >
            <ChevronLeft size={15} />
          </button>
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            className="p-1.5 rounded-full hover:bg-white text-[var(--color-veronna-grafite)] cursor-pointer"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-bold uppercase tracking-wider text-[var(--color-veronna-grafite)]/50">
        {WEEKDAYS.map(d => (
          <div key={d} className="py-1">{d}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: startOffset }).map((_, idx) => (
          <div key={`empty-${idx}`} className="min-h-[96px] rounded-xl bg-[#FAF7F2]/50" />
        ))}

        {Array.from({ length: daysInMonth }).map((_, idx) => {
          const day = idx + 1;
          const isoDate = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          const dayEntries = itemsByDay.get(day) ?? [];

          return (
            <div
              key={day}
              className={`group min-h-[96px] p-2 rounded-xl border transition flex flex-col gap-1.5 ${
                dayEntries.length > 0
                  ? 'bg-[#FAF7F2] border-[var(--color-veronna-navy)]/20'
                  : 'bg-white border-[var(--color-veronna-navy)]/8 hover:border-[var(--color-veronna-navy)]/25'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-bold tabular-nums text-[var(--color-veronna-grafite)]/60">
                  {day}
                </span>
                <button
                  type="button"
                  onClick={() => onAddOnDate(isoDate)}
                  title={`Adicionar conteúdo em ${day}/${month + 1}`}
                  className="w-5 h-5 rounded-full bg-white border border-[var(--color-veronna-navy)]/15 text-[var(--color-veronna-navy)] opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center cursor-pointer"
                >
                  <Plus size={11} />
                </button>
              </div>

              {dayEntries.map(({ item, index }) => {
                const meta = EDITORIAL_CONTENT_TYPE_MAP[item.content_type];
                return (
                  <button
                    key={item.id || index}
                    type="button"
                    onClick={() =>
                      item.linked_work_item_id
                        ? onOpenTesseraItem(item.linked_work_item_id)
                        : onEditItem(index)
                    }
                    className="text-left px-2 py-1.5 rounded-lg bg-white border border-[var(--color-veronna-navy)]/12 hover:border-[var(--color-veronna-navy)]/40 transition text-[10px] space-y-0.5 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-1 text-[8.5px] font-bold uppercase tracking-wider text-[var(--color-veronna-navy)]">
                      <span>{meta?.shortLabel || item.content_type}</span>
                      {item.linked_work_item_id && <FolderKanban size={9} />}
                    </div>
                    <p className="font-semibold text-[var(--color-veronna-grafite)] line-clamp-2 leading-tight">
                      {item.title}
                    </p>
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
