// Capa de datos: Supabase + TanStack Query (con caché persistente para uso sin conexión).
// Los números que ve el usuario los calcula el mismo motor que el servidor, en local.
import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  buildMonthCalendar,
  combineEstimates,
  detectIssues,
  estimatePayroll,
  monthRangeUtc,
  addMonths,
  localMonthKey,
  type Issue,
  type PayrollEstimate,
} from '@engine';
import {
  holidaysFor,
  pickSalaryTable,
  toEmployer,
  toShift,
  type EmployerRow,
  type HolidayRow,
  type ProfileRow,
  type SalaryTableRow,
  type ShiftRow,
} from '@shared/mappers.ts';
import { callFunction, supabase } from './supabase';
import { useAuth } from './auth';

const DAY = 86_400_000;

async function unwrap<T>(p: PromiseLike<{ data: T | null; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Error(error.message);
  return data as T;
}

export interface IssueRow {
  id: string;
  key: string;
  month: string;
  status: 'abierta' | 'revisada' | 'descartada';
}

export interface UploadRow {
  id: string;
  employer_id: string;
  month: string;
  status: 'subido' | 'procesando' | 'revision' | 'confirmado' | 'error';
  file_type: 'imagen' | 'pdf';
  ai_result: { rows?: unknown[]; notes?: string | null; person_found?: boolean } | null;
  error: string | null;
  created_at: string;
}

// ───────────── Lecturas ─────────────

export function useProfile() {
  const { session } = useAuth();
  const uid = session?.user.id;
  return useQuery({
    queryKey: ['profile', uid],
    enabled: !!uid,
    queryFn: () => unwrap<ProfileRow>(supabase.from('profiles').select('*').eq('id', uid!).single()),
  });
}

export function useEmployers() {
  const { session } = useAuth();
  return useQuery({
    queryKey: ['employers'],
    enabled: !!session,
    queryFn: () =>
      unwrap<EmployerRow[]>(supabase.from('employers').select('*').eq('active', true).order('created_at')),
  });
}

export function useReference() {
  const { session } = useAuth();
  return useQuery({
    queryKey: ['reference'],
    enabled: !!session,
    staleTime: 24 * 3_600_000,
    queryFn: async () => {
      const [tables, holidays, agreements] = await Promise.all([
        unwrap<SalaryTableRow[]>(supabase.from('salary_tables').select('*')),
        unwrap<HolidayRow[]>(supabase.from('holidays').select('date,scope,region,province,name')),
        unwrap<{ id: string; name: string }[]>(supabase.from('collective_agreements').select('id,name').order('valid_from', { ascending: false })),
      ]);
      return { tables, holidays, agreements };
    },
  });
}

/** Turnos del mes con margen (semana anterior y día siguiente) para reglas y nocturnos. */
export function useShifts(month: string) {
  const { session } = useAuth();
  return useQuery({
    queryKey: ['shifts', month],
    enabled: !!session,
    queryFn: () => {
      const { from, to } = monthRangeUtc(month);
      return unwrap<ShiftRow[]>(
        supabase.from('shifts').select('*')
          .lt('start_at', new Date(Date.parse(to) + DAY).toISOString())
          .gt('end_at', new Date(Date.parse(from) - 8 * DAY).toISOString())
          .order('start_at'),
      );
    },
  });
}

export function useShift(id: string | undefined) {
  return useQuery({
    queryKey: ['shift', id],
    enabled: !!id,
    queryFn: () => unwrap<ShiftRow>(supabase.from('shifts').select('*').eq('id', id!).single()),
  });
}

export function useNextShift() {
  const { session } = useAuth();
  return useQuery({
    queryKey: ['shifts', 'next'],
    enabled: !!session,
    queryFn: async () => {
      const rows = await unwrap<ShiftRow[]>(
        supabase.from('shifts').select('*').eq('kind', 'trabajo')
          .gt('end_at', new Date().toISOString()).order('start_at').limit(1),
      );
      return rows[0] ?? null;
    },
  });
}

export function useIssueRows(month: string) {
  const { session } = useAuth();
  return useQuery({
    queryKey: ['issues', month],
    enabled: !!session,
    queryFn: () => unwrap<IssueRow[]>(supabase.from('issues').select('id,key,month,status').eq('month', month)),
  });
}

export function useUpload(id: string | undefined) {
  return useQuery({
    queryKey: ['upload', id],
    enabled: !!id,
    queryFn: () => unwrap<UploadRow>(supabase.from('schedule_uploads').select('*').eq('id', id!).single()),
  });
}

export type IssueView = Issue & { id?: string; status: IssueRow['status'] };

export interface MonthModel {
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  employers: EmployerRow[];
  shifts: ReturnType<typeof toShift>[];
  calendar: ReturnType<typeof buildMonthCalendar>;
  estimates: PayrollEstimate[];
  total: PayrollEstimate;
  issues: IssueView[];
  openIssues: IssueView[];
  missingTable: boolean;
}

/** Todo lo que necesitan Inicio, Calendario y Nómina para un mes, calculado en local. */
export function useMonthModel(month: string): MonthModel {
  const profile = useProfile();
  const employers = useEmployers();
  const ref = useReference();
  const shifts = useShifts(month);
  const issueRows = useIssueRows(month);

  const model = useMemo(() => {
    const emps = employers.data ?? [];
    const p = profile.data;
    const holidays = ref.data ? holidaysFor(ref.data.holidays, p?.region ?? null, p?.province ?? null) : [];
    const all = (shifts.data ?? []).map(toShift);
    const year = Number(month.slice(0, 4));
    const options = p ? { irpfPct: Number(p.irpf_pct), ssPct: Number(p.ss_pct) } : undefined;
    let missingTable = false;
    const estimates: PayrollEstimate[] = [];
    for (const e of emps) {
      const table = ref.data ? pickSalaryTable(ref.data.tables, e.agreement_id, e.category, year) : null;
      if (!table) {
        missingTable = !!ref.data;
        continue;
      }
      estimates.push(estimatePayroll({ month, employer: toEmployer(e), table, shifts: all, holidays, options }));
    }
    const engineIssues = detectIssues({ month, shifts: all, employers: emps.map(toEmployer), holidays });
    const status = new Map((issueRows.data ?? []).map((r) => [r.key, r]));
    const issues: IssueView[] = engineIssues.map((i) => ({
      ...i,
      id: status.get(i.key)?.id,
      status: status.get(i.key)?.status ?? 'abierta',
    }));
    const monthShifts = all.filter((s) => localMonthKey(Date.parse(s.start)) === month);
    return {
      employers: emps,
      shifts: monthShifts,
      calendar: buildMonthCalendar(month, all.filter((s) => {
        const m = localMonthKey(Date.parse(s.start));
        return m === month || m === addMonths(month, -1);
      }), holidays),
      estimates,
      total: combineEstimates(month, estimates),
      issues,
      openIssues: issues.filter((i) => i.status === 'abierta'),
      missingTable,
    };
  }, [month, profile.data, employers.data, ref.data, shifts.data, issueRows.data]);

  return {
    ...model,
    isLoading: profile.isLoading || employers.isLoading || ref.isLoading || shifts.isLoading,
    isError: profile.isError || employers.isError || ref.isError || shifts.isError,
    refetch: () => {
      profile.refetch();
      employers.refetch();
      ref.refetch();
      shifts.refetch();
      issueRows.refetch();
    },
  };
}

// ───────────── Escrituras ─────────────

export function invalidateAll(qc: QueryClient) {
  return qc.invalidateQueries();
}

/** Pide al servidor que recalcule (persistencia + avisos push). No bloquea la UI. */
export function recalcInBackground(qc: QueryClient, months: string[]) {
  callFunction('recalc-month', { months: [...new Set(months)] })
    .then(() => qc.invalidateQueries({ queryKey: ['issues'] }))
    .catch((e) => console.warn('recalc-month', e));
}

export function useSaveProfile() {
  const qc = useQueryClient();
  const { session } = useAuth();
  return useMutation({
    mutationFn: (patch: Partial<ProfileRow>) =>
      unwrap(supabase.from('profiles').update(patch).eq('id', session!.user.id).select().single()),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['profile'] }),
  });
}

