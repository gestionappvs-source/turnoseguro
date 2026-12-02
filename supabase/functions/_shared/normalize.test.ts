import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeDays, normalizeTime, rowToInstants, type AiDay } from './normalize.ts';

const legend = {
  M: { start: '06:00', end: '14:00', kind: 'trabajo' as const },
  N: { start: '22:00', end: '06:00', kind: 'trabajo' as const },
  L: { kind: 'libre' as const },
};

const day = (p: Partial<AiDay>): AiDay => ({
  date: '2026-12-01', start_time: null, end_time: null, kind: null, location: null, code: null, confidence: 0.95, ...p,
});

test('normalizeTime acepta formatos habituales de cuadrante', () => {
  assert.equal(normalizeTime('6'), '06:00');
  assert.equal(normalizeTime('22.30'), '22:30');
  assert.equal(normalizeTime('2200'), '22:00');
  assert.equal(normalizeTime('24:00'), '00:00');
  assert.equal(normalizeTime('xx'), null);
});

test('códigos de la leyenda se convierten en horas; los desconocidos se marcan', () => {
  const rows = normalizeDays([
    day({ date: '2026-12-01', code: 'm' }),
    day({ date: '2026-12-02', code: 'N' }),
    day({ date: '2026-12-03', code: 'L' }),
    day({ date: '2026-12-04', code: 'T3' }),
    day({ date: '2027-01-01', code: 'M' }),
  ], '2026-12', legend);
  assert.equal(rows.length, 4);
  assert.deepEqual([rows[0].startTime, rows[0].endTime], ['06:00', '14:00']);
  assert.equal(rows[2].kind, 'libre');
  assert.equal(rows[3].unknownCode, true);
  assert.equal(rows[3].needsReview, true);
});

test('baja confianza se resalta y el nocturno termina al día siguiente', () => {
  const [r] = normalizeDays([day({ date: '2026-12-31', code: 'N', confidence: 0.5 })], '2026-12', legend);
  assert.equal(r.needsReview, true);
  const t = rowToInstants(r)!;
  assert.equal(t.start_at, '2026-12-31T21:00:00.000Z');
  assert.equal(t.end_at, '2027-01-01T05:00:00.000Z');
});
