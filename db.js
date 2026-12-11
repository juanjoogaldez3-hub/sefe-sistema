// ============================================================
// SEFE — Capa de conexión a Supabase (db.js)
// ============================================================
// Este archivo NO necesita que toques nada. Las credenciales
// están en config.js (ese es el único archivo que editás vos).
//
// Si en el futuro te paso un db.js nuevo, podés reemplazar este
// archivo sin miedo: tus credenciales viven en config.js y no
// se pierden.
// ============================================================

// Lee las credenciales desde config.js
const SUPABASE_URL = (typeof SEFE_CONFIG !== 'undefined') ? SEFE_CONFIG.url : '';
const SUPABASE_KEY = (typeof SEFE_CONFIG !== 'undefined') ? SEFE_CONFIG.key : '';

if (!SUPABASE_URL || SUPABASE_URL.includes('TU-PROYECTO') || !SUPABASE_KEY || SUPABASE_KEY.includes('TU-ANON')) {
  console.error('⚠️ Faltan las credenciales en config.js. Editá ese archivo con tu Project URL y tu anon key.');
}

// Cliente de Supabase (se carga la librería desde el HTML)
// Sesión por navegador: se guarda en sessionStorage → al CERRAR el navegador se borra y vuelve a pedir
// login (más seguro en PC compartida). Recargar la pestaña mantiene la sesión; abrir otra pestaña pide login.
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { storage: window.sessionStorage, persistSession: true, autoRefreshToken: true }
});

// ============================================================
// fetchAll — trae TODAS las filas de una tabla, paginando.
// Supabase devuelve máximo 1000 filas por consulta; esta función
// pide de a 1000 hasta traer todo. Necesario para tablas grandes
// como documentos y abonos.
// ============================================================
async function fetchAll(tabla, ordenCampo, cols){
  const PAGE=1000;
  let desde=0, todo=[];
  const sel=cols||'*';
  while(true){
    const {data,error}=await sb.from(tabla).select(sel).order(ordenCampo).range(desde,desde+PAGE-1);
    if(error){console.error('Error cargando '+tabla+':',error);break;}
    if(!data||!data.length)break;
    todo=todo.concat(data);
    if(data.length<PAGE)break; // última página
    desde+=PAGE;
  }
  return {data:todo};
}

// Columnas de 'documentos' SIN los blobs pesados (pdf_base64, xml_base64).
// Esos dos guardan el PDF y el XML de cada factura en base64 y son el 90%
// del peso de la base. No se necesitan para ver listas, cobros ni dashboard;
// sólo al abrir o imprimir UNA factura. Por eso la carga inicial los omite
// (bajaba 24 MB en cada login) y se traen a pedido con asegurarPdfDoc().
const DOC_COLS_SIN_BLOBS='id,numero,tipo_doc,cliente_id,cliente_nombre,cliente_comercial,cliente_nit,vendedor_id,vendedor_nombre,sub_vendedor_nombre,items,totales,estado,estado_pago,inventario_rebajado,autorizacion,serie,numero_dte,orden_compra,observaciones,nota_interna,dias_credito,vencimiento,exenta,escenario_exenta,piloto_id,orden_ruta,estado_entrega,entrega_info,para_despacho,preparacion,eta_entrega,anulado,motivo_anulacion,fecha_certificacion,factura_origen_id,nit_facturado,nombre_facturado,sede,creada,costo_historico,empresa,fecha_entrega,nota_entrega';

// Trae el PDF/XML de UNA factura sólo cuando se necesita (verla, imprimirla,
// descargarla) y lo deja cacheado en el objeto en memoria. Si ya está, no
// hace nada. Devuelve el PDF en base64 o null.
async function asegurarPdfDoc(f){
  if(!f)return null;
  if(f.pdfBase64)return f.pdfBase64;      // ya cargado en esta sesión
  if(!f.autorizacion)return null;         // no es un documento con PDF oficial
  try{
    const {data,error}=await sb.from('documentos').select('pdf_base64,xml_base64').eq('id',f.id).single();
    if(error){console.error('Error trayendo el PDF de la factura:',error);return null;}
    if(data){f.pdfBase64=data.pdf_base64;f.xmlBase64=data.xml_base64;}
    return f.pdfBase64||null;
  }catch(e){console.error('Error trayendo el PDF de la factura:',e);return null;}
}
if(typeof window!=='undefined')window.asegurarPdfDoc=asegurarPdfDoc;

// ============================================================
// CARGA INICIAL — trae todo de la base y llena los arrays de la app
// ============================================================
async function cargarTodo() {
  try {
    const [
      rClientes, rProductos, rVendedores, rPilotos, rProveedores,
      rDocumentos, rAbonos, rCobrosRuta, rCompras, rPagos, rRoles, rUsuarios, rAudit, rDashboard, rTalonarios, rRecAnul,
      rCuentasBanco, rMovBanco, rConc, rEmpleados, rPlanillas, rAmb, rBatTipos, rBatCambios, rBatEntregas, rGas, rRecEsp, rParadas, rAjustes, rVehRuta
    ] = await Promise.all([
      fetchAll('clientes','id'),
      fetchAll('productos','id'),
      sb.from('vendedores').select('*').order('id'),
      sb.from('pilotos').select('*').order('id'),
      sb.from('proveedores').select('*').order('id'),
      fetchAll('documentos','id',DOC_COLS_SIN_BLOBS),
      fetchAll('abonos','id'),
      sb.from('cobros_ruta').select('*').order('id'),
      sb.from('compras').select('*').order('id'),
      fetchAll('pagos_proveedor','id'),
      sb.from('roles').select('*'),
      sb.from('usuarios').select('*').order('id'),
      sb.from('auditoria').select('*').order('seq',{ascending:false}).limit(1),
      sb.from('dashboard_config').select('*'),
      sb.from('talonarios').select('*').order('numero_inicial'),
      sb.from('recibos_anulados').select('*'),
      sb.from('cuentas_banco').select('*').order('id'),
      fetchAll('movimientos_banco','id'),
      // Historial de conciliaciones (si la tabla aún no existe, devuelve vacío).
      sb.from('conciliaciones').select('*').order('id',{ascending:false}),
      // Empleados (módulo de planilla; tolera tabla ausente → vacío).
      sb.from('empleados').select('*').order('nombre'),
      // Planillas quincenales guardadas (tolera tabla ausente → vacío).
      sb.from('planillas').select('*').order('id',{ascending:false}),
      // Controles · Ambientales (tolera tabla ausente → vacío).
      sb.from('ctrl_ambientales').select('*').order('id',{ascending:false}),
      // Controles · Baterías (tipos/stock + cambios; tolera tabla ausente).
      sb.from('ctrl_bat_tipos').select('*').order('nombre'),
      sb.from('ctrl_bat_cambios').select('*').order('id',{ascending:false}),
      sb.from('ctrl_bat_entregas').select('*').order('id',{ascending:false}),
      // Controles · Gasolina (tolera tabla ausente).
      sb.from('ctrl_gasolina').select('*').order('id',{ascending:false}),
      // Planilla · Recibos especiales (prestaciones; tolera tabla ausente).
      sb.from('recibos_especiales').select('*').order('id',{ascending:false}),
      // Paradas manuales de ruta (banco, recolección, etc.; tolera tabla ausente).
      sb.from('paradas_ruta').select('*').order('id'),
      // Ajustes generales (clave/valor; meta de ventas, etc.; tolera tabla ausente).
      sb.from('ajustes').select('*'),
      // Qué panel lleva cada piloto cada día (últimos 120 días; tolera tabla ausente).
      sb.from('vehiculos_ruta').select('*').gte('fecha',new Date(Date.now()-120*86400000).toISOString().slice(0,10)).order('fecha'),
    ]);

    // Mapear de snake_case (base) a camelCase (app)
    clientes = (rClientes.data||[]).map(mapClienteFromDB);
    productos = (rProductos.data||[]).map(mapProductoFromDB);
    vendedores = rVendedores.data||[];
    pilotos = rPilotos.data||[];
    proveedores = (rProveedores.data||[]).map(mapProveedorFromDB);
    documentos = (rDocumentos.data||[]).map(d=>mapDocumentoFromDB(d, rAbonos.data||[]));
    cobrosRuta = (rCobrosRuta.data||[]).map(mapCobroRutaFromDB);
    paradasRuta = (rParadas&&rParadas.data||[]).map(mapParadaRutaFromDB);
    if(typeof vehiculosRuta!=='undefined') vehiculosRuta = ((rVehRuta&&rVehRuta.data)||[]).map(mapVehiculoRutaFromDB);
    if(typeof ajustes!=='undefined'){ ajustes={}; ((rAjustes&&rAjustes.data)||[]).forEach(a=>{ let v=a.valor; if(typeof v==='string'){try{v=JSON.parse(v);}catch(e){}} ajustes[a.clave]=v; }); }
    compras = (rCompras.data||[]).map(c=>mapCompraFromDB(c, rPagos.data||[]));
    usuarios = (rUsuarios.data||[]).map(mapUsuarioFromDB);
    // Roles: reconstruir el objeto ROLES
    (rRoles.data||[]).forEach(aplicarFilaRol);
    // Auditoría
    // Sólo se baja el ÚLTIMO registro de auditoría (para la cadena de hashes y
    // el correlativo). El historial completo se carga a pedido al abrir el
    // módulo de auditoría — así el login no baja una tabla que crece sin fin
    // (era una de las que más egress consumía).
    auditLog = (rAudit.data||[]).map(mapAuditoriaFromDB); // ya viene el más nuevo primero
    auditSeq = auditLog.length ? auditLog[0].seq : 0;
    if (typeof window !== 'undefined') window._auditFullLoaded = false;

    // Dashboard config por rol (si la variable global existe)
    if (typeof dashboardConfig !== 'undefined') {
      (rDashboard.data||[]).forEach(d=>{
        let cfg = d.config;
        if (typeof cfg === 'string') { try { cfg = JSON.parse(cfg); } catch(e) { cfg = {}; } }
        dashboardConfig[d.rol] = cfg || {};
      });
    }

    // Talonarios de recibos
    if (typeof talonarios !== 'undefined') {
      talonarios = (rTalonarios.data||[]).map(mapTalonarioFromDB);
    }

    // Recibos anulados
    if (typeof recibosAnulados !== 'undefined') {
      recibosAnulados = (rRecAnul.data||[]).map(mapReciboAnuladoFromDB);
    }

    // Cuentas de banco
    if (typeof cuentasBanco !== 'undefined') {
      cuentasBanco = (rCuentasBanco.data||[]).map(mapCuentaBancoFromDB);
    }
    // Movimientos de banco
    if (typeof movimientosBanco !== 'undefined') {
      movimientosBanco = (rMovBanco.data||[]).map(mapMovimientoBancoFromDB);
    }
    // Historial de conciliaciones bancarias (tolera tabla ausente → vacío)
    if (typeof conciliaciones !== 'undefined') {
      conciliaciones = ((rConc&&rConc.data)||[]).map(mapConciliacionFromDB);
    }
    // Empleados (módulo de planilla; tolera tabla ausente → vacío)
    if (typeof empleados !== 'undefined') {
      empleados = ((rEmpleados&&rEmpleados.data)||[]).map(mapEmpleadoFromDB);
    }
    // Planillas quincenales guardadas (tolera tabla ausente → vacío)
    if (typeof planillas !== 'undefined') {
      planillas = ((rPlanillas&&rPlanillas.data)||[]).map(mapPlanillaFromDB);
    }
    // Controles · Ambientales (tolera tabla ausente → vacío)
    if (typeof ambServicios !== 'undefined') {
      ambServicios = ((rAmb&&rAmb.data)||[]).map(mapAmbServicioFromDB);
    }
    // Controles · Baterías (tipos/stock + cambios; tolera tabla ausente)
    if (typeof batTipos !== 'undefined') {
      batTipos = ((rBatTipos&&rBatTipos.data)||[]).map(mapBatTipoFromDB);
    }
    if (typeof batCambios !== 'undefined') {
      batCambios = ((rBatCambios&&rBatCambios.data)||[]).map(mapBatCambioFromDB);
    }
    if (typeof batEntregas !== 'undefined') {
      batEntregas = ((rBatEntregas&&rBatEntregas.data)||[]).map(mapBatEntregaFromDB);
    }
    if (typeof gasolina !== 'undefined') {
      gasolina = ((rGas&&rGas.data)||[]).map(mapGasolinaFromDB);
    }
    if (typeof recibosEspeciales !== 'undefined') {
      recibosEspeciales = ((rRecEsp&&rRecEsp.data)||[]).map(mapReciboEspecialFromDB);
    }

    // Categorías (umbrales de stock por categoría). Tolera que la tabla no exista todavía.
    try {
      const rCat = await sb.from('categorias').select('*');
      if (!rCat.error && typeof categorias !== 'undefined') {
        categorias = (rCat.data||[]).map(mapCategoriaFromDB);
      }
    } catch(e){ /* tabla aún no creada */ }

    // Recordatorios (módulo general). Tolera que la tabla no exista todavía.
    try {
      const rRec = await sb.from('recordatorios').select('*');
      if (!rRec.error && typeof recordatorios !== 'undefined') {
        recordatorios = (rRec.data||[]).map(mapRecordatorioFromDB);
      }
    } catch(e){ /* tabla aún no creada */ }

    // Cotizaciones. Tolera que la tabla no exista todavía.
    try {
      const rCot = await sb.from('cotizaciones').select('*');
      if (!rCot.error && typeof cotizaciones !== 'undefined') {
        cotizaciones = (rCot.data||[]).map(mapCotizacionFromDB);
      }
    } catch(e){ /* tabla aún no creada */ }

    // Saldo a favor de clientes. Tolera que la tabla no exista todavía
    // (así el código puede publicarse antes de correr la migración).
    // La marca _saldoFavorTabla es el "interruptor": el sobrepago sólo se
    // habilita cuando la tabla existe de verdad (sin ella, un crédito no se
    // podría guardar y el banco quedaría descuadrado).
    try {
      const rCred = await sb.from('creditos_cliente').select('*');
      if (!rCred.error) {
        if (typeof creditosCliente !== 'undefined') creditosCliente = (rCred.data||[]).map(mapCreditoFromDB);
        if (typeof window !== 'undefined') window._saldoFavorTabla = true;
      }
    } catch(e){ /* tabla aún no creada */ }

    // Catálogo de empresas (multiempresa). Tolera que la tabla no exista
    // todavía → queda una sola empresa por defecto (SEFE) y el sistema
    // sigue igual. La marca _multiempresa es el "interruptor": el selector
    // y el filtrado por empresa (Fase 1) sólo se encienden cuando la tabla
    // existe de verdad y hay más de una empresa activa.
    try {
      const rEmp = await sb.from('empresas').select('*').order('orden');
      if (!rEmp.error && typeof empresas !== 'undefined') {
        empresas = (rEmp.data||[]).map(mapEmpresaFromDB);
        if (typeof window !== 'undefined') window._multiempresa = empresas.filter(e=>e.activo).length > 1;
      }
    } catch(e){ /* tabla aún no creada */ }

    // (El costo histórico por factura ahora viene en la carga principal de
    // 'documentos' — es una columna más en DOC_COLS_SIN_BLOBS y la llena el
    // mapper. Antes se traía en una segunda recorrida completa de la tabla.)

    // Marca de que los datos vienen REALMENTE de la base.
    //
    // No alcanza con que la consulta no haya reventado: con RLS activo
    // y sin sesión, Supabase devuelve listas vacías SIN error. Por eso
    // la marca se pone sólo si llegaron usuarios, que es lo mínimo que
    // el sistema necesita para resolver roles y permisos.
    window._sefeDatosBase = Array.isArray(usuarios) && usuarios.length > 0;
    console.log(window._sefeDatosBase
      ? '✓ Datos cargados desde Supabase'
      : '⚠️ Supabase respondió sin datos (¿sin sesión todavía?)');
    return true;
  } catch (e) {
    console.error('Error cargando datos:', e);
    alert('No se pudo conectar con la base de datos. Revisá tu conexión y las credenciales en db.js');
    return false;
  }
}

