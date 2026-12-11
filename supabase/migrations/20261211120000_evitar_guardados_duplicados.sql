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
