-- Categoría de los gastos en Facturas SAT (gasolina, celulares, seguros…).
-- La del proveedor vale para todas sus facturas; la de la factura, si tiene
-- grupo propio, manda sobre la del proveedor. La lista de categorías vive en
-- js/app-17.js (SAT_CATEGORIAS). Las políticas RLS de las tablas ya aplican.
alter table public.sat_proveedores add column if not exists categoria text;
alter table public.sat_facturas    add column if not exists categoria text;
grant update (categoria) on public.sat_facturas to authenticated;