// ============================================================
// MAPEADORES — convierten entre la base (snake_case) y la app (camelCase)
// ============================================================
function mapClienteFromDB(c){
  return {
    id:c.id, nit:c.nit, nombre:c.nombre, razonSocial:c.razon_social,
    direccion:c.direccion, email:c.email, tiempoCredito:c.tiempo_credito,
    vendedorId:c.vendedor_id, subVendedorNombre:c.sub_vendedor_nombre, sedesDe:c.sedes_de,
    direccionEntrega:c.direccion_entrega, horaLimiteEntrega:c.hora_limite_entrega||'', ruta:c.ruta||'', fechaAlta:c.fecha_alta,
    nitsSecundarios:c.nits_secundarios||[],
    contactoPagos:c.contacto_pagos||{}, contactoCompras:c.contacto_compras||{},
    precios:c.precios||{},
    cobroInfo:c.cobro_info||{}, seguimientos:c.seguimientos||[], activo:c.activo!==false,
    // Ubicación pineada (GPS o a mano en el mapa). Si la base todavía no tiene
    // las columnas, llegan 'undefined' y quedan en null — no rompe nada.
    lat:(c.lat!=null?Number(c.lat):null), lng:(c.lng!=null?Number(c.lng):null),
    // Empresa dueña del cliente (multiempresa). Si la base todavía no tiene
    // la columna, llega 'undefined' y queda como SEFE — no rompe nada.
    empresa:c.empresa||'SEFE'
  };
}
function mapProductoFromDB(p){
  return {
    id:p.id, codigo:p.codigo, codigoBarras:p.codigo_barras||'', nombre:p.nombre, precio:Number(p.precio),
    costo:Number(p.costo), unidad:p.unidad, stock:Number(p.stock),
    proveedorIds:p.proveedor_ids||[], skuProveedor:p.sku_proveedor, nombreProveedor:p.nombre_proveedor,
    marca:p.marca||'', activo:p.activo!==false,
    tipoEmpaque:p.tipo_empaque||'unidad', unidadesPorCaja:p.unidades_por_caja, stockCajas:Number(p.stock_cajas||0),
    precioUnidad:Number(p.precio_unidad)||0, conversiones:p.conversiones||[], categoria:p.categoria||'',
    empresa:p.empresa||'SEFE'
  };
}
function mapProveedorFromDB(p){
  return {
    id:p.id, nombre:p.nombre, razonSocial:p.razon_social, nit:p.nit,
    telefono:p.telefono, correo:p.correo, diasCredito:p.dias_credito,
    empresa:p.empresa||'SEFE'
  };
}
// Un abono suelto (fila de la tabla 'abonos'). Se usa tanto al armar el
// documento completo como al recibir un cambio en tiempo real.
function mapAbonoFromDB(a){
  return {
    fecha:a.fecha, monto:Number(a.monto), metodo:a.metodo, referencia:a.referencia,
    noRecibo:a.no_recibo, comprobante:a.comprobante, registradoPor:a.registrado_por,
    registradoEl:a.registrado_el, anulado:a.anulado, motivoAnulacion:a.motivo_anulacion,
    origenCobroRuta:a.origen_cobro_ruta, cuentaBancoId:a.cuenta_banco_id, _id:a.id,
    empresa:a.empresa||'SEFE'
  };
}
function mapDocumentoFromDB(d, todosAbonos){
  const abonos = (todosAbonos||[]).filter(a=>a.documento_id===d.id).map(mapAbonoFromDB);
  return {
    id:d.id, numero:d.numero, tipoDoc:d.tipo_doc, clienteId:d.cliente_id,
    clienteNombre:d.cliente_nombre, clienteComercial:d.cliente_comercial, clienteNit:d.cliente_nit,
    vendedorId:d.vendedor_id, vendedorNombre:d.vendedor_nombre, subVendedorNombre:d.sub_vendedor_nombre,
    items:d.items||[], totales:d.totales||{}, estado:d.estado, estadoPago:d.estado_pago,
    inventarioRebajado:d.inventario_rebajado, autorizacion:d.autorizacion,
    serie:d.serie, numeroDte:d.numero_dte, ordenCompra:d.orden_compra,
    observaciones:d.observaciones, notaInterna:d.nota_interna,
    diasCredito:d.dias_credito, vencimiento:d.vencimiento,
    exenta:d.exenta, escenarioExenta:d.escenario_exenta,
    pilotoId:d.piloto_id, ordenRuta:d.orden_ruta, estadoEntrega:d.estado_entrega,
    entregaInfo:d.entrega_info, fechaEntrega:d.fecha_entrega||null, notaEntrega:d.nota_entrega||'', paraDespacho:d.para_despacho===true, preparacion:d.preparacion||null, etaEntrega:d.eta_entrega||null, anulado:d.anulado, motivoAnulacion:d.motivo_anulacion,
    pdfBase64:d.pdf_base64, xmlBase64:d.xml_base64, fechaCertificacion:d.fecha_certificacion,
    facturaOrigenId:d.factura_origen_id, nitFacturado:d.nit_facturado, nombreFacturado:d.nombre_facturado,
    sede:d.sede, costoHistorico:(d.costo_historico!=null?Number(d.costo_historico):undefined),
    creada:d.creada, empresa:d.empresa||'SEFE', abonos
  };
}
// Panel (vehículo) que lleva un piloto un día (tabla vehiculos_ruta).
function mapVehiculoRutaFromDB(v){
  return { id:v.id, fecha:String(v.fecha||'').slice(0,10), pilotoId:v.piloto_id, vehiculo:v.vehiculo||'',
    asignadoPor:v.asignado_por||'', asignadoEl:v.asignado_el||null };
}
if(typeof window!=='undefined')window.mapVehiculoRutaFromDB=mapVehiculoRutaFromDB;
// Guarda (o quita, si vehiculo viene vacío) el panel de un piloto en un día.
// Una fila por piloto y día: se reemplaza. Devuelve la fila mapeada o null.
async function guardarVehiculoRuta(fecha,pilotoId,vehiculo,por){
  try{
    if(!vehiculo){
      const {error}=await sb.from('vehiculos_ruta').delete().eq('fecha',fecha).eq('piloto_id',pilotoId);
      if(error){console.error('No se pudo quitar el panel:',error);return false;}
      return true;
    }
    const row={fecha,piloto_id:pilotoId,vehiculo,asignado_por:por||null,asignado_el:new Date().toISOString()};
    const {data,error}=await sb.from('vehiculos_ruta').upsert(row,{onConflict:'piloto_id,fecha'}).select().single();
    if(error){console.error('No se pudo guardar el panel:',error);return null;}
    return mapVehiculoRutaFromDB(data);
  }catch(e){console.error('No se pudo guardar el panel:',e);return null;}
}
if(typeof window!=='undefined')window.guardarVehiculoRuta=guardarVehiculoRuta;
function mapCobroRutaFromDB(c){
  return {
    id:c.id, docId:c.documento_id, docNum:c.doc_num, cliente:c.cliente,
    monto:Number(c.monto), modo:c.modo, noBoleta:c.no_boleta, noRecibo:c.no_recibo,
    cheque:c.cheque, banco:c.banco, piloto:c.piloto, fecha:c.fecha, estado:c.estado,
    recibidoPor:c.recibido_por, recibidoFecha:c.recibido_fecha,
    procesadoPor:c.procesado_por, procesadoFecha:c.procesado_fecha,
    empresa:c.empresa||'SEFE'
  };
}
// Un pago a proveedor suelto (fila de 'pagos_proveedor').
function mapPagoProveedorFromDB(p){
  return {
    fecha:p.fecha, monto:Number(p.monto), metodo:p.metodo, referencia:p.referencia,
    noRecibo:p.no_recibo, comprobante:p.comprobante, registradoPor:p.registrado_por,
    registradoEl:p.registrado_el, anulado:p.anulado, motivoAnulacion:p.motivo_anulacion,
    esCierre:p.es_cierre, cuentaBancoId:p.cuenta_banco_id, _id:p.id
  };
}
function mapCompraFromDB(c, todosPagos){
  const abonos = (todosPagos||[]).filter(p=>p.compra_id===c.id).map(mapPagoProveedorFromDB);
  return {
    id:c.id, proveedorId:c.proveedor_id, proveedorNombre:c.proveedor_nombre,
    items:c.items||[], total:Number(c.total), fecha:c.fecha,
    estadoRecepcion:c.estado_recepcion, facturada:c.facturada, docProv:c.doc_prov,
    tipoPago:c.tipo_pago, diasCredito:c.dias_credito, vencimiento:c.vencimiento,
    especial:c.especial, oficializada:c.oficializada, mes:c.mes,
    anulado:c.anulado, motivoAnulacion:c.motivo_anulacion, empresa:c.empresa||'SEFE', abonos
  };
}
function mapUsuarioFromDB(u){
  return {
    id:u.id, nombre:u.nombre, correo:u.correo, rol:u.rol, activo:u.activo,
    vendedorId:u.vendedor_id, pilotoId:u.piloto_id, puedeRepartir:u.puede_repartir===true, authId:u.auth_id,
    dashboardLayout:(u.dashboard_layout&&typeof u.dashboard_layout==='object')?u.dashboard_layout:null
  };
}
// Guarda el acomodo personal del dashboard (orden + ocultos) de un usuario.
async function guardarDashboardLayout(userId, layout){
  if(userId==null)return false;
  const {error}=await sb.from('usuarios').update({dashboard_layout:layout||{}}).eq('id',userId);
  if(error){console.error('Error guardando dashboard_layout:',error);return false;}
  return true;
}
if(typeof window!=='undefined')window.guardarDashboardLayout=guardarDashboardLayout;
// Guarda un ajuste general (clave/valor). Usado para la meta de ventas, etc.
async function guardarAjuste(clave, valor){
  if(!clave)return false;
  const row={clave, valor, actualizado:new Date().toISOString(), actualizado_por:(typeof currentUser!=='undefined'?currentUser:null)};
  const {error}=await sb.from('ajustes').upsert(row,{onConflict:'clave'});
  if(error){console.error('Error guardando ajuste '+clave+':',error);return false;}
  if(typeof ajustes!=='undefined')ajustes[clave]=valor;
  return true;
}
if(typeof window!=='undefined')window.guardarAjuste=guardarAjuste;
// ── Catálogo de empresas (multiempresa) ─────────────────────
function mapEmpresaFromDB(e){
  return {
    id:e.id, codigo:e.codigo, nombre:e.nombre||e.codigo, razonSocial:e.razon_social||'',
    nit:e.nit||'', membrete:e.membrete||'', color:e.color||'', orden:Number(e.orden)||0,
    activo:e.activo!==false, creada:e.created_at
  };
}
async function guardarEmpresa(emp){
  const row={
    codigo:emp.codigo, nombre:emp.nombre||emp.codigo, razon_social:emp.razonSocial||null,
    nit:emp.nit||null, membrete:emp.membrete||null, color:emp.color||null,
    orden:Number(emp.orden)||0, activo:emp.activo!==false
  };
  if(emp._nuevo){
    delete emp._nuevo;
    const {data,error}=await sb.from('empresas').insert(row).select().single();
    if(error){console.error('Error guardando empresa:',error);emp._nuevo=true;return false;}
    emp.id=data.id; return true;
  }else{
    const {error}=await sb.from('empresas').update(row).eq('id',emp.id);
    if(error){console.error('Error actualizando empresa:',error);return false;}
    return true;
  }
}
if(typeof window!=='undefined')window.guardarEmpresa=guardarEmpresa;
function mapTalonarioFromDB(t){
  return {
    id:t.id, numeroInicial:t.numero_inicial, numeroFinal:t.numero_final,
    cantidad:t.cantidad, asignadoA:t.asignado_a, asignadoId:t.asignado_id,
    descripcion:t.descripcion, estado:t.estado, fechaEntrega:t.fecha_entrega, creado:t.creado
  };
}
function mapReciboAnuladoFromDB(r){
  return {
    id:r.id, numero:r.numero, talonarioId:r.talonario_id,
    motivo:r.motivo, anuladoPor:r.anulado_por, fecha:r.fecha
  };
}
function mapCuentaBancoFromDB(c){
  return {
    id:c.id, nombre:c.nombre, banco:c.banco, numero:c.numero, tipo:c.tipo||'monetaria',
    moneda:c.moneda||'GTQ', saldoInicial:Number(c.saldo_inicial)||0, activo:c.activo!==false, creada:c.creada,
    empresa:c.empresa||'SEFE'
  };
}
function mapMovimientoBancoFromDB(m){
  return {
    id:m.id, cuentaId:m.cuenta_id, fecha:m.fecha, tipo:m.tipo, monto:Number(m.monto)||0,
    concepto:m.concepto, categoria:m.categoria, origen:m.origen, origenId:m.origen_id,
    cuentaDestinoId:m.cuenta_destino_id, referencia:m.referencia, poliza:m.poliza, registradoPor:m.registrado_por,
    registradoEl:m.registrado_el, anulado:m.anulado===true,
    // Beneficiario ("Páguese a la orden de" en la póliza de cheque). Si la base
    // todavía no tiene la columna, llega 'undefined' y queda vacío.
    beneficiario:m.beneficiario||null,
    // Marca de conciliación (columna nueva). Si la base todavía no la tiene,
    // llega 'undefined' y queda como false — no rompe nada.
    conciliado:m.conciliado===true, conciliadoEl:m.conciliado_el||null,
    // Llave de la línea del banco con la que se emparejó a mano (memoria).
    conciliadoRef:m.conciliado_ref||null,
    empresa:m.empresa||'SEFE'
  };
}
function mapCategoriaFromDB(c){
  return { nombre:c.nombre, umbralStock:Number(c.umbral_stock)||0 };
}
function mapAuditoriaFromDB(a){
  return {
    seq:a.seq, fecha:a.fecha, usuario:a.usuario, rol:a.rol,
    accion:a.accion, detalle:a.detalle, prevHash:a.prev_hash, hash:a.hash
  };
}

