// Borrado real de la cuenta desde la app (requisito App Store / Google Play y RGPD).
// Elimina archivos del bucket y el usuario; el resto se borra en cascada.
import { adminClient, handler, json, requireUser } from '../_shared/http.ts';

Deno.serve(handler(async (req) => {
  const userId = await requireUser(req);
  const db = adminClient();
  const bucket = db.storage.from('schedules');
  for (;;) {
    const { data } = await bucket.list(userId, { limit: 100 });
    if (!data?.length) break;
    await bucket.remove(data.map((f) => `${userId}/${f.name}`));
    if (data.length < 100) break;
  }
  const { error } = await db.auth.admin.deleteUser(userId);
  if (error) throw error;
  return json({ deleted: true });
}));
