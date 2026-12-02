import type {
  Employer,
  Holiday,
  PayrollEstimate,
  PayrollLine,
  PayrollOptions,
  SalaryTable,
  Shift,
} from './types.ts';
import { DEFAULT_PAYROLL_OPTIONS } from './types.ts';
import { monthHours } from './hours.ts';

export const ENGINE_VERSION = '1.0.0';

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Años completos de antigüedad al día 1 del mes. */
export function seniorityYears(seniorityDate: string | null | undefined, month: string): number {
  if (!seniorityDate) return 0;
  const [sy, sm, sd] = seniorityDate.split('-').map(Number);
  const [y, m] = month.split('-').map(Number);
  let years = y - sy;
  if (m < sm || (m === sm && 1 < sd)) years -= 1;
  return Math.max(0, years);
}

export function effectiveTable(table: SalaryTable, employer: Employer): SalaryTable {
  return { ...table, ...(employer.overrides ?? {}) };
}

/**
 * Salario bruto estimado de un mes para una empresa. Función pura.
 * Las horas extra se miden contra la jornada de referencia mensual prorrateada.
 */
export function estimatePayroll(input: {
  month: string;
  employer: Employer;
  table: SalaryTable;
  shifts: Shift[];
  holidays: Holiday[];
  options?: Partial<PayrollOptions>;
}): PayrollEstimate {
  const { month, employer, holidays } = input;
  const t = effectiveTable(input.table, employer);
  const opts = { ...DEFAULT_PAYROLL_OPTIONS, ...(input.options ?? {}) };
  const pct = employer.jornadaPct / 100;
  const shifts = input.shifts.filter((s) => s.employerId === employer.id);
  const hours = monthHours(shifts, month, holidays);
  const reference = r2(t.referenceMonthlyHours * pct);
  const extra = r2(Math.max(0, hours.total - reference));
  const quinquenios = Math.floor(seniorityYears(employer.seniorityDate, month) / 5);
  const monthNum = Number(month.slice(5, 7));

  const lines: PayrollLine[] = [];
  const add = (concept: string, amount: number, units?: number, price?: number) => {
    if (amount !== 0) lines.push({ concept, amount: r2(amount), units, price });
  };

  add('Salario base', t.baseMonthly * pct);
  add(
    employer.armed ? 'Plus peligrosidad (armado)' : 'Plus peligrosidad',
    employer.armed ? t.plusPeligrosidadArmado : t.plusPeligrosidad,
  );
  add('Plus transporte', t.plusTransporte * pct);
  add('Plus vestuario', t.plusVestuario * pct);
  add('Nocturnidad', hours.night * t.nightHour, hours.night, t.nightHour);
  add('Fin de semana y festivos', hours.weekendHoliday * t.weekendHolidayHour, hours.weekendHoliday, t.weekendHolidayHour);
  add('Antigüedad', quinquenios * t.quinquenio, quinquenios, t.quinquenio);
  add('Horas extra (estimadas)', extra * t.extraHour, extra, t.extraHour);
  for (const fx of employer.fixedExtras ?? []) add(fx.concept, fx.amount);

  const extraPay = (t.extraPayAmount * pct) + quinquenios * t.quinquenio;
  const isExtraPayMonth = t.extraPayMonths.includes(monthNum);
  if (isExtraPayMonth) add('Paga extra', extraPay);

  const gross = r2(lines.reduce((s, l) => s + l.amount, 0));
  const prorrata = r2((extraPay * t.extraPayMonths.length) / 12);
  lines.push({ concept: 'Prorrata pagas extra (informativo)', amount: prorrata, info: true });

  // Base de cotización: bruto del mes sin la paga extra + prorrata de pagas.
  const ssBase = gross - (isExtraPayMonth ? extraPay : 0) + prorrata;
  const socialSecurity = r2((ssBase * opts.ssPct) / 100);
  const irpf = r2((gross * opts.irpfPct) / 100);

  return {
    month,
    employerId: employer.id,
    hours: { ...hours, reference, extra },
    lines,
    gross,
    socialSecurity,
    irpf,
    net: r2(gross - socialSecurity - irpf),
    engineVersion: ENGINE_VERSION,
  };
}

/** Suma varias estimaciones (todas las empresas) en un total. */
export function combineEstimates(month: string, estimates: PayrollEstimate[]): PayrollEstimate {
  const sum = (f: (e: PayrollEstimate) => number) => r2(estimates.reduce((s, e) => s + f(e), 0));
  const days = new Set(estimates.flatMap((e) => e.hours.workedDays));
  return {
    month,
    employerId: null,
    hours: {
      total: sum((e) => e.hours.total),
      night: sum((e) => e.hours.night),
      weekendHoliday: sum((e) => e.hours.weekendHoliday),
      shifts: sum((e) => e.hours.shifts),
      workedDays: [...days].sort(),
      reference: sum((e) => e.hours.reference),
      extra: sum((e) => e.hours.extra),
    },
    lines: [],
    gross: sum((e) => e.gross),
    socialSecurity: sum((e) => e.socialSecurity),
    irpf: sum((e) => e.irpf),
    net: sum((e) => e.net),
    engineVersion: ENGINE_VERSION,
  };
}