// ============================================================
// GUARDAR — funciones para escribir cambios en la base
// Estas se llaman desde la app cuando se crea/edita algo.
// (En la Etapa 2 las conectamos a cada acción del prototipo)
// ============================================================

async function guardarCliente(cli){
  const row = {
    nit:cli.nit, nombre:cli.nombre, razon_social:cli.razonSocial,
    direccion:cli.direccion, email:cli.email, tiempo_credito:cli.tiempoCredito,
    vendedor_id:cli.vendedorId, sub_vendedor_nombre:cli.subVendedorNombre, sedes_de:cli.sedesDe,
    direccion_entrega:cli.direccionEntrega, hora_limite_entrega:cli.horaLimiteEntrega||null, ruta:cli.ruta||null, fecha_alta:cli.fechaAlta,
    nits_secundarios:cli.nitsSecundarios,
    contacto_pagos:cli.contactoPagos, contacto_compras:cli.contactoCompras, precios:cli.precios,
    cobro_info:cli.cobroInfo||{}, seguimientos:cli.seguimientos||[],
    activo:cli.activo!==false,
    lat:(cli.lat!=null?cli.lat:null), lng:(cli.lng!=null?cli.lng:null),
    empresa:cli.empresa||'SEFE'
  };
  if (cli._nuevo) {
    delete cli._nuevo;
    const {data,error} = await sb.from('clientes').insert(row).select().single();
    if(error){console.error('Error guardando cliente:',error); cli._nuevo=true;}
    else cli.id = data.id;
  } else {
    const {error} = await sb.from('clientes').update(row).eq('id', cli.id);
    if(error)console.error('Error actualizando cliente:',error);
  }
}

async function borrarCliente(id){
  const {error} = await sb.from('clientes').delete().eq('id', id);
  if(error)console.error('Error borrando cliente:',error);
}
window.borrarCliente = borrarCliente;

// ── Multiempresa · blindaje central de la empresa ───────────────
// Problema recurrente: cada registro guardaba `empresa: X.empresa||'SEFE'`,
// confiando en lo que puso la pantalla. Si un desplegable quedaba viejo y
// se elegía mal, o si algún código nuevo olvidaba poner la empresa, el
// registro caía por defecto en SEFE (fuga silenciosa de LAML hacia SEFE).
//
// Solución de fondo: la empresa de un registro SIEMPRE se deriva de su
// "padre" —el cliente del documento/cotización/saldo, el proveedor de la
// compra, el documento del abono/cobro, la compra del pago, la cuenta del
// movimiento— buscándolo por id entre los datos ya cargados en el navegador
// (que SON la fuente de verdad y están bien etiquetados). Si no se puede
// resolver el padre, o el padre es "compartido" (empresa vacía, ej. una
// cuenta de banco de ambas), se respeta la empresa que ya traía el registro,
// y recién en última instancia 'SEFE' (como fue siempre). Así ningún camino
// —ni los de hoy ni los que se agreguen mañana— puede mandar un registro de
// LAML a SEFE por error.
function _empPorId(arr, id){
  try{ if(id==null) return null; const x=(arr||[]).find(o=>o&&o.id===id); return (x&&x.empresa)||null; }
  catch(e){ return null; }
}
function empresaDeCliente(id){    return _empPorId(typeof clientes!=='undefined'?clientes:[], id); }
function empresaDeProveedor(id){  return _empPorId(typeof proveedores!=='undefined'?proveedores:[], id); }
function empresaDeCuenta(id){     return _empPorId(typeof cuentasBanco!=='undefined'?cuentasBanco:[], id); }
function empresaDeDocumento(id){  return _empPorId(typeof documentos!=='undefined'?documentos:[], id); }
function empresaDeCompra(id){     return _empPorId(typeof compras!=='undefined'?compras:[], id); }

// Si la BASE rechazó el guardado por mezclar empresas (candado
// sefe_validar_mezcla_empresa), se avisa en pantalla con el motivo real.
// Devuelve true si era ese caso. Cualquier otro error sigue como antes.
function _avisoCandadoEmpresa(error){
  try{
    const m=String((error&&(error.message||error.details))||'');
    if(m.indexOf('Cruce de empresa')<0)return false;
    if(typeof toast==='function')toast('✗ No se guardó: mezcla de empresas',m.replace(/^.*?Cruce de empresa:\s*/,''),true);
    return true;
  }catch(e){return false;}
}
if(typeof window!=='undefined')window._avisoCandadoEmpresa=_avisoCandadoEmpresa;

