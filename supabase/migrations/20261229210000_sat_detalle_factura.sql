-- Productos de cada factura de la SAT, sacados de su XML (botón "Traer
-- detalle" en Facturas SAT). Lo escribe solo el backend (/api/sat/detalle);
-- el navegador lo lee con las políticas que ya tiene la tabla.
alter table public.sat_facturas add column if not exists detalle jsonb;
