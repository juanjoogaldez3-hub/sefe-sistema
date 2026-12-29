-- ============================================================
-- SEFE · Facturas recibidas desde la SAT
-- ============================================================
-- 3 tablas nuevas (no toca compras, pagos ni bancos):
--   sat_conexion     usuario y contraseña CIFRADA de la Agencia Virtual, una
--                    fila por empresa. SOLO la usa el backend: tiene RLS
--                    activo, SIN políticas y sin permisos, para que el
--                    navegador no la pueda leer. Es a propósito.
--   sat_facturas     facturas recibidas que se leyeron. Las escribe el
--                    backend; desde el navegador solo se cambia grupo, nota
--                    y compra_id.
--   sat_proveedores  a qué grupo va cada proveedor (mercaderia/gasto/ajena).
-- Seguro de correr de más.
-- ============================================================

create table if not exists public.sat_conexion (
  empresa          text primary key check (empresa in ('SEFE','LAML')),
  usuario          text,
  clave_cifrada    text,
  huella_rechazada text,
  estado           text,
  mensaje          text,
  diagnostico      jsonb,
  conectado_por    text,
  ultimo_intento   timestamptz,
  ultimo_ok        timestamptz,
  actualizado      timestamptz default now()
);
alter table public.sat_conexion enable row level security;
revoke all on public.sat_conexion from anon, authenticated;
grant select, insert, update, delete on public.sat_conexion to service_role;

create table if not exists public.sat_facturas (
  id            bigint generated always as identity primary key,
  empresa       text not null check (empresa in ('SEFE','LAML')),
  uuid          text not null,
  serie         text,
  numero        text,
  tipo_dte      text,
  fecha         date,
  nit_emisor    text,
  nombre_emisor text,
  nit_receptor  text,
  moneda        text default 'GTQ',
  total         numeric(14,2),
  anulada       boolean not null default false,
  crudo         jsonb,
  grupo         text check (grupo in ('mercaderia','gasto','ajena')),
  nota          text,
  compra_id     bigint references public.compras(id) on delete set null,
  leida         timestamptz default now(),
  creada        timestamptz default now(),
  unique (empresa, uuid)
);
create index if not exists sat_facturas_fecha_idx on public.sat_facturas (empresa, fecha desc);
alter table public.sat_facturas enable row level security;
revoke all on public.sat_facturas from anon, authenticated;
grant select on public.sat_facturas to authenticated;
grant update (grupo, nota, compra_id) on public.sat_facturas to authenticated;
grant select, insert, update, delete on public.sat_facturas to service_role;
drop policy if exists sefe_leer on public.sat_facturas;
create policy sefe_leer on public.sat_facturas for select to authenticated
  using ((select public.sefe_activo()));
drop policy if exists sefe_editar on public.sat_facturas;
create policy sefe_editar on public.sat_facturas for update to authenticated
  using ((select public.sefe_puede_escribir()))
  with check ((select public.sefe_puede_escribir()));

create table if not exists public.sat_proveedores (
  empresa     text not null check (empresa in ('SEFE','LAML')),
  nit         text not null,
  nombre      text,
  grupo       text not null check (grupo in ('mercaderia','gasto','ajena')),
  actualizado timestamptz default now(),
  primary key (empresa, nit)
);
alter table public.sat_proveedores enable row level security;
revoke all on public.sat_proveedores from anon, authenticated;
grant select, insert, update, delete on public.sat_proveedores to authenticated, service_role;
drop policy if exists sefe_leer on public.sat_proveedores;
create policy sefe_leer on public.sat_proveedores for select to authenticated
  using ((select public.sefe_activo()));
drop policy if exists sefe_crear on public.sat_proveedores;
create policy sefe_crear on public.sat_proveedores for insert to authenticated
  with check ((select public.sefe_puede_escribir()));
drop policy if exists sefe_editar on public.sat_proveedores;
create policy sefe_editar on public.sat_proveedores for update to authenticated
  using ((select public.sefe_puede_escribir()))
  with check ((select public.sefe_puede_escribir()));
drop policy if exists sefe_borrar on public.sat_proveedores;
create policy sefe_borrar on public.sat_proveedores for delete to authenticated
  using ((select public.sefe_es_admin()));
