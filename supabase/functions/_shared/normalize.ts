// Normalización de la salida de la IA → filas de turno revisables. Puro y testeado.
import { addDays, localToUtc, type ShiftKind } from './engine/index.ts';
import type { ShiftCode } from './mappers.ts';

export interface AiDay {
  date: string; // YYYY-MM-DD
  start_time: string | null; // HH:MM
  end_time: string | null;
  kind: ShiftKind | null;
  location: string | null;
  code: string | null;
  confidence: number;
}

export interface ReviewRow {
  date: string;
  startTime: string | null;
  endTime: string | null;
  kind: ShiftKind;
  location: string | null;
  code: string | null;
  confidence: number;
  /** Código que no está en la leyenda de la empresa: el usuario debe definirlo. */
  unknownCode: boolean;
  /** Fila a resaltar en ámbar en la pantalla de revisión. */
  needsReview: boolean;
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
export const LOW_CONFIDENCE = 0.8;

export function normalizeTime(t: string | null | undefined): string | null {
  if (!t) return null;
  const m = String(t).trim().replace('.', ':').replace(/h$/i, '').match(/^(\d{1,2})(?::?(\d{2}))?$/);
  if (!m) return null;
  const hh = Number(m[1]) === 24 ? 0 : Number(m[1]);
  const out = `${String(hh).padStart(2, '0')}:${m[2] ?? '00'}`;
  return TIME_RE.test(out) ? out : null;
}

export function normalizeDays(days: AiDay[], month: string, legend: Record<string, ShiftCode>): ReviewRow[] {
  const rows: ReviewRow[] = [];
  const seen = new Set<string>();
  for (const d of days) {
    if (!d.date?.startsWith(month)) continue;
    const code = d.code?.trim().toUpperCase() || null;
    const known = code ? legend[code] ?? legend[code.toLowerCase()] : undefined;
    let kind: ShiftKind = known?.kind ?? d.kind ?? 'trabajo';
    let startTime = normalizeTime(known?.start ?? d.start_time);
    let endTime = normalizeTime(known?.end ?? d.end_time);
    const unknownCode = !!code && !known && !(startTime && endTime);
    if (kind !== 'trabajo' && kind !== 'formacion') {
      startTime = null;
      endTime = null;
    }
    if (!code && !startTime && !d.kind) kind = 'libre';
    const confidence = Math.max(0, Math.min(1, Number(d.confidence) || 0));
    const missingTimes = (kind === 'trabajo' || kind === 'formacion') && (!startTime || !endTime);
    const key = `${d.date}|${startTime}|${kind}`;
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({
      date: d.date,
      startTime,
      endTime,
      kind,
      location: d.location?.trim() || null,
      code,
      confidence,
      unknownCode,
      needsReview: confidence < LOW_CONFIDENCE || unknownCode || missingTimes,
    });
  }
  return rows.sort((a, b) => a.date.localeCompare(b.date) || (a.startTime ?? '').localeCompare(b.startTime ?? ''));
}

/** Fila revisada → instantes UTC para guardar en `shifts`. Libres/vacaciones/baja ocupan el día. */
export function rowToInstants(row: Pick<ReviewRow, 'date' | 'startTime' | 'endTime' | 'kind'>): { start_at: string; end_at: string } | null {
  if (row.kind === 'trabajo' || row.kind === 'formacion') {
    if (!row.startTime || !row.endTime) return null;
    const start = localToUtc(row.date, row.startTime);
    const endDate = row.endTime <= row.startTime ? addDays(row.date, 1) : row.date;
    return { start_at: new Date(start).toISOString(), end_at: new Date(localToUtc(endDate, row.endTime)).toISOString() };
  }
  return {
    start_at: new Date(localToUtc(row.date, '00:00')).toISOString(),
    end_at: new Date(localToUtc(addDays(row.date, 1), '00:00')).toISOString(),
  };
}
