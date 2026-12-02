// Formato es-ES hecho a mano para que sea idéntico en iOS y Android (sin depender de Intl en Hermes).
import { localDateKey, localParts, formatHHMM, addDays } from '@engine';

export const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const WEEKDAYS_SHORT = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** «Lunes, 30 de noviembre» */
export function longDate(utcMs = Date.now()): string {
  const p = localParts(utcMs);
  return `${cap(WEEKDAYS[p.weekday])}, ${p.day} de ${MONTHS[p.month - 1]}`;
}

/** «Martes 1 dic» a partir de YYYY-MM-DD */
export function dayLabel(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${cap(WEEKDAYS[wd])} ${d} ${MONTHS[m - 1].slice(0, 3)}`;
}

/** «Noviembre 2026» */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return `${cap(MONTHS[m - 1])} ${y}`;
}

export function currentMonth(): string {
  return localDateKey(Date.now()).slice(0, 7);
}

export function today(): string {
  return localDateKey(Date.now());
}

/** Hoy / Mañana / «Jueves 3 dic» */
export function relativeDay(utcMs: number): string {
  const d = localDateKey(utcMs);
  const t = today();
  if (d === t) return 'Hoy';
  if (d === addDays(t, 1)) return 'Mañana';
  return dayLabel(d);
}

export function timeRange(startIso: string, endIso: string): string {
  return `${formatHHMM(Date.parse(startIso))}–${formatHHMM(Date.parse(endIso))}`;
}

function groupThousands(int: string): string {
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** 1.487 € / 1.487,35 € */
export function euros(n: number, decimals: 0 | 2 = 0): string {
  const fixed = Math.abs(n).toFixed(decimals);
  const [i, d] = fixed.split('.');
  return `${n < 0 ? '-' : ''}${groupThousands(i)}${d ? `,${d}` : ''} €`;
}

/** 162 h / 7,5 h */
export function hours(n: number): string {
  const r = Math.round(n * 10) / 10;
  return `${Number.isInteger(r) ? r : r.toFixed(1).replace('.', ',')} h`;
}

export function num(n: number, decimals = 2): string {
  return n.toFixed(decimals).replace('.', ',');
}
