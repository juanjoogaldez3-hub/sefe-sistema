-- ============================================================
-- SEFE · INSTALADOR DE BASE PARA UN CLIENTE NUEVO
-- ============================================================
-- ⚠️ ARCHIVO GENERADO — NO EDITAR A MANO.
--    Se arma con: node scripts/build-instalador.js
--    (junta todas las migraciones de supabase/migrations/).
--
-- QUÉ ES: todo lo que necesita la base de un cliente nuevo, en
-- una sola pegada. Tablas, seguridad (RLS capa 1 y 2), índices y
-- secuencias. Reemplaza correr las 60 migraciones una por una.
--
-- CÓMO SE USA (una sola vez, en la base NUEVA y VACÍA del cliente):
--   1. Crear el proyecto en Supabase (queda vacío).
--   2. Abrir SQL Editor → New query.
--   3. Pegar TODO este archivo y Run.
--   4. Al final deben verse las tablas creadas, sin errores.
--
-- Es idempotente: si se corre de más, no rompe nada.
-- Incluye 60 migraciones, en este orden:
--   01. 20260101000000_baseline_esquema.sql
--   02. 20260805000000_base_historico.sql
--   03. 20260812024415_realtime.sql
--   04. 20260812030419_rls.sql
--   05. 20260819120000_sede_documento.sql
--   06. 20260820130000_creditos_cliente.sql
--   07. 20260820160000_costo_historico_documento.sql
--   08. 20260825120000_indices_reportes.sql
--   09. 20260825140000_correlativos_secuencias.sql
--   10. 20260829120000_conciliado_banco.sql
--   11. 20260829140000_conciliaciones.sql
--   12. 20260829160000_empleados.sql
--   13. 20260829170000_rls_tablas_nuevas.sql
--   14. 20260829180000_planillas.sql
--   15. 20260830100000_ctrl_ambientales.sql
--   16. 20260830140000_ctrl_baterias.sql
--   17. 20260830160000_ctrl_bat_entregas.sql
--   18. 20260830180000_ctrl_gasolina.sql
--   19. 20260830200000_recibos_especiales.sql
--   20. 20260831120000_rls_capa2.sql
--   21. 20260831140000_purga_auditoria.sql
--   22. 20260902120000_conciliado_ref.sql
--   23. 20260908120000_movimiento_beneficiario.sql
--   24. 20260909120000_cliente_ubicacion.sql
--   25. 20260925120000_paradas_ruta.sql
--   26. 20260925140000_amb_recurrencia_historial.sql
--   27. 20260928120000_usuarios_dashboard_layout.sql
--   28. 20260928140000_ajustes.sql
--   29. 20260929190000_multiempresa_base.sql
--   30. 20260929210000_baterias_compartidas.sql
--   31. 20260929220000_laml_nombre.sql
--   32. 20260929230000_empleados_planilla_empresa.sql
--   33. 20261008000000_gasolina_empresa.sql
--   34. 20261008010000_creditos_cliente_empresa.sql
--   35. 20261102120000_vendedores_por_empresa.sql
--   36. 20261103120000_usuarios_puede_repartir.sql
--   37. 20261105120000_ajustar_stock_atomico.sql
--   38. 20261109120000_heredar_empresa_trigger.sql
--   39. 20261124120000_candado_mezcla_empresa.sql
--   40. 20261124180000_entregas_evidencia.sql
--   41. 20261125150000_paradas_ruta_motivo.sql
--   42. 20261125180000_paradas_evidencia.sql
--   43. 20261125200000_cuadres_ruta.sql
--   44. 20261126120000_tienda_en_linea.sql
--   45. 20261126180000_tienda_tema.sql
--   46. 20261126200000_tienda_producto.sql
--   47. 20261127160000_paradas_borrar_logistica.sql
--   48. 20261127200000_programar_fecha_entregas.sql
--   49. 20261201120000_compras_borrar_oc_pendiente.sql
--   50. 20261203120000_realtime_tablas_nuevas.sql
--   51. 20261210150000_vehiculos_ruta.sql
--   52. 20261211120000_evitar_guardados_duplicados.sql
--   53. 20261211150000_cuadre_notas.sql
--   54. 20261211170000_cobros_ruta_quitar_no_procesado.sql
--   55. 20261229120000_facturas_sat.sql
--   56. 20261229180000_sat_lectura_automatica.sql
--   57. 20261229190000_sat_solo_roles_autorizados.sql
--   58. 20261229200000_sat_categorias_gasto.sql
--   59. 20261229210000_sat_detalle_factura.sql
--   60. 20261229220000_sat_pago_de_gastos.sql
-- ============================================================


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260101000000_baseline_esquema.sql                     ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- BASELINE — el esquema completo de SEFE, creado desde cero.
-- ============================================================
-- Esta es la PRIMERA migración: crea todas las tablas, llaves,
-- relaciones e índices de una base vacía. Va antes que
-- base_historico y que todas las demás.
--
-- ── PARA QUÉ SIRVE ──────────────────────────────────────────
-- Para dar de alta un CLIENTE NUEVO: se crea un proyecto Supabase
-- vacío y, al correr las migraciones, esto arma toda la estructura.
-- Después, base_historico y las demás migraciones agregan lo que
-- vino evolucionando — pero como todas usan "if not exists", en una
-- base recién creada por este baseline simplemente no repiten nada.
--
-- ── EN PRODUCCIÓN Y PRUEBAS (bases que YA existen) ──────────
-- Es un NO-OP total. Todo está con "create table if not exists" /
-- "create index if not exists", así que no toca ni una tabla ni un
-- dato: sólo queda registrada como aplicada. La estructura de esas
-- bases ya está desde hace meses.
--
-- ── NOTAS ───────────────────────────────────────────────────
-- · Los id son IDENTITY (los genera Postgres), tal como en la base
--   real: 'always' donde el cliente nunca los manda, 'by default'
--   donde a veces sí.
-- · Las tablas de respaldo (_bkp_*) NO van: son de una limpieza
--   puntual, no parte del sistema.
-- · Las políticas RLS y el tiempo real los agregan sus propias
--   migraciones (rls / realtime), que corren después de ésta.
-- ============================================================


-- ── Catálogos base (sin dependencias) ───────────────────────
create table if not exists public.vendedores (
  id      bigint generated always as identity primary key,
  nombre  text not null,
  activo  boolean default true,
  creado  timestamptz default now()
);

create table if not exists public.pilotos (
  id      bigint generated always as identity primary key,
  nombre  text not null,
  activo  boolean default true,
  creado  timestamptz default now()
);

create table if not exists public.proveedores (
  id           bigint generated always as identity primary key,
  nombre       text not null,
  razon_social text,
  nit          text,
  telefono     text,
  correo       text,
  dias_credito integer default 0,
  activo       boolean default true,
  creado       timestamptz default now()
);

create table if not exists public.cuentas_banco (
  id            bigint generated by default as identity primary key,
  nombre        text not null,
  banco         text,
  numero        text,
  tipo          text default 'monetaria'::text,
  moneda        text default 'GTQ'::text,
  saldo_inicial numeric default 0,
  activo        boolean default true,
  creada        timestamptz default now()
);

create table if not exists public.categorias (
  nombre       text not null primary key,
  umbral_stock numeric not null default 10
);

create table if not exists public.productos (
  id                bigint generated always as identity primary key,
  codigo            text not null,
  nombre            text not null,
  precio            numeric(12,2) default 0,
  costo             numeric(12,2) default 0,
  unidad            text default 'UNI'::text,
  stock             numeric(12,2) default 0,
  proveedor_ids     jsonb default '[]'::jsonb,
  sku_proveedor     text,
  nombre_proveedor  text,
  activo            boolean default true,
  creado            timestamptz default now(),
  tipo_empaque      text default 'unidad'::text,
  unidades_por_caja integer,
  stock_cajas       numeric(12,2) default 0,
  marca             text,
  precio_caja       numeric default 0,
  precio_unidad     numeric default 0,
  conversiones      jsonb default '[]'::jsonb,
  categoria         text
);

create table if not exists public.talonarios (
  id             bigint generated always as identity primary key,
  numero_inicial integer not null,
  numero_final   integer not null,
  cantidad       integer not null default 50,
  asignado_a     text,
  asignado_id    bigint,
  descripcion    text,
  estado         text default 'activo'::text,
  fecha_entrega  date default CURRENT_DATE,
  creado         timestamptz default now()
);


-- ── Clientes (se referencia a sí mismo por las sedes) ───────
create table if not exists public.clientes (
  id                  bigint generated always as identity primary key,
  nit                 text not null default 'CF'::text,
  nombre              text not null,
  razon_social        text,
  direccion           text,
  email               text,
  tiempo_credito      integer default 0,
  vendedor_id         bigint references public.vendedores(id) on delete set null,
  sedes_de            bigint references public.clientes(id) on delete set null,
  contacto_pagos      jsonb default '{}'::jsonb,
  contacto_compras    jsonb default '{}'::jsonb,
  precios             jsonb default '{}'::jsonb,
  activo              boolean default true,
  creado              timestamptz default now(),
  direccion_entrega   text,
  fecha_alta          date,
  nits_secundarios    jsonb default '[]'::jsonb,
  cobro_info          jsonb default '{}'::jsonb,
  seguimientos        jsonb default '[]'::jsonb,
  sub_vendedor_nombre text,
  ruta                text
);


-- ── Documentos y su cobranza ────────────────────────────────
create table if not exists public.documentos (
  id                  bigint generated always as identity primary key,
  numero              bigint,
  tipo_doc            text not null,
  cliente_id          bigint references public.clientes(id),
  cliente_nombre      text,
  cliente_comercial   text,
  cliente_nit         text,
  vendedor_id         bigint references public.vendedores(id) on delete set null,
  vendedor_nombre     text,
  items               jsonb not null default '[]'::jsonb,
  totales             jsonb not null default '{}'::jsonb,
  estado              text default 'abierto'::text,
  estado_pago         text default 'pendiente'::text,
  inventario_rebajado boolean default false,
  autorizacion        text,
  serie               text,
  numero_dte          text,
  orden_compra        text,
  dias_credito        integer default 0,
  vencimiento         timestamptz,
  exenta              boolean default false,
  escenario_exenta    text,
  piloto_id           bigint references public.pilotos(id) on delete set null,
  orden_ruta          integer,
  estado_entrega      text default 'sin'::text,
  entrega_info        jsonb,
  anulado             boolean default false,
  motivo_anulacion    text,
  creada              timestamptz default now(),
  pdf_base64          text,
  xml_base64          text,
  fecha_certificacion text,
  sub_vendedor_nombre text,
  factura_origen_id   bigint,
  nit_facturado       text,
  nombre_facturado    text,
  nota_interna        text,
  observaciones       text,
  anulado_fecha       text,
  anulado_por         text,
  sede                text,
  costo_historico     numeric
);

create table if not exists public.abonos (
  id                bigint generated always as identity primary key,
  documento_id      bigint references public.documentos(id) on delete cascade,
  fecha             date default CURRENT_DATE,
  monto             numeric(12,2) not null,
  metodo            text,
  referencia        text,
  no_recibo         text,
  comprobante       text,
  registrado_por    text,
  registrado_el     timestamptz default now(),
  anulado           boolean default false,
  motivo_anulacion  text,
  origen_cobro_ruta bigint,
  creado            timestamptz default now(),
  cuenta_banco_id   bigint references public.cuentas_banco(id)
);

create table if not exists public.cobros_ruta (
  id                bigint generated always as identity primary key,
  documento_id      bigint references public.documentos(id) on delete cascade,
  doc_num           text,
  cliente           text,
  monto             numeric(12,2) not null,
  modo              text,
  no_boleta         text,
  no_recibo         text,
  cheque            text,
  banco             text,
  piloto            text,
  fecha             timestamptz default now(),
  estado            text default 'cobrado'::text,
  depositado_fecha  timestamptz,
  recibido_por      text,
  recibido_fecha    timestamptz,
  procesado_por     text,
  procesado_fecha   timestamptz
);


-- ── Compras y pagos a proveedores ───────────────────────────
create table if not exists public.compras (
  id               bigint generated always as identity primary key,
  proveedor_id     bigint references public.proveedores(id),
  proveedor_nombre text,
  items            jsonb not null default '[]'::jsonb,
  total            numeric(12,2) default 0,
  fecha            timestamptz default now(),
  estado_recepcion text default 'pendiente'::text,
  facturada        boolean default false,
  doc_prov         text,
  tipo_pago        text default 'contado'::text,
  dias_credito     integer default 0,
  vencimiento      timestamptz,
  especial         boolean default false,
  oficializada     boolean default true,
  anulado          boolean default false,
  motivo_anulacion text,
  creada           timestamptz default now(),
  mes              text
);

create table if not exists public.pagos_proveedor (
  id               bigint generated always as identity primary key,
  compra_id        bigint references public.compras(id) on delete cascade,
  fecha            date default CURRENT_DATE,
  monto            numeric(12,2) not null,
  metodo           text,
  referencia       text,
  no_recibo        text,
  comprobante      text,
  registrado_por   text,
  registrado_el    timestamptz default now(),
  anulado          boolean default false,
  motivo_anulacion text,
  es_cierre        boolean default false,
  creado           timestamptz default now(),
  cuenta_banco_id  bigint references public.cuentas_banco(id)
);


-- ── Cotizaciones y créditos del cliente ─────────────────────
create table if not exists public.cotizaciones (
  id                   bigint generated always as identity primary key,
  numero               integer,
  cliente_id           bigint,
  cliente_nombre       text,
  cliente_comercial    text,
  cliente_nit          text,
  vendedor_id          bigint,
  vendedor_nombre      text,
  items                jsonb default '[]'::jsonb,
  totales              jsonb default '{}'::jsonb,
  observaciones        text,
  validez_dias         integer default 15,
  fecha_vence          date,
  estado               text default 'borrador'::text,
  creado_por           text,
  creada               timestamptz default now(),
  convertido_pedido_id bigint,
  vendedor_tel         text,
  vendedor_email       text,
  cliente_contacto     text,
  cliente_tel          text,
  cliente_email        text
);

create table if not exists public.creditos_cliente (
  id               bigint generated by default as identity primary key,
  cliente_id       bigint,
  tipo             text not null default 'ingreso'::text,
  monto            numeric not null default 0,
  fecha            date,
  documento_id     bigint,
  no_recibo        text,
  metodo           text,
  referencia       text,
  cuenta_banco_id  bigint,
  concepto         text,
  registrado_por   text,
  registrado_el    timestamptz default now(),
  anulado          boolean default false,
  motivo_anulacion text
);


-- ── Bancos ──────────────────────────────────────────────────
create table if not exists public.movimientos_banco (
  id                bigint generated by default as identity primary key,
  cuenta_id         bigint references public.cuentas_banco(id),
  fecha             date not null default CURRENT_DATE,
  tipo              text not null,
  monto             numeric not null,
  concepto          text,
  categoria         text,
  origen            text,
  origen_id         bigint,
  cuenta_destino_id bigint references public.cuentas_banco(id),
  referencia        text,
  registrado_por    text,
  registrado_el     timestamptz default now(),
  anulado           boolean default false,
  poliza            integer
);


-- ── Configuración, tareas, talonarios ───────────────────────
create table if not exists public.dashboard_config (
  rol    text not null primary key,
  config jsonb not null default '{}'::jsonb
);

create table if not exists public.recordatorios (
  id               bigint generated by default as identity primary key,
  titulo           text not null,
  nota             text,
  tipo             text not null default 'tarea'::text,
  ref_id           bigint,
  ref_label        text,
  fecha_vencimiento date,
  asignado_a       text,
  creado_por       text,
  prioridad        text default 'normal'::text,
  hecho            boolean default false,
  hecho_por        text,
  hecho_fecha      timestamptz,
  creado           timestamptz default now()
);

create table if not exists public.recibos_anulados (
  id           bigint generated always as identity primary key,
  numero       integer not null,
  talonario_id bigint references public.talonarios(id) on delete set null,
  motivo       text,
  anulado_por  text,
  fecha        timestamptz default now()
);


-- ── Roles y usuarios ────────────────────────────────────────
create table if not exists public.roles (
  rol               text not null primary key,
  label             text not null,
  views             jsonb not null default '[]'::jsonb,
  anular            boolean default false,
  facturar          boolean default false,
  crear_cliente     boolean default false,
  editar_inventario boolean default false,
  registrar_abono   boolean default false,
  readonly          boolean default false,
  compra_especial   boolean default false,
  asignar_piloto    boolean default false,
  convertir_cajas   boolean default false
);

create table if not exists public.usuarios (
  id             bigint generated always as identity primary key,
  auth_id        uuid references auth.users(id) on delete set null,
  nombre         text not null,
  correo         text unique,
  rol            text not null default 'ventas'::text,
  activo         boolean default true,
  vendedor_id    bigint references public.vendedores(id) on delete set null,
  piloto_id      bigint references public.pilotos(id) on delete set null,
  creado         timestamptz default now(),
  recibe_resumen boolean default false
);


-- ── Auditoría (bitácora encadenada) ─────────────────────────
create table if not exists public.auditoria (
  seq       bigint generated always as identity primary key,
  fecha     timestamptz default now(),
  usuario   text,
  rol       text,
  accion    text,
  detalle   text,
  prev_hash text,
  hash      text
);


-- ── Índices (los de rendimiento y el único de recibos) ──────
create index if not exists idx_abonos_documento        on public.abonos            (documento_id);
create index if not exists idx_clientes_nit            on public.clientes          (nit);
create index if not exists idx_clientes_vendedor       on public.clientes          (vendedor_id);
create index if not exists idx_cobros_ruta_estado      on public.cobros_ruta       (estado);
create index if not exists idx_compras_proveedor       on public.compras           (proveedor_id);
create index if not exists creditos_cliente_cliente_idx on public.creditos_cliente (cliente_id);
create index if not exists idx_documentos_cliente      on public.documentos        (cliente_id);
create index if not exists idx_documentos_estado       on public.documentos        (estado);
create index if not exists idx_documentos_piloto       on public.documentos        (piloto_id);
create index if not exists idx_documentos_tipo         on public.documentos        (tipo_doc);
create index if not exists idx_mov_cuenta              on public.movimientos_banco (cuenta_id);
create index if not exists idx_mov_fecha               on public.movimientos_banco (fecha);
create index if not exists idx_pagos_compra            on public.pagos_proveedor   (compra_id);
create unique index if not exists idx_recibos_anulados_numero on public.recibos_anulados (numero);
create index if not exists idx_talonarios_rango        on public.talonarios        (numero_inicial, numero_final);


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260805000000_base_historico.sql                       ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- BASE HISTÓRICA — todo lo que ya estaba aplicado antes de que
-- el proyecto empezara a usar migraciones versionadas.
-- ============================================================
-- Es la unión de las migraciones sueltas que se corrían a mano:
--   migracion-ola1.sql · migracion-ola2.sql · migracion-ola3.sql
--   migracion-cobros.sql · migracion-precio-caja.sql
--   migracion-completa.sql · sync-pruebas.sql
--
-- En las bases que YA existen (Producción y Pruebas) esta migración
-- no se ejecuta: baseline.sql la marca como aplicada, porque estos
-- cambios ya están ahí desde hace meses.
--
-- Existe para las bases NUEVAS — cada cliente que se sume arranca
-- corriendo esto primero y queda con el mismo esquema que SEFE.
--
-- Todo usa "if not exists", así que es seguro correrlo de más.
-- ============================================================


-- ── DOCUMENTOS ──────────────────────────────────────────────
-- Nota de crédito ligada a su factura de origen, y el NIT
-- secundario al que se facturó (puede no ser el del cliente).
alter table documentos add column if not exists factura_origen_id   bigint;
alter table documentos add column if not exists nit_facturado       text;
alter table documentos add column if not exists nombre_facturado    text;
-- Sub-vendedor (viene de Whaticket)
alter table documentos add column if not exists sub_vendedor_nombre text;


-- ── CLIENTES ────────────────────────────────────────────────
-- Pestañas "Cobros" y "Seguimiento" de la ficha del cliente
alter table clientes add column if not exists cobro_info          jsonb default '{}'::jsonb;
alter table clientes add column if not exists seguimientos        jsonb default '[]'::jsonb;
alter table clientes add column if not exists sub_vendedor_nombre text;