export type EmployerInput = Omit<EmployerRow, 'id' | 'user_id' | 'active'> & { id?: string };

export function useSaveEmployer() {
  const qc = useQueryClient();
  const { session } = useAuth();
  return useMutation({
    mutationFn: async (input: EmployerInput) => {
      const row = { ...input, user_id: session!.user.id };
      if (input.id) {
        return unwrap<EmployerRow>(supabase.from('employers').update(row).eq('id', input.id).select().single());
      }
      const { id: _omit, ...rest } = row;
      const { data, error } = await supabase.from('employers').insert(rest).select().single();
      if (error) {
        if (error.message.includes('MAX_EMPLOYERS')) throw new Error('De momento puedes tener hasta 2 empresas activas.');
        throw new Error(error.message);
      }
      return data as EmployerRow;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employers'] });
      const m = localMonthKey(Date.now());
      recalcInBackground(qc, [m]);
    },
  });
}

export function useDeleteEmployer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => unwrap(supabase.from('employers').delete().eq('id', id)),
    onSuccess: () => {
      qc.invalidateQueries();
      recalcInBackground(qc, [localMonthKey(Date.now())]);
    },
  });
}

export type ShiftInput = Pick<ShiftRow, 'employer_id' | 'start_at' | 'end_at' | 'kind' | 'location'> & { id?: string };

const monthsOf = (s: { start_at: string; end_at: string }) => [
  localMonthKey(Date.parse(s.start_at)),
  localMonthKey(Date.parse(s.end_at) - 1),
];

export function useSaveShift() {
  const qc = useQueryClient();
  const { session } = useAuth();
  return useMutation({
    mutationFn: async (input: ShiftInput) => {
      const row = { ...input, user_id: session!.user.id, source: 'manual' as const };
      if (input.id) {
        const { id, ...patch } = row;
        return unwrap<ShiftRow>(supabase.from('shifts').update({ ...patch, notified_at: null }).eq('id', id!).select().single());
      }
      const { id: _omit, ...rest } = row;
      return unwrap<ShiftRow>(supabase.from('shifts').insert(rest).select().single());
    },
    onSuccess: (row) => {
      qc.invalidateQueries({ queryKey: ['shifts'] });
      qc.invalidateQueries({ queryKey: ['shift', row.id] });
      recalcInBackground(qc, monthsOf(row));
    },
  });
}

export function useDeleteShift() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (row: ShiftRow) => {
      await unwrap(supabase.from('shifts').delete().eq('id', row.id));
      return row;
    },
    onSuccess: (row) => {
      qc.invalidateQueries({ queryKey: ['shifts'] });
      recalcInBackground(qc, monthsOf(row));
    },
  });
}

export function useSetIssueStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: IssueRow['status'] }) =>
      unwrap(supabase.from('issues').update({ status }).eq('id', id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['issues'] }),
  });
}
