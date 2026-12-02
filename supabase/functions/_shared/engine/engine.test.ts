// Pruebas obligatorias del motor (briefing, sección 7).
// Ejecutar: npm run test:engine   (node --test, sin dependencias)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMonthCalendar,
  detectIssues,
  estimatePayroll,
  localToUtc,
  monthHours,
  shiftInstants,
  durationHours,
  type Employer,
  type Holiday,
  type SalaryTable,
  type Shift,
} from './index.ts';

const TABLE_2026: SalaryTable = {
  year: 2026,
  category: 'vigilante',
  baseMonthly: 1161.28,
  plusPeligrosidad: 24.08,
  plusPeligrosidadArmado: 179.9,
  plusTransporte: 137.81,
  plusVestuario: 112.28,
  extraHour: 9.98,
  nightHour: 1.26,
  weekendHolidayHour: 1.02,
  quinquenio: 45.86,
  extraPayAmount: 1185.36,
  extraPayMonths: [3, 7, 12],
  referenceMonthlyHours: 162,
};

const A: Employer = { id: 'A', name: 'Securitas', color: '#1A9E96', category: 'vigilante', jornadaPct: 100 };
const B: Employer = { id: 'B', name: 'Prosegur', color: '#3D5A80', category: 'vigilante', jornadaPct: 50 };

let n = 0;
function sh(employerId: string, date: string, from: string, to: string, kind: Shift['kind'] = 'trabajo'): Shift {
  return { id: `s${++n}`, employerId, kind, ...shiftInstants(date, from, to) };
}

test('turno nocturno que cruza medianoche y fin de mes reparte horas entre meses', () => {
  const s = sh('A', '2026-11-30', '22:00', '06:00');
  assert.equal(durationHours(s), 8);
  const nov = monthHours([s], '2026-11', []);
  const dec = monthHours([s], '2026-12', []);
  assert.equal(nov.total, 2);
  assert.equal(dec.total, 6);
  assert.equal(nov.shifts, 1);
  assert.equal(dec.shifts, 0);
  assert.equal(nov.night + dec.night, 8);
});

test('cambio de hora de marzo: 22:00–06:00 del 28/03/2026 dura 7 h reales', () => {
  const s = sh('A', '2026-03-28', '22:00', '06:00');
  assert.equal(durationHours(s), 7);
  const h = monthHours([s], '2026-03', []);
  assert.equal(h.total, 7);
  assert.equal(h.night, 7);
  assert.equal(h.weekendHoliday, 7); // sábado y domingo
});

test('cambio de hora de octubre: 22:00–06:00 del 24/10/2026 dura 9 h reales', () => {
  const s = sh('A', '2026-10-24', '22:00', '06:00');
  assert.equal(durationHours(s), 9);
  assert.equal(monthHours([s], '2026-10', []).total, 9);
});

test('hora local se convierte bien en invierno y verano', () => {
  assert.equal(new Date(localToUtc('2026-01-15', '08:00')).toISOString(), '2026-01-15T07:00:00.000Z');
  assert.equal(new Date(localToUtc('2026-07-15', '08:00')).toISOString(), '2026-07-15T06:00:00.000Z');
});

test('festivo autonómico cuenta como hora festiva y suma plus', () => {
  const holidays: Holiday[] = [{ date: '2026-04-23', name: 'San Jorge (Aragón)' }]; // jueves
  const s = sh('A', '2026-04-23', '07:00', '19:00');
  const withH = monthHours([s], '2026-04', holidays);
  const without = monthHours([s], '2026-04', []);
  assert.equal(withH.weekendHoliday, 12);
  assert.equal(without.weekendHoliday, 0);
  const p = estimatePayroll({ month: '2026-04', employer: A, table: TABLE_2026, shifts: [s], holidays });
  const line = p.lines.find((l) => l.concept === 'Fin de semana y festivos');
  assert.equal(line?.amount, 12.24);
});

test('jornada parcial prorratea base, transporte, vestuario y referencia de horas', () => {
  const shifts = Array.from({ length: 10 }, (_, i) => sh('B', `2026-02-${String(i + 2).padStart(2, '0')}`, '08:00', '16:00'));
  const p = estimatePayroll({ month: '2026-02', employer: B, table: TABLE_2026, shifts, holidays: [] });
  assert.equal(p.hours.reference, 81);
  assert.equal(p.hours.total, 80);
  assert.equal(p.hours.extra, 0);
  assert.equal(p.lines.find((l) => l.concept === 'Salario base')?.amount, 580.64);
  assert.equal(p.lines.find((l) => l.concept === 'Plus transporte')?.amount, 68.91);
  assert.equal(p.lines.find((l) => l.concept === 'Plus vestuario')?.amount, 56.14);
  assert.equal(p.lines.find((l) => l.concept === 'Plus peligrosidad')?.amount, 24.08);
});