-- ── PRODUCTOS ───────────────────────────────────────────────
-- 'precio' es el precio de la CAJA; 'precio_unidad' el de la
-- unidad suelta (se calcula solo, pero se puede editar).
alter table productos add column if not exists precio_unidad numeric default 0;
-- Equivalencias entre presentaciones
alter table productos add column if not exists conversiones  jsonb default '[]'::jsonb;


-- ── COMPRAS ─────────────────────────────────────────────────
-- Sin esto, al recargar, una compra especial del mes en curso
-- aparecía como "vencida" y no dejaba editarla.
alter table compras add column if not exists mes text;


-- ── MOVIMIENTOS DE BANCO ────────────────────────────────────
-- Correlativo de póliza en las salidas de banco
alter table movimientos_banco add column if not exists poliza integer;


-- ── USUARIOS ────────────────────────────────────────────────
-- El rol 'cobros' quedó viejo: es idéntico a 'contabilidad'.
-- En el código 'cobros' es un alias, así que nadie se bloquea;
-- esto sólo limpia los datos.
update usuarios set rol = 'contabilidad' where rol = 'cobros';


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260812024415_realtime.sql                             ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · MIGRACIÓN: SINCRONIZACIÓN EN VIVO (Realtime)
-- ============================================================
-- Correr en el SQL Editor de Supabase.
--   Primero en Pruebas:  imvoyzxdvtoktckazzsv
--   Y sólo cuando esté probado, en Producción: krbyulpmfazntjwnpxnw
--
-- Qué hace: le dice a Postgres que publique los cambios de estas
-- tablas para que el navegador los reciba por websocket. Sin esto,
-- realtime.js se conecta bien pero NO le llega ningún evento.
--
-- Es seguro correrlo varias veces (revisa antes de agregar).
-- No modifica datos: sólo activa la publicación.
-- ============================================================


-- ------------------------------------------------------------
-- 1) Agregar las tablas a la publicación de Realtime
-- ------------------------------------------------------------
-- Se hace en un bloque para poder repetirlo sin error si la tabla
-- ya estaba publicada, y para que no truene si alguna no existe
-- todavía en esta base (ej: categorias / cotizaciones en Pruebas).
do $$
declare
  t text;
  tablas text[] := array[
    'documentos', 'abonos',
    'clientes', 'productos', 'proveedores', 'categorias',
    'compras', 'pagos_proveedor',
    'cobros_ruta',
    'cuentas_banco', 'movimientos_banco',
    'talonarios', 'recibos_anulados',
    'recordatorios', 'cotizaciones',
    'usuarios',
    'auditoria'
  ];
begin
  foreach t in array tablas loop
    -- ¿existe la tabla en este proyecto?
    if not exists (
      select 1 from pg_class c
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relname = t and c.relkind = 'r'
    ) then
      raise notice 'omitida (no existe en esta base): %', t;
      continue;
    end if;

    -- ¿ya estaba publicada?
    if exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      raise notice 'ya estaba publicada: %', t;
      continue;
    end if;

    execute format('alter publication supabase_realtime add table public.%I', t);
    raise notice 'publicada: %', t;
  end loop;
end $$;


-- ------------------------------------------------------------
-- 2) Verificar el resultado
-- ------------------------------------------------------------
-- Debe listar todas las tablas de arriba que existan en esta base.
select tablename as "tabla publicada en realtime"
from pg_publication_tables
where pubname = 'supabase_realtime' and schemaname = 'public'
order by tablename;


-- ============================================================
-- NOTAS
-- ============================================================
--
-- · SOBRE LOS DELETE
--   Por defecto Postgres sólo manda la llave primaria cuando se
--   borra una fila (REPLICA IDENTITY DEFAULT). realtime.js ya está
--   escrito contando con eso: cuando se borra un abono y el evento
--   no trae el documento_id, busca al documento padre que tenga ese
--   abono en su lista. Por eso NO hace falta REPLICA IDENTITY FULL,
--   que sería más pesado para la base.
--
-- · SOBRE RLS (lo siguiente que toca)
--   Realtime respeta las políticas RLS. Como todavía no hay RLS,
--   hoy cada usuario conectado recibe los cambios de todas estas
--   tablas. Eso NO empeora la exposición actual (con la anon key
--   ya se puede leer todo), pero es exactamente lo que RLS viene
--   a cerrar en el siguiente paso.
--
-- · PARA DESACTIVAR UNA TABLA
--   Si alguna resulta muy ruidosa (la candidata es 'auditoria',
--   porque cada acción del sistema escribe ahí):
--       alter publication supabase_realtime drop table public.auditoria;
--   y quitarla también del objeto TABLAS en realtime.js.
--
-- ============================================================
-- FIN
-- ============================================================


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260812030419_rls.sql                                  ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · MIGRACIÓN: SEGURIDAD A NIVEL DE BASE (RLS)
-- ============================================================
-- ⚠️ CORRER PRIMERO EN PRUEBAS (imvoyzxdvtoktckazzsv).
--    Sólo pasar a Producción (krbyulpmfazntjwnpxnw) cuando hayas
--    verificado que TODOS los roles pueden entrar y trabajar.
--    Si algo sale mal: correr migracion-rls-revertir.sql.
--
-- ⚠️ ANTES DE CORRER ESTO hay que subir el arreglo del login
--    (el commit que acompaña este archivo). Sin él, nadie puede
--    entrar: la app busca tu usuario en una lista que se carga
--    ANTES de autenticarte, y con RLS esa lista viene vacía.
--
-- ------------------------------------------------------------
-- QUÉ PROBLEMA RESUELVE
-- ------------------------------------------------------------
-- Hoy los permisos de SEFE viven sólo en el navegador: el objeto
-- ROLES esconde botones y secciones. Eso ordena la pantalla, pero
-- no protege nada. La anon key está en el repo (como debe ser en
-- Supabase), así que hoy CUALQUIERA que la tenga puede leer y
-- escribir todas las tablas desde la consola del navegador, sin
-- siquiera iniciar sesión.
--
-- Después de esta migración:
--   · Sin sesión válida no se lee ni se escribe NADA.
--   · Un usuario inactivo queda fuera aunque su clave sirva.
--   · Un rol de sólo lectura (Auditoría) no puede escribir nada.
--   · Nadie puede subirse el rol a admin desde la consola.
--   · El registro de auditoría no se puede alterar ni borrar.
--
-- ------------------------------------------------------------
-- QUÉ *NO* RESUELVE TODAVÍA (a propósito)
-- ------------------------------------------------------------
-- Esta es la CAPA 1: separa "cualquiera en internet" de "tu gente".
-- Dentro de tu gente, cualquier usuario activo puede leer todas
-- las tablas y escribir en las operativas.
--
-- El ajuste fino por rol (que Ventas no lea los costos de compra,
-- por ejemplo) es la CAPA 2, y se hace después. Va aparte por una
-- razón concreta: si una política queda más estricta que la
-- pantalla, se rompen flujos que hoy funcionan y es muy difícil
-- darse cuenta (las filas simplemente no aparecen, sin error).
--
-- Ejemplo real de por qué hay que ir despacio: el rol Facturador
-- tiene editarInventario=false, pero al facturar el sistema
-- descuenta el stock. Si RLS exigiera editarInventario para tocar
-- 'productos', facturar dejaría de rebajar inventario en silencio.
--
-- Es seguro correr este archivo varias veces.
-- ============================================================


-- ============================================================
-- PARTE 1 · FUNCIONES DE APOYO
-- ============================================================
-- Van con SECURITY DEFINER a propósito: necesitan leer 'usuarios'
-- y 'roles' saltándose RLS. Si no, se armaría una recursión
-- infinita (para saber si podés leer usuarios hay que leer
-- usuarios). El search_path fijo es obligatorio en estas
-- funciones para que nadie pueda secuestrarlas.

-- ── ¿Qué rol tiene el que está conectado? ───────────────────
-- Devuelve NULL si no hay sesión, si el correo no está en la
-- tabla usuarios, o si el usuario está marcado como inactivo.
-- NULL = sin acceso a nada.
--
-- Busca igual que el backend (server.js): primero por auth_id, y
-- si no, por correo. El ::text es para que funcione sin importar
-- si auth_id quedó como uuid o como text.
create or replace function public.sefe_rol()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select u.rol
  from usuarios u
  where (
          u.auth_id::text = auth.uid()::text
          or lower(u.correo) = lower(coalesce(auth.jwt() ->> 'email', ''))
        )
    and coalesce(u.activo, true) = true
  order by (u.auth_id::text = auth.uid()::text) desc nulls last
  limit 1
$$;

-- ── ¿Hay alguien válido conectado? ──────────────────────────
create or replace function public.sefe_activo()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.sefe_rol() is not null
$$;

-- ── ¿Es administrador? ──────────────────────────────────────
create or replace function public.sefe_es_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.sefe_rol() = 'admin'
$$;

-- ── ¿Su rol es de sólo lectura? ─────────────────────────────
-- Lee el flag de la tabla 'roles', que es la que edita el admin
-- desde la pantalla de Usuarios. Así, cambiar un permiso en la
-- pantalla cambia también lo que permite la base: una sola fuente
-- de verdad, sin tener que volver a tocar SQL.
create or replace function public.sefe_solo_lectura()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select coalesce(r.readonly, false) from roles r where r.rol = public.sefe_rol()),
    false
  )
$$;

-- ── ¿Puede escribir? ────────────────────────────────────────
-- Es el permiso base de escritura: sesión válida, usuario activo
-- y rol que no sea de sólo lectura.
create or replace function public.sefe_puede_escribir()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.sefe_rol() is not null and not public.sefe_solo_lectura()
$$;

-- Que sólo las pueda ejecutar quien tenga sesión.
revoke all on function public.sefe_rol()            from public, anon;
revoke all on function public.sefe_activo()         from public, anon;
revoke all on function public.sefe_es_admin()       from public, anon;
revoke all on function public.sefe_solo_lectura()   from public, anon;
revoke all on function public.sefe_puede_escribir() from public, anon;
grant execute on function public.sefe_rol()            to authenticated;
grant execute on function public.sefe_activo()         to authenticated;
grant execute on function public.sefe_es_admin()       to authenticated;
grant execute on function public.sefe_solo_lectura()   to authenticated;
grant execute on function public.sefe_puede_escribir() to authenticated;


-- ============================================================
-- PARTE 2 · POLÍTICAS
-- ============================================================
-- Nota de rendimiento: adentro de las políticas las funciones van
-- envueltas en (select ...). No es un capricho — así Postgres las
-- evalúa UNA vez por consulta en lugar de una vez por fila. Sin
-- eso, listar 5.000 documentos ejecutaría la función 5.000 veces.
--
-- Todas las políticas son 'to authenticated'. El rol 'anon' (el de
-- la anon key sin login) no tiene ninguna política, y en RLS lo que
-- no está permitido está prohibido. O sea: sin sesión, nada.

do $$
declare
  t text;

  -- GRUPO A · Tablas operativas del día a día.
  --   leer     → cualquier usuario activo
  --   escribir → cualquier usuario activo que no sea sólo lectura
  --   borrar   → sólo admin (en SEFE casi nada se borra: se anula,
  --              que es un UPDATE y deja rastro)
  operativas text[] := array[
    'clientes', 'productos', 'proveedores', 'categorias',
    'documentos', 'abonos',
    'compras', 'pagos_proveedor',
    'cobros_ruta',
    'cuentas_banco', 'movimientos_banco',
    'talonarios', 'recibos_anulados',
    'vendedores', 'pilotos'
  ];

  -- GRUPO B · Cosas que la gente crea y borra sola (tareas, cotizaciones).
  propias text[] := array['recordatorios', 'cotizaciones'];

  -- GRUPO C · Configuración sensible. Todos la leen (la app la
  -- necesita para armar la pantalla), pero SÓLO admin la escribe.
  -- Acá está la protección más importante de todo el archivo: sin
  -- esto, cualquiera puede abrir la consola y ponerse rol 'admin'.
  configuracion text[] := array['usuarios', 'roles', 'dashboard_config'];

  existe boolean;
begin
  ------------------------------------------------------------
  -- GRUPO A
  ------------------------------------------------------------
  foreach t in array operativas loop
    select exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
                   where n.nspname='public' and c.relname=t and c.relkind='r') into existe;
    if not existe then raise notice 'omitida (no existe): %', t; continue; end if;

    execute format('alter table public.%I enable row level security', t);

    execute format('drop policy if exists sefe_leer on public.%I', t);
    execute format($f$create policy sefe_leer on public.%I
                      for select to authenticated
                      using ((select public.sefe_activo()))$f$, t);

    execute format('drop policy if exists sefe_crear on public.%I', t);
    execute format($f$create policy sefe_crear on public.%I
                      for insert to authenticated
                      with check ((select public.sefe_puede_escribir()))$f$, t);

    execute format('drop policy if exists sefe_editar on public.%I', t);
    execute format($f$create policy sefe_editar on public.%I
                      for update to authenticated
                      using ((select public.sefe_puede_escribir()))
                      with check ((select public.sefe_puede_escribir()))$f$, t);

    execute format('drop policy if exists sefe_borrar on public.%I', t);
    execute format($f$create policy sefe_borrar on public.%I
                      for delete to authenticated
                      using ((select public.sefe_es_admin()))$f$, t);

    raise notice 'protegida (operativa): %', t;
  end loop;

  ------------------------------------------------------------
  -- GRUPO B
  ------------------------------------------------------------
  foreach t in array propias loop
    select exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
                   where n.nspname='public' and c.relname=t and c.relkind='r') into existe;
    if not existe then raise notice 'omitida (no existe): %', t; continue; end if;

    execute format('alter table public.%I enable row level security', t);

    execute format('drop policy if exists sefe_leer on public.%I', t);
    execute format($f$create policy sefe_leer on public.%I
                      for select to authenticated
                      using ((select public.sefe_activo()))$f$, t);

    execute format('drop policy if exists sefe_crear on public.%I', t);
    execute format($f$create policy sefe_crear on public.%I
                      for insert to authenticated
                      with check ((select public.sefe_puede_escribir()))$f$, t);

    execute format('drop policy if exists sefe_editar on public.%I', t);
    execute format($f$create policy sefe_editar on public.%I
                      for update to authenticated
                      using ((select public.sefe_puede_escribir()))
                      with check ((select public.sefe_puede_escribir()))$f$, t);

    execute format('drop policy if exists sefe_borrar on public.%I', t);
    execute format($f$create policy sefe_borrar on public.%I
                      for delete to authenticated
                      using ((select public.sefe_puede_escribir()))$f$, t);

    raise notice 'protegida (propia): %', t;
  end loop;

  ------------------------------------------------------------
  -- GRUPO C
  ------------------------------------------------------------
  foreach t in array configuracion loop
    select exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
                   where n.nspname='public' and c.relname=t and c.relkind='r') into existe;
    if not existe then raise notice 'omitida (no existe): %', t; continue; end if;

    execute format('alter table public.%I enable row level security', t);

    execute format('drop policy if exists sefe_leer on public.%I', t);
    execute format($f$create policy sefe_leer on public.%I
                      for select to authenticated
                      using ((select public.sefe_activo()))$f$, t);

    execute format('drop policy if exists sefe_crear on public.%I', t);
    execute format($f$create policy sefe_crear on public.%I
                      for insert to authenticated
                      with check ((select public.sefe_es_admin()))$f$, t);

    execute format('drop policy if exists sefe_editar on public.%I', t);
    execute format($f$create policy sefe_editar on public.%I
                      for update to authenticated
                      using ((select public.sefe_es_admin()))
                      with check ((select public.sefe_es_admin()))$f$, t);

    execute format('drop policy if exists sefe_borrar on public.%I', t);
    execute format($f$create policy sefe_borrar on public.%I
                      for delete to authenticated
                      using ((select public.sefe_es_admin()))$f$, t);

    raise notice 'protegida (configuración, sólo admin escribe): %', t;
  end loop;
end $$;


-- ------------------------------------------------------------
-- AUDITORÍA · caso aparte: sólo se agrega, nunca se toca
-- ------------------------------------------------------------
-- El log encadena hashes (prev_hash → hash) justamente para que
-- no se pueda alterar sin que se note. Sería incoherente dejar
-- que alguien lo edite o lo borre. Acá NO hay política de UPDATE
-- ni de DELETE: eso significa que nadie puede hacerlo — tampoco
-- el admin. Para tocarlo hay que entrar al panel de Supabase, que
-- es exactamente la fricción que se busca.
--
-- El INSERT no depende de sefe_puede_escribir(): un usuario de
-- sólo lectura casi no genera acciones, pero si el sistema decide
-- registrar algo, nunca debe quedar sin registrar.
do $$
begin
  if exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
             where n.nspname='public' and c.relname='auditoria' and c.relkind='r') then
    alter table public.auditoria enable row level security;

    drop policy if exists sefe_leer   on public.auditoria;
    drop policy if exists sefe_crear  on public.auditoria;
    drop policy if exists sefe_editar on public.auditoria;
    drop policy if exists sefe_borrar on public.auditoria;

    create policy sefe_leer on public.auditoria
      for select to authenticated
      using ((select public.sefe_activo()));

    create policy sefe_crear on public.auditoria
      for insert to authenticated
      with check ((select public.sefe_activo()));

    raise notice 'protegida (sólo se agrega, nadie edita ni borra): auditoria';
  end if;
end $$;


-- ============================================================
-- PARTE 3 · VERIFICACIÓN
-- ============================================================

-- 1) Todas las tablas deben decir RLS = true.
--    Si alguna dice false, quedó desprotegida.
select c.relname as tabla,
       c.relrowsecurity as "RLS activo",
       count(p.polname) as politicas
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
left join pg_policy p on p.polrelid = c.oid
where n.nspname = 'public' and c.relkind = 'r'
group by c.relname, c.relrowsecurity
order by c.relrowsecurity, c.relname;

-- 2) Comprobar que TU usuario quedó bien reconocido.
--    Corriendo esto desde el SQL Editor da NULL (ahí no hay sesión
--    de usuario, es normal). La prueba de verdad es desde la app:
--    abrí la consola del navegador ya logueado y corré:
--        await sb.rpc('sefe_rol')
--    Tiene que devolver tu rol ('admin', 'ventas', …).

-- 3) Que no haya usuarios huérfanos.
--    Un usuario cuyo correo no coincida con ninguno de Supabase Auth
--    va a poder poner su contraseña pero NO va a poder trabajar.
select u.id, u.nombre, u.correo, u.rol, u.activo,
       case when a.id is null then '⚠️ SIN CUENTA DE ACCESO' else 'ok' end as estado
from usuarios u
left join auth.users a
  on a.id::text = u.auth_id::text
  or lower(a.email) = lower(u.correo)
order by estado, u.nombre;


-- ============================================================
-- NOTAS IMPORTANTES
-- ============================================================
--
-- · EL BACKEND NO SE VE AFECTADO
--   sefe-backend usa la service_role key, que se salta RLS por
--   diseño. El resumen diario por correo y el cambio de contraseña
--   siguen funcionando igual.
--
-- · EL TIEMPO REAL SÍ RESPETA RLS
--   A partir de ahora el websocket sólo manda cambios de filas que
--   el usuario puede leer. Como en la capa 1 todo usuario activo
--   lee todo, no cambia nada en la práctica — pero cuando llegue la
--   capa 2, los filtros se aplican solos también al tiempo real,
--   sin tocar realtime.js.
--
-- · SI ALGUIEN NO PUEDE ENTRAR
--   Casi siempre es una de estas tres:
--     1. Su correo en 'usuarios' no coincide con el de Supabase Auth
--        (la consulta 3 de arriba los encuentra).
--     2. Está marcado activo = false.
--     3. Su 'rol' no existe en la tabla 'roles'.
--   Para salir del apuro rápido: correr migracion-rls-revertir.sql,
--   arreglar el dato, y volver a aplicar esta migración.
--
-- · PRÓXIMO PASO (CAPA 2)
--   Restricción de lectura por rol usando roles.views. Antes de
--   hacerla hay que recorrer los flujos que escriben en tablas que
--   el rol "no debería" tocar — como el Facturador rebajando stock.
--   Esos casos son los que rompen en silencio.
--
-- ============================================================
-- FIN
-- ============================================================


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260819120000_sede_documento.sql                       ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- Sede en los documentos (para las Notas de préstamo)
-- ============================================================
-- Grupo Gecko (y otros) se manejan centralizados, sin sedes creadas
-- como clientes aparte. Para llevar control de las Notas de préstamo se
-- guarda una "sede" de texto libre en el documento, que sale al lado del
-- nombre del cliente en la NP.
--
-- Seguro de correr de más: 'if not exists' no duplica ni toca datos.
-- ============================================================

