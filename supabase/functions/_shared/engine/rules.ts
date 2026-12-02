import type { Employer, Holiday, Issue, RulesConfig, Shift } from './types.ts';
import { DEFAULT_RULES } from './types.ts';
import { durationHours, isWork, monthHours } from './hours.ts';
import { addDays, formatHHMM, localDateKey, localMonthKey } from './time.ts';

const HOUR = 3_600_000;
const fmtDay = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const fmtH = (h: number) => (Number.isInteger(h) ? `${h}` : h.toFixed(1).replace('.', ','));

/**
 * Motor de reglas de revisión del cuadrante. Devuelve posibles incidencias del mes.
 * Los textos dicen «revisa», nunca «ilegal»: hay excepciones (turnos, urgencias, pactos).
 */
export function detectIssues(input: {
  month: string;
  shifts: Shift[];
  employers: Employer[];
  holidays: Holiday[];
  config?: Partial<RulesConfig>;
  referenceHours?: number;
}): Issue[] {
  const cfg = { ...DEFAULT_RULES, ...(input.config ?? {}) };
  const { month } = input;
  const emp = new Map(input.employers.map((e) => [e.id, e]));
  const name = (id: string) => emp.get(id)?.name ?? 'Empresa';
  const work = input.shifts.filter(isWork).sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  const inMonth = (s: Shift) => localMonthKey(Date.parse(s.start)) === month;
  const day = (s: Shift) => localDateKey(Date.parse(s.start));
  const range = (s: Shift) => `${formatHHMM(Date.parse(s.start))}–${formatHHMM(Date.parse(s.end))}`;
  const issues: Issue[] = [];

  // Solapes (cualquier par que se pise, incluido cruce de medianoche).
  for (let i = 0; i < work.length; i++) {
    for (let j = i + 1; j < work.length; j++) {
      const a = work[i];
      const b = work[j];
      if (Date.parse(b.start) >= Date.parse(a.end)) break;
      if (!inMonth(a) && !inMonth(b)) continue;
      const overlapH = (Math.min(Date.parse(a.end), Date.parse(b.end)) - Date.parse(b.start)) / HOUR;
      const between = a.employerId === b.employerId ? `dos turnos de ${name(a.employerId)}` : `${name(a.employerId)} y ${name(b.employerId)}`;
      issues.push({
        key: `solape:${a.id},${b.id}`,
        month,
        rule: 'solape',
        severity: 'aviso',
        shiftIds: [a.id, b.id],
        date: day(b),
        title: 'Turnos que se solapan',
        message: `El ${fmtDay(day(b))} se pisan ${fmtH(overlapH)} h entre ${between} (${range(a)} y ${range(b)}). Revisa el cuadrante.`,
      });
    }
  }

  // Descanso entre jornadas: cada turno con el siguiente que empieza tras su fin.
  for (let i = 0; i < work.length; i++) {
    const a = work[i];
    const aEnd = Date.parse(a.end);
    const b = work.slice(i + 1).find((s) => Date.parse(s.start) >= aEnd);
    if (!b || !inMonth(b)) continue;
    // Si otro turno empieza entre ambos, la pareja relevante es otra.
    const gapH = (Date.parse(b.start) - aEnd) / HOUR;
    if (gapH >= cfg.minRestHours) continue;
    const between = work.some((s) => s !== a && s !== b && Date.parse(s.start) >= aEnd && Date.parse(s.start) < Date.parse(b.start));
    if (between) continue;
    const same = a.employerId === b.employerId;
    issues.push({
      key: `${same ? 'descanso_jornadas' : 'descanso_empresas'}:${a.id},${b.id}`,
      month,
      rule: same ? 'descanso_jornadas' : 'descanso_empresas',
      severity: same ? 'aviso' : 'info',
      shiftIds: [a.id, b.id],
      date: day(b),
      title: same ? 'Descanso entre turnos' : 'Descanso entre empresas',
      message: same
        ? `Entre el turno del ${fmtDay(day(a))} y el del ${fmtDay(day(b))} solo hay ${fmtH(gapH)} h de descanso (el convenio pide ${cfg.minRestHours} h). Revisa el cuadrante.`
        : `Entre ${name(a.employerId)} (${fmtDay(day(a))}) y ${name(b.employerId)} (${fmtDay(day(b))}) hay ${fmtH(gapH)} h de descanso. Cada empresa solo ve su parte: revisa si te compensa.`,
    });
  }

  // Turnos largos.
  for (const s of work) {
    if (!inMonth(s)) continue;
    const h = durationHours(s);
    if (h > cfg.maxShiftHours) {
      issues.push({
        key: `turno_largo:${s.id}`,
        month,
        rule: 'turno_largo',
        severity: 'aviso',
        shiftIds: [s.id],
        date: day(s),
        title: 'Turno de más de 12 h',
        message: `El turno del ${fmtDay(day(s))} en ${name(s.employerId)} dura ${fmtH(h)} h. Revisa el cuadrante.`,
      });
    }
  }

  // Días seguidos trabajados (todas las empresas), mirando también la semana anterior.
  const worked = new Set<string>();
  for (const s of work) {
    for (let t = Date.parse(s.start); t < Date.parse(s.end); t += 15 * 60_000) worked.add(localDateKey(t));
  }
  const sortedDays = [...worked].sort();
  let streakStart: string | null = null;
  let prev: string | null = null;
  let len = 0;
  const closeStreak = () => {
    if (streakStart && prev && len >= cfg.maxConsecutiveDays && prev.startsWith(month)) {
      issues.push({
        key: `sin_descanso_semanal:${streakStart}`,
        month,
        rule: 'sin_descanso_semanal',
        severity: 'aviso',
        shiftIds: work.filter((s) => {
          const d = day(s);
          return d >= streakStart! && d <= prev!;
        }).map((s) => s.id),
        date: streakStart,
        title: 'Sin descanso semanal',
        message: `Trabajas ${len} días seguidos, del ${fmtDay(streakStart)} al ${fmtDay(prev)}. Revisa el descanso semanal.`,
      });
    }
  };
  for (const d of sortedDays) {
    if (prev && addDays(prev, 1) === d) {
      len += 1;
    } else {
      closeStreak();
      streakStart = d;
      len = 1;
    }
    prev = d;
  }
  closeStreak();

  // Exceso de horas por empresa.
  for (const e of input.employers) {
    const ref = (input.referenceHours ?? 162) * (e.jornadaPct / 100);
    const h = monthHours(work.filter((s) => s.employerId === e.id), month, input.holidays).total;
    if (h > ref) {
      issues.push({
        key: `exceso_horas:${e.id}:${month}`,
        month,
        rule: 'exceso_horas',
        severity: 'info',
        shiftIds: [],
        date: `${month}-01`,
        title: 'Horas por encima de tu jornada',
        message: `En ${e.name} tienes ${fmtH(h)} h este mes frente a ${fmtH(Math.round(ref * 10) / 10)} h de referencia: ${fmtH(Math.round((h - ref) * 10) / 10)} h podrían ser extra. Revisa cómo te las pagan.`,
      });
    }
  }

  return issues.sort((a, b) => a.date.localeCompare(b.date) || (a.severity === 'aviso' ? -1 : 1));
}
