// Tipos del motor de cálculo de Turno Seguro.
// El motor es puro (sin dependencias, sin red): se usa igual en la app (React Native)
// y en las Edge Functions (Deno). Todas las fechas son ISO 8601 en UTC; el motor
// convierte a hora peninsular (Europe/Madrid) internamente.

export type ShiftKind = 'trabajo' | 'libre' | 'vacaciones' | 'baja' | 'formacion';

export interface Shift {
  id: string;
  employerId: string;
  /** Instante de inicio, ISO 8601 (UTC). */
  start: string;
  /** Instante de fin, ISO 8601 (UTC). Un 22:00–06:00 termina al día siguiente. */
  end: string;
  kind: ShiftKind;
  location?: string | null;
}

/** Importes de la tabla salarial de un convenio, año y categoría. */
export interface SalaryTable {
  year: number;
  category: string;
  baseMonthly: number;
  plusPeligrosidad: number;
  plusPeligrosidadArmado: number;
  plusTransporte: number;
  plusVestuario: number;
  extraHour: number;
  nightHour: number;
  weekendHolidayHour: number;
  quinquenio: number;
  extraPayAmount: number;
  /** Meses (1–12) en que se cobran las pagas extra. */
  extraPayMonths: number[];
  /** Jornada de referencia mensual a jornada completa (162 h en el convenio estatal). */
  referenceMonthlyHours: number;
}

export interface Employer {
  id: string;
  name: string;
  color: string;
  category: string;
  /** Porcentaje de jornada: 100 = completa. */
  jornadaPct: number;
  /** Fecha de antigüedad YYYY-MM-DD. */
  seniorityDate?: string | null;
  armed?: boolean;
  /** Importes que el usuario sobrescribe (convenio propio, pluses de servicio). */
  overrides?: Partial<SalaryTable> | null;
  /** Pluses fijos adicionales que el usuario declara (€/mes). */
  fixedExtras?: { concept: string; amount: number }[] | null;
}

export interface Holiday {
  /** YYYY-MM-DD en hora local. */
  date: string;
  name: string;
}

export interface RulesConfig {
  /** Descanso mínimo entre jornadas (art. 52 convenio: 13 h). */
  minRestHours: number;
  /** Duración máxima de un turno antes de avisar. */
  maxShiftHours: number;
  /** Nº de días seguidos trabajados a partir del cual se avisa. */
  maxConsecutiveDays: number;
}

export const DEFAULT_RULES: RulesConfig = {
  minRestHours: 13,
  maxShiftHours: 12,
  maxConsecutiveDays: 7,
};

export interface PayrollOptions {
  /** % de IRPF que el usuario ajusta. */
  irpfPct: number;
  /** % de Seguridad Social del trabajador. */
  ssPct: number;
}

export const DEFAULT_PAYROLL_OPTIONS: PayrollOptions = {
  irpfPct: 10,
  ssPct: 6.5,
};

export interface DayHours {
  /** Minutos trabajados ese día natural. */
  total: number;
  night: number;
  weekendHoliday: number;
}

export interface HoursSummary {
  total: number;
  night: number;
  weekendHoliday: number;
  shifts: number;
  workedDays: string[];
}

export interface PayrollLine {
  concept: string;
  units?: number;
  price?: number;
  amount: number;
  /** Línea informativa: no suma en el bruto. */
  info?: boolean;
}

export interface PayrollEstimate {
  month: string;
  employerId: string | null;
  hours: HoursSummary & { reference: number; extra: number };
  lines: PayrollLine[];
  gross: number;
  socialSecurity: number;
  irpf: number;
  net: number;
  engineVersion: string;
}

export type IssueRule =
  | 'solape'
  | 'descanso_jornadas'
  | 'descanso_empresas'
  | 'exceso_horas'
  | 'turno_largo'
  | 'sin_descanso_semanal';

export type IssueSeverity = 'info' | 'aviso';

export interface Issue {
  /** Clave estable: misma incidencia → misma clave al recalcular. */
  key: string;
  month: string;
  rule: IssueRule;
  severity: IssueSeverity;
  shiftIds: string[];
  title: string;
  message: string;
  /** Día local al que se asocia (YYYY-MM-DD). */
  date: string;
}
