import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import {
  localMonthKey,
  combineEstimates,
  detectIssues,
  estimatePayroll,
  monthRangeUtc,
  type PayrollEstimate,
} from './engine/index.ts';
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
} from './mappers.ts';
import { sendPush } from './push.ts';

/**
 * Recalcula nómina estimada e incidencias de un mes y las guarda.
 * Conserva el estado (revisada/descartada) de incidencias que siguen existiendo.
 */
export async function recalcMonth(db: SupabaseClient, userId: string, month: string) {
  const { from, to } = monthRangeUtc(month);
  const ctxFrom = new Date(Date.parse(from) - 8 * 86_400_000).toISOString();
  const ctxTo = new Date(Date.parse(to) + 86_400_000).toISOString();
  const year = Number(month.slice(0, 4));

  const [profileRes, empRes, tablesRes, holRes, shiftRes] = await Promise.all([
    db.from('profiles').select('*').eq('id', userId).single(),
    db.from('employers').select('*').eq('user_id', userId).eq('active', true),
    db.from('salary_tables').select('*'),
    db.from('holidays').select('*').gte('date', `${year - 1}-12-01`).lte('date', `${year + 1}-01-31`),
    db.from('shifts').select('*').eq('user_id', userId).lt('start_at', ctxTo).gt('end_at', ctxFrom),
  ]);
  for (const r of [profileRes, empRes, tablesRes, holRes, shiftRes]) if (r.error) throw r.error;

  const profile = profileRes.data as ProfileRow;
  const employerRows = empRes.data as EmployerRow[];
  const employers = employerRows.map(toEmployer);
  const holidays = holidaysFor(holRes.data as HolidayRow[], profile.region, profile.province);
  const shifts = (shiftRes.data as ShiftRow[]).map(toShift);
  const options = { irpfPct: Number(profile.irpf_pct), ssPct: Number(profile.ss_pct) };

  const estimates: PayrollEstimate[] = [];
  for (const row of employerRows) {
    const table = pickSalaryTable(tablesRes.data as SalaryTableRow[], row.agreement_id, row.category, year);
    if (!table) continue;
    estimates.push(estimatePayroll({ month, employer: toEmployer(row), table, shifts, holidays, options }));
  }
  const total = combineEstimates(month, estimates);

  const now = new Date().toISOString();
  const payrollRows = [...estimates, total].map((e) => ({
    user_id: userId,
    employer_id: e.employerId,
    month,
    hours: e.hours,
    lines: e.lines,
    gross: e.gross,
    social_security: e.socialSecurity,
    irpf: e.irpf,
    net: e.net,
    engine_version: e.engineVersion,
    updated_at: now,
  }));
  await db.from('payroll_estimates').delete().eq('user_id', userId).eq('month', month);
  const ins = await db.from('payroll_estimates').insert(payrollRows);
  if (ins.error) throw ins.error;

  // Incidencias
  const table = pickSalaryTable(tablesRes.data as SalaryTableRow[], null, 'vigilante', year);
  const issues = detectIssues({
    month,
    shifts,
    employers,
    holidays,
    referenceHours: table?.referenceMonthlyHours ?? 162,
  });
  const existing = await db.from('issues').select('key,status').eq('user_id', userId).eq('month', month);
  if (existing.error) throw existing.error;
  const known = new Set((existing.data ?? []).map((i) => i.key));
  const current = new Set(issues.map((i) => i.key));
  const stale = (existing.data ?? []).filter((i) => !current.has(i.key)).map((i) => i.key);
  if (stale.length) await db.from('issues').delete().eq('user_id', userId).in('key', stale);
  if (issues.length) {
    const up = await db.from('issues').upsert(
      issues.map((i) => ({
        user_id: userId,
        month,
        key: i.key,
        rule: i.rule,
        severity: i.severity,
        shift_ids: i.shiftIds,
        title: i.title,
        message: i.message,
        date: i.date,
      })),
      { onConflict: 'user_id,key', ignoreDuplicates: false },
    );
    if (up.error) throw up.error;
  }

  const fresh = issues.filter((i) => !known.has(i.key) && i.severity === 'aviso');
  if (fresh.length && profile.notify_issues && profile.push_token) {
    await sendPush([{
      to: profile.push_token,
      title: fresh.length === 1 ? fresh[0].title : `${fresh.length} posibles incidencias`,
      body: fresh.length === 1 ? fresh[0].message : 'Revisa el análisis de tu cuadrante.',
      data: { route: '/issues', month },
    }]);
  }

  return { estimates, total, issues };
}

/** Meses locales que toca un conjunto de turnos (para recalcular tras cambios). */
export function monthsTouched(rows: { start_at: string; end_at: string }[]): string[] {
  const set = new Set<string>();
  for (const r of rows) {
    set.add(localMonthKey(Date.parse(r.start_at)));
    set.add(localMonthKey(Date.parse(r.end_at) - 1));
  }
  return [...set];
}