alter table documentos add column if not exists sede text;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260820130000_creditos_cliente.sql                     ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Saldo a favor del cliente (creditos_cliente)
-- ============================================================
-- Cuando un cliente deposita de más (o paga por adelantado), el
-- excedente queda como CRÉDITO a su favor y se puede aplicar a una
-- factura futura. Esta tabla es el libro de ese saldo a favor:
--
--   tipo = 'ingreso'     → entra saldo a favor (sobrepago / anticipo)
--   tipo = 'aplicacion'  → se usa saldo a favor en una factura
--
-- Saldo a favor del cliente = Σ(ingreso) − Σ(aplicacion), sin anulados.
--
-- Seguro de correr de más: todo es 'if not exists' / 'drop ... if exists'.
-- El RLS reutiliza las funciones sefe_* de la migración de seguridad.
-- ============================================================

create table if not exists public.creditos_cliente (
  id            bigint generated by default as identity primary key,
  cliente_id    bigint,
  tipo          text not null default 'ingreso',   -- 'ingreso' | 'aplicacion'
  monto         numeric not null default 0,
  fecha         date,
  documento_id  bigint,                             -- factura de origen (ingreso) o donde se aplicó (aplicacion)
  no_recibo     text,
  metodo        text,
  referencia    text,
  cuenta_banco_id bigint,
  concepto      text,
  registrado_por text,
  registrado_el timestamptz default now(),
  anulado       boolean default false,
  motivo_anulacion text
);

create index if not exists creditos_cliente_cliente_idx on public.creditos_cliente (cliente_id);

-- ── RLS: misma regla que las tablas operativas ──────────────
--   leer     → cualquier usuario activo
--   escribir → usuario activo que no sea sólo lectura
--   borrar   → sólo admin (casi nada se borra: se anula, que es UPDATE)
alter table public.creditos_cliente enable row level security;

drop policy if exists sefe_leer on public.creditos_cliente;
create policy sefe_leer on public.creditos_cliente
  for select to authenticated
  using ((select public.sefe_activo()));

drop policy if exists sefe_crear on public.creditos_cliente;
create policy sefe_crear on public.creditos_cliente
  for insert to authenticated
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_editar on public.creditos_cliente;
create policy sefe_editar on public.creditos_cliente
  for update to authenticated
  using ((select public.sefe_puede_escribir()))
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_borrar on public.creditos_cliente;
create policy sefe_borrar on public.creditos_cliente
  for delete to authenticated
  using ((select public.sefe_es_admin()));


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260820160000_costo_historico_documento.sql            ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Costo histórico por factura (costo_historico)
-- ============================================================
-- Las ventas de ene–jul 2026 se importaron sólo con el TOTAL, sin el
-- detalle de productos. Sin líneas, el sistema no puede calcular el costo
-- de lo vendido de ese período (da Q0 y margen 100%).
--
-- Como no existe el detalle por producto, se guarda un COSTO por factura,
-- repartido desde el Excel oficial "ventas vs costos" (que trae el costo
-- por vendedor y mes) proporcional a la venta de cada factura. El reporte
-- usa este campo SÓLO cuando la factura no tiene líneas; para las facturas
-- normales (con detalle) sigue calculando el costo real por producto.
--
-- Seguro de correr de más: 'if not exists' no duplica ni toca datos.
-- El relleno de valores va aparte (herramienta puntual), no en esta
-- migración de esquema.
-- ============================================================

alter table documentos add column if not exists costo_historico numeric;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260825120000_indices_reportes.sql                     ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- ÍNDICES para acelerar los reportes
-- ============================================================
-- Los reportes filtran y agrupan mucho por fecha y por vendedor,
-- pero esas columnas no tenían índice, así que con datos de años
-- Postgres barría toda la tabla. Estos índices lo evitan.
--
-- Sólo agrega índices: NO toca datos ni estructura. Con
-- "if not exists" es seguro correrlo de más (no-op si ya están).
-- ============================================================

-- Comparativas por mes / rangos de fecha
create index if not exists idx_documentos_creada
  on public.documentos (creada);

-- Reportes por vendedor
create index if not exists idx_documentos_vendedor
  on public.documentos (vendedor_id);

-- Cobranza por período (fecha de los abonos)
create index if not exists idx_abonos_fecha
  on public.abonos (fecha);


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260825140000_correlativos_secuencias.sql              ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- Correlativos con secuencias de Postgres
-- ============================================================
-- Los números de negocio (documentos.numero y cotizaciones.numero)
-- se calculaban con max+1 EN EL NAVEGADOR: dos personas creando a la
-- vez podían sacar el mismo número.
--
-- Acá se crea una secuencia por cada uno y se pone como DEFAULT de la
-- columna. Cuando el código deje de mandar el número al insertar
-- (cambio que va APARTE, en un segundo paso), la base lo asigna sola,
-- sin posibilidad de colisión.
--
-- IMPORTANTE — esto es SEGURO de publicar solo: mientras el código
-- siga mandando el número, este DEFAULT queda DORMIDO (el valor que
-- manda el cliente le gana al default). No cambia nada todavía.
--
-- La secuencia arranca en el máximo actual, para seguir la numeración
-- sin repetir. Puede dejar huecos si un pedido se cancela — es lo
-- correcto para un correlativo interno: mejor un hueco que un choque.
-- (El número fiscal de la factura FEL no se toca; lo da la SAT.)
--
-- Seguro de correr varias veces.
-- ============================================================

-- ── documentos.numero ───────────────────────────────────────
do $$
declare mx bigint;
begin
  select coalesce(max(numero),0) into mx from public.documentos;
  if not exists (select 1 from pg_class where relname = 'documentos_numero_seq') then
    create sequence public.documentos_numero_seq;
  end if;
  -- arranca en el máximo actual (si hay filas) o en 1 (base nueva)
  perform setval('public.documentos_numero_seq', greatest(mx, 1), mx > 0);
  alter table public.documentos
    alter column numero set default nextval('public.documentos_numero_seq');
end $$;

-- ── cotizaciones.numero ─────────────────────────────────────
do $$
declare mx bigint;
begin
  select coalesce(max(numero),0) into mx from public.cotizaciones;
  if not exists (select 1 from pg_class where relname = 'cotizaciones_numero_seq') then
    create sequence public.cotizaciones_numero_seq;
  end if;
  perform setval('public.cotizaciones_numero_seq', greatest(mx, 1), mx > 0);
  alter table public.cotizaciones
    alter column numero set default nextval('public.cotizaciones_numero_seq');
end $$;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260829120000_conciliado_banco.sql                     ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Marca de conciliación en los movimientos de banco
-- ============================================================
-- Agrega a 'movimientos_banco' la marca de que un movimiento ya se
-- cuadró contra el estado de cuenta del banco (pantalla de Conciliación
-- bancaria). 'conciliado' = verificado con el banco; 'conciliado_el' =
-- cuándo se marcó.
--
-- Seguro de correr de más: 'if not exists' no duplica ni toca datos, y
-- el default 'false' deja todo lo viejo como "sin conciliar" (que es lo
-- correcto).
-- ============================================================

alter table movimientos_banco
  add column if not exists conciliado boolean not null default false;

alter table movimientos_banco
  add column if not exists conciliado_el timestamptz;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260829140000_conciliaciones.sql                       ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Historial de conciliaciones bancarias
-- ============================================================
-- Guarda el "cierre" de cada conciliación: cuenta, período, saldos,
-- diferencia y cuántos movimientos quedaron conciliados / pendientes.
-- Sirve de respaldo (para el contador / auditoría) y para no repetir
-- trabajo mes a mes.
--
-- Seguro de correr de más: 'if not exists' no duplica ni toca datos.
-- ============================================================

create table if not exists conciliaciones (
  id            bigserial primary key,
  cuenta_id     bigint,
  periodo_desde date,
  periodo_hasta date,
  saldo_banco   numeric,
  saldo_sefe    numeric,
  diferencia    numeric,
  n_conciliados integer,
  n_solo_banco  integer,
  n_solo_sefe   integer,
  archivo       text,
  notas         text,
  guardado_por  text,
  guardado_el   timestamptz default now()
);


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260829160000_empleados.sql                            ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Empleados (base del módulo de Planilla)
-- ============================================================
-- Maestro de empleados para la planilla quincenal. El sueldo base es
-- quincenal. 'vendedor_id' liga al vendedor para traer las comisiones
-- automáticamente desde las ventas.
--
-- Seguro de correr de más: 'if not exists' no duplica ni toca datos.
-- ============================================================

create table if not exists empleados (
  id                bigserial primary key,
  nombre            text not null,
  puesto            text,
  dpi               text,
  nit               text,
  igss_afiliacion   text,
  vendedor_id       bigint,
  sueldo_base       numeric not null default 0,   -- quincenal
  bonif_incentivo   numeric not null default 0,
  cuenta_banco_id   bigint,
  activo            boolean not null default true,
  fecha_ingreso     date,
  creado            timestamptz default now()
);


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260829170000_rls_tablas_nuevas.sql                    ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · RLS para las tablas nuevas (empleados, conciliaciones)
-- ============================================================
-- Las tablas 'empleados' y 'conciliaciones' se crearon sin políticas
-- de seguridad, y como el proyecto tiene RLS activo (ver
-- 20260812030419_rls.sql), la base bloqueaba leer/escribir desde el
-- navegador. Esto les pone las MISMAS políticas que las tablas
-- operativas, reusando las funciones sefe_* que ya existen.
--
-- Seguro de correr de más: usa 'if exists' / 'drop policy if exists'.
-- ============================================================

do $$
declare t text;
begin
  foreach t in array array['empleados','conciliaciones'] loop
    if exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
               where n.nspname='public' and c.relname=t and c.relkind='r') then

      execute format('alter table public.%I enable row level security', t);

      execute format('drop policy if exists sefe_leer on public.%I', t);
      execute format($f$create policy sefe_leer on public.%I
                        for select to authenticated
                        using ((select public.sefe_activo()))$f$, t);

      execute format('drop policy if exists sefe_crear on public.%I', t);
      execute format($f$create policy sefe_crear on public.%I
                        for insert to authenticated
                        with check ((select public.sefe_puede_escribir()))$f$, t);

      execute format('drop policy if exists sefe_editar on public.%I', t);
      execute format($f$create policy sefe_editar on public.%I
                        for update to authenticated
                        using ((select public.sefe_puede_escribir()))
                        with check ((select public.sefe_puede_escribir()))$f$, t);

      execute format('drop policy if exists sefe_borrar on public.%I', t);
      execute format($f$create policy sefe_borrar on public.%I
                        for delete to authenticated
                        using ((select public.sefe_es_admin()))$f$, t);

      execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    end if;
  end loop;
  -- Que las secuencias (id bigserial) sean usables al insertar.
  grant usage, select on all sequences in schema public to authenticated;
end $$;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260829180000_planillas.sql                            ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Planillas quincenales (módulo de Planilla, parte 2)
-- ============================================================
-- Guarda cada corrida de planilla. El detalle (una fila por
-- empleado: sueldo, bonificación, comisiones, IGSS, ISR, neto,
-- estado de pago, póliza) va en la columna JSONB 'lineas'. Las
-- columnas sueltas son el resumen para listar y reportar.
--
-- Incluye SUS POLÍTICAS RLS desde el inicio (el proyecto tiene RLS
-- activo — una tabla sin políticas queda cerrada al navegador).
-- Seguro de correr de más: usa 'if not exists' / 'drop policy if exists'.
-- ============================================================

create table if not exists public.planillas (
  id             bigserial primary key,
  periodo_desde  date,
  periodo_hasta  date,
  etiqueta       text,
  estado         text not null default 'borrador',   -- borrador | parcial | pagada
  total_ingresos numeric not null default 0,
  total_descuentos numeric not null default 0,
  total_neto     numeric not null default 0,
  n_empleados    integer not null default 0,
  notas          text,
  lineas         jsonb not null default '[]'::jsonb,
  creado_por     text,
  creado_el      timestamptz not null default now(),
  actualizado_el timestamptz
);

-- ── RLS: mismas políticas que las demás tablas operativas ──
alter table public.planillas enable row level security;

drop policy if exists sefe_leer   on public.planillas;
create policy sefe_leer   on public.planillas for select to authenticated
  using ((select public.sefe_activo()));

drop policy if exists sefe_crear  on public.planillas;
create policy sefe_crear  on public.planillas for insert to authenticated
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_editar on public.planillas;
create policy sefe_editar on public.planillas for update to authenticated
  using ((select public.sefe_puede_escribir()))
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_borrar on public.planillas;
create policy sefe_borrar on public.planillas for delete to authenticated
  using ((select public.sefe_es_admin()));

grant select, insert, update, delete on public.planillas to authenticated;
grant usage, select on sequence public.planillas_id_seq to authenticated;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260830100000_ctrl_ambientales.sql                     ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Controles — Ambientales (parte 1)
-- ============================================================
-- Servicios de recarga de ambientales (aromatizadores) por cliente:
-- cliente, ubicación, aroma, fecha del servicio y próximo servicio.
--
-- Incluye SUS políticas RLS desde el inicio (el proyecto tiene RLS
-- activo: una tabla sin políticas queda cerrada al navegador).
-- Seguro de correr de más: usa 'if not exists' / 'drop policy if exists'.
-- ============================================================

create table if not exists public.ctrl_ambientales (
  id          bigserial primary key,
  cliente_id  bigint,
  ubicacion   text,
  aroma       text,
  fecha       date,
  proximo     date,
  nota        text,
  creado      timestamptz not null default now(),
  creado_por  text
);

alter table public.ctrl_ambientales enable row level security;

drop policy if exists sefe_leer   on public.ctrl_ambientales;
create policy sefe_leer   on public.ctrl_ambientales for select to authenticated
  using ((select public.sefe_activo()));

drop policy if exists sefe_crear  on public.ctrl_ambientales;
create policy sefe_crear  on public.ctrl_ambientales for insert to authenticated
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_editar on public.ctrl_ambientales;
create policy sefe_editar on public.ctrl_ambientales for update to authenticated
  using ((select public.sefe_puede_escribir()))
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_borrar on public.ctrl_ambientales;
create policy sefe_borrar on public.ctrl_ambientales for delete to authenticated
  using ((select public.sefe_es_admin()));

grant select, insert, update, delete on public.ctrl_ambientales to authenticated;
grant usage, select on sequence public.ctrl_ambientales_id_seq to authenticated;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260830140000_ctrl_baterias.sql                        ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Controles — Baterías (parte 2)
-- ============================================================
-- Dos tablas:
--   · ctrl_bat_tipos: tipos de batería y su existencia (stock).
--   · ctrl_bat_cambios: cambios de batería por cliente/equipo (son las
--     salidas: descuentan del stock del tipo).
--
-- Incluyen SUS políticas RLS desde el inicio (el proyecto tiene RLS
-- activo). Seguro de correr de más: 'if not exists' / 'drop policy if exists'.
-- ============================================================

create table if not exists public.ctrl_bat_tipos (
  id      bigserial primary key,
  nombre  text not null,
  stock   numeric not null default 0,
  creado  timestamptz not null default now()
);

create table if not exists public.ctrl_bat_cambios (
  id          bigserial primary key,
  cliente_id  bigint,
  equipo      text,
  tipo_id     bigint,
  cantidad    numeric not null default 1,
  fecha       date,
  proximo     date,
  nota        text,
  creado      timestamptz not null default now(),
  creado_por  text
);

-- ── RLS: mismas políticas que las demás tablas operativas ──
do $$
declare t text;
begin
  foreach t in array array['ctrl_bat_tipos','ctrl_bat_cambios'] loop
    execute format('alter table public.%I enable row level security', t);

    execute format('drop policy if exists sefe_leer on public.%I', t);
    execute format($f$create policy sefe_leer on public.%I for select to authenticated
                      using ((select public.sefe_activo()))$f$, t);

    execute format('drop policy if exists sefe_crear on public.%I', t);
    execute format($f$create policy sefe_crear on public.%I for insert to authenticated
                      with check ((select public.sefe_puede_escribir()))$f$, t);

    execute format('drop policy if exists sefe_editar on public.%I', t);
    execute format($f$create policy sefe_editar on public.%I for update to authenticated
                      using ((select public.sefe_puede_escribir()))
                      with check ((select public.sefe_puede_escribir()))$f$, t);

    execute format('drop policy if exists sefe_borrar on public.%I', t);
    execute format($f$create policy sefe_borrar on public.%I for delete to authenticated
                      using ((select public.sefe_es_admin()))$f$, t);

    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
  grant usage, select on all sequences in schema public to authenticated;
end $$;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260830160000_ctrl_bat_entregas.sql                    ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Controles — Baterías: entregas a pilotos (parte 2.5)
-- ============================================================
-- Nivel intermedio: la batería sale de BODEGA a un PILOTO (entrega) y
-- luego el piloto la COLOCA en un cliente (cambio). Así se cuadra a cada
-- piloto: entregado − colocado = lo que le queda en mano.
--   · ctrl_bat_entregas: entregas de bodega a un piloto (descuentan de
--     la existencia en bodega).
--   · ctrl_bat_cambios: se le agrega piloto_id (de quién salió la que se
--     colocó). Ya NO descuenta de bodega (eso pasó en la entrega); baja
--     del inventario del piloto (que se calcula: entregado − colocado).
--
-- Con RLS desde el inicio. Seguro de correr de más.
-- ============================================================

create table if not exists public.ctrl_bat_entregas (
  id          bigserial primary key,
  piloto_id   bigint,
  tipo_id     bigint,
  cantidad    numeric not null default 1,
  fecha       date,
  nota        text,
  creado      timestamptz not null default now(),
  creado_por  text
);

-- A los cambios (colocaciones) les agregamos de qué piloto salieron.
alter table public.ctrl_bat_cambios add column if not exists piloto_id bigint;

-- ── RLS para la tabla nueva ──
alter table public.ctrl_bat_entregas enable row level security;

drop policy if exists sefe_leer   on public.ctrl_bat_entregas;
create policy sefe_leer   on public.ctrl_bat_entregas for select to authenticated
  using ((select public.sefe_activo()));

drop policy if exists sefe_crear  on public.ctrl_bat_entregas;
create policy sefe_crear  on public.ctrl_bat_entregas for insert to authenticated
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_editar on public.ctrl_bat_entregas;
create policy sefe_editar on public.ctrl_bat_entregas for update to authenticated
  using ((select public.sefe_puede_escribir()))
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_borrar on public.ctrl_bat_entregas;
create policy sefe_borrar on public.ctrl_bat_entregas for delete to authenticated
  using ((select public.sefe_es_admin()));

grant select, insert, update, delete on public.ctrl_bat_entregas to authenticated;
grant usage, select on sequence public.ctrl_bat_entregas_id_seq to authenticated;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260830180000_ctrl_gasolina.sql                        ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Controles — Gasolina (parte 3)
-- ============================================================
-- Consumo de combustible por vehículo/piloto: galones, monto,
-- kilometraje (para el rendimiento km/gal). Si se elige una cuenta de
-- banco, la carga registra su salida en Bancos (categoría combustible),
-- y acá se guarda el número de póliza de ese movimiento.
--
-- Con RLS desde el inicio. Seguro de correr de más.
-- ============================================================

create table if not exists public.ctrl_gasolina (
  id           bigserial primary key,
  piloto_id    bigint,
  vehiculo     text,
  fecha        date,
  galones      numeric not null default 0,
  monto        numeric not null default 0,
  kilometraje  numeric,
  cuenta_id    bigint,
  mov_poliza   integer,
  nota         text,
  creado       timestamptz not null default now(),
  creado_por   text
);

alter table public.ctrl_gasolina enable row level security;

