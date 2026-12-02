// Extrae los turnos de un cuadrante (foto o PDF) con un modelo con visión.
// POST { uploadId } → { rows: ReviewRow[], personFound, notes }
// La clave de la IA solo existe aquí (secreto ANTHROPIC_API_KEY); la app nunca la ve.
import { z } from 'npm:zod@3';
import { encodeBase64 } from 'jsr:@std/encoding@1/base64';
import { adminClient, handler, HttpError, json, requireUser } from '../_shared/http.ts';
import { normalizeDays, type AiDay } from '../_shared/normalize.ts';
import { daysInMonth } from '../_shared/engine/index.ts';
import type { EmployerRow } from '../_shared/mappers.ts';

const MODEL = Deno.env.get('ANTHROPIC_MODEL') ?? 'claude-sonnet-5-5';
const PRICE_IN = Number(Deno.env.get('AI_PRICE_INPUT_PER_MTOK') ?? '0');
const PRICE_OUT = Number(Deno.env.get('AI_PRICE_OUTPUT_PER_MTOK') ?? '0');

const DaySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start_time: z.string().nullable(),
  end_time: z.string().nullable(),
  kind: z.enum(['trabajo', 'libre', 'vacaciones', 'baja', 'formacion']).nullable(),
  location: z.string().nullable(),
  code: z.string().nullable(),
  confidence: z.number().min(0).max(1),
});
const ResultSchema = z.object({
  person_found: z.boolean(),
  days: z.array(DaySchema).max(62),
  notes: z.string().nullable(),
});

const TOOL = {
  name: 'guardar_cuadrante',
  description: 'Guarda los turnos leídos del cuadrante para la persona indicada.',
  input_schema: {
    type: 'object',
    required: ['person_found', 'days', 'notes'],
    properties: {
      person_found: { type: 'boolean', description: 'true si se localizó la fila/columna de la persona (o el cuadrante es individual).' },
      notes: { type: ['string', 'null'], description: 'Avisos breves en español: celdas ilegibles, leyenda encontrada, etc.' },
      days: {
        type: 'array',
        description: 'Un elemento por día del mes con información (y uno por turno si hay dos el mismo día).',
        items: {
          type: 'object',
          required: ['date', 'start_time', 'end_time', 'kind', 'location', 'code', 'confidence'],
          properties: {
            date: { type: 'string', description: 'YYYY-MM-DD' },
            start_time: { type: ['string', 'null'], description: 'HH:MM de inicio si aparece escrita' },
            end_time: { type: ['string', 'null'], description: 'HH:MM de fin si aparece escrita' },
            kind: { type: ['string', 'null'], enum: ['trabajo', 'libre', 'vacaciones', 'baja', 'formacion', null] },
            location: { type: ['string', 'null'], description: 'Servicio, cliente o ubicación si aparece' },
            code: { type: ['string', 'null'], description: 'Código literal de la celda (M, T, N, L, D, V…)' },
            confidence: { type: 'number', description: '0–1: seguridad de la lectura de esa celda' },
          },
        },
      },
    },
  },
};

function systemPrompt(p: { fullName: string; employer: string; month: string; legend: string }) {
  const [y, m] = p.month.split('-');
  return `Eres un lector de cuadrantes de turnos de vigilantes de seguridad privada en España.
Tu tarea: leer el cuadrante adjunto y devolver los turnos de UNA persona en el mes ${m}/${y} (${daysInMonth(p.month)} días) llamando a la herramienta guardar_cuadrante.

Persona: ${p.fullName}
Empresa: ${p.employer}
Leyenda de códigos conocida para esta empresa (código → horario): ${p.legend || 'ninguna todavía'}

Reglas:
- Si el cuadrante es de equipo (personas × días), localiza la fila o columna de esa persona por nombre y apellidos (pueden aparecer abreviados o en mayúsculas). Si no la encuentras, person_found=false y days vacío.
- Devuelve el código literal de cada celda en "code". Si la celda tiene horas escritas (p. ej. "22-6", "7:00/19:00"), ponlas en start_time/end_time en formato HH:MM.
- Si en el propio documento aparece una leyenda (p. ej. "M = 06:00-14:00"), úsala para rellenar las horas y menciónalo en notes.
- Días en blanco, "L", "D", "DL", "Libre" → kind "libre". "V", "Vac" → "vacaciones". "B", "IT" → "baja". "F", "Form" → "formacion".
- Si dos turnos caen el mismo día, devuelve dos elementos con la misma fecha.
- NUNCA inventes: si una celda no se lee, devuelve start_time/end_time/code null y confidence ≤ 0.3.
- La fecha debe ser la del día en que EMPIEZA el turno.
- La foto puede estar inclinada, con reflejos o ser una captura de pantalla de una app o web.`;
}

