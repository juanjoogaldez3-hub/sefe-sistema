-- A qué salida de banco pertenece cada factura de gasto (Facturas SAT →
-- Gastos → "Unir a un pago"). Varias facturas pueden ir al mismo pago: los
-- parqueos y la gasolina se liquidan juntos. No cambia movimientos de banco.
alter table public.sat_facturas add column if not exists mov_id bigint references public.movimientos_banco(id) on delete set null;
create index if not exists sat_facturas_mov_idx on public.sat_facturas(mov_id) where mov_id is not null;
grant update (mov_id) on public.sat_facturas to authenticated;
