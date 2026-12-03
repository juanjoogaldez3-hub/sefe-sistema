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
