import type { DayHours, Holiday, HoursSummary, Shift } from './types.ts';
import { localParts, dateKey, localMonthKey } from './time.ts';

const MIN = 60_000;

export function durationHours(shift: Pick<Shift, 'start' | 'end'>): number {
  return (Date.parse(shift.end) - Date.parse(shift.start)) / (60 * MIN);
}

/** Trabajo y formación cuentan como tiempo de trabajo. */
export const isWork = (s: Shift) => s.kind === 'trabajo' || s.kind === 'formacion';

/**
 * Reparte un turno por día natural local, minuto a minuto (exacto con cambios de hora
 * y cruces de medianoche/mes). Nocturno: 22:00–06:00. Fin de semana/festivo: sábado,
 * domingo o día de la lista de festivos de la provincia del usuario.
 */
export function shiftByDay(shift: Shift, holidays: Set<string>): Map<string, DayHours> {
  const out = new Map<string, DayHours>();
  const start = Date.parse(shift.start);
  const end = Date.parse(shift.end);
  for (let t = start; t < end; t += MIN) {
    const p = localParts(t);
    const key = dateKey(p);
    let d = out.get(key);
    if (!d) {
      d = { total: 0, night: 0, weekendHoliday: 0 };
      out.set(key, d);
    }
    d.total += 1;
    if (p.hour >= 22 || p.hour < 6) d.night += 1;
    if (p.weekday === 0 || p.weekday === 6 || holidays.has(key)) d.weekendHoliday += 1;
  }
  return out;
}

export function holidaySet(holidays: Holiday[]): Set<string> {
  return new Set(holidays.map((h) => h.date));
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Horas de un mes (YYYY-MM) para un conjunto de turnos. Solo cuentan los minutos
 * que caen dentro del mes local; el nº de turnos cuenta los que empiezan en el mes.
 */
export function monthHours(shifts: Shift[], month: string, holidays: Holiday[]): HoursSummary {
  const hs = holidaySet(holidays);
  let total = 0;
  let night = 0;
  let weh = 0;
  let count = 0;
  const days = new Set<string>();
  for (const s of shifts) {
    if (!isWork(s)) continue;
    if (localMonthKey(Date.parse(s.start)) === month) count += 1;
    for (const [day, h] of shiftByDay(s, hs)) {
      if (!day.startsWith(month)) continue;
      total += h.total;
      night += h.night;
      weh += h.weekendHoliday;
      if (h.total > 0) days.add(day);
    }
  }
  return {
    total: round2(total / 60),
    night: round2(night / 60),
    weekendHoliday: round2(weh / 60),
    shifts: count,
    workedDays: [...days].sort(),
  };
}
