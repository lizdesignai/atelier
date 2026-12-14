// Feriados nacionais do Brasil (calculados, sem dependência externa).
// Inclui Carnaval (seg/ter) e Corpus Christi, que o Studio trata como dias fechados.

function easterSunday(year: number): Date {
  // Algoritmo de Meeus/Jones/Butcher (calendário gregoriano).
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
const shift = (d: Date, days: number) => new Date(d.getTime() + days * 86_400_000);

export function brazilHolidays(year: number): Map<string, string> {
  const easter = easterSunday(year);
  const fixed: Array<[string, string]> = [
    ['01-01', 'Confraternização Universal'],
    ['04-21', 'Tiradentes'],
    ['05-01', 'Dia do Trabalho'],
    ['09-07', 'Independência do Brasil'],
    ['10-12', 'Nossa Senhora Aparecida'],
    ['11-02', 'Finados'],
    ['11-15', 'Proclamação da República'],
    ['11-20', 'Consciência Negra'],
    ['12-25', 'Natal'],
  ];
  const map = new Map<string, string>(fixed.map(([md, name]) => [`${year}-${md}`, name]));
  map.set(iso(shift(easter, -48)), 'Carnaval');
  map.set(iso(shift(easter, -47)), 'Carnaval');
  map.set(iso(shift(easter, -2)), 'Sexta-feira Santa');
  map.set(iso(shift(easter, 60)), 'Corpus Christi');
  return map;
}

/** Nome do feriado nacional para `YYYY-MM-DD`, ou null. */
export function holidayName(date: string): string | null {
  const year = Number(date.slice(0, 4));
  if (!Number.isFinite(year)) return null;
  return brazilHolidays(year).get(date) ?? null;
}