// Sin señal en ruta: si un guardado del repartidor falla por falta de red,
// queda en la cola del teléfono (cola.js) y se envía solo al volver la señal.
function _colaRed(err){ return typeof colaEntregas!=='undefined' && colaEntregas.esRepartidor() && colaEntregas.esErrorRed(err); }
async function guardarDocumento(d){
  // Blindaje: la empresa del documento es la de su cliente (no la que
  // quedó en el formulario). Se fija también en la copia local.
  d.empresa = empresaDeCliente(d.clienteId) || d.empresa || 'SEFE';
  const row = {
    numero:d.numero, tipo_doc:d.tipoDoc, cliente_id:d.clienteId,
    cliente_nombre:d.clienteNombre, cliente_comercial:d.clienteComercial, cliente_nit:d.clienteNit,
    vendedor_id:d.vendedorId, vendedor_nombre:d.vendedorNombre, sub_vendedor_nombre:d.subVendedorNombre,
    items:d.items, totales:d.totales, estado:d.estado, estado_pago:d.estadoPago,
    inventario_rebajado:d.inventarioRebajado, autorizacion:d.autorizacion,
    serie:d.serie, numero_dte:d.numeroDte, orden_compra:d.ordenCompra,
    observaciones:d.observaciones||null, nota_interna:d.notaInterna||null,
    dias_credito:d.diasCredito, vencimiento:d.vencimiento,
    exenta:d.exenta, escenario_exenta:d.escenarioExenta,
    piloto_id:d.pilotoId, orden_ruta:d.ordenRuta, estado_entrega:d.estadoEntrega,
    entrega_info:d.entregaInfo, fecha_entrega:d.fechaEntrega||null, nota_entrega:d.notaEntrega||null, para_despacho:d.paraDespacho===true, preparacion:d.preparacion||null, eta_entrega:d.etaEntrega||null, anulado:d.anulado, motivo_anulacion:d.motivoAnulacion,
    pdf_base64:d.pdfBase64, xml_base64:d.xmlBase64, fecha_certificacion:d.fechaCertificacion,
    factura_origen_id:d.facturaOrigenId||null, nit_facturado:d.nitFacturado||null, nombre_facturado:d.nombreFacturado||null,
    sede:d.sede||null,
    creada:d.creada,
    empresa:d.empresa||'SEFE'
  };
  if (d._nuevo) {
    delete d._nuevo;
    // El número lo asigna la base (secuencia) cuando el interruptor
    // numeroPorBase está encendido: así dos personas creando a la vez no
    // sacan el mismo. Se enciende por entorno (Pruebas primero). No mandamos
    // el número en el insert y lo leemos del resultado.
    const _numBase = (typeof SEFE_CONFIG!=='undefined' && SEFE_CONFIG.funciones && SEFE_CONFIG.funciones.numeroPorBase===true);
    if(_numBase) delete row.numero;
    const {data,error} = await sb.from('documentos').insert(row).select().single();
    if(error){console.error('Error guardando documento:',error); _avisoCandadoEmpresa(error); d._nuevo=true; return false;}
    d.id = data.id; if(_numBase && data.numero!=null) d.numero = data.numero; return true;
  } else {
    let error;
    try { ({error} = await sb.from('documentos').update(row).eq('id', d.id)); } catch(e){ error=e; }
    if(error && _colaRed(error)){ colaEntregas.encolar('doc',{id:d.id,row,desc:(d.serie&&d.numeroDte)?d.serie+'-'+d.numeroDte:('#'+d.numero)}); return true; }
    if(error){console.error('Error actualizando documento:',error); _avisoCandadoEmpresa(error); return false;}
    return true;
  }
}

// La base rechaza (código 23505) una copia idéntica de un registro de dinero
// que la red reenvió sola (migración 20261211120000). Eso NO es un error: el
// original ya quedó guardado. Se busca su id para seguir trabajando con él.
function _esReenvio(err){ return !!(err && (err.code==='23505' || /duplicate key|sin_reenvio/i.test(String(err.message||'')))); }
async function _idYaGuardado(tabla, filtros){
  try{
    let q=sb.from(tabla).select('id');
    Object.keys(filtros).forEach(k=>{ q=q.eq(k,filtros[k]); });
    const {data}=await q.limit(1);
    return (data&&data[0]&&data[0].id)||null;
  }catch(e){ return null; }
}
if(typeof window!=='undefined'){ window._esReenvio=_esReenvio; }
async function guardarAbono(documentoId, ab){
  ab.empresa = empresaDeDocumento(documentoId) || ab.empresa || 'SEFE'; // blindaje: la del documento
  const row = {
    documento_id:documentoId, fecha:ab.fecha, monto:ab.monto, metodo:ab.metodo,
    referencia:ab.referencia, no_recibo:ab.noRecibo, comprobante:ab.comprobante,
    registrado_por:ab.registradoPor, registrado_el:ab.registradoEl,
    anulado:ab.anulado, motivo_anulacion:ab.motivoAnulacion, origen_cobro_ruta:ab.origenCobroRuta,
    cuenta_banco_id:ab.cuentaBancoId||null,
    empresa:ab.empresa
  };
  const {data,error} = await sb.from('abonos').insert(row).select().single();
  if(error && _esReenvio(error)){ ab._id = await _idYaGuardado('abonos',{documento_id:documentoId,monto:ab.monto,registrado_el:ab.registradoEl}); return; }
  if(error){console.error(error); _avisoCandadoEmpresa(error);} else ab._id = data.id;
}

// Una fila de la tabla roles → ROLES[rol]. La usa la carga inicial y la
// sincronización en vivo (cuando se cambia un permiso, se aplica sin F5).
function aplicarFilaRol(r){
  if(!r||!r.rol)return;
  // views puede venir como array, como string "ALL", o como texto JSON sin parsear
  let views = r.views;
      if (typeof views === 'string') {
        if (views === 'ALL') {
          views = 'ALL';
        } else {
          try { views = JSON.parse(views); } catch(e) { views = []; }
        }
      }
      if (Array.isArray(views) && views.length === 1 && views[0] === 'ALL') views = 'ALL';
      ROLES[r.rol] = {
        label:r.label,
        views: views,
        anular:r.anular, facturar:r.facturar, crearCliente:r.crear_cliente,
        editarInventario:r.editar_inventario, registrarAbono:r.registrar_abono,
        readonly:r.readonly, compraEspecial:r.compra_especial, asignarPiloto:r.asignar_piloto,
        convertirCajas:r.convertir_cajas
      };
    
}
if(typeof window!=='undefined')window.aplicarFilaRol=aplicarFilaRol;
function mapParadaRutaFromDB(p){
  return { id:p.id, pilotoId:p.piloto_id, motivo:p.motivo||'', titulo:p.titulo||'', nota:p.nota||'', direccion:p.direccion||'',
    lat:(p.lat!=null?Number(p.lat):null), lng:(p.lng!=null?Number(p.lng):null),
    horaLimite:p.hora_limite||'', ordenRuta:p.orden_ruta, hecha:p.hecha===true, hechaFecha:p.hecha_fecha,
    creada:p.creada, creadaPor:p.creada_por, eta:p.eta||null, hechaInfo:p.hecha_info||null, fecha:p.fecha||null };
}
async function guardarParadaRuta(p){
  const row = {
    piloto_id:p.pilotoId||null, titulo:p.titulo||'', nota:p.nota||null, direccion:p.direccion||null,
    lat:(p.lat!=null?p.lat:null), lng:(p.lng!=null?p.lng:null), hora_limite:p.horaLimite||null,
    orden_ruta:(p.ordenRuta!=null?p.ordenRuta:null), hecha:p.hecha===true, hecha_fecha:p.hechaFecha||null,
    creada_por:p.creadaPor||null, fecha:p.fecha||null
  };
  // Motivo (Recolecta/Entrega/Instalación/Otro). Si la columna todavía no
  // existe en la base (migración 20261125150000 sin correr), se reintenta
  // sin ella para que la parada se guarde igual.
  if (p.motivo) row.motivo = p.motivo;
  // Resultado / evidencia de texto (migración 20261125180000). Si la columna
  // todavía no existe, se reintenta sin ella.
  if (p.hechaInfo!==undefined) row.hecha_info = p.hechaInfo||null;
  const _sinMotivo = e => {
    if(!e) return false;
    const t=String(e.message||'')+String(e.details||'');
    let quitado=false;
    if(row.hecha_info!==undefined && /hecha_info/i.test(t)){ delete row.hecha_info; quitado=true; }
    if(row.motivo!==undefined && /motivo/i.test(t)){ delete row.motivo; quitado=true; }
    return quitado;
  };
  // Devuelve true sólo si la base de verdad guardó (al editar, una regla de
  // seguridad que no deja escribir devuelve 0 filas SIN error).
  if (p._nuevo) {
    delete p._nuevo;
    let {data,error} = await sb.from('paradas_ruta').insert(row).select().single();
    if(_sinMotivo(error)){ ({data,error} = await sb.from('paradas_ruta').insert(row).select().single()); }
    if(error){console.error('Error guardando parada de ruta:',error); p._nuevo=true; return false;}
    p.id = data.id; return true;
  } else {
    let data, error;
    try { ({data,error} = await sb.from('paradas_ruta').update(row).eq('id', p.id).select('id')); } catch(e){ error=e; }
    if(error && _colaRed(error)){ colaEntregas.encolar('parada',{id:p.id,row}); return true; }
    if(_sinMotivo(error)){ ({data,error} = await sb.from('paradas_ruta').update(row).eq('id', p.id).select('id')); }
    if(error){console.error('Error actualizando parada de ruta:',error); return false;}
    if(!data||!data.length){console.warn('La base no actualizó la parada '+p.id+' (sin permiso o ya no existe).'); return false;}
    return true;
  }
}
// Firma/foto de una parada hecha (tabla aparte, igual que las entregas).
async function guardarEvidenciaParada(paradaId,ev){
  try{
    const row={parada_id:paradaId,firma:ev.firma||null,foto:ev.foto||null,atendio:ev.atendio||null,
      registrado_por:ev.registradoPor||null,registrado_el:ev.registradoEl||new Date().toISOString()};
    let error;
    try{ ({error}=await sb.from('paradas_evidencia').upsert(row,{onConflict:'parada_id'})); }catch(e){ error=e; }
    if(error && _colaRed(error)){ colaEntregas.encolar('evidp',{row}); return true; }
    if(error){console.warn('Evidencia de parada no guardada:',error);return false;}
    return true;
  }catch(e){console.warn('Evidencia de parada no guardada:',e);return false;}
}
async function traerEvidenciaParada(p){
  if(!p)return null;
  if(p._evid!==undefined)return p._evid;
  try{
    const {data,error}=await sb.from('paradas_evidencia').select('firma,foto,atendio').eq('parada_id',p.id).maybeSingle();
    if(error){console.warn('No se pudo leer la evidencia de la parada:',error);return null;}
    p._evid=data||null; return p._evid;
  }catch(e){return null;}
}
if(typeof window!=='undefined'){ window.guardarEvidenciaParada=guardarEvidenciaParada; window.traerEvidenciaParada=traerEvidenciaParada; }
// Devuelve true sólo si la base REALMENTE borró la fila. Ojo: cuando la
// regla de seguridad (RLS) no deja borrar, la base no da error: simplemente
// borra 0 filas. Antes eso pasaba en silencio y la parada "volvía" al recargar.
async function borrarParadaRuta(id){
  const {data,error} = await sb.from('paradas_ruta').delete().eq('id', id).select('id');
  if(error){console.error('Error borrando parada de ruta:',error);return false;}
  if(!data||!data.length){console.warn('La base no borró la parada '+id+' (sin permiso o ya no existía).');return false;}
  return true;
}
// ── Prueba de entrega: firma y foto en la tabla APARTE entregas_evidencia ──
// (no dentro de documentos.entrega_info, que se baja en cada login). Una
// fila por documento; si se vuelve a entregar, se reemplaza. Devuelve true
// si quedó guardada; false si falló (p.ej. la tabla todavía no existe): en
// ese caso quien llama guarda la firma a la antigua para no perderla.
async function guardarEvidenciaEntrega(docId,ev){
  try{
    const row={documento_id:docId,firma:ev.firma||null,foto:ev.foto||null,recibe:ev.recibe||null,
      registrado_por:ev.registradoPor||null,registrado_el:ev.registradoEl||new Date().toISOString()};
    let error;
    try{ ({error}=await sb.from('entregas_evidencia').upsert(row,{onConflict:'documento_id'})); }catch(e){ error=e; }
    if(error && _colaRed(error)){ colaEntregas.encolar('evid',{row}); return true; }
    if(error){console.warn('Evidencia de entrega no guardada:',error);return false;}
    return true;
  }catch(e){console.warn('Evidencia de entrega no guardada:',e);return false;}
}
// Trae firma/foto de UNA entrega sólo cuando se va a mirar, y la deja
// cacheada en el documento (f._evid). null si no hay o no se pudo leer.
async function traerEvidenciaEntrega(f){
  if(!f)return null;
  if(f._evid!==undefined)return f._evid;
  try{
    const {data,error}=await sb.from('entregas_evidencia').select('firma,foto,recibe').eq('documento_id',f.id).maybeSingle();
    if(error){console.warn('No se pudo leer la evidencia de entrega:',error);return null;}
    f._evid=data||null; return f._evid;
  }catch(e){console.warn('No se pudo leer la evidencia de entrega:',e);return null;}
}
if(typeof window!=='undefined'){window.guardarEvidenciaEntrega=guardarEvidenciaEntrega;window.traerEvidenciaEntrega=traerEvidenciaEntrega;}

