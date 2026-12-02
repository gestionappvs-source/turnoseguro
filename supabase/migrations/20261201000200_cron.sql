-- Recordatorios de turno cada 5 minutos (pg_cron + pg_net → Edge Function notify-shifts).
-- El secreto del cron vive en Vault; notify-shifts lo comprueba con check_cron_secret (solo service_role).
-- Al recrear en otro proyecto: cambia la URL y genera un secreto nuevo.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select vault.create_secret('https://<ref>.supabase.co', 'project_url');
select vault.create_secret('<secreto-aleatorio>', 'cron_secret');

create function public.check_cron_secret(candidate text) returns boolean
language sql security definer set search_path = '' stable as $$
  select exists (select 1 from vault.decrypted_secrets where name = 'cron_secret' and decrypted_secret = candidate);
$$;
revoke all on function public.check_cron_secret(text) from public, anon, authenticated;
grant execute on function public.check_cron_secret(text) to service_role;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.enforce_max_employers() from public, anon, authenticated;

select cron.schedule(
  'notify-shifts',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/notify-shifts',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')
    ),
    body := '{}'::jsonb
  );
  $$
);
