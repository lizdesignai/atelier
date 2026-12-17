// src/components/home/homeFormatters.ts
// Formatadores de data/hora, iniciais e labels para a Home do Atelier.

export function formatShortDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const datePart = d
    .toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
    .replace('.', '');
  const timePart = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${datePart} · ${timePart}`;
}

export function formatRelativeBrief(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';

  const diffMs = Date.now() - d.getTime();
  if (diffMs < 60_000) return 'Agora';
  if (diffMs < 3_600_000) return `${Math.floor(diffMs / 60_000)}m`;
  if (diffMs < 86_400_000) return `${Math.floor(diffMs / 3_600_000)}h`;
  return formatShortDateTime(iso);
}

export function formatDaysBadge(daysLeft: number): string {
  if (daysLeft < -1) return `Vencido há ${Math.abs(daysLeft)}d`;
  if (daysLeft === -1) return 'Venceu ontem';
  if (daysLeft === 0) return 'Hoje';
  if (daysLeft === 1) return 'Amanhã';
  return `Em ${daysLeft}d`;
}

export function getInitials(name: string | null | undefined): string {
  const clean = (name || '').trim();
  if (!clean) return 'SV';
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}