async function guardarCobroRuta(c){
  c.empresa = empresaDeDocumento(c.docId) || c.empresa || 'SEFE'; // blindaje: la del documento
  const row = {
    documento_id:c.docId, doc_num:c.docNum, cliente:c.cliente, monto:c.monto,
    modo:c.modo, no_boleta:c.noBoleta, no_recibo:c.noRecibo, cheque:c.cheque,
    banco:c.banco, piloto:c.piloto, fecha:c.fecha, estado:c.estado,
    recibido_por:c.recibidoPor, recibido_fecha:c.recibidoFecha,
    procesado_por:c.procesadoPor, procesado_fecha:c.procesadoFecha,
    empresa:c.empresa
  };
  // Cobro creado sin señal y todavía en la cola: se actualiza ahí mismo.
  if (c._colaKey && typeof colaEntregas!=='undefined') { colaEntregas.encolar('cobro',{k:c._colaKey,row}); return; }
  if (c._nuevo) {
    delete c._nuevo;
    let data, error;
    try { ({data,error} = await sb.from('cobros_ruta').insert(row).select().single()); } catch(e){ error=e; }
    if(error && _esReenvio(error)){ c.id = await _idYaGuardado('cobros_ruta',{documento_id:c.docId,monto:c.monto,fecha:c.fecha}); return; }
    if(error && _colaRed(error)){ c._colaKey='cobro:'+Date.now()+'-'+Math.random().toString(36).slice(2,7); colaEntregas.encolar('cobro',{k:c._colaKey,row}); return; }
    if(error){console.error('Error guardando cobro en ruta:',error); c._nuevo=true;}
    else c.id = data.id;
  } else {
    let error;
    try { ({error} = await sb.from('cobros_ruta').update(row).eq('id', c.id)); } catch(e){ error=e; }
    if(error && _colaRed(error)){ colaEntregas.encolar('cobroU',{id:c.id,row}); return; }
    if(error)console.error('Error actualizando cobro en ruta:',error);
  }
}

// Quitar un cobro en ruta que NO se procesó (ej. la entrega se regresó porque
// el cliente al final no pagó). La base solo lo permite si no está procesado
// (migración 20261211170000). Devuelve true si se borró.
async function borrarCobroRuta(id){
  try{
    const {data,error}=await sb.from('cobros_ruta').delete().eq('id',id).neq('estado','procesado').select('id');
    if(error){console.error('No se pudo quitar el cobro en ruta:',error);return false;}
    return Array.isArray(data)&&data.length>0;
  }catch(e){console.error('No se pudo quitar el cobro en ruta:',e);return false;}
}
if(typeof window!=='undefined')window.borrarCobroRuta=borrarCobroRuta;

async function guardarCompra(c){
  c.empresa = empresaDeProveedor(c.proveedorId) || c.empresa || 'SEFE'; // blindaje: la del proveedor
  const row = {
    proveedor_id:c.proveedorId, proveedor_nombre:c.proveedorNombre,
    items:c.items, total:c.total, fecha:c.fecha, estado_recepcion:c.estadoRecepcion,
    facturada:c.facturada, doc_prov:c.docProv, tipo_pago:c.tipoPago,
    dias_credito:c.diasCredito, vencimiento:c.vencimiento, especial:c.especial,
    oficializada:c.oficializada, mes:c.mes, anulado:c.anulado, motivo_anulacion:c.motivoAnulacion,
    empresa:c.empresa
  };
  if (c._nuevo) {
    // OJO: NO borrar _nuevo antes de guardar. Mientras el insert viaja, el
    // aviso del websocket puede llegar antes que la respuesta; realtime usa
    // esta marca para reconocer la copia local (su id es provisorio) y no
    // duplicarla. Se borra recién cuando la base confirma el id real.
    const {data,error} = await sb.from('compras').insert(row).select().single();
    if(error){console.error('Error guardando compra:',error); _avisoCandadoEmpresa(error);}
    else { c.id = data.id; delete c._nuevo; }
  } else {
    const {error} = await sb.from('compras').update(row).eq('id', c.id);
    if(error){console.error('Error actualizando compra:',error); _avisoCandadoEmpresa(error);}
  }
}

// Devuelve {ok, error}. Con RLS, un borrado sin permiso NO da error: borra
// 0 filas. Por eso se pide de vuelta lo borrado (.select) y se confirma que
// la fila de verdad se fue; si no, la pantalla no debe decir "eliminada".
async function borrarCompra(id){
  const {data, error} = await sb.from('compras').delete().eq('id', id).select('id');
  if(error){ console.error('Error eliminando compra:',error); return {ok:false, error:error.message||String(error)}; }
  if(!data||!data.length) return {ok:false, error:'la base no permitió borrarla (permiso)'};
  return {ok:true};
}
if(typeof window!=='undefined')window.borrarCompra=borrarCompra;

// Guardar un pago a proveedor (abono sobre una compra)
async function guardarPagoProveedor(compraId, pago){
  pago.empresa = empresaDeCompra(compraId) || pago.empresa || 'SEFE'; // blindaje: la de la compra
  const row = {
    compra_id:compraId, fecha:pago.fecha, monto:pago.monto, metodo:pago.metodo,
    referencia:pago.referencia, no_recibo:pago.noRecibo, comprobante:pago.comprobante,
    registrado_por:pago.registradoPor, registrado_el:pago.registradoEl,
    anulado:pago.anulado, motivo_anulacion:pago.motivoAnulacion, es_cierre:pago.esCierre,
    cuenta_banco_id:pago.cuentaBancoId||null, empresa:pago.empresa
  };
  const {data,error} = await sb.from('pagos_proveedor').insert(row).select().single();
  if(error && _esReenvio(error)){ pago._id = await _idYaGuardado('pagos_proveedor',{compra_id:compraId,monto:pago.monto,registrado_el:pago.registradoEl}); return true; }
  if(error){console.error('Error guardando pago a proveedor:',error); _avisoCandadoEmpresa(error); return false;}
  pago._id = data.id; return true;
}

// Ajuste ATÓMICO de stock: suma/resta el delta directo en la base (no guarda
// el valor absoluto), así dos operaciones concurrentes no se pisan. Reconcilia
// el valor local con el REAL que devuelve la base. Si la función todavía no
// existe en la base (no se corrió el SQL), cae al guardado del producto entero.
async function ajustarStockDB(p, delta, campo){
  try{
    const col = (campo==='stockCajas') ? 'stock_cajas' : 'stock';
    const {data,error} = await sb.rpc('sefe_ajustar_stock', {p_id:p.id, p_delta:delta, p_campo:col});
    if(error) throw error;
    if(data!=null){ p[campo]=Number(data); } // valor real tras el ajuste atómico
  }catch(e){
    console.error('ajustarStockDB: uso respaldo (guardarProducto):', e && (e.message||e.code||e));
    if(typeof guardarProducto==='function') await guardarProducto(p);
  }
}
if(typeof window!=='undefined') window.ajustarStockDB=ajustarStockDB;

async function guardarProducto(p){
  const row = {
    codigo:p.codigo, codigo_barras:p.codigoBarras||null, nombre:p.nombre, precio:p.precio, costo:p.costo,
    unidad:p.unidad, stock:p.stock, proveedor_ids:p.proveedorIds,
    sku_proveedor:p.skuProveedor, nombre_proveedor:p.nombreProveedor,
    marca:p.marca||null, activo:p.activo!==false,
    tipo_empaque:p.tipoEmpaque||'unidad', unidades_por_caja:p.unidadesPorCaja, stock_cajas:p.stockCajas||0,
    precio_unidad:p.precioUnidad||0, conversiones:p.conversiones||[], categoria:p.categoria||null,
    empresa:p.empresa||'SEFE'
  };
  if (p._nuevo) {
    // Producto nuevo: INSERT, y Supabase genera el id real
    delete p._nuevo;
    const {data,error} = await sb.from('productos').insert(row).select().single();
    if(error){console.error('Error guardando producto:',error); p._nuevo=true;}
    else p.id = data.id;
  } else {
    // Producto existente: UPDATE
    const {error} = await sb.from('productos').update(row).eq('id', p.id);
    if(error)console.error('Error actualizando producto:',error);
  }
}

async function guardarCategoria(cat){
  const row = { nombre:cat.nombre, umbral_stock:Number(cat.umbralStock)||0 };
  const {error} = await sb.from('categorias').upsert(row,{onConflict:'nombre'});
  if(error)console.error('Error guardando categoría:',error);
  return !error;
}
async function borrarCategoria(nombre){
  const {error} = await sb.from('categorias').delete().eq('nombre', nombre);
  if(error)console.error('Error borrando categoría:',error);
  return !error;
}

// ── Recordatorios (módulo general) ──────────────────────────
function mapRecordatorioFromDB(r){
  return {
    id:r.id, titulo:r.titulo, nota:r.nota||'', tipo:r.tipo||'tarea',
    refId:r.ref_id, refLabel:r.ref_label||'',
    fechaVencimiento:r.fecha_vencimiento, asignadoA:r.asignado_a||'', creadoPor:r.creado_por||'',
    prioridad:r.prioridad||'normal', hecho:r.hecho===true, hechoPor:r.hecho_por||'', hechoFecha:r.hecho_fecha,
    creado:r.creado
  };
}
async function guardarRecordatorio(rec){
  const row={
    titulo:rec.titulo, nota:rec.nota||null, tipo:rec.tipo||'tarea',
    ref_id:rec.refId||null, ref_label:rec.refLabel||null,
    fecha_vencimiento:rec.fechaVencimiento||null, asignado_a:rec.asignadoA||null, creado_por:rec.creadoPor||null,
    prioridad:rec.prioridad||'normal', hecho:rec.hecho===true, hecho_por:rec.hechoPor||null, hecho_fecha:rec.hechoFecha||null
  };
  if(rec._nuevo){
    delete rec._nuevo;
    const {data,error}=await sb.from('recordatorios').insert(row).select().single();
    if(error){console.error('Error guardando recordatorio:',error); rec._nuevo=true;}
    else rec.id=data.id;
  }else{
    const {error}=await sb.from('recordatorios').update(row).eq('id',rec.id);
    if(error)console.error('Error actualizando recordatorio:',error);
  }
}
async function borrarRecordatorio(id){
  const {error}=await sb.from('recordatorios').delete().eq('id',id);
  if(error)console.error('Error borrando recordatorio:',error);
}
if(typeof window!=='undefined'){window.guardarRecordatorio=guardarRecordatorio;window.borrarRecordatorio=borrarRecordatorio;}

