-- ============================================================
-- SEFE · Facturas SAT: lectura automática 3 veces al día
-- ============================================================
-- Lunes a viernes 7:00, 12:00 y 16:00 de Guatemala (horario laboral). La base crea un pase de un solo uso
-- (vence a los 15 minutos) y se lo manda al backend, que entra a la SAT.
-- Si ninguna empresa está conectada, no llama a nadie.
--   sat_turnos  un pase por lectura. SOLO la usa el backend: RLS activo, SIN
--               políticas y sin permisos, a propósito.
-- No toca compras, pagos ni bancos. Seguro de correr de más.
-- OJO instalación de otro cliente: cambiar la dirección del backend.
-- ============================================================

create table if not exists public.sat_turnos (
  id     uuid primary key default gen_random_uuid(),
  creado timestamptz not null default now(),
  usado  timestamptz
);
alter table public.sat_turnos enable row level security;
revoke all on public.sat_turnos from anon, authenticated;
grant select, insert, update, delete on public.sat_turnos to service_role;

create or replace function public.sefe_sat_turno()
returns void language plpgsql security definer set search_path = '' as $$
declare v_pase uuid;
begin
  if not exists (select 1 from public.sat_conexion
                 where clave_cifrada is not null
                   and coalesce(estado,'') not in ('rechazada','bloqueado','codigo','captcha')) then
    return;
  end if;
  delete from public.sat_turnos where creado < now() - interval '30 days';
  insert into public.sat_turnos default values returning id into v_pase;
  perform net.http_post(
    url := 'https://sefe-backend.onrender.com/api/sat/automatica',
    body := jsonb_build_object('pase', v_pase),
    headers := '{"Content-Type":"application/json"}'::jsonb,
    timeout_milliseconds := 120000);   -- el servidor puede estar dormido
end $$;
revoke all on function public.sefe_sat_turno() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron')
     and exists (select 1 from pg_extension where extname = 'pg_net') then
    if exists (select 1 from cron.job where jobname = 'sefe_sat_lectura') then
      perform cron.unschedule('sefe_sat_lectura');
    end if;
    -- UTC: 13:00 = 7:00, 18:00 = 12:00 y 22:00 = 16:00 de Guatemala, lunes a viernes
    perform cron.schedule('sefe_sat_lectura', '0 13,18,22 * * 1-5', 'select public.sefe_sat_turno();');
  else
    raise notice 'Faltan pg_cron o pg_net: activá las extensiones y volvé a correr esta migración.';
  end if;
end $$;

-- VERIFICACIÓN:
--   select jobname, schedule, active from cron.job where jobname = 'sefe_sat_lectura';
