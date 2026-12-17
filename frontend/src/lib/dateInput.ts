// Helpers puros para normalização segura de datas vindas do Postgres / formulários.

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

/**
 * Converte uma data (`Date`, string ISO ou string completa com ano de 4 dígitos)
 * para o formato `YYYY-MM-DD` exigido por `<input type="date">` e colunas `DATE`.
 * Rejeita strings truncadas como `"Mon Nov 30"` para evitar coerção silenciosa.
 */
export function toIsoDateOnly(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString().slice(0, 10);
  }

  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (/^\d{4}-\d{2}-\d{2}(?:$|[T\s])/.test(trimmed)) {
    const year = Number(trimmed.slice(0, 4));
    const month = Number(trimmed.slice(5, 7));
    const day = Number(trimmed.slice(8, 10));
    return isValidCalendarDate(year, month, day) ? trimmed.slice(0, 10) : null;
  }

  if (!/\b\d{4}\b/.test(trimmed)) {
    return null;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
}

/**
 * Converte `Date` ou string para ISO-8601 completo sem lançar `RangeError`.
 */
export function toSafeIsoTimestamp(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null;

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }

  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}