function mapCotizacionFromDB(c){
  return {
    id:c.id, numero:c.numero,
    clienteId:c.cliente_id, clienteNombre:c.cliente_nombre||'', clienteComercial:c.cliente_comercial||'', clienteNit:c.cliente_nit||'', clienteContacto:c.cliente_contacto||'', clienteTel:c.cliente_tel||'', clienteEmail:c.cliente_email||'',
    vendedorId:c.vendedor_id, vendedorNombre:c.vendedor_nombre||'', vendedorTel:c.vendedor_tel||'', vendedorEmail:c.vendedor_email||'',
    items:c.items||[], totales:c.totales||{},
    observaciones:c.observaciones||'', validezDias:Number(c.validez_dias)||15, fechaVence:c.fecha_vence,
    estado:c.estado||'borrador', creadoPor:c.creado_por||'', creada:c.creada,
    convertidoPedidoId:c.convertido_pedido_id||null,
    empresa:c.empresa||'SEFE'
  };
}
async function guardarCotizacion(cot){
  const row={
    numero:cot.numero, cliente_id:cot.clienteId||null, cliente_nombre:cot.clienteNombre||null,
    cliente_comercial:cot.clienteComercial||null, cliente_nit:cot.clienteNit||null, cliente_contacto:cot.clienteContacto||null, cliente_tel:cot.clienteTel||null, cliente_email:cot.clienteEmail||null,
    vendedor_id:cot.vendedorId||null, vendedor_nombre:cot.vendedorNombre||null, vendedor_tel:cot.vendedorTel||null, vendedor_email:cot.vendedorEmail||null,
    items:cot.items||[], totales:cot.totales||{},
    observaciones:cot.observaciones||null, validez_dias:cot.validezDias||15, fecha_vence:cot.fechaVence||null,
    estado:cot.estado||'borrador', creado_por:cot.creadoPor||null, creada:cot.creada||null,
    convertido_pedido_id:cot.convertidoPedidoId||null,
    empresa:(cot.empresa=empresaDeCliente(cot.clienteId)||cot.empresa||'SEFE') // blindaje: la del cliente
  };
  if(cot._nuevo){
    delete cot._nuevo;
    const _numBase = (typeof SEFE_CONFIG!=='undefined' && SEFE_CONFIG.funciones && SEFE_CONFIG.funciones.numeroPorBase===true);
    if(_numBase) delete row.numero; // el número lo asigna la base (secuencia)
    const {data,error}=await sb.from('cotizaciones').insert(row).select().single();
    if(error){console.error('Error guardando cotización:',error); _avisoCandadoEmpresa(error); cot._nuevo=true; return false;}
    cot.id=data.id; if(_numBase && data.numero!=null) cot.numero=data.numero; return true;
  }else{
    const {error}=await sb.from('cotizaciones').update(row).eq('id',cot.id);
    if(error){console.error('Error actualizando cotización:',error); _avisoCandadoEmpresa(error); return false;}
    return true;
  }
}
async function borrarCotizacion(id){
  const {error}=await sb.from('cotizaciones').delete().eq('id',id);
  if(error)console.error('Error borrando cotización:',error);
}
if(typeof window!=='undefined'){window.guardarCotizacion=guardarCotizacion;window.borrarCotizacion=borrarCotizacion;}

// ── Saldo a favor de clientes (creditos_cliente) ────────────
// Libro del saldo a favor: 'ingreso' entra crédito (sobrepago/anticipo),
// 'aplicacion' lo usa en una factura. El saldo se calcula en la app.
function mapCreditoFromDB(c){
  return {
    id:c.id, clienteId:c.cliente_id, tipo:c.tipo||'ingreso', monto:Number(c.monto)||0,
    fecha:c.fecha, documentoId:c.documento_id, noRecibo:c.no_recibo, metodo:c.metodo,
    referencia:c.referencia, cuentaBancoId:c.cuenta_banco_id, concepto:c.concepto,
    registradoPor:c.registrado_por, registradoEl:c.registrado_el,
    anulado:c.anulado===true, motivoAnulacion:c.motivo_anulacion, _id:c.id,
    empresa:c.empresa||'SEFE'
  };
}
async function guardarCredito(cr){
  const row={
    cliente_id:cr.clienteId, tipo:cr.tipo||'ingreso', monto:cr.monto, fecha:cr.fecha||null,
    documento_id:cr.documentoId||null, no_recibo:cr.noRecibo||null, metodo:cr.metodo||null,
    referencia:cr.referencia||null, cuenta_banco_id:cr.cuentaBancoId||null, concepto:cr.concepto||null,
    registrado_por:cr.registradoPor||null, registrado_el:cr.registradoEl||null, anulado:cr.anulado===true,
    empresa:(cr.empresa=empresaDeCliente(cr.clienteId)||cr.empresa||'SEFE') // blindaje: la del cliente
  };
  const {data,error}=await sb.from('creditos_cliente').insert(row).select().single();
  if(error && _esReenvio(error)){ const id=await _idYaGuardado('creditos_cliente',{cliente_id:cr.clienteId,tipo:row.tipo,monto:cr.monto,registrado_el:row.registrado_el}); if(id){cr.id=id;cr._id=id;} return true; }
  if(error){console.error('Error guardando saldo a favor:',error); _avisoCandadoEmpresa(error); return false;}
  cr.id=data.id; cr._id=data.id; return true;
}
async function anularCreditoDB(cr){
  if(!cr._id&&!cr.id)return;
  const {error}=await sb.from('creditos_cliente').update({anulado:true,motivo_anulacion:cr.motivoAnulacion||null}).eq('id',cr._id||cr.id);
  if(error)console.error('Error anulando saldo a favor:',error);
}
if(typeof window!=='undefined'){window.guardarCredito=guardarCredito;window.anularCreditoDB=anularCreditoDB;}

async function guardarAuditoria(entry){
  const row = {
    fecha:entry.fecha, usuario:entry.usuario, rol:entry.rol,
    accion:entry.accion, detalle:entry.detalle, prev_hash:entry.prevHash, hash:entry.hash
  };
  const {error} = await sb.from('auditoria').insert(row);
  if(error)console.error(error);
}

// Actualizar solo el stock de un producto (usado al facturar/comprar)
async function actualizarStock(productoId, nuevoStock){
  const {error} = await sb.from('productos').update({stock:nuevoStock}).eq('id', productoId);
  if(error)console.error(error);
}

// Anular un abono (UPDATE por su id en la base)
async function anularAbonoDB(abono){
  if(!abono._id)return; // si no tiene id de base, no estaba guardado
  const {error}=await sb.from('abonos').update({
    anulado:true, motivo_anulacion:abono.motivoAnulacion
  }).eq('id', abono._id);
  if(error)console.error('Error anulando abono:',error);
}

// Editar un abono existente (UPDATE de campos editables por su id en la base).
async function actualizarAbonoDB(abono){
  if(!abono._id)return; // si no tiene id de base, no estaba guardado
  const {error}=await sb.from('abonos').update({
    fecha:abono.fecha, monto:abono.monto, metodo:abono.metodo,
    referencia:abono.referencia, no_recibo:abono.noRecibo,
    cuenta_banco_id:abono.cuentaBancoId||null
  }).eq('id', abono._id);
  if(error)console.error('Error actualizando abono:',error);
}

// Anular un pago a proveedor (UPDATE por su id en la base)
async function anularPagoProveedorDB(pago){
  if(!pago._id)return;
  const {error}=await sb.from('pagos_proveedor').update({
    anulado:true, motivo_anulacion:pago.motivoAnulacion
  }).eq('id', pago._id);
  if(error)console.error('Error anulando pago a proveedor:',error);
}

// Asignarle la cuenta de banco a un pago que se registró sin ella
// (compra al contado que quedó "sin asignar"). Se usa desde Bancos.
async function actualizarCuentaPagoProveedor(pago){
  if(!pago._id)return;
  const {error}=await sb.from('pagos_proveedor').update({
    cuenta_banco_id:pago.cuentaBancoId||null
  }).eq('id', pago._id);
  if(error)console.error('Error asignando la cuenta al pago:',error);
}
if(typeof window!=='undefined')window.actualizarCuentaPagoProveedor=actualizarCuentaPagoProveedor;

// Guardar/actualizar un usuario en la tabla usuarios
async function guardarUsuario(u){
  const row = {
    nombre:u.nombre, correo:u.correo, rol:u.rol, activo:u.activo,
    vendedor_id:u.vendedorId, piloto_id:u.pilotoId, puede_repartir:u.puedeRepartir===true
  };
  if (u._nuevo) {
    delete u._nuevo;
    const {data,error} = await sb.from('usuarios').insert(row).select().single();
    if(error){console.error('Error guardando usuario:',error); u._nuevo=true;}
    else u.id = data.id;
  } else {
    const {error} = await sb.from('usuarios').update(row).eq('id', u.id);
    if(error)console.error('Error actualizando usuario:',error);
  }
}

// Guardar/actualizar un vendedor
async function guardarVendedor(v){
  const row = {nombre:v.nombre};
  // Desde Usuarios → Vendedores se elige la empresa (null = las dos) y si
  // está activo; el resto de pantallas solo cambia el nombre.
  if (Object.prototype.hasOwnProperty.call(v,'empresa') && !v._nuevo) row.empresa = v.empresa || null;
  if (typeof v.activo === 'boolean') row.activo = v.activo;
  if (v._nuevo) {
    delete v._nuevo;
    // Multiempresa: un vendedor nuevo nace marcado con la empresa activa,
    // salvo que se haya elegido otra (o null = compartido, se ve en las dos).
    row.empresa = Object.prototype.hasOwnProperty.call(v,'empresa') ? (v.empresa||null)
      : ((typeof empresaParaNuevo==='function') ? empresaParaNuevo() : 'SEFE');
    const {data,error} = await sb.from('vendedores').insert(row).select().single();
    if(error){console.error('Error guardando vendedor:',error); v._nuevo=true; return false;}
    else { v.id = data.id; v.empresa = data.empresa; v.activo = data.activo; }
  } else {
    const {data,error} = await sb.from('vendedores').update(row).eq('id', v.id).select('id');
    if(error){console.error('Error actualizando vendedor:',error); return false;}
    if(!data||!data.length) return false;
  }
  return true;
}

// Guardar/actualizar un piloto
async function guardarPiloto(p){
  const row = {nombre:p.nombre};
  if (p._nuevo) {
    delete p._nuevo;
    const {data,error} = await sb.from('pilotos').insert(row).select().single();
    if(error){console.error('Error guardando piloto:',error); p._nuevo=true;}
    else p.id = data.id;
  } else {
    const {error} = await sb.from('pilotos').update(row).eq('id', p.id);
    if(error)console.error('Error actualizando piloto:',error);
  }
}

// Guardar/actualizar un proveedor
async function guardarProveedor(pr){
  const row = {nombre:pr.nombre, razon_social:pr.razonSocial, nit:pr.nit, telefono:pr.telefono, correo:pr.correo, dias_credito:pr.diasCredito, empresa:pr.empresa||'SEFE'};
  if (pr._nuevo) {
    delete pr._nuevo;
    const {data,error} = await sb.from('proveedores').insert(row).select().single();
    if(error){console.error('Error guardando proveedor:',error); pr._nuevo=true;}
    else pr.id = data.id;
  } else {
    const {error} = await sb.from('proveedores').update(row).eq('id', pr.id);
    if(error)console.error('Error actualizando proveedor:',error);
  }
}
if(typeof window!=='undefined')window.guardarProveedor=guardarProveedor;

