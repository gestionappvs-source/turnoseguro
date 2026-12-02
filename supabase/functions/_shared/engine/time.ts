// Hora peninsular española (Europe/Madrid) sin depender de Intl,
// para que el resultado sea idéntico en Hermes (iOS/Android) y en Deno.
// Regla UE: horario de verano desde el último domingo de marzo a la 01:00 UTC
// hasta el último domingo de octubre a la 01:00 UTC.

const MIN = 60_000;
const HOUR = 60 * MIN;

function lastSundayUTC(year: number, month0: number): number {
  const last = new Date(Date.UTC(year, month0 + 1, 0));
  return last.getUTCDate() - last.getUTCDay();
}

export function madridOffsetMinutes(utcMs: number): number {
  const year = new Date(utcMs).getUTCFullYear();
  const dstStart = Date.UTC(year, 2, lastSundayUTC(year, 2), 1);
  const dstEnd = Date.UTC(year, 9, lastSundayUTC(year, 9), 1);
  return utcMs >= dstStart && utcMs < dstEnd ? 120 : 60;
}

export interface LocalParts {
  year: number;
  month: number; // 1–12
  day: number;
  hour: number;
  minute: number;
  /** 0 = domingo … 6 = sábado */
  weekday: number;
}

export function localParts(utcMs: number): LocalParts {
  const d = new Date(utcMs + madridOffsetMinutes(utcMs) * MIN);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    weekday: d.getUTCDay(),
  };
}

const pad = (n: number) => String(n).padStart(2, '0');

export function dateKey(p: { year: number; month: number; day: number }): string {
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

export function monthKey(p: { year: number; month: number }): string {
  return `${p.year}-${pad(p.month)}`;
}

export function localDateKey(utcMs: number): string {
  return dateKey(localParts(utcMs));
}

export function localMonthKey(utcMs: number): string {
  return monthKey(localParts(utcMs));
}

/**
 * Convierte fecha y hora locales de Madrid a instante UTC (ms).
 * Hora inexistente (salto de marzo) → se interpreta con el horario de invierno.
 * Hora repetida (octubre) → primera aparición (horario de verano).
 */
export function localToUtc(date: string, time: string): number {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const asUtc = Date.UTC(y, m - 1, d, hh, mm);
  for (const off of [120, 60]) {
    const candidate = asUtc - off * MIN;
    if (madridOffsetMinutes(candidate) === off) return candidate;
  }
  return asUtc - HOUR;
}

/** Turno a partir de fecha local y horas "HH:MM"; si fin ≤ inicio, termina al día siguiente. */
export function shiftInstants(date: string, startTime: string, endTime: string): { start: string; end: string } {
  const start = localToUtc(date, startTime);
  let endDate = date;
  if (endTime <= startTime) endDate = addDays(date, 1);
  const end = localToUtc(endDate, endTime);
  return { start: new Date(start).toISOString(), end: new Date(end).toISOString() };
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return dateKey({ year: t.getUTCFullYear(), month: t.getUTCMonth() + 1, day: t.getUTCDate() });
}

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  return monthKey({ year: t.getUTCFullYear(), month: t.getUTCMonth() + 1 });
}

export function daysInMonth(month: string): number {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function monthDays(month: string): string[] {
  return Array.from({ length: daysInMonth(month) }, (_, i) => `${month}-${pad(i + 1)}`);
}

/** Instantes UTC que delimitan el mes local [inicio, fin). */
export function monthRangeUtc(month: string): { from: string; to: string } {
  return {
    from: new Date(localToUtc(`${month}-01`, '00:00')).toISOString(),
    to: new Date(localToUtc(`${addMonths(month, 1)}-01`, '00:00')).toISOString(),
  };
}

/** Día de la semana (0 = domingo) de una fecha YYYY-MM-DD. */
export function weekdayOf(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function formatHHMM(utcMs: number): string {
  const p = localParts(utcMs);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}