test('dos empresas con solape parcial generan una incidencia de solape', () => {
  const a = sh('A', '2026-05-10', '06:00', '14:00');
  const b = sh('B', '2026-05-10', '13:00', '21:00');
  const issues = detectIssues({ month: '2026-05', shifts: [a, b], employers: [A, B], holidays: [] });
  const solapes = issues.filter((i) => i.rule === 'solape');
  assert.equal(solapes.length, 1);
  assert.deepEqual(solapes[0].shiftIds, [a.id, b.id]);
  assert.match(solapes[0].message, /1 h/);
  const cal = buildMonthCalendar('2026-05', [a, b], []);
  assert.equal(cal.find((d) => d.date === '2026-05-10')?.overlap, true);
});

test('descanso < 13 h en la misma empresa es aviso; entre empresas es info', () => {
  const a1 = sh('A', '2026-06-01', '14:00', '22:00');
  const a2 = sh('A', '2026-06-02', '06:00', '14:00'); // 8 h de descanso
  const b1 = sh('B', '2026-06-03', '06:00', '14:00'); // 16 h tras a2
  const b2 = sh('A', '2026-06-03', '22:00', '06:00'); // 8 h tras b1, otra empresa
  const issues = detectIssues({ month: '2026-06', shifts: [a1, a2, b1, b2], employers: [A, B], holidays: [] });
  const same = issues.find((i) => i.rule === 'descanso_jornadas');
  const cross = issues.find((i) => i.rule === 'descanso_empresas');
  assert.equal(same?.severity, 'aviso');
  assert.equal(cross?.severity, 'info');
  assert.equal(issues.filter((i) => i.rule.startsWith('descanso')).length, 2);
});

test('turno de más de 12 h y 7 días seguidos generan aviso', () => {
  const long = sh('A', '2026-09-01', '07:00', '20:00');
  const week = [1, 2, 3, 4, 5, 6, 7].map((d) => sh('A', `2026-09-0${d + 1}`, '07:00', '15:00'));
  const issues = detectIssues({ month: '2026-09', shifts: [long, ...week], employers: [A], holidays: [] });
  assert.ok(issues.some((i) => i.rule === 'turno_largo'));
  const streak = issues.find((i) => i.rule === 'sin_descanso_semanal');
  assert.ok(streak);
  assert.match(streak!.message, /8 días seguidos/);
});

test('exceso de horas sobre la referencia genera info y horas extra en nómina', () => {
  const shifts = Array.from({ length: 15 }, (_, i) => sh('A', `2026-11-${String(i * 2 + 1).padStart(2, '0')}`, '07:00', '19:00'));
  const issues = detectIssues({ month: '2026-11', shifts, employers: [A], holidays: [] });
  assert.ok(issues.some((i) => i.rule === 'exceso_horas' && i.severity === 'info'));
  const p = estimatePayroll({ month: '2026-11', employer: A, table: TABLE_2026, shifts, holidays: [] });
  assert.equal(p.hours.total, 180);
  assert.equal(p.hours.extra, 18);
  assert.equal(p.lines.find((l) => l.concept.startsWith('Horas extra'))?.amount, 179.64);
});

test('mes sin turnos: cero horas, sin incidencias y solo importes fijos', () => {
  const issues = detectIssues({ month: '2026-08', shifts: [], employers: [A, B], holidays: [] });
  assert.equal(issues.length, 0);
  const p = estimatePayroll({ month: '2026-08', employer: A, table: TABLE_2026, shifts: [], holidays: [] });
  assert.equal(p.hours.total, 0);
  assert.equal(p.gross, 1435.45); // base + peligrosidad + transporte + vestuario
  const cal = buildMonthCalendar('2026-08', [], []);
  assert.equal(cal.length, 31);
  assert.ok(cal.every((d) => d.free));
});

test('paga extra en julio y antigüedad por quinquenios', () => {
  const emp: Employer = { ...A, seniorityDate: '2015-03-10' }; // 11 años en julio 2026 → 2 quinquenios
  const p = estimatePayroll({ month: '2026-07', employer: emp, table: TABLE_2026, shifts: [], holidays: [] });
  assert.equal(p.lines.find((l) => l.concept === 'Antigüedad')?.amount, 91.72);
  assert.equal(p.lines.find((l) => l.concept === 'Paga extra')?.amount, 1277.08);
  assert.ok(p.lines.find((l) => l.info));
  assert.ok(p.net < p.gross);
});

test('los importes que el usuario sobrescribe prevalecen sobre la tabla', () => {
  const emp: Employer = { ...A, overrides: { baseMonthly: 1300 } };
  const p = estimatePayroll({ month: '2026-08', employer: emp, table: TABLE_2026, shifts: [], holidays: [] });
  assert.equal(p.lines[0].amount, 1300);
});