// ── Cuentas de banco ──────────────────────────────────────
async function guardarCuentaBanco(c){
  const row = {nombre:c.nombre, banco:c.banco||null, numero:c.numero||null, tipo:c.tipo||'monetaria',
    moneda:c.moneda||'GTQ', saldo_inicial:Number(c.saldoInicial)||0, activo:c.activo!==false, empresa:c.empresa||'SEFE'};
  if (c._nuevo) {
    delete c._nuevo;
    const {data,error} = await sb.from('cuentas_banco').insert(row).select().single();
    if(error){console.error('Error guardando cuenta:',error); c._nuevo=true;}
    else c.id = data.id;
  } else {
    const {error} = await sb.from('cuentas_banco').update(row).eq('id', c.id);
    if(error)console.error('Error actualizando cuenta:',error);
  }
}
async function eliminarCuentaBanco(id){
  const {error} = await sb.from('cuentas_banco').delete().eq('id', id);
  if(error)console.error('Error eliminando cuenta:',error);
}
// ── Movimientos de banco (fase siguiente) ─────────────────
async function guardarMovimientoBanco(m){
  const row = {cuenta_id:m.cuentaId, fecha:m.fecha, tipo:m.tipo, monto:Number(m.monto)||0,
    concepto:m.concepto||null, categoria:m.categoria||null, origen:m.origen||'manual', origen_id:m.origenId||null,
    cuenta_destino_id:m.cuentaDestinoId||null, referencia:m.referencia||null, poliza:m.poliza||null,
    beneficiario:m.beneficiario||null,
    registrado_por:m.registradoPor||null, anulado:m.anulado===true,
    // blindaje: la de la cuenta; si la cuenta es compartida (sin empresa),
    // se respeta la empresa activa con que se creó el movimiento.
    empresa:(m.empresa=empresaDeCuenta(m.cuentaId)||m.empresa||'SEFE')};
  if (m._nuevo) {
    delete m._nuevo;
    // La hora de la compu viaja con el movimiento: si la red reenvía la misma
    // solicitud, la copia trae la misma huella y la base la rechaza.
    if(!m.registradoEl) m.registradoEl = new Date().toISOString();
    row.registrado_el = m.registradoEl;
    const {data,error} = await sb.from('movimientos_banco').insert(row).select().single();
    if(error && _esReenvio(error)){ m.id = await _idYaGuardado('movimientos_banco',{cuenta_id:row.cuenta_id,tipo:row.tipo,monto:row.monto,registrado_el:row.registrado_el}); return; }
    if(error){console.error('Error guardando movimiento:',error); m._nuevo=true;}
    else m.id = data.id;
  } else {
    const {error} = await sb.from('movimientos_banco').update(row).eq('id', m.id);
    if(error)console.error('Error actualizando movimiento:',error);
  }
}
// Marca (o desmarca) uno o varios movimientos como conciliados con el banco.
// Sólo toca las columnas de conciliación — no roza el resto del movimiento.
async function marcarConciliadoBanco(idOrIds, val, ref){
  const on=val===true;
  const cambios={conciliado:on, conciliado_el: on ? new Date().toISOString() : null};
  // Al desmarcar se borra la referencia; al marcar a mano se guarda la llave
  // de la línea del banco. Al marcar sin ref (automático) no se toca la ref.
  if(!on) cambios.conciliado_ref=null;
  else if(ref!==undefined) cambios.conciliado_ref=ref||null;
  const q=sb.from('movimientos_banco').update(cambios);
  const {error}= Array.isArray(idOrIds) ? await q.in('id', idOrIds) : await q.eq('id', idOrIds);
  if(error){console.error('Error marcando conciliado:',error);return false;}
  return true;
}
if(typeof window!=='undefined'){window.guardarCuentaBanco=guardarCuentaBanco;window.eliminarCuentaBanco=eliminarCuentaBanco;window.guardarMovimientoBanco=guardarMovimientoBanco;window.marcarConciliadoBanco=marcarConciliadoBanco;}

// ── Historial de conciliaciones bancarias ──────────────────
function mapConciliacionFromDB(c){
  return {
    id:c.id, cuentaId:c.cuenta_id, desde:c.periodo_desde, hasta:c.periodo_hasta,
    saldoBanco:Number(c.saldo_banco)||0, saldoSefe:Number(c.saldo_sefe)||0, diferencia:Number(c.diferencia)||0,
    nConciliados:c.n_conciliados||0, nSoloBanco:c.n_solo_banco||0, nSoloSefe:c.n_solo_sefe||0,
    archivo:c.archivo||'', notas:c.notas||'', guardadoPor:c.guardado_por||'', guardadoEl:c.guardado_el
  };
}
// Guarda una conciliación (el resumen del cierre). Devuelve el registro
// mapeado, o null si falló (p.ej. la tabla todavía no existe).
async function guardarConciliacion(rec){
  const row={
    cuenta_id:rec.cuentaId||null, periodo_desde:rec.desde||null, periodo_hasta:rec.hasta||null,
    saldo_banco:rec.saldoBanco||0, saldo_sefe:rec.saldoSefe||0, diferencia:rec.diferencia||0,
    n_conciliados:rec.nConciliados||0, n_solo_banco:rec.nSoloBanco||0, n_solo_sefe:rec.nSoloSefe||0,
    archivo:rec.archivo||null, notas:rec.notas||null,
    guardado_por:rec.guardadoPor||null, guardado_el:new Date().toISOString()
  };
  const {data,error}=await sb.from('conciliaciones').insert(row).select().single();
  if(error){console.error('Error guardando conciliación:',error);return null;}
  return mapConciliacionFromDB(data);
}
if(typeof window!=='undefined'){window.guardarConciliacion=guardarConciliacion;}

// ── Empleados (módulo de planilla) ─────────────────────────
function mapEmpleadoFromDB(e){
  return {
    id:e.id, nombre:e.nombre||'', puesto:e.puesto||'', dpi:e.dpi||'', nit:e.nit||'',
    igss:e.igss_afiliacion||'', vendedorId:e.vendedor_id||null,
    sueldoBase:Number(e.sueldo_base)||0, bonifIncentivo:Number(e.bonif_incentivo)||0,
    cuentaBancoId:e.cuenta_banco_id||null, activo:e.activo!==false, fechaIngreso:e.fecha_ingreso||null,
    empresa:e.empresa||'SEFE'
  };
}
async function guardarEmpleado(emp){
  const row={
    nombre:emp.nombre, puesto:emp.puesto||null, dpi:emp.dpi||null, nit:emp.nit||null,
    igss_afiliacion:emp.igss||null, vendedor_id:emp.vendedorId||null,
    sueldo_base:emp.sueldoBase||0, bonif_incentivo:emp.bonifIncentivo||0,
    cuenta_banco_id:emp.cuentaBancoId||null, activo:emp.activo!==false, fecha_ingreso:emp.fechaIngreso||null,
    empresa:emp.empresa||'SEFE'
  };
  if(emp._nuevo){
    delete emp._nuevo;
    const {data,error}=await sb.from('empleados').insert(row).select().single();
    if(error){console.error('Error guardando empleado:',error);emp._nuevo=true;return false;}
    emp.id=data.id; return true;
  }else{
    const {error}=await sb.from('empleados').update(row).eq('id',emp.id);
    if(error){console.error('Error actualizando empleado:',error);return false;}
    return true;
  }
}
if(typeof window!=='undefined'){window.guardarEmpleado=guardarEmpleado;}

// ── Planillas quincenales ──────────────────────────────────
// El detalle (una fila por empleado) se guarda en la columna JSONB
// 'lineas'; las columnas sueltas son el resumen para listar/reportar.
function mapPlanillaFromDB(p){
  let lineas=p.lineas;
  if(typeof lineas==='string'){try{lineas=JSON.parse(lineas);}catch(e){lineas=[];}}
  return {
    id:p.id, desde:p.periodo_desde, hasta:p.periodo_hasta, etiqueta:p.etiqueta||'',
    estado:p.estado||'borrador',
    totalIngresos:Number(p.total_ingresos)||0, totalDescuentos:Number(p.total_descuentos)||0,
    totalNeto:Number(p.total_neto)||0, nEmpleados:p.n_empleados||0,
    notas:p.notas||'', lineas:Array.isArray(lineas)?lineas:[],
    creadoPor:p.creado_por||'', creadoEl:p.creado_el, actualizadoEl:p.actualizado_el,
    empresa:p.empresa||'SEFE'
  };
}
// Inserta (si _nuevo) o actualiza una planilla. Devuelve true/false.
async function guardarPlanilla(pl){
  const row={
    periodo_desde:pl.desde||null, periodo_hasta:pl.hasta||null, etiqueta:pl.etiqueta||null,
    estado:pl.estado||'borrador',
    total_ingresos:pl.totalIngresos||0, total_descuentos:pl.totalDescuentos||0,
    total_neto:pl.totalNeto||0, n_empleados:pl.nEmpleados||0,
    notas:pl.notas||null, lineas:pl.lineas||[],
    actualizado_el:new Date().toISOString(),
    empresa:pl.empresa||'SEFE'
  };
  if(pl._nuevo){
    delete pl._nuevo;
    row.creado_por=pl.creadoPor||null;
    const {data,error}=await sb.from('planillas').insert(row).select().single();
    if(error){console.error('Error guardando planilla:',error);pl._nuevo=true;return false;}
    pl.id=data.id; return true;
  }else{
    const {error}=await sb.from('planillas').update(row).eq('id',pl.id);
    if(error){console.error('Error actualizando planilla:',error);return false;}
    return true;
  }
}
if(typeof window!=='undefined'){window.guardarPlanilla=guardarPlanilla;}

// Borra una planilla (sus movimientos de banco se anulan aparte, en la UI).
async function borrarPlanilla(id){
  const {error}=await sb.from('planillas').delete().eq('id',id);
  if(error){console.error('Error borrando planilla:',error);return false;}
  return true;
}
if(typeof window!=='undefined'){window.borrarPlanilla=borrarPlanilla;}

// ── Controles · Ambientales (servicios de recarga) ─────────
function mapAmbServicioFromDB(a){
  return {
    id:a.id, clienteId:a.cliente_id, ubicacion:a.ubicacion||'', aroma:a.aroma||'',
    fecha:a.fecha||null, proximo:a.proximo||null, nota:a.nota||'',
    frecuenciaValor:(a.frecuencia_valor!=null?a.frecuencia_valor:null),
    frecuenciaUnidad:a.frecuencia_unidad||'mes',
    historial:Array.isArray(a.historial)?a.historial:[],
    creadoPor:a.creado_por||'', creado:a.creado,
    empresa:a.empresa||'SEFE'
  };
}
async function guardarAmbServicio(s){
  const row={
    cliente_id:s.clienteId||null, ubicacion:s.ubicacion||null, aroma:s.aroma||null,
    fecha:s.fecha||null, proximo:s.proximo||null, nota:s.nota||null,
    frecuencia_valor:(s.frecuenciaValor!=null?s.frecuenciaValor:null),
    frecuencia_unidad:s.frecuenciaUnidad||null,
    historial:Array.isArray(s.historial)?s.historial:[],
    empresa:s.empresa||'SEFE'
  };
  if(s._nuevo){
    delete s._nuevo;
    row.creado_por=s.creadoPor||null;
    const {data,error}=await sb.from('ctrl_ambientales').insert(row).select().single();
    if(error){console.error('Error guardando ambiental:',error);s._nuevo=true;return false;}
    s.id=data.id; return true;
  }else{
    const {error}=await sb.from('ctrl_ambientales').update(row).eq('id',s.id);
    if(error){console.error('Error actualizando ambiental:',error);return false;}
    return true;
  }
}
async function borrarAmbServicio(id){
  const {error}=await sb.from('ctrl_ambientales').delete().eq('id',id);
  if(error){console.error('Error borrando ambiental:',error);return false;}
  return true;
}
if(typeof window!=='undefined'){window.guardarAmbServicio=guardarAmbServicio;window.borrarAmbServicio=borrarAmbServicio;}

