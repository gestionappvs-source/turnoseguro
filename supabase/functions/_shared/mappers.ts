// Conversión filas de Postgres ⇄ tipos del motor. Puro: lo usan app y Edge Functions.
import type { Employer, Holiday, SalaryTable, Shift, ShiftKind } from './engine/index.ts';

export interface ShiftRow {
  id: string;
  user_id: string;
  employer_id: string;
  upload_id: string | null;
  start_at: string;
  end_at: string;
  kind: ShiftKind;
  location: string | null;
  source: 'ia' | 'manual';
  confidence: number | null;
  raw_code: string | null;
}

export interface ShiftCode {
  start?: string;
  end?: string;
  kind: ShiftKind;
  label?: string;
}

export interface EmployerRow {
  id: string;
  user_id: string;
  name: string;
  color: string;
  agreement_id: string | null;
  category: string;
  contract_type: string;
  jornada_pct: number;
  seniority_date: string | null;
  armed: boolean;
  fixed_extras: { concept: string; amount: number }[];
  overrides: Partial<SalaryTable>;
  shift_codes: Record<string, ShiftCode>;
  active: boolean;
}

export interface SalaryTableRow {
  agreement_id: string;
  year: number;
  category: string;
  base_monthly: number;
  plus_peligrosidad: number;
  plus_peligrosidad_armado: number;
  plus_transporte: number;
  plus_vestuario: number;
  extra_hour: number;
  night_hour: number;
  weekend_holiday_hour: number;
  quinquenio: number;
  extra_pay_amount: number;
  extra_pay_months: number[];
  reference_monthly_hours: number;
}

export interface HolidayRow {
  date: string;
  scope: 'nacional' | 'autonomico' | 'local';
  region: string | null;
  province: string | null;
  name: string;
}

export interface ProfileRow {
  id: string;
  first_name: string | null;
  last_name: string | null;
  province: string | null;
  region: string | null;
  notify_shift_minutes: number;
  notify_shifts: boolean;
  notify_issues: boolean;
  push_token: string | null;
  keep_uploads: boolean;
  irpf_pct: number;
  ss_pct: number;
  terms_version: string | null;
  terms_accepted_at: string | null;
  onboarded: boolean;
}

export const toShift = (r: ShiftRow): Shift => ({
  id: r.id,
  employerId: r.employer_id,
  start: r.start_at,
  end: r.end_at,
  kind: r.kind,
  location: r.location,
});

export const toEmployer = (r: EmployerRow): Employer => ({
  id: r.id,
  name: r.name,
  color: r.color,
  category: r.category,
  jornadaPct: Number(r.jornada_pct),
  seniorityDate: r.seniority_date,
  armed: r.armed,
  overrides: r.overrides,
  fixedExtras: r.fixed_extras,
});

export const toSalaryTable = (r: SalaryTableRow): SalaryTable => ({
  year: r.year,
  category: r.category,
  baseMonthly: Number(r.base_monthly),
  plusPeligrosidad: Number(r.plus_peligrosidad),
  plusPeligrosidadArmado: Number(r.plus_peligrosidad_armado),
  plusTransporte: Number(r.plus_transporte),
  plusVestuario: Number(r.plus_vestuario),
  extraHour: Number(r.extra_hour),
  nightHour: Number(r.night_hour),
  weekendHolidayHour: Number(r.weekend_holiday_hour),
  quinquenio: Number(r.quinquenio),
  extraPayAmount: Number(r.extra_pay_amount),
  extraPayMonths: r.extra_pay_months,
  referenceMonthlyHours: Number(r.reference_monthly_hours),
});

/** Festivos que aplican al usuario: nacionales + su comunidad + su provincia. */
export function holidaysFor(rows: HolidayRow[], region: string | null, province: string | null): Holiday[] {
  return rows
    .filter((h) =>
      h.scope === 'nacional' ||
      (h.scope === 'autonomico' && region && h.region === region) ||
      (h.scope === 'local' && province && h.province === province),
    )
    .map((h) => ({ date: h.date, name: h.name }));
}

/** Tabla aplicable: mismo convenio y categoría, año del mes o el último disponible. */
export function pickSalaryTable(
  rows: SalaryTableRow[],
  agreementId: string | null,
  category: string,
  year: number,
): SalaryTable | null {
  const candidates = rows
    .filter((r) => (!agreementId || r.agreement_id === agreementId) && r.category === category && r.year <= year)
    .sort((a, b) => b.year - a.year);
  const row = candidates[0] ?? rows.filter((r) => r.category === category).sort((a, b) => b.year - a.year)[0];
  return row ? toSalaryTable(row) : null;
}
