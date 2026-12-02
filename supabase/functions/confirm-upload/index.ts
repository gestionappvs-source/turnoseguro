// Guarda los turnos revisados por el usuario y recalcula.
// POST { uploadId, rows: ReviewRow[], newCodes?: Record<string, ShiftCode> }
// Sustituye los turnos leídos por IA de esa empresa y mes (re-subir un cuadrante corrige el anterior).
import { adminClient, handler, HttpError, json, requireUser } from '../_shared/http.ts';
import { rowToInstants, type ReviewRow } from '../_shared/normalize.ts';
import { monthRangeUtc } from '../_shared/engine/index.ts';
import { monthsTouched, recalcMonth } from '../_shared/recalc.ts';
import type { ShiftCode } from '../_shared/mappers.ts';

Deno.serve(handler(async (req) => {
  const userId = await requireUser(req);
  const { uploadId, rows, newCodes } = (await req.json()) as {
    uploadId: string;
    rows: ReviewRow[];
    newCodes?: Record<string, ShiftCode>;
  };
  if (!uploadId || !Array.isArray(rows)) throw new HttpError(400, 'Datos incompletos');

  const db = adminClient();
  const { data: up } = await db.from('schedule_uploads').select('*').eq('id', uploadId).eq('user_id', userId).single();
  if (!up) throw new HttpError(404, 'Cuadrante no encontrado');

  const shifts = rows.flatMap((r) => {
    const t = rowToInstants(r);
    if (!t) return [];
    return [{
      user_id: userId,
      employer_id: up.employer_id,
      upload_id: uploadId,
      ...t,
      kind: r.kind,
      location: r.location,
      source: 'ia',
      confidence: r.confidence,
      raw_code: r.code,
    }];
  });
  const invalid = rows.length - shifts.length;
  if (invalid > 0) throw new HttpError(422, `Hay ${invalid} turno(s) sin hora de inicio o fin`);

  const { from, to } = monthRangeUtc(up.month);
  const prev = await db.from('shifts').select('start_at,end_at')
    .eq('user_id', userId).eq('employer_id', up.employer_id).eq('source', 'ia')
    .gte('start_at', from).lt('start_at', to);
  await db.from('shifts').delete()
    .eq('user_id', userId).eq('employer_id', up.employer_id).eq('source', 'ia')
    .gte('start_at', from).lt('start_at', to);
  if (shifts.length) {
    const ins = await db.from('shifts').insert(shifts);
    if (ins.error) throw ins.error;
  }

  if (newCodes && Object.keys(newCodes).length) {
    const { data: emp } = await db.from('employers').select('shift_codes').eq('id', up.employer_id).single();
    await db.from('employers').update({ shift_codes: { ...(emp?.shift_codes ?? {}), ...newCodes } }).eq('id', up.employer_id);
  }

  const { data: profile } = await db.from('profiles').select('keep_uploads').eq('id', userId).single();
  if (!profile?.keep_uploads && up.file_path) {
    await db.storage.from('schedules').remove([up.file_path]);
  }
  await db.from('schedule_uploads').update({
    status: 'confirmado',
    file_path: profile?.keep_uploads ? up.file_path : null,
    updated_at: new Date().toISOString(),
  }).eq('id', uploadId);

  const months = new Set([up.month, ...monthsTouched([...shifts, ...(prev.data ?? [])])]);
  let result;
  for (const m of months) {
    const r = await recalcMonth(db, userId, m);
    if (m === up.month) result = r;
  }
  return json({
    saved: shifts.length,
    issues: result?.issues ?? [],
    total: result?.total ?? null,
  });
}));