// ── Controles · Baterías (tipos/stock) ─────────────────────
function mapBatTipoFromDB(t){
  return { id:t.id, nombre:t.nombre||'', stock:Number(t.stock)||0, creado:t.creado };
}
async function guardarBatTipo(t){
  const row={ nombre:t.nombre, stock:Number(t.stock)||0 };
  if(t._nuevo){
    delete t._nuevo;
    const {data,error}=await sb.from('ctrl_bat_tipos').insert(row).select().single();
    if(error){console.error('Error guardando tipo de batería:',error);t._nuevo=true;return false;}
    t.id=data.id; return true;
  }else{
    const {error}=await sb.from('ctrl_bat_tipos').update(row).eq('id',t.id);
    if(error){console.error('Error actualizando tipo de batería:',error);return false;}
    return true;
  }
}
async function borrarBatTipo(id){
  const {error}=await sb.from('ctrl_bat_tipos').delete().eq('id',id);
  if(error){console.error('Error borrando tipo de batería:',error);return false;}
  return true;
}

// ── Controles · Baterías (cambios por cliente/equipo) ──────
function mapBatCambioFromDB(c){
  return {
    id:c.id, clienteId:c.cliente_id, equipo:c.equipo||'', tipoId:c.tipo_id, pilotoId:c.piloto_id||null,
    cantidad:Number(c.cantidad)||0, fecha:c.fecha||null, proximo:c.proximo||null,
    nota:c.nota||'', creadoPor:c.creado_por||'', creado:c.creado
  };
}
async function guardarBatCambio(c){
  const row={
    cliente_id:c.clienteId||null, equipo:c.equipo||null, tipo_id:c.tipoId||null, piloto_id:c.pilotoId||null,
    cantidad:Number(c.cantidad)||0, fecha:c.fecha||null, proximo:c.proximo||null, nota:c.nota||null
  };
  if(c._nuevo){
    delete c._nuevo;
    row.creado_por=c.creadoPor||null;
    const {data,error}=await sb.from('ctrl_bat_cambios').insert(row).select().single();
    if(error){console.error('Error guardando cambio de batería:',error);c._nuevo=true;return false;}
    c.id=data.id; return true;
  }else{
    const {error}=await sb.from('ctrl_bat_cambios').update(row).eq('id',c.id);
    if(error){console.error('Error actualizando cambio de batería:',error);return false;}
    return true;
  }
}
async function borrarBatCambio(id){
  const {error}=await sb.from('ctrl_bat_cambios').delete().eq('id',id);
  if(error){console.error('Error borrando cambio de batería:',error);return false;}
  return true;
}
if(typeof window!=='undefined'){
  window.guardarBatTipo=guardarBatTipo; window.borrarBatTipo=borrarBatTipo;
  window.guardarBatCambio=guardarBatCambio; window.borrarBatCambio=borrarBatCambio;
}

// ── Controles · Baterías (entregas de bodega a pilotos) ────
function mapBatEntregaFromDB(e){
  return {
    id:e.id, pilotoId:e.piloto_id||null, tipoId:e.tipo_id, cantidad:Number(e.cantidad)||0,
    fecha:e.fecha||null, nota:e.nota||'', creadoPor:e.creado_por||'', creado:e.creado
  };
}
async function guardarBatEntrega(e){
  const row={
    piloto_id:e.pilotoId||null, tipo_id:e.tipoId||null, cantidad:Number(e.cantidad)||0,
    fecha:e.fecha||null, nota:e.nota||null
  };
  if(e._nuevo){
    delete e._nuevo;
    row.creado_por=e.creadoPor||null;
    const {data,error}=await sb.from('ctrl_bat_entregas').insert(row).select().single();
    if(error){console.error('Error guardando entrega de batería:',error);e._nuevo=true;return false;}
    e.id=data.id; return true;
  }else{
    const {error}=await sb.from('ctrl_bat_entregas').update(row).eq('id',e.id);
    if(error){console.error('Error actualizando entrega de batería:',error);return false;}
    return true;
  }
}
async function borrarBatEntrega(id){
  const {error}=await sb.from('ctrl_bat_entregas').delete().eq('id',id);
  if(error){console.error('Error borrando entrega de batería:',error);return false;}
  return true;
}
if(typeof window!=='undefined'){window.guardarBatEntrega=guardarBatEntrega;window.borrarBatEntrega=borrarBatEntrega;}

// ── Controles · Gasolina (consumo por vehículo/piloto) ─────
function mapGasolinaFromDB(g){
  return {
    id:g.id, pilotoId:g.piloto_id||null, vehiculo:g.vehiculo||'', fecha:g.fecha||null,
    galones:Number(g.galones)||0, monto:Number(g.monto)||0,
    kilometraje:(g.kilometraje==null?null:Number(g.kilometraje)),
    cuentaId:g.cuenta_id||null, movPoliza:g.mov_poliza||null, nota:g.nota||'',
    creadoPor:g.creado_por||'', creado:g.creado,
    empresa:g.empresa||'SEFE' // multiempresa: qué empresa pagó la gasolina (control compartido)
  };
}
async function guardarGasolina(g){
  const row={
    piloto_id:g.pilotoId||null, vehiculo:g.vehiculo||null, fecha:g.fecha||null,
    galones:Number(g.galones)||0, monto:Number(g.monto)||0,
    kilometraje:(g.kilometraje==null||g.kilometraje===''?null:Number(g.kilometraje)),
    cuenta_id:g.cuentaId||null, mov_poliza:g.movPoliza||null, nota:g.nota||null,
    empresa:g.empresa||'SEFE' // multiempresa: empresa que pagó la gasolina
  };
  if(g._nuevo){
    delete g._nuevo;
    row.creado_por=g.creadoPor||null;
    const {data,error}=await sb.from('ctrl_gasolina').insert(row).select().single();
    if(error){console.error('Error guardando gasolina:',error);g._nuevo=true;return false;}
    g.id=data.id; return true;
  }else{
    const {error}=await sb.from('ctrl_gasolina').update(row).eq('id',g.id);
    if(error){console.error('Error actualizando gasolina:',error);return false;}
    return true;
  }
}
async function borrarGasolina(id){
  const {error}=await sb.from('ctrl_gasolina').delete().eq('id',id);
  if(error){console.error('Error borrando gasolina:',error);return false;}
  return true;
}
if(typeof window!=='undefined'){window.guardarGasolina=guardarGasolina;window.borrarGasolina=borrarGasolina;}

// ── Planilla · Recibos especiales (prestaciones) ───────────
function mapReciboEspecialFromDB(r){
  let lineas=r.lineas;
  if(typeof lineas==='string'){try{lineas=JSON.parse(lineas);}catch(e){lineas=[];}}
  return {
    id:r.id, tipo:r.tipo||'otro', concepto:r.concepto||'', fecha:r.fecha||null,
    estado:r.estado||'borrador', totalNeto:Number(r.total_neto)||0, nEmpleados:r.n_empleados||0,
    notas:r.notas||'', lineas:Array.isArray(lineas)?lineas:[],
    creadoPor:r.creado_por||'', creado:r.creado, actualizadoEl:r.actualizado_el,
    empresa:r.empresa||'SEFE'
  };
}
async function guardarReciboEspecial(rec){
  const row={
    tipo:rec.tipo||'otro', concepto:rec.concepto||null, fecha:rec.fecha||null,
    estado:rec.estado||'borrador', total_neto:rec.totalNeto||0, n_empleados:rec.nEmpleados||0,
    notas:rec.notas||null, lineas:rec.lineas||[], actualizado_el:new Date().toISOString(),
    empresa:rec.empresa||'SEFE'
  };
  if(rec._nuevo){
    delete rec._nuevo;
    row.creado_por=rec.creadoPor||null;
    const {data,error}=await sb.from('recibos_especiales').insert(row).select().single();
    if(error){console.error('Error guardando recibo especial:',error);rec._nuevo=true;return false;}
    rec.id=data.id; return true;
  }else{
    const {error}=await sb.from('recibos_especiales').update(row).eq('id',rec.id);
    if(error){console.error('Error actualizando recibo especial:',error);return false;}
    return true;
  }
}
async function borrarReciboEspecial(id){
  const {error}=await sb.from('recibos_especiales').delete().eq('id',id);
  if(error){console.error('Error borrando recibo especial:',error);return false;}
  return true;
}
if(typeof window!=='undefined'){window.guardarReciboEspecial=guardarReciboEspecial;window.borrarReciboEspecial=borrarReciboEspecial;}

// ── Guardar/actualizar un ROL (permisos y sub-permisos) ──────
// Convierte el formato en memoria (camelCase) al de la base (snake_case).
// views se guarda como JSON: 'ALL' tal cual, o el array de secciones.
async function guardarRol(rolKey, r){
  if(!r) return;
  const viewsVal = (r.views === 'ALL') ? 'ALL' : (Array.isArray(r.views) ? r.views : []);
  const row = {
    label: r.label,
    views: viewsVal,
    anular: !!r.anular,
    facturar: !!r.facturar,
    crear_cliente: !!r.crearCliente,
    editar_inventario: !!r.editarInventario,
    registrar_abono: !!r.registrarAbono,
    readonly: !!r.readonly,
    compra_especial: !!r.compraEspecial,
    asignar_piloto: !!r.asignarPiloto,
    convertir_cajas: !!r.convertirCajas
  };
  const {error} = await sb.from('roles').update(row).eq('rol', rolKey);
  if(error) console.error('Error guardando rol '+rolKey+':', error);
  return !error;
}

// ── Guardar la configuración del DASHBOARD por rol ───────────
async function guardarDashboardConfig(rolKey, config){
  // upsert: si no existe la fila para ese rol, la crea; si existe, la actualiza.
  const {error} = await sb.from('dashboard_config')
    .upsert({rol: rolKey, config: config}, {onConflict: 'rol'});
  if(error) console.error('Error guardando dashboard_config '+rolKey+':', error);
  return !error;
}

// ── Guardar/actualizar un TALONARIO de recibos ──────────────
async function guardarTalonario(t){
  const row = {
    numero_inicial: t.numeroInicial,
    numero_final: t.numeroFinal,
    cantidad: t.cantidad||50,
    asignado_a: t.asignadoA||null,
    asignado_id: t.asignadoId||null,
    descripcion: t.descripcion||null,
    estado: t.estado||'activo',
    fecha_entrega: t.fechaEntrega||null
  };
  if (t._nuevo) {
    delete t._nuevo;
    const {data,error} = await sb.from('talonarios').insert(row).select().single();
    if(error){console.error('Error guardando talonario:',error); t._nuevo=true; return false;}
    else { t.id = data.id; return true; }
  } else {
    const {error} = await sb.from('talonarios').update(row).eq('id', t.id);
    if(error){console.error('Error actualizando talonario:',error); return false;}
    return true;
  }
}

// ── Eliminar un talonario ────────────────────────────────────
async function eliminarTalonario(id){
  const {error} = await sb.from('talonarios').delete().eq('id', id);
  if(error){console.error('Error eliminando talonario:',error); return false;}
  return true;
}

// ── Anular un recibo (marcarlo como dañado/no usado) ─────────
async function guardarReciboAnulado(r){
  const row = {
    numero: r.numero,
    talonario_id: r.talonarioId||null,
    motivo: r.motivo||null,
    anulado_por: r.anuladoPor||null
  };
  const {data,error} = await sb.from('recibos_anulados').insert(row).select().single();
  if(error){console.error('Error anulando recibo:',error); return false;}
  r.id = data.id;
  return true;
}

// ── Quitar la anulación de un recibo ─────────────────────────
async function eliminarReciboAnulado(id){
  const {error} = await sb.from('recibos_anulados').delete().eq('id', id);
  if(error){console.error('Error quitando anulación:',error); return false;}
  return true;
}