drop policy if exists sefe_leer   on public.ctrl_gasolina;
create policy sefe_leer   on public.ctrl_gasolina for select to authenticated
  using ((select public.sefe_activo()));

drop policy if exists sefe_crear  on public.ctrl_gasolina;
create policy sefe_crear  on public.ctrl_gasolina for insert to authenticated
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_editar on public.ctrl_gasolina;
create policy sefe_editar on public.ctrl_gasolina for update to authenticated
  using ((select public.sefe_puede_escribir()))
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_borrar on public.ctrl_gasolina;
create policy sefe_borrar on public.ctrl_gasolina for delete to authenticated
  using ((select public.sefe_es_admin()));

grant select, insert, update, delete on public.ctrl_gasolina to authenticated;
grant usage, select on sequence public.ctrl_gasolina_id_seq to authenticated;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260830200000_recibos_especiales.sql                   ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Planilla — Recibos especiales (prestaciones)
-- ============================================================
-- Pagos aparte de la planilla quincenal: aguinaldo, bono 14,
-- indemnización u otro. Un recibo agrupa a varios empleados; el detalle
-- (monto, ISR, otros descuentos, neto, estado de pago, póliza) va en la
-- columna JSONB 'lineas'. Las columnas sueltas son el resumen.
--
-- Con RLS desde el inicio. Seguro de correr de más.
-- ============================================================

create table if not exists public.recibos_especiales (
  id             bigserial primary key,
  tipo           text not null default 'otro',   -- aguinaldo | bono14 | indemnizacion | otro
  concepto       text,
  fecha          date,
  estado         text not null default 'borrador', -- borrador | parcial | pagada
  total_neto     numeric not null default 0,
  n_empleados    integer not null default 0,
  notas          text,
  lineas         jsonb not null default '[]'::jsonb,
  creado_por     text,
  creado         timestamptz not null default now(),
  actualizado_el timestamptz
);

alter table public.recibos_especiales enable row level security;

drop policy if exists sefe_leer   on public.recibos_especiales;
create policy sefe_leer   on public.recibos_especiales for select to authenticated
  using ((select public.sefe_activo()));

drop policy if exists sefe_crear  on public.recibos_especiales;
create policy sefe_crear  on public.recibos_especiales for insert to authenticated
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_editar on public.recibos_especiales;
create policy sefe_editar on public.recibos_especiales for update to authenticated
  using ((select public.sefe_puede_escribir()))
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_borrar on public.recibos_especiales;
create policy sefe_borrar on public.recibos_especiales for delete to authenticated
  using ((select public.sefe_es_admin()));

grant select, insert, update, delete on public.recibos_especiales to authenticated;
grant usage, select on sequence public.recibos_especiales_id_seq to authenticated;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260831120000_rls_capa2.sql                            ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · MIGRACIÓN: RLS CAPA 2 — LECTURA POR ROL (back office)
-- ============================================================
-- Complementa la capa 1 (20260812030419_rls.sql). La capa 1 separó
-- "cualquiera en internet" de "tu gente". Esta capa 2 separa, DENTRO
-- de tu gente, quién ve las tablas sensibles de COMPRAS y BANCOS.
--
-- Después de esta migración:
--   · Ventas, Facturador y Piloto NO pueden leer ni escribir
--     compras, pagos a proveedor, proveedores, cuentas de banco,
--     movimientos de banco ni conciliaciones — tampoco desde la
--     consola del navegador.
--   · Admin, Gerencia, Contabilidad, Bodega y Auditoría siguen igual
--     (ellos sí trabajan con compras/bancos).
--
-- QUÉ *NO* TOCA (a propósito, para no romper en silencio):
--   · La escritura que usa la facturación: 'productos' (stock) queda
--     ABIERTO para todos, así facturar sigue rebajando inventario
--     incluso para el Facturador. Ése es el caso-trampa que marcó la
--     capa 1.
--   · El "esqueleto compartido" (clientes, productos, documentos,
--     abonos, cotizaciones, cobros_ruta, talonarios, etc.) sigue como
--     en la capa 1: cualquier usuario activo lo lee.
--   · NO oculta la COLUMNA costo dentro de 'productos'. Eso es
--     seguridad por columna (otra técnica) y queda para más adelante.
--
-- Nota de mantenimiento: esta migración corre DESPUÉS de la capa 1.
-- Si algún día se vuelve a correr SÓLO la capa 1 a mano, hay que
-- volver a correr también ésta (la capa 1 reabre estas 6 tablas).
--
-- Es seguro correr este archivo varias veces.
-- Reverso: supabase/herramientas/rls-capa2-revertir.sql
-- ============================================================


-- ── ¿El rol conectado es de "back office"? ──────────────────
-- Ve compras y bancos si es admin, si es de sólo lectura (Auditoría),
-- o si su rol tiene en 'views' alguna sección de compras/finanzas.
-- Misma fuente de verdad que la pantalla (se maneja desde Usuarios),
-- así no hay que volver a tocar SQL para cambiar un permiso.
-- SECURITY DEFINER + search_path fijo, igual que las funciones de la
-- capa 1: necesita leer 'roles' saltándose RLS y no debe ser
-- secuestrable.
create or replace function public.sefe_ve_backoffice()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.sefe_es_admin()
      or public.sefe_solo_lectura()
      or coalesce(
           (select r.views ?| array['compras','nuevacompra','porpagar','proveedores','bancos','cobros']
              from roles r where r.rol = public.sefe_rol()),
           false)
$$;

revoke all on function public.sefe_ve_backoffice() from public, anon;
grant execute on function public.sefe_ve_backoffice() to authenticated;


-- ── Políticas: compras + bancos sólo para back office ───────
-- Mismas 4 acciones que la capa 1, pero LEER/CREAR/EDITAR piden
-- además sefe_ve_backoffice(). BORRAR sigue siendo sólo admin.
-- Las funciones van envueltas en (select ...) para que Postgres las
-- evalúe una vez por consulta y no una vez por fila.
do $$
declare
  t text;
  sensibles text[] := array[
    'compras', 'pagos_proveedor', 'proveedores',
    'cuentas_banco', 'movimientos_banco', 'conciliaciones'
  ];
  existe boolean;
begin
  foreach t in array sensibles loop
    select exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
                   where n.nspname='public' and c.relname=t and c.relkind='r') into existe;
    if not existe then raise notice 'omitida (no existe): %', t; continue; end if;

    execute format('alter table public.%I enable row level security', t);

    execute format('drop policy if exists sefe_leer on public.%I', t);
    execute format($f$create policy sefe_leer on public.%I
                      for select to authenticated
                      using ((select public.sefe_activo()) and (select public.sefe_ve_backoffice()))$f$, t);

    execute format('drop policy if exists sefe_crear on public.%I', t);
    execute format($f$create policy sefe_crear on public.%I
                      for insert to authenticated
                      with check ((select public.sefe_puede_escribir()) and (select public.sefe_ve_backoffice()))$f$, t);

    execute format('drop policy if exists sefe_editar on public.%I', t);
    execute format($f$create policy sefe_editar on public.%I
                      for update to authenticated
                      using ((select public.sefe_puede_escribir()) and (select public.sefe_ve_backoffice()))
                      with check ((select public.sefe_puede_escribir()) and (select public.sefe_ve_backoffice()))$f$, t);

    execute format('drop policy if exists sefe_borrar on public.%I', t);
    execute format($f$create policy sefe_borrar on public.%I
                      for delete to authenticated
                      using ((select public.sefe_es_admin()))$f$, t);

    raise notice 'capa 2 (back office): %', t;
  end loop;
end $$;


-- ============================================================
-- VERIFICACIÓN
-- ============================================================
-- Las 6 tablas deben decir RLS=true y tener 4 políticas cada una.
select c.relname as tabla,
       c.relrowsecurity as "RLS",
       count(p.polname) as politicas
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
left join pg_policy p on p.polrelid = c.oid
where n.nspname='public'
  and c.relname in ('compras','pagos_proveedor','proveedores',
                    'cuentas_banco','movimientos_banco','conciliaciones')
group by c.relname, c.relrowsecurity
order by c.relname;

-- Prueba real (desde la consola del navegador, ya logueado):
--   await sb.rpc('sefe_ve_backoffice')
--   → true  para admin/gerencia/contabilidad/bodega/auditoría
--   → false para ventas/facturador/piloto
-- ============================================================
-- FIN
-- ============================================================


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260831140000_purga_auditoria.sql                      ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · MIGRACIÓN: PURGA DE AUDITORÍA (retención 12 meses)
-- ============================================================
-- La tabla `auditoria` es un registro que sólo crece: cada acción
-- del sistema agrega una fila (encadenada por hash, a prueba de
-- alteración). Sin límite, con los años se vuelve enorme.
--
-- Esta migración deja una limpieza que se corre SOLA una vez al mes
-- y borra lo que tenga más de 12 meses. Así el historial reciente
-- queda completo y la tabla no engorda para siempre.
--
-- DECISIONES DE SEGURIDAD:
--   · La función corre con los permisos del dueño de la tabla, así
--     puede borrar aunque la capa 1 de RLS prohíba borrar auditoría
--     a todos (ni el admin puede desde la app).
--   · NO se le da permiso a los usuarios (`authenticated`): nadie
--     puede purgar el log desde la app o la consola. Sólo la corre la
--     tarea programada (o quien tenga acceso directo a la base).
--   · NUNCA borra la última fila: es el ancla del encadenado de
--     hashes. Aunque el sistema esté inactivo hace meses, la fila más
--     nueva siempre sobrevive.
--
-- NOTA: al purgar, el hash de la fila más vieja que queda apunta a una
-- fila ya borrada — es inevitable en cualquier purga. La verificación
-- del encadenado sigue valiendo dentro de la ventana que se conserva.
--
-- Es seguro correr este archivo varias veces.
-- ============================================================


-- ── La función de limpieza ──────────────────────────────────
create or replace function public.sefe_purgar_auditoria(retener_meses int default 12)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  borradas integer;
  corte timestamptz := now() - make_interval(months => greatest(retener_meses, 1));
begin
  delete from public.auditoria
   where fecha < corte
     and seq  < (select max(seq) from public.auditoria);  -- nunca la última fila
  get diagnostics borradas = row_count;
  return borradas;
end;
$$;

-- Que NO la pueda ejecutar la app ni nadie con la anon key.
revoke all on function public.sefe_purgar_auditoria(int) from public, anon, authenticated;


-- ── Programarla: día 1 de cada mes, 03:00 ───────────────────
-- Usa pg_cron (la extensión de tareas programadas de Postgres).
create extension if not exists pg_cron;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    -- Reprogramar de cero para que sea idempotente.
    if exists (select 1 from cron.job where jobname = 'sefe_purga_auditoria') then
      perform cron.unschedule('sefe_purga_auditoria');
    end if;
    perform cron.schedule(
      'sefe_purga_auditoria',
      '0 3 1 * *',                                  -- min hora díaDelMes mes díaSemana
      'select public.sefe_purgar_auditoria(12);'
    );
    raise notice 'Purga de auditoría programada: día 1 de cada mes a las 03:00 (retención 12 meses).';
  else
    raise notice 'pg_cron no está disponible en este proyecto. Activá la extensión (Database → Extensions → pg_cron) y volvé a correr esta migración.';
  end if;
end $$;


-- ============================================================
-- VERIFICACIÓN
-- ============================================================
-- 1) La tarea quedó programada:
select jobname, schedule, command
from cron.job
where jobname = 'sefe_purga_auditoria';

-- 2) (Opcional) Limpiar YA lo viejo, sin esperar al día 1:
--    select public.sefe_purgar_auditoria(12);   -- devuelve cuántas borró
-- ============================================================
-- FIN
-- ============================================================


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260902120000_conciliado_ref.sql                       ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Conciliación: recordar el emparejamiento a mano
-- ============================================================
-- Cuando se empareja a mano una línea del banco con un movimiento de
-- SEFE (montos/fechas que el automático no cruza), se guarda en el
-- movimiento la "llave" de la línea del banco (fecha|tipo|monto|noDoc)
-- para poder restaurar ese cruce la próxima vez que se suba el mismo
-- estado de cuenta. Así el emparejamiento tiene memoria.
--
-- La tabla movimientos_banco ya existe y ya tiene sus políticas RLS;
-- una columna nueva queda cubierta por las mismas políticas.
-- Seguro de correr de más: usa 'if not exists'.
-- ============================================================

alter table public.movimientos_banco
  add column if not exists conciliado_ref text;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260908120000_movimiento_beneficiario.sql              ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Movimientos de banco: guardar el beneficiario de la póliza
-- ============================================================
-- El "Páguese a la orden de" de la póliza de cheque se escribía al
-- registrar el movimiento, pero NO se guardaba en la base: al recargar
-- o reimprimir la póliza se perdía y salía el concepto en su lugar.
-- Esta columna lo persiste.
--
-- La tabla movimientos_banco ya existe y ya tiene sus políticas RLS;
-- una columna nueva queda cubierta por las mismas políticas.
-- Seguro de correr de más: usa 'if not exists'.
-- ============================================================

alter table public.movimientos_banco
  add column if not exists beneficiario text;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260909120000_cliente_ubicacion.sql                    ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Clientes: ubicación pineada (lat / lng)
-- ============================================================
-- Para marcar dónde está cada cliente (GPS o a mano en el mapa) y poder
-- abrirlo en Google Maps / Waze desde su ficha.
--
-- La tabla clientes ya existe y ya tiene sus políticas RLS; columnas
-- nuevas quedan cubiertas por las mismas políticas.
-- Seguro de correr de más: usa 'if not exists'.
-- ============================================================

alter table public.clientes
  add column if not exists lat double precision,
  add column if not exists lng double precision;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260925120000_paradas_ruta.sql                         ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Despachos — Paradas manuales de ruta
-- ============================================================
-- Paradas que NO son entregas de documentos (ir al banco, recolectar
-- producto en un proveedor, cargar combustible, etc.) y que se suman a
-- la ruta de un piloto. Si llevan dirección, se ubican en el mapa y
-- entran al orden por cercanía/horarios junto con las entregas.
--
-- Incluye SUS políticas RLS desde el inicio (el proyecto tiene RLS
-- activo: una tabla sin políticas queda cerrada al navegador).
-- Seguro de correr de más: usa 'if not exists' / 'drop policy if exists'.
-- ============================================================

create table if not exists public.paradas_ruta (
  id           bigserial primary key,
  piloto_id    bigint,
  titulo       text not null,
  nota         text,
  direccion    text,
  lat          double precision,
  lng          double precision,
  hora_limite  text,
  orden_ruta   integer,
  hecha        boolean not null default false,
  hecha_fecha  timestamptz,
  creada       timestamptz not null default now(),
  creada_por   text
);

alter table public.paradas_ruta enable row level security;

drop policy if exists sefe_leer   on public.paradas_ruta;
create policy sefe_leer   on public.paradas_ruta for select to authenticated
  using ((select public.sefe_activo()));

drop policy if exists sefe_crear  on public.paradas_ruta;
create policy sefe_crear  on public.paradas_ruta for insert to authenticated
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_editar on public.paradas_ruta;
create policy sefe_editar on public.paradas_ruta for update to authenticated
  using ((select public.sefe_puede_escribir()))
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_borrar on public.paradas_ruta;
create policy sefe_borrar on public.paradas_ruta for delete to authenticated
  using ((select public.sefe_es_admin()));

grant select, insert, update, delete on public.paradas_ruta to authenticated;
grant usage, select on sequence public.paradas_ruta_id_seq to authenticated;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260925140000_amb_recurrencia_historial.sql            ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Controles — Ambientales: recurrencia + historial
-- ============================================================
-- Agrega a los servicios de ambientales:
--   · frecuencia_valor  + frecuencia_unidad ('mes'|'semana'|'dia') para
--     reprogramar solo el próximo servicio (fecha + frecuencia).
--   · historial (jsonb): lista de recargas ya hechas [{fecha, por}].
--
-- La tabla ctrl_ambientales ya tiene RLS y grants (ver
-- 20260830100000_ctrl_ambientales.sql); las políticas son a nivel de tabla,
-- así que las columnas nuevas quedan cubiertas sin cambios extra.
-- Seguro de correr de más: usa 'add column if not exists'.
-- ============================================================

alter table public.ctrl_ambientales
  add column if not exists frecuencia_valor  integer,
  add column if not exists frecuencia_unidad text,
  add column if not exists historial         jsonb not null default '[]'::jsonb;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260928120000_usuarios_dashboard_layout.sql            ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Usuarios — Acomodo personal del dashboard
-- ============================================================
-- Guarda por usuario el orden de los paneles del dashboard y cuáles ocultó,
-- así cada quien lo acomoda a su gusto y lo ve igual en cualquier dispositivo.
-- Formato: { "order": ["panel-bloque-docs", ...], "hidden": ["panel-bloque-stock", ...] }
--
-- La tabla usuarios ya tiene RLS; es una columna nueva, las políticas de la
-- tabla la cubren. Seguro de correr de más: usa 'add column if not exists'.
-- ============================================================

alter table public.usuarios
  add column if not exists dashboard_layout jsonb;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260928140000_ajustes.sql                              ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Ajustes generales (clave/valor)
-- ============================================================
-- Tabla genérica de configuración editable desde la app (empieza con la
-- meta de ventas del mes: clave 'meta_ventas_mes'). Reutilizable a futuro
-- para otros ajustes globales.
--
-- Incluye SUS políticas RLS desde el inicio (el proyecto tiene RLS activo).
-- Seguro de correr de más: usa 'if not exists' / 'drop policy if exists'.
-- ============================================================

create table if not exists public.ajustes (
  clave           text primary key,
  valor           jsonb,
  actualizado     timestamptz not null default now(),
  actualizado_por text
);

alter table public.ajustes enable row level security;

drop policy if exists sefe_leer   on public.ajustes;
create policy sefe_leer   on public.ajustes for select to authenticated
  using ((select public.sefe_activo()));

drop policy if exists sefe_crear  on public.ajustes;
create policy sefe_crear  on public.ajustes for insert to authenticated
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_editar on public.ajustes;
create policy sefe_editar on public.ajustes for update to authenticated
  using ((select public.sefe_puede_escribir()))
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_borrar on public.ajustes;
create policy sefe_borrar on public.ajustes for delete to authenticated
  using ((select public.sefe_es_admin()));

grant select, insert, update, delete on public.ajustes to authenticated;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260929190000_multiempresa_base.sql                    ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Fase 0 — Cimientos MULTIEMPRESA
-- ============================================================
-- El cliente maneja DOS contribuyentes (dos NIT) en una misma
-- operación:
--
--   · SEFE  → Soluciones Efectivas, S.A.        (la de siempre)
--   · LAML  → Luis Alfonso Menocal Lezana       (la segunda)
--
-- Cosas SEPARADAS por empresa: inventario, clientes, facturas,
-- cobros, cotizaciones, bancos, proveedores y compras.
-- Cosas COMPARTIDAS entre las dos: ruta/despachos, recibos
-- (numeración en una sola serie), usuarios/roles, vendedores y
-- pilotos.
--
-- Esta migración es SOLO los cimientos (Fase 0):
--   1) Catálogo de empresas (con sus políticas RLS).
--   2) Una etiqueta `empresa` (texto) en cada tabla que va
--      separada, con DEFAULT 'SEFE'. Todo lo que YA existe queda
--      marcado como SEFE automáticamente — no se mueve ni un dato.
--
-- El SELECTOR de empresa y el filtrado en pantalla vienen en la
-- Fase 1. Mientras tanto, con el DEFAULT 'SEFE' el sistema sigue
-- funcionando EXACTAMENTE igual que hoy.
--
-- Seguro de correr de más: todo con 'if not exists' /
-- 'on conflict do nothing'. No duplica ni pisa nada.
-- ============================================================

-- ── 1) Catálogo de empresas ─────────────────────────────────
create table if not exists public.empresas (
  id            bigserial primary key,
  codigo        text unique not null,   -- 'SEFE' / 'LAML' (la etiqueta que va en cada tabla)
  nombre        text not null,          -- nombre corto para el selector
  razon_social  text,                   -- razón social / nombre fiscal completo
  nit           text,                   -- NIT del contribuyente (para facturar)
  membrete      text,                   -- dirección / pie que va en los documentos
  color         text,                   -- color opcional para distinguirla en pantalla
  orden         int default 0,          -- orden en el selector
  activo        boolean default true,
  created_at    timestamptz default now()
);

