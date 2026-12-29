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
