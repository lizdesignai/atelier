export function formatBRL(v: number): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
}

export function formatHoursFromMin(mins: number): string {
  const h = mins / 60;
  return `${h.toFixed(1)}h`;
}

export function toneBadgeClass(tone: string): string {
  switch (tone) {
    case 'success':
      return 'bg-emerald-500/12 text-emerald-700 border-emerald-500/30';
    case 'danger':
      return 'bg-rose-500/12 text-rose-700 border-rose-500/30';
    case 'warn':
      return 'bg-amber-500/12 text-amber-700 border-amber-500/30';
    case 'info':
      return 'bg-[var(--tess-info)]/12 text-[var(--tess-info)] border-[var(--tess-info)]/30';
    default:
      return 'bg-[var(--color-atelier-grafite)]/[0.07] text-[var(--color-atelier-grafite)]/70 border-[var(--color-atelier-grafite)]/15';
  }
}