-- SEFE (la de siempre) — datos tomados de la marca actual.
insert into public.empresas (codigo, nombre, razon_social, nit, membrete, color, orden, activo)
values ('SEFE', 'SEFE', 'Soluciones Efectivas, S.A.', '10777860-2', 'SEFE, S.A.', '#173916', 1, true)
on conflict (codigo) do nothing;

-- LAML (la segunda) — se deja creada para que el selector la vea.
-- El NIT y el membrete se completan cuando Juanjo pase los datos
-- fiscales (los pide la Fase 2, la de facturación).
insert into public.empresas (codigo, nombre, razon_social, nit, membrete, color, orden, activo)
values ('LAML', 'Luis A. Menocal', 'Luis Alfonso Menocal Lezana', null, null, '#1f4e79', 2, true)
on conflict (codigo) do nothing;

-- ── 2) Políticas RLS del catálogo (mismo modelo que el resto) ─
-- Este proyecto tiene RLS activo: una tabla sin políticas queda
-- cerrada y el navegador no puede leerla ni escribirla.
do $$
begin
  if exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
             where n.nspname='public' and c.relname='empresas' and c.relkind='r') then

    execute 'alter table public.empresas enable row level security';

    drop policy if exists sefe_leer on public.empresas;
    create policy sefe_leer on public.empresas
      for select to authenticated
      using ((select public.sefe_activo()));

    drop policy if exists sefe_crear on public.empresas;
    create policy sefe_crear on public.empresas
      for insert to authenticated
      with check ((select public.sefe_es_admin()));

    drop policy if exists sefe_editar on public.empresas;
    create policy sefe_editar on public.empresas
      for update to authenticated
      using ((select public.sefe_es_admin()))
      with check ((select public.sefe_es_admin()));

    drop policy if exists sefe_borrar on public.empresas;
    create policy sefe_borrar on public.empresas
      for delete to authenticated
      using ((select public.sefe_es_admin()));

    grant select, insert, update, delete on public.empresas to authenticated;
  end if;
  grant usage, select on all sequences in schema public to authenticated;
end $$;

-- ── 3) Etiqueta `empresa` en las tablas SEPARADAS ────────────
-- DEFAULT 'SEFE' → todas las filas existentes quedan como SEFE y
-- cualquier inserción vieja (código que todavía no manda empresa)
-- sigue cayendo en SEFE. Cero riesgo.
--
-- NOTA sobre los módulos de control (ambientales y baterías): se
-- separan por empresa siguiendo la corazonada acordada (van pegados
-- a clientes/inventario). Gasolina, empleados y planillas se dejan
-- COMPARTIDOS por ahora (son del grupo). Si hay que cambiarlo,
-- es una migración chiquita aparte.
do $$
declare
  t text;
  tablas text[] := array[
    'clientes','productos','documentos','abonos','cotizaciones',
    'proveedores','compras','pagos_proveedor',
    'cuentas_banco','movimientos_banco','creditos_cliente',
    'cobros_ruta',
    'ctrl_ambientales','ctrl_bat_tipos','ctrl_bat_cambios','ctrl_bat_entregas'
  ];
begin
  foreach t in array tablas loop
    if exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
               where n.nspname='public' and c.relname=t and c.relkind='r') then
      execute format(
        'alter table public.%I add column if not exists empresa text not null default ''SEFE''', t);
      -- Por si la columna ya existía con NULLs sueltos, los normaliza a SEFE.
      execute format(
        'update public.%I set empresa=''SEFE'' where empresa is null', t);
    end if;
  end loop;
end $$;

-- ── 4) Índices para el filtrado por empresa (tablas grandes) ──
create index if not exists idx_documentos_empresa       on public.documentos(empresa);
create index if not exists idx_clientes_empresa          on public.clientes(empresa);
create index if not exists idx_productos_empresa         on public.productos(empresa);
create index if not exists idx_abonos_empresa            on public.abonos(empresa);
create index if not exists idx_movimientos_banco_empresa on public.movimientos_banco(empresa);
create index if not exists idx_cotizaciones_empresa      on public.cotizaciones(empresa);


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260929210000_baterias_compartidas.sql                 ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Multiempresa — Baterías es COMPARTIDO (corrección)
-- ============================================================
-- En la Fase 0 (20260929190000) se separó baterías por empresa por
-- corazonada. Se corrige: el control de baterías va MEZCLADO entre
-- las dos empresas (stock, cambios y entregas se comparten), igual
-- que la ruta. Se le quita la etiqueta `empresa` que no va a usar.
--
-- No se edita la migración anterior (ya aplicada): esta la corrige.
-- Seguro de correr de más: 'if exists' / 'drop column if exists'.
-- ============================================================

do $$
declare
  t text;
  tablas text[] := array['ctrl_bat_tipos','ctrl_bat_cambios','ctrl_bat_entregas'];
begin
  foreach t in array tablas loop
    if exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
               where n.nspname='public' and c.relname=t and c.relkind='r') then
      execute format('alter table public.%I drop column if exists empresa', t);
    end if;
  end loop;
end $$;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260929220000_laml_nombre.sql                          ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Multiempresa — nombre corto de LAML
-- ============================================================
-- Mostrar "Luis Menocal" (sin la "A.") en el selector, el cuadrito de
-- la barra lateral y las etiquetas. La razón social completa para
-- facturar sigue siendo "Luis Alfonso Menocal Lezana".
-- Seguro de correr de más: solo actualiza esa fila.
-- ============================================================

update public.empresas set nombre = 'Luis Menocal' where codigo = 'LAML';


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20260929230000_empleados_planilla_empresa.sql           ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Multiempresa — Planilla SEPARADA por empresa
-- ============================================================
-- Juanjo pidió que empleados y planillas (y las prestaciones /
-- recibos especiales, que viven en el mismo módulo) vayan SEPARADOS
-- por empresa, no compartidos. Se les agrega la etiqueta `empresa`.
-- Todo lo existente queda como SEFE — no se mueve ni un dato.
--
-- Seguro de correr de más: 'if not exists' y default 'SEFE'.
-- ============================================================

do $$
declare
  t text;
  tablas text[] := array['empleados','planillas','recibos_especiales'];
begin
  foreach t in array tablas loop
    if exists (select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
               where n.nspname='public' and c.relname=t and c.relkind='r') then
      execute format('alter table public.%I add column if not exists empresa text not null default ''SEFE''', t);
      execute format('update public.%I set empresa=''SEFE'' where empresa is null', t);
    end if;
  end loop;
end $$;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261008000000_gasolina_empresa.sql                     ║
-- ╚══════════════════════════════════════════════════════════╝

-- Gasolina (control compartido): agregar columna 'empresa' para registrar
-- qué empresa pagó/consumió cada carga de combustible. El reporte sigue
-- siendo compartido (se ven las dos empresas), pero cada fila queda marcada.
-- Seguro de correr de más (if not exists).

alter table public.ctrl_gasolina
  add column if not exists empresa text not null default 'SEFE';


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261008010000_creditos_cliente_empresa.sql             ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Saldo a favor del cliente (creditos_cliente) — versión multiempresa
-- ============================================================
-- Reemplaza/complementa 20260820130000_creditos_cliente.sql (que nunca se
-- aplicó en Producción y era anterior al multiempresa). Crea la tabla con
-- la columna 'empresa' que el código ya usa, más RLS y el grant.
-- Al existir esta tabla, el navegador enciende solo el interruptor
-- _saldoFavorTabla y habilita el sobrepago (el excedente queda a favor).
-- Seguro de correr de más (if not exists / add column if not exists).
-- ============================================================

create table if not exists public.creditos_cliente (
  id            bigint generated by default as identity primary key,
  cliente_id    bigint,
  tipo          text not null default 'ingreso',   -- 'ingreso' | 'aplicacion'
  monto         numeric not null default 0,
  fecha         date,
  documento_id  bigint,
  no_recibo     text,
  metodo        text,
  referencia    text,
  cuenta_banco_id bigint,
  concepto      text,
  registrado_por text,
  registrado_el timestamptz default now(),
  anulado       boolean default false,
  motivo_anulacion text,
  empresa       text not null default 'SEFE'
);

-- Por si la tabla ya existía de una corrida vieja sin la columna.
alter table public.creditos_cliente
  add column if not exists empresa text not null default 'SEFE';

create index if not exists creditos_cliente_cliente_idx on public.creditos_cliente (cliente_id);

-- ── RLS: misma regla que las demás tablas operativas ──────────
alter table public.creditos_cliente enable row level security;

drop policy if exists sefe_leer on public.creditos_cliente;
create policy sefe_leer on public.creditos_cliente
  for select to authenticated
  using ((select public.sefe_activo()));

drop policy if exists sefe_crear on public.creditos_cliente;
create policy sefe_crear on public.creditos_cliente
  for insert to authenticated
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_editar on public.creditos_cliente;
create policy sefe_editar on public.creditos_cliente
  for update to authenticated
  using ((select public.sefe_puede_escribir()))
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_borrar on public.creditos_cliente;
create policy sefe_borrar on public.creditos_cliente
  for delete to authenticated
  using ((select public.sefe_es_admin()));

grant select, insert, update, delete on public.creditos_cliente to authenticated;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261102120000_vendedores_por_empresa.sql               ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Vendedores POR EMPRESA (separar el catálogo compartido)
-- ============================================================
-- Hasta ahora los vendedores estaban COMPARTIDOS entre SEFE y LAML
-- (ver 20260929190000_multiempresa_base.sql). Este cambio les agrega
-- la etiqueta `empresa` para que cada empresa vea solo los suyos en
-- los menús.
--
-- Convención:
--   · empresa = 'SEFE'  → se ve solo en SEFE
--   · empresa = 'LAML'  → se ve solo en LAML
--   · empresa = NULL    → COMPARTIDO: se ve en las dos (ej. Luis
--                         Menocal, WHATICKET, Julio Cruz, OFI2)
--
-- Ojo: la columna es NULLABLE a propósito (NULL = compartido). No se
-- pone DEFAULT: un vendedor sin etiqueta queda compartido, que es el
-- comportamiento de hoy (cero riesgo).
--
-- Las búsquedas por id en el sistema siguen usando la lista completa,
-- así que ningún documento histórico se rompe: todos siguen mostrando
-- el nombre del vendedor aunque sea de la otra empresa.
--
-- `vendedores` ya tiene RLS (ver 20260812030419_rls.sql): agregar una
-- columna no necesita políticas nuevas.
--
-- Seguro de correr de más: 'if not exists' + updates por id puntuales.
-- ============================================================

alter table public.vendedores add column if not exists empresa text;

-- Solo SEFE
update public.vendedores set empresa='SEFE' where id in (9, 10, 13);

-- Solo LAML
update public.vendedores set empresa='LAML' where id in (15, 16, 17);

-- Compartidos (se ven en las dos): se dejan en NULL.
update public.vendedores set empresa=null where id in (8, 11, 12, 14);


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261103120000_usuarios_puede_repartir.sql              ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Usuarios: bandera "puede repartir"
-- ============================================================
-- Nuevo modelo de entregas: cualquier USUARIO marcado "puede repartir"
-- (o de rol Piloto, que siempre puede) aparece en Despachos para
-- asignarle entregas, y cuando tiene al menos una entrega asignada se
-- le habilita el módulo "Mis entregas".
--
-- Por detrás se le sigue creando/vinculando su ficha de piloto
-- (usuarios.piloto_id), así el documento sigue guardando pilotoId y el
-- historial de entregas no se toca.
--
-- Seguro de correr de más: 'if not exists' + default false.
-- `usuarios` ya tiene RLS: agregar una columna no necesita políticas.
-- ============================================================

alter table public.usuarios
  add column if not exists puede_repartir boolean not null default false;

-- Los usuarios de rol Piloto que ya existen quedan como "puede repartir"
-- (es coherente: siempre pudieron). No es obligatorio — el código ya los
-- trata como repartidores por su rol — pero deja la bandera consistente.
update public.usuarios set puede_repartir = true
where rol = 'piloto' and puede_repartir is not true;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261105120000_ajustar_stock_atomico.sql                ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Ajuste ATÓMICO de stock (evita descuadres por carrera)
-- ============================================================
-- Antes, al mover stock, el navegador leía el stock en memoria, le
-- sumaba/restaba y guardaba el VALOR ABSOLUTO del producto. Si dos
-- operaciones (dos usuarios / pestañas / la sincronización en vivo)
-- tocaban el mismo producto casi al mismo tiempo, una pisaba a la otra
-- (lost update) y el stock quedaba descuadrado por ±1 (o lo que fuera).
--
-- Esta función hace el ajuste DIRECTO en la base como una sola
-- sentencia atómica (stock = stock + delta), así nunca se pisan dos
-- cambios, sin importar cuántos usuarios haya. Devuelve el stock real
-- resultante para que el navegador reconcilie su copia local.
--
-- security invoker (default): corre con los permisos del usuario que la
-- llama, respetando las políticas RLS de `productos` (sefe_editar).
--
-- Seguro de correr de más: 'create or replace' no duplica.
-- ============================================================

create or replace function public.sefe_ajustar_stock(
  p_id    bigint,
  p_delta numeric,
  p_campo text default 'stock'
) returns numeric
language plpgsql
as $$
declare
  nuevo numeric;
begin
  if p_campo = 'stock_cajas' then
    update public.productos
       set stock_cajas = coalesce(stock_cajas, 0) + p_delta
     where id = p_id
     returning stock_cajas into nuevo;
  else
    update public.productos
       set stock = coalesce(stock, 0) + p_delta
     where id = p_id
     returning stock into nuevo;
  end if;
  return nuevo;
end;
$$;

grant execute on function public.sefe_ajustar_stock(bigint, numeric, text) to authenticated;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261109120000_heredar_empresa_trigger.sql              ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Candado de empresa en la BASE (que no se vuelva a cruzar)
-- ============================================================
-- Problema recurrente: un registro de una empresa (ej. LAML) terminaba
-- guardado en la otra (SEFE). Ya se blindó el navegador (db.js deriva la
-- empresa del "padre") y los desplegables, pero hay caminos que NO pasan
-- por ese código:
--   · el backend FEL (Render) usa service_role y se salta el JS y la RLS;
--   · un SQL corrido a mano;
--   · cualquier función/feature nueva que inserte directo.
--
-- Este trigger pone el candado en la PROPIA base: cada vez que se inserta
-- o actualiza uno de estos registros, su columna `empresa` se fija SOLA a
-- la del padre, buscándolo por id. Así la empresa de un hijo SIEMPRE es la
-- de su padre, sin importar quién ni cómo lo escriba.
--
--   documento      ← cliente        (cliente_id)
--   cotización     ← cliente        (cliente_id)
--   saldo a favor  ← cliente        (cliente_id)
--   compra         ← proveedor      (proveedor_id)
--   pago proveedor ← compra         (compra_id)
--   abono          ← documento      (documento_id)
--   cobro en ruta  ← documento      (documento_id)
--   movimiento     ← cuenta         (cuenta_id)
--
-- Reglas:
--   · Si el padre se resuelve y tiene empresa, ESA manda (pisa lo que vino).
--   · Si el padre no se encuentra, o es "compartido" (una cuenta de banco
--     sin empresa, que sirve a las dos), se respeta la empresa que traía.
--   · Si aun así no hay empresa, cae en 'SEFE' (como fue siempre).
--
-- Consecuencia práctica (buena): para mover un registro de empresa NO se
-- cambia `empresa` a mano (el trigger lo revierte), se cambia el PADRE
-- (ej. repuntar una compra al proveedor de la otra empresa). Es justo lo
-- que evita cruces.
--
-- security definer: el trigger lee las tablas padre saltando la RLS, así
-- siempre resuelve el padre aunque la RLS lo ocultara al usuario. No corre
-- SQL dinámico ni usa datos del usuario, solo lee una columna por id.
--
-- Seguro de correr de más: 'create or replace' y 'drop trigger if exists'
-- no duplican nada.
-- ============================================================

create or replace function public.sefe_heredar_empresa()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_emp text;
begin
  if TG_TABLE_NAME = 'documentos' then
    select c.empresa into v_emp from clientes c where c.id = NEW.cliente_id;
  elsif TG_TABLE_NAME = 'cotizaciones' then
    select c.empresa into v_emp from clientes c where c.id = NEW.cliente_id;
  elsif TG_TABLE_NAME = 'creditos_cliente' then
    select c.empresa into v_emp from clientes c where c.id = NEW.cliente_id;
  elsif TG_TABLE_NAME = 'compras' then
    select p.empresa into v_emp from proveedores p where p.id = NEW.proveedor_id;
  elsif TG_TABLE_NAME = 'pagos_proveedor' then
    select co.empresa into v_emp from compras co where co.id = NEW.compra_id;
  elsif TG_TABLE_NAME = 'abonos' then
    select d.empresa into v_emp from documentos d where d.id = NEW.documento_id;
  elsif TG_TABLE_NAME = 'cobros_ruta' then
    select d.empresa into v_emp from documentos d where d.id = NEW.documento_id;
  elsif TG_TABLE_NAME = 'movimientos_banco' then
    select cu.empresa into v_emp from cuentas_banco cu where cu.id = NEW.cuenta_id;
  end if;

  if v_emp is not null then
    NEW.empresa := v_emp;                 -- la del padre manda
  elsif NEW.empresa is null then
    NEW.empresa := 'SEFE';                -- último recurso
  end if;                                 -- si no, se respeta lo que vino
  return NEW;
end;
$$;

-- Enganchar el candado en cada tabla hija (antes de insertar o actualizar)
drop trigger if exists trg_heredar_empresa on public.documentos;
create trigger trg_heredar_empresa before insert or update on public.documentos
  for each row execute function public.sefe_heredar_empresa();

drop trigger if exists trg_heredar_empresa on public.cotizaciones;
create trigger trg_heredar_empresa before insert or update on public.cotizaciones
  for each row execute function public.sefe_heredar_empresa();

drop trigger if exists trg_heredar_empresa on public.creditos_cliente;
create trigger trg_heredar_empresa before insert or update on public.creditos_cliente
  for each row execute function public.sefe_heredar_empresa();

drop trigger if exists trg_heredar_empresa on public.compras;
create trigger trg_heredar_empresa before insert or update on public.compras
  for each row execute function public.sefe_heredar_empresa();

drop trigger if exists trg_heredar_empresa on public.pagos_proveedor;
create trigger trg_heredar_empresa before insert or update on public.pagos_proveedor
  for each row execute function public.sefe_heredar_empresa();

drop trigger if exists trg_heredar_empresa on public.abonos;
create trigger trg_heredar_empresa before insert or update on public.abonos
  for each row execute function public.sefe_heredar_empresa();

drop trigger if exists trg_heredar_empresa on public.cobros_ruta;
create trigger trg_heredar_empresa before insert or update on public.cobros_ruta
  for each row execute function public.sefe_heredar_empresa();

drop trigger if exists trg_heredar_empresa on public.movimientos_banco;
create trigger trg_heredar_empresa before insert or update on public.movimientos_banco
  for each row execute function public.sefe_heredar_empresa();


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261124120000_candado_mezcla_empresa.sql               ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Candado 2: NO mezclar empresas dentro de un registro
-- ============================================================
-- El candado 1 (20261109120000_heredar_empresa_trigger.sql) hace que cada
-- registro tome la empresa de su "padre" (documento ← cliente, compra ←
-- proveedor, abono ← documento…). Eso no alcanza cuando el padre quedó mal
-- elegido: PED-2781 se creó en LAML pero con el cliente "SEFE, S.A." de
-- SEFE y un producto de LAML → un pedido de SEFE con inventario de LAML.
--
-- Este candado RECHAZA (no corrige) cualquier registro que mezcle empresas,
-- venga de donde venga (navegador, backend FEL con service_role, SQL a mano):
--
--   documentos / cotizaciones / compras:
--     todos los productos de `items` tienen que ser de la MISMA empresa
--     que el registro.
--   abonos / pagos_proveedor / creditos_cliente:
--     la cuenta de banco (cuenta_banco_id) tiene que ser de la MISMA
--     empresa que el registro.
--
-- Solo revisa cuando se crea el registro o cuando cambian los productos,
-- la empresa o la cuenta. Editar otras cosas (estado, certificación FEL,
-- anulación, entrega…) de un registro viejo NUNCA se bloquea, aunque ese
-- registro ya estuviera mezclado de antes.
--
-- Corre DESPUÉS del candado 1 (los triggers BEFORE corren por orden
-- alfabético: trg_heredar_empresa < trg_validar_mezcla_empresa), así ve la
-- empresa ya heredada del padre.
--
-- El mensaje empieza con "Cruce de empresa:" — el navegador lo reconoce
-- (_avisoCandadoEmpresa en db.js) y lo muestra en pantalla.
--
-- security definer: lee productos y cuentas_banco saltando la RLS para
-- poder validar siempre. No usa SQL dinámico.
-- Seguro de correr de más: 'create or replace' y 'drop trigger if exists'.
-- ============================================================

