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
