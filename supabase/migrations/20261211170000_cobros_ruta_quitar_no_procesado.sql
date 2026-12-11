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