create or replace function public.sefe_validar_mezcla_empresa()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_revisar  boolean;
  v_cod      text;
  v_emp_prod text;
  v_emp_cta  text;
begin
  if TG_TABLE_NAME in ('documentos', 'cotizaciones', 'compras') then
    if TG_OP = 'INSERT' then
      v_revisar := true;
    else
      v_revisar := (to_jsonb(NEW.items) is distinct from to_jsonb(OLD.items))
                or (NEW.empresa is distinct from OLD.empresa);
    end if;

    if v_revisar and NEW.items is not null
       and jsonb_typeof(to_jsonb(NEW.items)) = 'array' then
      select p.codigo, p.empresa
        into v_cod, v_emp_prod
        from jsonb_array_elements(to_jsonb(NEW.items)) it
        join productos p on p.id::text = it->>'id'
       where p.empresa is distinct from NEW.empresa
       limit 1;

      if v_cod is not null then
        raise exception 'Cruce de empresa: el producto % es de % y este registro es de %. No se guardó.',
          v_cod, v_emp_prod, NEW.empresa
          using errcode = 'check_violation';
      end if;
    end if;

  elsif TG_TABLE_NAME in ('abonos', 'pagos_proveedor', 'creditos_cliente') then
    if NEW.cuenta_banco_id is not null
       and (TG_OP = 'INSERT'
            or NEW.cuenta_banco_id is distinct from OLD.cuenta_banco_id
            or NEW.empresa is distinct from OLD.empresa) then
      select cb.empresa into v_emp_cta
        from cuentas_banco cb
       where cb.id = NEW.cuenta_banco_id;

      if v_emp_cta is not null and v_emp_cta <> NEW.empresa then
        raise exception 'Cruce de empresa: la cuenta de banco es de % y este registro es de %. No se guardó.',
          v_emp_cta, NEW.empresa
          using errcode = 'check_violation';
      end if;
    end if;
  end if;

  return NEW;
end;
$$;

drop trigger if exists trg_validar_mezcla_empresa on public.documentos;
create trigger trg_validar_mezcla_empresa before insert or update on public.documentos
  for each row execute function public.sefe_validar_mezcla_empresa();

drop trigger if exists trg_validar_mezcla_empresa on public.cotizaciones;
create trigger trg_validar_mezcla_empresa before insert or update on public.cotizaciones
  for each row execute function public.sefe_validar_mezcla_empresa();

drop trigger if exists trg_validar_mezcla_empresa on public.compras;
create trigger trg_validar_mezcla_empresa before insert or update on public.compras
  for each row execute function public.sefe_validar_mezcla_empresa();

drop trigger if exists trg_validar_mezcla_empresa on public.abonos;
create trigger trg_validar_mezcla_empresa before insert or update on public.abonos
  for each row execute function public.sefe_validar_mezcla_empresa();

drop trigger if exists trg_validar_mezcla_empresa on public.pagos_proveedor;
create trigger trg_validar_mezcla_empresa before insert or update on public.pagos_proveedor
  for each row execute function public.sefe_validar_mezcla_empresa();

drop trigger if exists trg_validar_mezcla_empresa on public.creditos_cliente;
create trigger trg_validar_mezcla_empresa before insert or update on public.creditos_cliente
  for each row execute function public.sefe_validar_mezcla_empresa();


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261124180000_entregas_evidencia.sql                   ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Prueba de entrega: firma y foto APARTE de la factura
-- ============================================================
-- Desde ahora, en TODA entrega (efectivo, cheque, contraseña o crédito)
-- el piloto pide la firma de quien recibe, su nombre y, si quiere, una
-- foto. La firma (PNG) y la foto (JPG) pesan: si se guardaran dentro de
-- documentos.entrega_info, se bajarían en CADA login junto con todas las
-- facturas (el mismo problema que ya tuvieron los PDF). Por eso van en
-- esta tabla aparte, una fila por documento, y se leen sólo al abrir el
-- comprobante de entrega de esa factura.
--
-- No lleva columna `empresa`: cuelga de su documento (documento_id) y
-- sólo se lee por ese id, así que la empresa es la del documento.
--
-- Incluye SUS POLÍTICAS RLS (el proyecto tiene RLS activo: una tabla sin
-- políticas queda cerrada al navegador). Mismo modelo que las demás.
-- Las FOTOS se borran solas al mes (ver abajo, purga diaria): pesan ~150 KB
-- cada una y la base se llenaría de fotos. La firma y el nombre de quien
-- recibió se quedan para siempre (pesan poco y son la prueba de entrega).
--
-- Seguro de correr de más: 'if not exists' / 'drop policy if exists' /
-- reprogramar la tarea de cero.
-- ============================================================

create table if not exists public.entregas_evidencia (
  documento_id   bigint primary key references public.documentos(id) on delete cascade,
  firma          text,        -- PNG (data URL) de la firma de quien recibe
  foto           text,        -- JPG (data URL), opcional; el navegador ya la achica
  recibe         text,        -- nombre de quien recibió
  registrado_por text,
  registrado_el  timestamptz not null default now()
);

alter table public.entregas_evidencia enable row level security;

drop policy if exists sefe_leer   on public.entregas_evidencia;
create policy sefe_leer   on public.entregas_evidencia for select to authenticated
  using ((select public.sefe_activo()));

drop policy if exists sefe_crear  on public.entregas_evidencia;
create policy sefe_crear  on public.entregas_evidencia for insert to authenticated
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_editar on public.entregas_evidencia;
create policy sefe_editar on public.entregas_evidencia for update to authenticated
  using ((select public.sefe_puede_escribir()))
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_borrar on public.entregas_evidencia;
create policy sefe_borrar on public.entregas_evidencia for delete to authenticated
  using ((select public.sefe_es_admin()));

grant select, insert, update, delete on public.entregas_evidencia to authenticated;


-- ── Fotos: se borran solas después de 1 mes ──────────────────
-- Sólo vacía la columna `foto`; la firma, el nombre de quien recibió y la
-- fecha se quedan. Devuelve cuántas fotos borró.
create or replace function public.sefe_purgar_fotos_entrega(retener_dias int default 30)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  borradas integer;
begin
  update public.entregas_evidencia
     set foto = null
   where foto is not null
     and registrado_el < now() - make_interval(days => greatest(retener_dias, 1));
  get diagnostics borradas = row_count;
  return borradas;
end;
$$;

-- Que NO la pueda ejecutar la app ni nadie con la anon key.
revoke all on function public.sefe_purgar_fotos_entrega(int) from public, anon, authenticated;

-- Programarla todos los días a las 03:30 de Guatemala (09:30 UTC: pg_cron
-- usa hora UTC). Diaria, para que cada foto dure su mes y no hasta fin de mes.
create extension if not exists pg_cron;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    if exists (select 1 from cron.job where jobname = 'sefe_purga_fotos_entrega') then
      perform cron.unschedule('sefe_purga_fotos_entrega');
    end if;
    perform cron.schedule(
      'sefe_purga_fotos_entrega',
      '30 9 * * *',                                 -- 09:30 UTC = 03:30 Guatemala
      'select public.sefe_purgar_fotos_entrega(30);'
    );
    raise notice 'Purga de fotos de entrega programada: diaria 03:30 Guatemala (retención 30 días).';
  else
    raise notice 'pg_cron no está disponible: activá la extensión y volvé a correr esta migración.';
  end if;
end $$;

-- VERIFICACIÓN:
--   select jobname, schedule, command from cron.job where jobname = 'sefe_purga_fotos_entrega';


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261125150000_paradas_ruta_motivo.sql                  ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Motivo de las paradas manuales de ruta (Despachos)
-- ============================================================
-- Cada parada que se agrega a la ruta del piloto lleva un motivo:
-- Recolecta, Entrega, Instalación u Otro. Lo elige el navegador
-- (PARADA_MOTIVOS en js/app-10.js). Las paradas viejas quedan sin
-- motivo (null) y se siguen viendo igual.
-- Seguro de correr de más: 'if not exists'.
-- ============================================================

alter table public.paradas_ruta add column if not exists motivo text;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261125180000_paradas_evidencia.sql                    ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Evidencia de las paradas manuales de ruta
-- ============================================================
-- Antes, una parada (recolecta, entrega, instalación, banco…) se cerraba
-- con "Marcar hecha" sin pedir nada. Ahora el repartidor deja:
--   · resultado / comentario y quién lo atendió  → paradas_ruta.hecha_info
--   · firma y foto (opcional)                     → paradas_evidencia
-- También "No se pudo hacer" (motivo + comentario) queda en hecha_info.
--
-- La firma y la foto van en una tabla APARTE (igual que entregas_evidencia)
-- para no bajarlas en cada login. Las FOTOS se borran solas al mes con la
-- misma purga diaria de las entregas (se amplía para incluir paradas).
-- Seguro de correr de más: 'if not exists' / 'create or replace'.
-- ============================================================

alter table public.paradas_ruta add column if not exists hecha_info jsonb;

create table if not exists public.paradas_evidencia (
  parada_id      bigint primary key references public.paradas_ruta(id) on delete cascade,
  firma          text,        -- PNG (data URL) de la firma de quien atendió
  foto           text,        -- JPG (data URL), opcional; el navegador ya la achica
  atendio        text,        -- nombre de quien atendió
  registrado_por text,
  registrado_el  timestamptz not null default now()
);

alter table public.paradas_evidencia enable row level security;

drop policy if exists sefe_leer   on public.paradas_evidencia;
create policy sefe_leer   on public.paradas_evidencia for select to authenticated
  using ((select public.sefe_activo()));

drop policy if exists sefe_crear  on public.paradas_evidencia;
create policy sefe_crear  on public.paradas_evidencia for insert to authenticated
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_editar on public.paradas_evidencia;
create policy sefe_editar on public.paradas_evidencia for update to authenticated
  using ((select public.sefe_puede_escribir()))
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_borrar on public.paradas_evidencia;
create policy sefe_borrar on public.paradas_evidencia for delete to authenticated
  using ((select public.sefe_es_admin()));

grant select, insert, update, delete on public.paradas_evidencia to authenticated;

-- ── Fotos: la purga diaria (ya programada a las 03:30 Guatemala) ahora
-- también vacía las fotos de paradas de más de 1 mes. Firma, nombre y
-- fecha se quedan. Devuelve cuántas fotos borró en total.
create or replace function public.sefe_purgar_fotos_entrega(retener_dias int default 30)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  borradas  integer;
  borradas2 integer := 0;
begin
  update public.entregas_evidencia
     set foto = null
   where foto is not null
     and registrado_el < now() - make_interval(days => greatest(retener_dias, 1));
  get diagnostics borradas = row_count;

  if to_regclass('public.paradas_evidencia') is not null then
    update public.paradas_evidencia
       set foto = null
     where foto is not null
       and registrado_el < now() - make_interval(days => greatest(retener_dias, 1));
    get diagnostics borradas2 = row_count;
  end if;

  return borradas + borradas2;
end;
$$;

revoke all on function public.sefe_purgar_fotos_entrega(int) from public, anon, authenticated;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261125200000_cuadres_ruta.sql                         ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Cuadre de repartidores (cierre del día)
-- ============================================================
-- Cada día, logística cuadra con cada repartidor lo que tiene que
-- entregar: efectivo, cheques, boletas, contraseñas, facturas firmadas,
-- lo que regresa sin entregar y lo recogido en recolectas.
-- Cada cosa se marca "Recibido" en su propio registro (cobros_ruta,
-- documentos.entrega_info, paradas_ruta.hecha_info). Esta tabla guarda
-- el CIERRE del cuadre: quién lo recibió, cuándo, el efectivo contado,
-- la diferencia y una foto (resumen) de lo que se cuadró.
-- Un cuadre por repartidor y por día.
-- Seguro de correr de más: 'if not exists' / 'drop policy if exists'.
-- ============================================================

create table if not exists public.cuadres_ruta (
  id               bigint generated by default as identity primary key,
  piloto_id        bigint,
  piloto_nombre    text,
  fecha            date not null,
  resumen          jsonb,            -- lo que se cuadró (items y montos)
  efectivo_esperado numeric(12,2),
  efectivo_contado  numeric(12,2),
  diferencia       numeric(12,2),
  nota             text,
  cerrado_por      text,
  cerrado_el       timestamptz not null default now(),
  unique (piloto_id, fecha)
);

alter table public.cuadres_ruta enable row level security;

drop policy if exists sefe_leer   on public.cuadres_ruta;
create policy sefe_leer   on public.cuadres_ruta for select to authenticated
  using ((select public.sefe_activo()));

drop policy if exists sefe_crear  on public.cuadres_ruta;
create policy sefe_crear  on public.cuadres_ruta for insert to authenticated
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_editar on public.cuadres_ruta;
create policy sefe_editar on public.cuadres_ruta for update to authenticated
  using ((select public.sefe_puede_escribir()))
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_borrar on public.cuadres_ruta;
create policy sefe_borrar on public.cuadres_ruta for delete to authenticated
  using ((select public.sefe_es_admin()));

grant select, insert, update, delete on public.cuadres_ruta to authenticated;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261126120000_tienda_en_linea.sql                      ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Tienda en línea (fase 1: catálogo + carrito + pedido web)
-- ============================================================
-- La tienda (sistema.se-fe.com/tienda/) es PÚBLICA: la ve gente sin
-- usuario del sistema. Por eso NO lee las tablas directo (la RLS las
-- tiene cerradas para quien no es usuario activo): todo pasa por
-- funciones `tienda_*` que devuelven sólo lo que se puede mostrar
-- (nunca costos, proveedores ni existencias exactas) y que calculan
-- los precios EN LA BASE (el navegador del comprador no decide precios).
--
-- Tienda unificada: SEFE y LAML tienen productos con el mismo código.
-- La tienda muestra UNA ficha por código. El pedido web entra SIN
-- empresa a `pedidos_web`; adentro del sistema alguien decide qué
-- empresa lo vende y ahí se convierte en un pedido normal (PED-…).
--
-- Precio que ve el comprador:
--   · público: el precio de lista (si el código está en las dos
--     empresas con precio distinto, el más alto);
--   · cliente con acceso: su precio especial si lo tiene, si no el
--     precio de lista de SU empresa, y si no el de la otra.
--
-- La tienda nace APAGADA (ajustes.tienda.activa = false). Se enciende
-- desde el sistema: Tienda en línea → Configuración.
--
-- Seguro de correr de más: 'if not exists' / 'create or replace' /
-- 'drop policy if exists' / 'on conflict do nothing'.
-- ============================================================

-- ── 1) Productos: datos para la tienda ───────────────────────
alter table public.productos add column if not exists imagen_url text;
alter table public.productos add column if not exists tienda_oculto boolean not null default false;
alter table public.productos add column if not exists tienda_descripcion text;

-- ── 2) Pedidos que entran por la tienda ──────────────────────
create table if not exists public.pedidos_web (
  id               bigint generated by default as identity primary key,
  creado           timestamptz not null default now(),
  estado           text not null default 'nuevo',   -- nuevo | convertido | rechazado
  cliente_id       bigint,                          -- si compró con su acceso de cliente
  nombre           text not null,
  nit              text,
  telefono         text,
  email            text,
  direccion        text,
  notas            text,
  forma_pago       text,                            -- transferencia | contra_entrega | credito
  items            jsonb not null,                  -- [{codigo,nombre,unidad,precio,cantidad}]
  total            numeric(12,2) not null,
  empresa_asignada text,                            -- la que se eligió al convertir
  pedidos_ids      jsonb,                           -- ids de los PED creados
  atendido_por     text,
  atendido_el      timestamptz,
  motivo_rechazo   text,
  ip               text
);
create index if not exists pedidos_web_estado_idx on public.pedidos_web (estado, creado desc);
create index if not exists pedidos_web_ip_idx on public.pedidos_web (ip, creado);

alter table public.pedidos_web enable row level security;

drop policy if exists sefe_leer   on public.pedidos_web;
create policy sefe_leer   on public.pedidos_web for select to authenticated
  using ((select public.sefe_activo()));
-- Crear: sólo por la función tienda_crear_pedido (no hay política de insert).
drop policy if exists sefe_editar on public.pedidos_web;
create policy sefe_editar on public.pedidos_web for update to authenticated
  using ((select public.sefe_puede_escribir()))
  with check ((select public.sefe_puede_escribir()));
drop policy if exists sefe_borrar on public.pedidos_web;
create policy sefe_borrar on public.pedidos_web for delete to authenticated
  using ((select public.sefe_es_admin()));

revoke all on public.pedidos_web from anon;
grant select, update, delete on public.pedidos_web to authenticated;

-- ── 3) Acceso de clientes a la tienda (NIT + clave) ──────────
-- La clave se guarda cifrada (bcrypt). El personal sólo puede ver QUIÉN
-- tiene acceso, nunca la clave ni su hash.
create table if not exists public.tienda_accesos (
  cliente_id      bigint primary key,
  clave_hash      text not null,
  intentos        integer not null default 0,
  bloqueado_hasta timestamptz,
  creado          timestamptz not null default now(),
  creado_por      text
);
alter table public.tienda_accesos enable row level security;
drop policy if exists sefe_leer on public.tienda_accesos;
create policy sefe_leer on public.tienda_accesos for select to authenticated
  using ((select public.sefe_activo()));
revoke all on public.tienda_accesos from anon, authenticated;
grant select (cliente_id, creado, creado_por) on public.tienda_accesos to authenticated;

-- Sesiones de clientes en la tienda. Nadie las lee desde el navegador.
create table if not exists public.tienda_sesiones (
  token_hash text primary key,
  cliente_id bigint not null,
  creada     timestamptz not null default now(),
  vence      timestamptz not null
);
alter table public.tienda_sesiones enable row level security;
revoke all on public.tienda_sesiones from anon, authenticated;

-- ── 4) Configuración de la tienda (nace apagada) ─────────────
insert into public.ajustes (clave, valor)
values ('tienda', '{"activa":false,"mostrarAgotados":false,"whatsapp":"","pedidoMinimo":0,"aviso":""}'::jsonb)
on conflict (clave) do nothing;

create or replace function public.tienda__config()
returns jsonb
language sql stable security definer
set search_path = public, pg_temp
as $$
  select '{"activa":false,"mostrarAgotados":false,"whatsapp":"","pedidoMinimo":0,"aviso":""}'::jsonb
         || coalesce((
              select case when jsonb_typeof(a.valor) = 'string' then (a.valor #>> '{}')::jsonb else a.valor end
                from ajustes a where a.clave = 'tienda'), '{}'::jsonb)
$$;

-- Cliente dueño de un token de sesión (null si no hay o venció).
create or replace function public.tienda__cliente_de(p_token text)
returns bigint
language sql stable security definer
set search_path = public, pg_temp
as $$
  select s.cliente_id
    from tienda_sesiones s
    join clientes c on c.id = s.cliente_id and c.activo
   where p_token is not null and length(p_token) >= 32
     and s.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
     and s.vence > now()
$$;

-- ── 5) Catálogo unificado (una ficha por código) ─────────────
-- `tope` = lo más que se puede pedir de ese código (lo que hay en la
-- empresa que más tiene). No sale del servidor tal cual: el catálogo
-- sólo dice si hay o no, y hasta cuánto deja pedir.
create or replace function public.tienda__productos(p_cliente_id bigint)
returns table (codigo text, nombre text, marca text, categoria text, unidad text,
               imagen text, descripcion text, precio numeric, tope numeric)
