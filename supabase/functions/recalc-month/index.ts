// Recalcula nómina estimada e incidencias tras editar turnos o la ficha de empresa.
// POST { months: ["2026-11", ...] }
import { adminClient, handler, HttpError, json, MONTH_RE, requireUser } from '../_shared/http.ts';
import { recalcMonth } from '../_shared/recalc.ts';

Deno.serve(handler(async (req) => {
  const userId = await requireUser(req);
  const { months } = (await req.json()) as { months: string[] };
  if (!Array.isArray(months) || !months.length || months.length > 13 || !months.every((m) => MONTH_RE.test(m))) {
    throw new HttpError(400, 'months debe ser una lista de YYYY-MM');
  }
  const db = adminClient();
  const out: Record<string, { gross: number; net: number; issues: number }> = {};
  for (const m of [...new Set(months)]) {
    const r = await recalcMonth(db, userId, m);
    out[m] = { gross: r.total.gross, net: r.total.net, issues: r.issues.length };
  }
  return json(out);
}));
