// Recordatorio push del próximo turno. Lo llama pg_cron cada 5 min (ver migración _cron).
// Protegida con la cabecera x-cron-secret, comprobada contra Vault (no requiere JWT de usuario).
import { adminClient, handler, HttpError, json } from '../_shared/http.ts';
import { sendPush } from '../_shared/push.ts';
import { formatHHMM, localDateKey } from '../_shared/engine/index.ts';

Deno.serve(handler(async (req) => {
  const db = adminClient();
  const secret = req.headers.get('x-cron-secret') ?? '';
  const { data: ok } = await db.rpc('check_cron_secret', { candidate: secret });
  if (!secret || ok !== true) throw new HttpError(401, 'No autorizado');
  const now = Date.now();
  const horizon = new Date(now + 24 * 3_600_000).toISOString();

  const { data: shifts, error } = await db
    .from('shifts')
    .select('id,start_at,end_at,location,user_id,employer:employers(name)')
    .eq('kind', 'trabajo')
    .is('notified_at', null)
    .gt('start_at', new Date(now).toISOString())
    .lte('start_at', horizon)
    .limit(2000);
  if (error) throw error;

  type Profile = { id: string; push_token: string | null; notify_shifts: boolean; notify_shift_minutes: number };
  type Row = {
    id: string; start_at: string; end_at: string; location: string | null; user_id: string;
    employer: { name: string } | null;
    profile?: Profile;
  };
  const rows = (shifts ?? []) as unknown as Row[];
  const userIds = [...new Set(rows.map((s) => s.user_id))];
  const profiles = new Map<string, Profile>();
  for (let i = 0; i < userIds.length; i += 200) {
    const { data } = await db.from('profiles')
      .select('id,push_token,notify_shifts,notify_shift_minutes')
      .in('id', userIds.slice(i, i + 200))
      .not('push_token', 'is', null);
    for (const p of (data ?? []) as Profile[]) profiles.set(p.id, p);
  }
  const due = rows.filter((s) => {
    const p = (s.profile = profiles.get(s.user_id));
    if (!p?.push_token || !p.notify_shifts) return false;
    return Date.parse(s.start_at) - now <= p.notify_shift_minutes * 60_000;
  });

  const today = localDateKey(now);
  await sendPush(due.map((s) => {
    const start = Date.parse(s.start_at);
    const when = localDateKey(start) === today ? 'Hoy' : 'Mañana';
    return {
      to: s.profile!.push_token!,
      title: `${when} · ${formatHHMM(start)}–${formatHHMM(Date.parse(s.end_at))}`,
      body: [s.employer?.name, s.location].filter(Boolean).join(' · ') || 'Tienes turno',
      data: { route: `/shift/${s.id}` },
    };
  }));
  if (due.length) {
    await db.from('shifts').update({ notified_at: new Date().toISOString() }).in('id', due.map((s) => s.id));
  }
  return json({ sent: due.length });
}));
