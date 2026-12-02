import type { Holiday, Shift } from './types.ts';
import { holidaySet, isWork, shiftByDay } from './hours.ts';
import { localDateKey, monthDays } from './time.ts';

export interface CalendarDay {
  date: string;
  /** Turnos que empiezan este día (cualquier tipo). */
  shifts: Shift[];
  /** Empresas con trabajo ese día (incluye la cola de un nocturno del día anterior). */
  employerIds: string[];
  worked: boolean;
  free: boolean;
  overlap: boolean;
  holiday?: string;
}

/** Vista de calendario unificado del mes: trabajados, libres y solapes por día. */
export function buildMonthCalendar(month: string, shifts: Shift[], holidays: Holiday[]): CalendarDay[] {
  const hs = holidaySet(holidays);
  const hName = new Map(holidays.map((h) => [h.date, h.name]));
  const byStart = new Map<string, Shift[]>();
  const workEmployers = new Map<string, Set<string>>();
  for (const s of shifts) {
    const d = localDateKey(Date.parse(s.start));
    byStart.set(d, [...(byStart.get(d) ?? []), s]);
    if (!isWork(s)) continue;
    for (const [day, h] of shiftByDay(s, hs)) {
      // Una cola de menos de 1 h tras medianoche no cuenta como día trabajado.
      if (h.total < 60 && day !== d) continue;
      if (!workEmployers.has(day)) workEmployers.set(day, new Set());
      workEmployers.get(day)!.add(s.employerId);
    }
  }
  const work = shifts.filter(isWork);
  return monthDays(month).map((date) => {
    const dayShifts = (byStart.get(date) ?? []).sort((a, b) => a.start.localeCompare(b.start));
    const overlap = dayShifts.some((a) =>
      isWork(a) && work.some((b) => b !== a && Date.parse(b.start) < Date.parse(a.end) && Date.parse(a.start) < Date.parse(b.end)),
    );
    const employerIds = [...(workEmployers.get(date) ?? [])];
    return {
      date,
      shifts: dayShifts,
      employerIds,
      worked: employerIds.length > 0,
      free: employerIds.length === 0,
      overlap,
      holiday: hName.get(date),
    };
  });
}

/** Primer turno de trabajo que aún no ha terminado. */
export function nextShift(shifts: Shift[], nowMs = Date.now()): Shift | undefined {
  return shifts
    .filter((s) => isWork(s) && Date.parse(s.end) > nowMs)
    .sort((a, b) => a.start.localeCompare(b.start))[0];
}