Deno.serve(handler(async (req) => {
  const userId = await requireUser(req);
  const { uploadId } = await req.json();
  if (typeof uploadId !== 'string') throw new HttpError(400, 'uploadId requerido');

  const db = adminClient();
  const { data: up, error } = await db
    .from('schedule_uploads')
    .select('*, employer:employers(*)')
    .eq('id', uploadId)
    .eq('user_id', userId)
    .single();
  if (error || !up) throw new HttpError(404, 'Cuadrante no encontrado');
  if (!up.file_path) throw new HttpError(400, 'El cuadrante no tiene archivo');
  const employer = up.employer as EmployerRow;

  const { data: profile } = await db.from('profiles').select('first_name,last_name').eq('id', userId).single();
  await db.from('schedule_uploads').update({ status: 'procesando', error: null, updated_at: new Date().toISOString() }).eq('id', uploadId);

  try {
    const file = await db.storage.from('schedules').download(up.file_path);
    if (file.error || !file.data) throw new Error('No se pudo leer el archivo');
    const data = encodeBase64(new Uint8Array(await file.data.arrayBuffer()));
    const media = up.file_type === 'pdf'
      ? { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data } }
      : { type: 'image', source: { type: 'base64', media_type: file.data.type === 'image/png' ? 'image/png' : 'image/jpeg', data } };

    const legend = Object.entries(employer.shift_codes ?? {})
      .map(([code, c]) => `${code} = ${c.kind === 'trabajo' || c.kind === 'formacion' ? `${c.start}-${c.end}` : c.kind}`)
      .join('; ');

    const started = Date.now();
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': Deno.env.get('ANTHROPIC_API_KEY')!,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: 8000,
        system: systemPrompt({
          fullName: `${profile?.first_name ?? ''} ${profile?.last_name ?? ''}`.trim(),
          employer: employer.name,
          month: up.month,
          legend,
        }),
        tools: [TOOL],
        tool_choice: { type: 'tool', name: TOOL.name },
        messages: [{ role: 'user', content: [media, { type: 'text', text: `Lee el cuadrante de ${up.month}.` }] }],
      }),
    });
    if (!res.ok) throw new Error(`IA ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const body = await res.json();
    const toolUse = body.content?.find((c: { type: string }) => c.type === 'tool_use');
    const parsed = ResultSchema.safeParse(toolUse?.input);
    if (!parsed.success) throw new Error('La respuesta de la IA no tiene el formato esperado');

    const rows = normalizeDays(parsed.data.days as AiDay[], up.month, employer.shift_codes ?? {});
    const usage = {
      model: MODEL,
      input_tokens: body.usage?.input_tokens ?? 0,
      output_tokens: body.usage?.output_tokens ?? 0,
      ms: Date.now() - started,
      cost_usd: ((body.usage?.input_tokens ?? 0) * PRICE_IN + (body.usage?.output_tokens ?? 0) * PRICE_OUT) / 1e6,
    };
    await db.from('schedule_uploads').update({
      status: 'revision',
      ai_result: { ...parsed.data, rows },
      ai_usage: usage,
      updated_at: new Date().toISOString(),
    }).eq('id', uploadId);

    return json({ rows, personFound: parsed.data.person_found, notes: parsed.data.notes, usage });
  } catch (e) {
    await db.from('schedule_uploads').update({
      status: 'error',
      error: e instanceof Error ? e.message : String(e),
      updated_at: new Date().toISOString(),
    }).eq('id', uploadId);
    throw e;
  }
}));