language sql stable security definer
set search_path = public, pg_temp
as $$
  with cli as (
    select c.empresa, coalesce(c.precios, '{}'::jsonb) as precios
      from clientes c where c.id = p_cliente_id and c.activo
  ),
  base as (
    select upper(trim(p.codigo)) as cod, p.id, p.nombre, p.marca, p.categoria, p.unidad,
           p.imagen_url, p.tienda_descripcion, p.precio as lista, p.empresa,
           greatest(case when p.tipo_empaque = 'caja_unidad' then coalesce(p.stock_cajas, 0)
                         else coalesce(p.stock, 0) end, 0) as disp,
           coalesce(p.empresa = (select empresa from cli), false) as es_mia,
           (select case when jsonb_typeof(cli.precios -> (p.id::text)) = 'number'
                        then (cli.precios ->> (p.id::text))::numeric end
              from cli) as especial
      from productos p
     where p.activo
       and not coalesce(p.tienda_oculto, false)
       and coalesce(p.precio, 0) > 0
       and coalesce(trim(p.codigo), '') <> ''
       and lower(coalesce(p.categoria, '')) <> 'servicios'
  ),
  agg as (
    select cod,
           max(disp) as tope,
           max(lista) as precio_max,
           max(lista) filter (where es_mia) as precio_mia,
           max(especial) filter (where es_mia and especial > 0) as precio_esp,
           max(imagen_url) as imagen,
           max(nullif(trim(categoria), '')) as categoria,
           max(nullif(trim(marca), '')) as marca,
           max(nullif(trim(tienda_descripcion), '')) as descripcion
      from base group by cod
  ),
  ficha as (
    select distinct on (cod) cod, nombre, unidad
      from base order by cod, (empresa <> 'SEFE'), id
  )
  select a.cod, f.nombre, a.marca, a.categoria, f.unidad, a.imagen, a.descripcion,
         round(coalesce(a.precio_esp, a.precio_mia, a.precio_max), 2), a.tope
    from agg a join ficha f using (cod)
$$;

-- Lo que baja la página de la tienda.
create or replace function public.tienda_catalogo(p_token text default null)
returns jsonb
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  v_cfg   jsonb := tienda__config();
  v_previa boolean := coalesce(sefe_activo(), false);  -- personal del sistema: vista previa
  v_cli   bigint;
  v_cliente jsonb;
  v_prods jsonb;
begin
  if not coalesce((v_cfg->>'activa')::boolean, false) and not v_previa then
    return jsonb_build_object('ok', true, 'activa', false);
  end if;

  v_cli := tienda__cliente_de(p_token);
  if v_cli is not null then
    select jsonb_build_object('nombre', c.nombre, 'nit', c.nit,
                              'direccion', coalesce(nullif(c.direccion_entrega, ''), c.direccion),
                              'email', c.email, 'credito', coalesce(c.tiempo_credito, 0))
      into v_cliente from clientes c where c.id = v_cli;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'c', t.codigo, 'n', t.nombre, 'm', t.marca, 'g', t.categoria, 'u', t.unidad,
           'i', t.imagen, 'd', t.descripcion, 'p', t.precio,
           'x', least(t.tope, 500)) order by t.nombre), '[]'::jsonb)
    into v_prods
    from tienda__productos(v_cli) t
   where t.tope > 0 or coalesce((v_cfg->>'mostrarAgotados')::boolean, false);

  return jsonb_build_object(
    'ok', true, 'activa', true,
    'previa', not coalesce((v_cfg->>'activa')::boolean, false),
    'whatsapp', coalesce(v_cfg->>'whatsapp', ''),
    'pedidoMinimo', coalesce((v_cfg->>'pedidoMinimo')::numeric, 0),
    'aviso', coalesce(v_cfg->>'aviso', ''),
    'cliente', v_cliente,
    'productos', v_prods);
end $$;

-- ── 6) Entrar / salir como cliente ───────────────────────────
-- Devuelve {ok:false,error} en vez de lanzar error, para que el conteo
-- de intentos fallidos SÍ quede guardado.
create or replace function public.tienda_entrar(p_nit text, p_clave text)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_nit   text := upper(regexp_replace(coalesce(p_nit, ''), '[^0-9A-Za-z]', '', 'g'));
  v_cli   bigint;
  v_nombre text;
  v_token text;
begin
  if not coalesce((tienda__config()->>'activa')::boolean, false) and not coalesce(sefe_activo(), false) then
    return jsonb_build_object('ok', false, 'error', 'La tienda no está disponible.');
  end if;
  if length(v_nit) < 3 or length(coalesce(p_clave, '')) < 4 or length(p_clave) > 72 then
    return jsonb_build_object('ok', false, 'error', 'NIT o clave incorrectos.');
  end if;

  if exists (select 1 from tienda_accesos a join clientes c on c.id = a.cliente_id
              where upper(regexp_replace(coalesce(c.nit, ''), '[^0-9A-Za-z]', '', 'g')) = v_nit
                and a.bloqueado_hasta > now()) then
    return jsonb_build_object('ok', false, 'error', 'Demasiados intentos. Probá de nuevo en 15 minutos.');
  end if;

  select c.id, c.nombre into v_cli, v_nombre
    from tienda_accesos a join clientes c on c.id = a.cliente_id and c.activo
   where upper(regexp_replace(coalesce(c.nit, ''), '[^0-9A-Za-z]', '', 'g')) = v_nit
     and a.clave_hash = extensions.crypt(p_clave, a.clave_hash)
   order by c.id limit 1;

  if v_cli is null then
    update tienda_accesos a
       set intentos = a.intentos + 1,
           bloqueado_hasta = case when a.intentos + 1 >= 8 then now() + interval '15 minutes' else a.bloqueado_hasta end
      from clientes c
     where c.id = a.cliente_id
       and upper(regexp_replace(coalesce(c.nit, ''), '[^0-9A-Za-z]', '', 'g')) = v_nit;
    return jsonb_build_object('ok', false, 'error', 'NIT o clave incorrectos.');
  end if;

  update tienda_accesos set intentos = 0, bloqueado_hasta = null where cliente_id = v_cli;
  delete from tienda_sesiones where vence < now();
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into tienda_sesiones (token_hash, cliente_id, vence)
  values (encode(sha256(convert_to(v_token, 'UTF8')), 'hex'), v_cli, now() + interval '30 days');
  return jsonb_build_object('ok', true, 'token', v_token, 'nombre', v_nombre);
end $$;

create or replace function public.tienda_salir(p_token text)
returns jsonb
language sql security definer
set search_path = public, pg_temp
as $$
  with b as (delete from tienda_sesiones
              where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex')
              returning 1)
  select jsonb_build_object('ok', true)
$$;

-- ── 7) Crear el pedido web ───────────────────────────────────
-- Los precios y el total se calculan acá; del navegador sólo se toman
-- códigos y cantidades.
create or replace function public.tienda_crear_pedido(p_pedido jsonb, p_token text default null)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
declare
  v_cfg   jsonb := tienda__config();
  v_ip    text;
  v_cli   bigint;
  v_c     record;
  v_nombre text; v_nit text; v_tel text; v_email text; v_dir text; v_notas text; v_pago text;
  v_items jsonb; v_total numeric; v_n integer; v_malo text; v_id bigint;
begin
  if not coalesce((v_cfg->>'activa')::boolean, false) then
    return jsonb_build_object('ok', false, 'error', 'La tienda no está recibiendo pedidos en este momento.');
  end if;
  if p_pedido is null or jsonb_typeof(p_pedido) <> 'object'
     or jsonb_typeof(p_pedido->'items') is distinct from 'array' then
    return jsonb_build_object('ok', false, 'error', 'Pedido inválido.');
  end if;

  begin
    v_ip := nullif(trim(split_part(coalesce(current_setting('request.headers', true)::json->>'x-forwarded-for', ''), ',', 1)), '');
  exception when others then v_ip := null; end;
  if v_ip is not null and (select count(*) from pedidos_web where ip = v_ip and creado > now() - interval '1 hour') >= 6 then
    return jsonb_build_object('ok', false, 'error', 'Ya enviaste varios pedidos hace poco. Esperá un rato o escribinos.');
  end if;
  if (select count(*) from pedidos_web where creado > now() - interval '1 day') >= 400 then
    return jsonb_build_object('ok', false, 'error', 'No podemos recibir más pedidos por hoy. Escribinos, por favor.');
  end if;

  -- v_c arranca vacío (comprador sin acceso de cliente).
  select null::text as nombre, null::text as nit, null::text as email, null::text as dir, 0 as credito into v_c;
  v_cli := tienda__cliente_de(p_token);
  if v_cli is not null then
    select c.nombre, c.nit, c.email, coalesce(nullif(c.direccion_entrega, ''), c.direccion) as dir,
           coalesce(c.tiempo_credito, 0) as credito
      into v_c from clientes c where c.id = v_cli;
  end if;

  v_nombre := left(trim(coalesce(nullif(trim(p_pedido->>'nombre'), ''), v_c.nombre, '')), 120);
  v_nit    := left(upper(trim(coalesce(nullif(trim(p_pedido->>'nit'), ''), v_c.nit, 'CF'))), 20);
  v_tel    := left(regexp_replace(coalesce(p_pedido->>'telefono', ''), '[^0-9+]', '', 'g'), 16);
  v_email  := left(trim(coalesce(nullif(trim(p_pedido->>'email'), ''), v_c.email, '')), 120);
  v_dir    := left(trim(coalesce(nullif(trim(p_pedido->>'direccion'), ''), v_c.dir, '')), 300);
  v_notas  := left(trim(coalesce(p_pedido->>'notas', '')), 500);
  v_pago   := coalesce(p_pedido->>'formaPago', '');

  if length(v_nombre) < 2 then return jsonb_build_object('ok', false, 'error', 'Escribí tu nombre.'); end if;
  if length(regexp_replace(v_tel, '[^0-9]', '', 'g')) < 8 then return jsonb_build_object('ok', false, 'error', 'Escribí un teléfono válido (8 dígitos).'); end if;
  if length(v_dir) < 5 then return jsonb_build_object('ok', false, 'error', 'Escribí la dirección de entrega.'); end if;
  if v_pago not in ('transferencia', 'contra_entrega', 'credito') then
    return jsonb_build_object('ok', false, 'error', 'Elegí la forma de pago.');
  end if;
  if v_pago = 'credito' and coalesce(v_c.credito, 0) <= 0 then
    return jsonb_build_object('ok', false, 'error', 'El pago a crédito es sólo para clientes con crédito autorizado.');
  end if;

  v_n := jsonb_array_length(p_pedido->'items');
  if v_n < 1 or v_n > 80 then
    return jsonb_build_object('ok', false, 'error', 'El carrito está vacío o tiene demasiados productos.');
  end if;

  -- Cantidades: enteras y positivas.
  if exists (select 1 from jsonb_array_elements(p_pedido->'items') it
              where coalesce(it->>'c', '') = ''
                 or coalesce(it->>'q', '') !~ '^[0-9]{1,4}$'
                 or (it->>'q')::int < 1) then
    return jsonb_build_object('ok', false, 'error', 'Hay una cantidad inválida en el carrito.');
  end if;

  with pedido as (
    select upper(trim(it->>'c')) as cod, sum((it->>'q')::int) as cant
      from jsonb_array_elements(p_pedido->'items') it group by 1
  ),
  cruce as (
    select pe.cod, pe.cant, t.nombre, t.unidad, t.precio, t.tope
      from pedido pe left join tienda__productos(v_cli) t on t.codigo = pe.cod
  )
  select
    (select coalesce(c.nombre, c.cod) ||
            case when c.nombre is null then ' ya no está disponible'
                 when c.tope <= 0 then ' está agotado'
                 else ' (quedan ' || trunc(c.tope) || ')' end
       from cruce c where c.nombre is null or c.cant > c.tope limit 1),
    (select jsonb_agg(jsonb_build_object('codigo', c.cod, 'nombre', c.nombre, 'unidad', c.unidad,
                                         'precio', c.precio, 'cantidad', c.cant) order by c.nombre)
       from cruce c),
    (select round(sum(c.precio * c.cant), 2) from cruce c)
    into v_malo, v_items, v_total;

  if v_malo is not null then
    return jsonb_build_object('ok', false, 'error', 'No se pudo enviar: ' || v_malo || '. Ajustá el carrito y probá de nuevo.');
  end if;
  if v_total < coalesce((v_cfg->>'pedidoMinimo')::numeric, 0) then
    return jsonb_build_object('ok', false, 'error', 'El pedido mínimo es de Q' || (v_cfg->>'pedidoMinimo') || '.');
  end if;

  insert into pedidos_web (cliente_id, nombre, nit, telefono, email, direccion, notas, forma_pago, items, total, ip)
  values (v_cli, v_nombre, v_nit, v_tel, nullif(v_email, ''), v_dir, nullif(v_notas, ''), v_pago, v_items, v_total, v_ip)
  returning id into v_id;

  return jsonb_build_object('ok', true, 'numero', 'WEB-' || lpad(v_id::text, 4, '0'), 'total', v_total,
                            'whatsapp', coalesce(v_cfg->>'whatsapp', ''));
end $$;

-- ── 8) Personal: dar / quitar el acceso de un cliente ────────
create or replace function public.tienda_poner_clave(p_cliente_id bigint, p_clave text)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if not coalesce(sefe_puede_escribir(), false) then
    return jsonb_build_object('ok', false, 'error', 'Sin permiso.');
  end if;
  if length(coalesce(p_clave, '')) < 6 or length(p_clave) > 72 then
    return jsonb_build_object('ok', false, 'error', 'La clave debe tener al menos 6 caracteres.');
  end if;
  if not exists (select 1 from clientes where id = p_cliente_id) then
    return jsonb_build_object('ok', false, 'error', 'Cliente no encontrado.');
  end if;
  insert into tienda_accesos (cliente_id, clave_hash, creado_por)
  values (p_cliente_id, extensions.crypt(p_clave, extensions.gen_salt('bf', 10)), auth.jwt()->>'email')
  on conflict (cliente_id) do update
    set clave_hash = excluded.clave_hash, intentos = 0, bloqueado_hasta = null,
        creado = now(), creado_por = excluded.creado_por;
  delete from tienda_sesiones where cliente_id = p_cliente_id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.tienda_quitar_clave(p_cliente_id bigint)
returns jsonb
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if not coalesce(sefe_puede_escribir(), false) then
    return jsonb_build_object('ok', false, 'error', 'Sin permiso.');
  end if;
  delete from tienda_accesos where cliente_id = p_cliente_id;
  delete from tienda_sesiones where cliente_id = p_cliente_id;
  return jsonb_build_object('ok', true);
end $$;

-- ── 9) Quién puede llamar qué ────────────────────────────────
revoke all on function public.tienda__config()               from public, anon, authenticated;
revoke all on function public.tienda__cliente_de(text)       from public, anon, authenticated;
revoke all on function public.tienda__productos(bigint)      from public, anon, authenticated;
revoke all on function public.tienda_poner_clave(bigint, text) from public, anon;
revoke all on function public.tienda_quitar_clave(bigint)    from public, anon;
grant execute on function public.tienda_poner_clave(bigint, text) to authenticated;
grant execute on function public.tienda_quitar_clave(bigint)      to authenticated;
grant execute on function public.tienda_catalogo(text)            to anon, authenticated;
grant execute on function public.tienda_entrar(text, text)        to anon, authenticated;
grant execute on function public.tienda_salir(text)               to anon, authenticated;
grant execute on function public.tienda_crear_pedido(jsonb, text) to anon, authenticated;

-- ── 10) Fotos de productos (Storage) ─────────────────────────
-- Cubeta pública de sólo lectura; sube y borra sólo el personal.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('productos', 'productos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists tienda_fotos_subir on storage.objects;
create policy tienda_fotos_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'productos' and (select public.sefe_puede_escribir()));
drop policy if exists tienda_fotos_cambiar on storage.objects;
create policy tienda_fotos_cambiar on storage.objects for update to authenticated
  using (bucket_id = 'productos' and (select public.sefe_puede_escribir()))
  with check (bucket_id = 'productos' and (select public.sefe_puede_escribir()));
drop policy if exists tienda_fotos_borrar on storage.objects;
create policy tienda_fotos_borrar on storage.objects for delete to authenticated
  using (bucket_id = 'productos' and (select public.sefe_puede_escribir()));


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261126180000_tienda_tema.sql                          ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Tienda en línea: diseño elegible
-- ============================================================
-- La tienda puede mostrarse con varios diseños (original / a / b / c).
-- El elegido se guarda en ajustes.tienda.tema y el catálogo lo devuelve
-- para que la página lo aplique. Sólo cambia tienda_catalogo: agrega
-- el campo `tema`. Seguro de correr de más ('create or replace').
-- ============================================================
create or replace function public.tienda_catalogo(p_token text default null)
returns jsonb
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  v_cfg   jsonb := tienda__config();
  v_previa boolean := coalesce(sefe_activo(), false);  -- personal del sistema: vista previa
  v_cli   bigint;
  v_cliente jsonb;
  v_prods jsonb;
begin
  if not coalesce((v_cfg->>'activa')::boolean, false) and not v_previa then
    return jsonb_build_object('ok', true, 'activa', false);
  end if;

  v_cli := tienda__cliente_de(p_token);
  if v_cli is not null then
    select jsonb_build_object('nombre', c.nombre, 'nit', c.nit,
                              'direccion', coalesce(nullif(c.direccion_entrega, ''), c.direccion),
                              'email', c.email, 'credito', coalesce(c.tiempo_credito, 0))
      into v_cliente from clientes c where c.id = v_cli;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'c', t.codigo, 'n', t.nombre, 'm', t.marca, 'g', t.categoria, 'u', t.unidad,
           'i', t.imagen, 'd', t.descripcion, 'p', t.precio,
           'x', least(t.tope, 500)) order by t.nombre), '[]'::jsonb)
    into v_prods
    from tienda__productos(v_cli) t
   where t.tope > 0 or coalesce((v_cfg->>'mostrarAgotados')::boolean, false);

  return jsonb_build_object(
    'ok', true, 'activa', true,
    'previa', not coalesce((v_cfg->>'activa')::boolean, false),
    'tema', case when v_cfg->>'tema' in ('a', 'b', 'c') then v_cfg->>'tema' else 'original' end,
    'whatsapp', coalesce(v_cfg->>'whatsapp', ''),
    'pedidoMinimo', coalesce((v_cfg->>'pedidoMinimo')::numeric, 0),
    'aviso', coalesce(v_cfg->>'aviso', ''),
    'cliente', v_cliente,
    'productos', v_prods);
end $$;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261126200000_tienda_producto.sql                      ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Tienda en línea: página por producto
-- ============================================================
-- La tienda muestra una página por producto con su descripción
-- (productos.tienda_descripcion). La descripción puede ser larga, así
-- que NO viaja en el catálogo: se pide recién al abrir el producto.
--
--   tienda_producto(codigo) → {ok, d}   d = texto de la ficha (o null)
--
-- Respeta lo mismo que el catálogo: sólo productos visibles en la
-- tienda (activos, no ocultos, con precio) y sólo si la tienda está
-- abierta (o si quien pregunta es personal del sistema: vista previa).
-- No devuelve precios ni existencias (eso ya lo trae el catálogo).
-- Seguro de correr de más ('create or replace').
-- ============================================================
create or replace function public.tienda_producto(p_codigo text)
returns jsonb
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  v_cod text := upper(trim(coalesce(p_codigo, '')));
  v_d   text;
begin
  if not coalesce((tienda__config()->>'activa')::boolean, false) and not coalesce(sefe_activo(), false) then
    return jsonb_build_object('ok', false);
  end if;
  if v_cod = '' or length(v_cod) > 60 then
    return jsonb_build_object('ok', true, 'd', null);
  end if;
  select t.descripcion into v_d from tienda__productos(null) t where t.codigo = v_cod;
  return jsonb_build_object('ok', true, 'd', v_d);
end $$;

revoke all on function public.tienda_producto(text) from public;
grant execute on function public.tienda_producto(text) to anon, authenticated;

