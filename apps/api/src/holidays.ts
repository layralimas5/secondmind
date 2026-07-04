/** Feriados nacionais do Brasil (fixos + Sexta-feira Santa, que é móvel). */

export interface Holiday {
  /** Data local no formato YYYY-MM-DD. */
  date: string;
  name: string;
}

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher) para o ano dado. */
function easterSunday(year: number): { month: number; day: number } {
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
  const month = Math.floor((h + l - 7 * m + 114) / 31); // 3 = março, 4 = abril
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { month, day };
}

function iso(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Subtrai `days` de uma data YYYY-MM-DD em UTC (sem efeito de fuso). */
function minusDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

/**
 * Feriados nacionais brasileiros de um ano. Inclui os fixos (Lei 662/1949,
 * 6.802/1980 e 14.759/2023 — Consciência Negra) e a Sexta-feira Santa, que é
 * móvel. Carnaval e Corpus Christi ficam de fora por serem pontos facultativos.
 */
export function brazilianNationalHolidays(year: number): Holiday[] {
  const easter = easterSunday(year);
  const goodFriday = minusDays(iso(year, easter.month, easter.day), 2);
  return [
    { date: iso(year, 1, 1), name: "Confraternização Universal" },
    { date: goodFriday, name: "Sexta-feira Santa" },
    { date: iso(year, 4, 21), name: "Tiradentes" },
    { date: iso(year, 5, 1), name: "Dia do Trabalho" },
    { date: iso(year, 9, 7), name: "Independência do Brasil" },
    { date: iso(year, 10, 12), name: "Nossa Senhora Aparecida" },
    { date: iso(year, 11, 2), name: "Finados" },
    { date: iso(year, 11, 15), name: "Proclamação da República" },
    { date: iso(year, 11, 20), name: "Consciência Negra" },
    { date: iso(year, 12, 25), name: "Natal" },
  ].sort((a, b) => a.date.localeCompare(b.date));
}