-- El catálogo deja de mandar la descripción de cada producto (campo `d`):
-- ahora se pide por producto con tienda_producto(). Así el catálogo baja
-- liviano aunque las descripciones sean largas.
create or replace function public.tienda_catalogo(p_token text default null)
returns jsonb
language plpgsql stable security definer
set search_path = public, pg_temp
as $$
declare
  v_cfg   jsonb := tienda__config();
  v_previa boolean := coalesce(sefe_activo(), false);  -- personal del sistema: vista previa
  v_cli   bigint;
  v_cliente jsonb;
  v_prods jsonb;
begin
  if not coalesce((v_cfg->>'activa')::boolean, false) and not v_previa then
    return jsonb_build_object('ok', true, 'activa', false);
  end if;

  v_cli := tienda__cliente_de(p_token);
  if v_cli is not null then
    select jsonb_build_object('nombre', c.nombre, 'nit', c.nit,
                              'direccion', coalesce(nullif(c.direccion_entrega, ''), c.direccion),
                              'email', c.email, 'credito', coalesce(c.tiempo_credito, 0))
      into v_cliente from clientes c where c.id = v_cli;
  end if;

  select coalesce(jsonb_agg(jsonb_build_object(
           'c', t.codigo, 'n', t.nombre, 'm', t.marca, 'g', t.categoria, 'u', t.unidad,
           'i', t.imagen, 'p', t.precio,
           'x', least(t.tope, 500)) order by t.nombre), '[]'::jsonb)
    into v_prods
    from tienda__productos(v_cli) t
   where t.tope > 0 or coalesce((v_cfg->>'mostrarAgotados')::boolean, false);

  return jsonb_build_object(
    'ok', true, 'activa', true,
    'previa', not coalesce((v_cfg->>'activa')::boolean, false),
    'tema', case when v_cfg->>'tema' in ('a', 'b', 'c') then v_cfg->>'tema' else 'original' end,
    'whatsapp', coalesce(v_cfg->>'whatsapp', ''),
    'pedidoMinimo', coalesce((v_cfg->>'pedidoMinimo')::numeric, 0),
    'aviso', coalesce(v_cfg->>'aviso', ''),
    'cliente', v_cliente,
    'productos', v_prods);
end $$;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261127160000_paradas_borrar_logistica.sql             ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Paradas de ruta: que las pueda borrar quien arma las rutas
-- ============================================================
-- Problema (27-11-2026): Christian (Facturador / Logística) borraba
-- paradas en Despachos y "volvían a aparecer". La regla de seguridad de
-- paradas_ruta sólo dejaba BORRAR al administrador; la base no daba error,
-- simplemente borraba 0 filas, y al recargar la parada seguía ahí.
--
-- Ahora pueden borrar paradas los mismos que las arman: el administrador
-- y los roles con el permiso "Asignar y conciliar despachos"
-- (roles.asignar_piloto), siempre que no sean de sólo lectura. Es el mismo
-- criterio que usa la pantalla (canAsignarPiloto en js/app-1.js).
--
-- Al borrar una parada, su firma/foto (paradas_evidencia) se borra sola
-- por la llave foránea con ON DELETE CASCADE.
--
-- Seguro de correr de más: 'create or replace' / 'drop policy if exists'.
-- ============================================================

create or replace function public.sefe_puede_asignar_ruta()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.sefe_es_admin()
      or ( not public.sefe_solo_lectura()
           and coalesce((select r.asignar_piloto from public.roles r where r.rol = public.sefe_rol()), false) )
$$;

drop policy if exists sefe_borrar on public.paradas_ruta;
create policy sefe_borrar on public.paradas_ruta for delete to authenticated
  using ((select public.sefe_puede_asignar_ruta()));

-- VERIFICACIÓN:
--   select policyname, cmd, qual from pg_policies where tablename = 'paradas_ruta' and cmd = 'DELETE';
--   select rol, asignar_piloto from roles order by rol;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261127200000_programar_fecha_entregas.sql             ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Programar entregas y paradas para una FECHA + nota de entrega
-- ============================================================
-- Pedido de logística (27-11-2026):
--   · poder programar una entrega (factura/nota) o una parada para un día;
--     el repartidor ve en "Mis entregas" sólo lo de hoy (y lo atrasado);
--   · una nota para el repartidor al asignar una entrega (como la que ya
--     tienen las paradas), que se muestra en ROJO.
--
-- Sólo AGREGA columnas (vacías). No cambia ni borra datos. Sin fecha =
-- "para hoy / ya", como funciona ahora. Las tablas ya tienen RLS: agregar
-- columnas no necesita políticas nuevas.
--
-- OJO: el código que lee estas columnas se publica DESPUÉS de correr esto
-- (documentos se carga pidiendo columnas por nombre: si faltan, no carga).
-- Seguro de correr de más: 'if not exists'.
-- ============================================================

alter table public.documentos   add column if not exists fecha_entrega date;  -- día programado de la entrega
alter table public.documentos   add column if not exists nota_entrega  text;  -- nota para el repartidor
alter table public.paradas_ruta add column if not exists fecha         date;  -- día programado de la parada

-- VERIFICACIÓN:
--   select table_name, column_name, data_type from information_schema.columns
--    where table_schema='public'
--      and ((table_name='documentos' and column_name in ('fecha_entrega','nota_entrega'))
--        or (table_name='paradas_ruta' and column_name='fecha'));


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261201120000_compras_borrar_oc_pendiente.sql          ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Borrar órdenes de compra sin recibir (no solo el Administrador)
-- ============================================================
-- El sistema muestra "Eliminar" en una orden de compra PENDIENTE (sin nada
-- recibido) a los roles con permiso de anular (ej. Gerencia). Pero la base
-- solo dejaba borrar compras al Administrador: el borrado se rechazaba en
-- silencio y la orden volvía al recargar.
--
-- Ahora también puede borrar quien tenga permiso de anular en su rol,
-- SOLO si la orden:
--   · está pendiente (no se recibió nada),
--   · no tiene ningún pago registrado.
-- Lo recibido o pagado sigue siendo solo del Administrador (para eso está
-- "Anular", que revierte el inventario y deja el motivo).
-- Seguro de correr de más: 'create or replace' / 'drop policy if exists'.
-- ============================================================

create or replace function public.sefe_puede_anular()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.sefe_es_admin()
      or (public.sefe_puede_escribir()
          and coalesce((select r.anular from roles r where r.rol = public.sefe_rol()), false))
$$;

revoke all on function public.sefe_puede_anular() from public, anon;
grant execute on function public.sefe_puede_anular() to authenticated;

drop policy if exists sefe_borrar on public.compras;
create policy sefe_borrar on public.compras for delete to authenticated
  using (
    (select public.sefe_es_admin())
    or (
      (select public.sefe_puede_anular())
      and (select public.sefe_ve_backoffice())
      and coalesce(estado_recepcion, 'pendiente') = 'pendiente'
      and not exists (
        select 1 from jsonb_array_elements(coalesce(items, '[]'::jsonb)) it
         where coalesce((it->>'recibido')::numeric, 0) > 0
      )
      and not exists (
        select 1 from public.pagos_proveedor p
         where p.compra_id = compras.id and coalesce(p.anulado, false) = false
      )
    )
  );


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261203120000_realtime_tablas_nuevas.sql               ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Sincronización en vivo para las tablas nuevas
-- ============================================================
-- realtime.js escucha los cambios de la base y los muestra sin F5. Solo
-- llegan los cambios de las tablas que están en la publicación
-- "supabase_realtime". Las de los módulos más nuevos no estaban:
--   paradas_ruta  · Despachos / Mis entregas (paradas manuales)
--   cuadres_ruta  · cierre del Cuadre de repartidores
--   pedidos_web   · pedidos de la tienda en línea
--   vendedores    · Usuarios → Vendedores
--   roles         · permisos por rol
--   ajustes       · configuración (plan de compras, metas, tienda)
-- RLS sigue aplicando: cada usuario recibe solo lo que puede leer.
-- Seguro de correr de más: solo agrega las que falten y existan.
-- ============================================================
do $$
declare t text;
begin
  foreach t in array array['paradas_ruta','cuadres_ruta','pedidos_web','vendedores','roles','ajustes'] loop
    if to_regclass('public.'||t) is not null
       and not exists (select 1 from pg_publication_tables
                        where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261210150000_vehiculos_ruta.sql                       ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Qué panel (vehículo) lleva cada piloto cada día
-- ============================================================
-- En Despachos, logística elige en el encabezado de cada piloto qué
-- vehículo (placa) lleva ese día. Lo ve el piloto en su inicio y en Mis
-- entregas, sale en el Cuadre y Gasolina lo propone al registrar una
-- carga. Una fila por piloto y por día; queda el historial.
-- Seguro de correr de más: 'if not exists' / 'drop policy if exists'.
-- ============================================================

create table if not exists public.vehiculos_ruta (
  id            bigint generated by default as identity primary key,
  fecha         date not null,
  piloto_id     bigint not null,
  vehiculo      text not null,          -- placa o nombre del panel (ej. 804GYQ)
  asignado_por  text,
  asignado_el   timestamptz not null default now(),
  unique (piloto_id, fecha)
);

create index if not exists vehiculos_ruta_fecha_idx on public.vehiculos_ruta (fecha);

alter table public.vehiculos_ruta enable row level security;

drop policy if exists sefe_leer   on public.vehiculos_ruta;
create policy sefe_leer   on public.vehiculos_ruta for select to authenticated
  using ((select public.sefe_activo()));

drop policy if exists sefe_crear  on public.vehiculos_ruta;
create policy sefe_crear  on public.vehiculos_ruta for insert to authenticated
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_editar on public.vehiculos_ruta;
create policy sefe_editar on public.vehiculos_ruta for update to authenticated
  using ((select public.sefe_puede_escribir()))
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_borrar on public.vehiculos_ruta;
create policy sefe_borrar on public.vehiculos_ruta for delete to authenticated
  using ((select public.sefe_puede_escribir()));

grant select, insert, update, delete on public.vehiculos_ruta to authenticated;

-- En vivo: que el piloto vea al instante el panel que le asignan.
do $$
begin
  if not exists (select 1 from pg_publication_tables
                  where pubname='supabase_realtime' and schemaname='public' and tablename='vehiculos_ruta') then
    alter publication supabase_realtime add table public.vehiculos_ruta;
  end if;
end $$;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261211120000_evitar_guardados_duplicados.sql          ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Evitar guardados duplicados cuando la red reenvía
-- ============================================================
-- El 11-12-2026, con la conexión lenta, el navegador reenvió solo tres
-- guardados de cobro (recibos 33531, 33532, 33539): el servidor recibió
-- la MISMA solicitud dos veces (mismos datos, misma hora de la compu) y
-- quedaron abonos y entradas al banco duplicados.
--
-- Cada registro de dinero lleva la hora exacta (milisegundos) en que se
-- creó en la compu (registrado_el / fecha). Una copia reenviada trae la
-- misma huella, así que estos índices únicos hacen que la base RECHACE
-- la copia. El navegador trata ese rechazo como "ya estaba guardado".
-- Registros legítimos distintos nunca comparten documento + monto +
-- milisegundo exacto.
--
-- Seguro de correr de más: 'if not exists'.
-- ============================================================

-- Abonos a facturas: misma factura, mismo monto, mismo instante.
create unique index if not exists abonos_sin_reenvio
  on public.abonos (documento_id, monto, registrado_el)
  where registrado_el is not null;

-- Pagos a proveedores: misma compra, mismo monto, mismo instante.
create unique index if not exists pagos_proveedor_sin_reenvio
  on public.pagos_proveedor (compra_id, monto, registrado_el)
  where registrado_el is not null;

-- Saldo a favor del cliente: mismo cliente, tipo, monto e instante.
create unique index if not exists creditos_cliente_sin_reenvio
  on public.creditos_cliente (cliente_id, tipo, monto, registrado_el)
  where registrado_el is not null;

-- Movimientos de banco: misma cuenta, tipo, monto e instante. Desde este
-- cambio el navegador manda registrado_el (antes lo ponía la base al
-- recibir, y una copia reenviada llegaba con otra hora).
create unique index if not exists movimientos_banco_sin_reenvio
  on public.movimientos_banco (cuenta_id, tipo, monto, registrado_el)
  where registrado_el is not null;

-- Cobros en ruta del piloto: mismo documento, monto e instante.
create unique index if not exists cobros_ruta_sin_reenvio
  on public.cobros_ruta (documento_id, monto, fecha)
  where fecha is not null;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261211150000_cuadre_notas.sql                         ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Notas del Cuadre de repartidores
-- ============================================================
-- Dos tipos de nota, en la misma tabla:
--   · Nota por ENTREGA (una cosa del cuadre: un cobro, una factura
--     firmada, una contraseña…): item_key = la llave de esa cosa
--     ('c12', 'd34', 'p34_0', 'i34_1', 'r5'). Una por repartidor y cosa;
--     si la cosa pasa al cuadre del día siguiente, la nota la acompaña.
--   · Nota del CUADRE (general del repartidor ese día): item_key = ''.
--     Una por repartidor y día. Se guarda aunque el cuadre siga abierto.
-- Seguro de correr de más: 'if not exists' / 'drop policy if exists'.
-- ============================================================

create table if not exists public.cuadre_notas (
  id         bigint generated by default as identity primary key,
  piloto_id  bigint not null,
  fecha      date not null,                 -- día del cuadre donde se escribió
  item_key   text not null default '',      -- '' = nota general del cuadre
  nota       text not null default '',
  por        text,
  el         timestamptz not null default now()
);

create unique index if not exists cuadre_notas_item_unica
  on public.cuadre_notas (piloto_id, item_key) where item_key <> '';
create unique index if not exists cuadre_notas_general_unica
  on public.cuadre_notas (piloto_id, fecha) where item_key = '';
create index if not exists cuadre_notas_fecha_idx on public.cuadre_notas (fecha);

alter table public.cuadre_notas enable row level security;

drop policy if exists sefe_leer   on public.cuadre_notas;
create policy sefe_leer   on public.cuadre_notas for select to authenticated
  using ((select public.sefe_activo()));

drop policy if exists sefe_crear  on public.cuadre_notas;
create policy sefe_crear  on public.cuadre_notas for insert to authenticated
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_editar on public.cuadre_notas;
create policy sefe_editar on public.cuadre_notas for update to authenticated
  using ((select public.sefe_puede_escribir()))
  with check ((select public.sefe_puede_escribir()));

drop policy if exists sefe_borrar on public.cuadre_notas;
create policy sefe_borrar on public.cuadre_notas for delete to authenticated
  using ((select public.sefe_puede_escribir()));

grant select, insert, update, delete on public.cuadre_notas to authenticated;

do $$
begin
  if not exists (select 1 from pg_publication_tables
                  where pubname='supabase_realtime' and schemaname='public' and tablename='cuadre_notas') then
    alter publication supabase_realtime add table public.cuadre_notas;
  end if;
end $$;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261211170000_cobros_ruta_quitar_no_procesado.sql      ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Logística puede quitar un cobro en ruta NO procesado
-- ============================================================
-- Antes solo un administrador podía borrar un cobro en ruta. Si una
-- entrega se regresaba porque el cliente al final no pagó, el cobro
-- quedaba "pendiente" con un dinero que no existe (ver caso Hobitenango,
-- 11-12-2026). Ahora cualquier usuario que puede escribir lo puede quitar
-- MIENTRAS contabilidad no lo haya procesado (todavía no hay abono ni
-- movimiento de banco). Los procesados siguen siendo solo de admin.
-- El botón está en "Regresar a Asignado" (solo logística/admin lo ven).
-- Seguro de correr de más: 'drop policy if exists'.
-- ============================================================

drop policy if exists sefe_borrar on public.cobros_ruta;
create policy sefe_borrar on public.cobros_ruta for delete to authenticated
  using (
    (select public.sefe_es_admin())
    or ((select public.sefe_puede_escribir()) and estado is distinct from 'procesado')
  );


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261229120000_facturas_sat.sql                         ║
-- ╚══════════════════════════════════════════════════════════╝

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


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261229180000_sat_lectura_automatica.sql               ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Facturas SAT: lectura automática 3 veces al día
-- ============================================================
-- Lunes a viernes 7:00, 12:00 y 15:00 de Guatemala (horario laboral). La base crea un pase de un solo uso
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
    -- UTC: 13:00 = 7:00, 18:00 = 12:00 y 21:00 = 15:00 de Guatemala, lunes a viernes
    perform cron.schedule('sefe_sat_lectura', '0 13,18,21 * * 1-5', 'select public.sefe_sat_turno();');
  else
    raise notice 'Faltan pg_cron o pg_net: activá las extensiones y volvé a correr esta migración.';
  end if;
end $$;

-- VERIFICACIÓN:
--   select jobname, schedule, active from cron.job where jobname = 'sefe_sat_lectura';


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261229190000_sat_solo_roles_autorizados.sql           ║
-- ╚══════════════════════════════════════════════════════════╝

-- ============================================================
-- SEFE · Facturas SAT: solo los roles autorizados
-- ============================================================
-- Antes cualquier usuario activo podía leer sat_facturas y sat_proveedores
-- desde la base, aunque el menú no le mostrara el módulo. Ahora solo admin,
-- gerencia, contabilidad y cobros: los mismos que acepta el backend
-- (PUEDEN_VER en sat-rutas.js). Si cambia uno, cambiar el otro.
-- No cambia datos ni otras tablas. Seguro de correr de más.
-- ============================================================
create or replace function public.sefe_ve_sat()
returns boolean language sql stable security definer set search_path to 'public' as $$
  select coalesce(public.sefe_rol() in ('admin','gerencia','contabilidad','cobros'), false)
$$;
revoke all on function public.sefe_ve_sat() from public, anon;
grant execute on function public.sefe_ve_sat() to authenticated, service_role;

alter policy sefe_leer on public.sat_facturas using ((select public.sefe_ve_sat()));
alter policy sefe_editar on public.sat_facturas
  using ((select public.sefe_ve_sat()) and (select public.sefe_puede_escribir()))
  with check ((select public.sefe_ve_sat()) and (select public.sefe_puede_escribir()));

alter policy sefe_leer on public.sat_proveedores using ((select public.sefe_ve_sat()));
alter policy sefe_crear on public.sat_proveedores
  with check ((select public.sefe_ve_sat()) and (select public.sefe_puede_escribir()));
alter policy sefe_editar on public.sat_proveedores
  using ((select public.sefe_ve_sat()) and (select public.sefe_puede_escribir()))
  with check ((select public.sefe_ve_sat()) and (select public.sefe_puede_escribir()));


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261229200000_sat_categorias_gasto.sql                 ║
-- ╚══════════════════════════════════════════════════════════╝

-- Categoría de los gastos en Facturas SAT (gasolina, celulares, seguros…).
-- La del proveedor vale para todas sus facturas; la de la factura, si tiene
-- grupo propio, manda sobre la del proveedor. La lista de categorías vive en
-- js/app-17.js (SAT_CATEGORIAS). Las políticas RLS de las tablas ya aplican.
alter table public.sat_proveedores add column if not exists categoria text;
alter table public.sat_facturas    add column if not exists categoria text;
grant update (categoria) on public.sat_facturas to authenticated;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261229210000_sat_detalle_factura.sql                  ║
-- ╚══════════════════════════════════════════════════════════╝

-- Productos de cada factura de la SAT, sacados de su XML (botón "Traer
-- detalle" en Facturas SAT). Lo escribe solo el backend (/api/sat/detalle);
-- el navegador lo lee con las políticas que ya tiene la tabla.
alter table public.sat_facturas add column if not exists detalle jsonb;


-- ╔══════════════════════════════════════════════════════════╗
-- ║  20261229220000_sat_pago_de_gastos.sql                   ║
-- ╚══════════════════════════════════════════════════════════╝

-- A qué salida de banco pertenece cada factura de gasto (Facturas SAT →
-- Gastos → "Unir a un pago"). Varias facturas pueden ir al mismo pago: los
-- parqueos y la gasolina se liquidan juntos. No cambia movimientos de banco.
alter table public.sat_facturas add column if not exists mov_id bigint references public.movimientos_banco(id) on delete set null;
create index if not exists sat_facturas_mov_idx on public.sat_facturas(mov_id) where mov_id is not null;
grant update (mov_id) on public.sat_facturas to authenticated;

