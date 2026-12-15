function estadoCuentaGrupoPDF(cliId){
  const c=clientes.find(x=>x.id===cliId);if(!c)return;
  const g=grupoStats(c);
  const hoy=fdate(new Date());
  const vend=c.vendedorId?vendedores.find(v=>v.id===c.vendedorId)?.nombre:null;
  // Filas por sede con su saldo
  const filasSedes=g.porSede.map(x=>{
    const s=x.cliente,st=x.st;
    return `<tr>
      <td style="padding:6px 10px;border-bottom:1px solid #eee;font-size:12px;font-weight:600">${s.nombre}${x.esPrincipal?' (principal)':''}</td>
      <td style="padding:6px 10px;border-bottom:1px solid #eee;font-size:12px;text-align:right">Q ${st.totalFacturado.toLocaleString('es-GT',{minimumFractionDigits:2})}</td>
      <td style="padding:6px 10px;border-bottom:1px solid #eee;font-size:12px;text-align:right;color:#2a7d2a">Q ${st.totalCobrado.toLocaleString('es-GT',{minimumFractionDigits:2})}</td>
      <td style="padding:6px 10px;border-bottom:1px solid #eee;font-size:12px;text-align:right;font-weight:700">Q ${st.saldoActual.toLocaleString('es-GT',{minimumFractionDigits:2})}</td>
      <td style="padding:6px 10px;border-bottom:1px solid #eee;font-size:12px;text-align:right;color:${st.vencidos.length?'#c0392b':'#999'}">${st.vencidos.length||'—'}</td>
    </tr>`;
  }).join('');
  // Detalle de facturas pendientes de todas las sedes
  const pendientes=[];
  g.porSede.forEach(x=>{
    x.st.facturas.forEach(f=>{const ai=arInfo(f);if(ai.saldo>0.001)pendientes.push({sede:x.cliente.nombre,f,ai});});
  });
  pendientes.sort((a,b)=>new Date(a.f.creada)-new Date(b.f.creada));
  const filasPend=pendientes.length?pendientes.map(p=>`<tr>
    <td style="padding:5px 8px;border-bottom:1px solid #eee;font-size:11px">${fdate(p.f.creada)}</td>
    <td style="padding:5px 8px;border-bottom:1px solid #eee;font-size:11px;font-weight:600">${p.f.serie}-${p.f.numeroDte}</td>
    <td style="padding:5px 8px;border-bottom:1px solid #eee;font-size:11px;color:#2563a8">${p.sede}</td>
    <td style="padding:5px 8px;border-bottom:1px solid #eee;font-size:11px;color:${p.ai.vencido?'#c0392b':'#666'}">${fdate(p.f.vencimiento)}</td>
    <td style="padding:5px 8px;border-bottom:1px solid #eee;font-size:11px;text-align:right;font-weight:700">Q ${p.ai.saldo.toLocaleString('es-GT',{minimumFractionDigits:2})}</td>
  </tr>`).join(''):'<tr><td colspan="5" style="padding:14px;text-align:center;color:#999">Sin facturas pendientes</td></tr>';

  const body=`
    <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:16px">
      <div style="flex:1;min-width:240px">
        <div style="font-size:10px;font-weight:700;color:#909584;text-transform:uppercase;letter-spacing:.8px">Grupo</div>
        <div style="font-size:17px;font-weight:700;margin-top:3px;color:#173916">${c.nombre}</div>
        ${c.razonSocial?`<div style="font-size:12.5px;color:#555">${c.razonSocial}</div>`:''}
        <div style="font-size:12px;color:#666B5C;margin-top:4px">NIT: ${c.nit||'—'} · ${g.sedes.length} sede${g.sedes.length!==1?'s':''}</div>
        ${vend?`<div style="font-size:12px;color:#666B5C;margin-top:2px">Vendedor: ${vend}</div>`:''}
      </div>
      <div style="text-align:right;min-width:230px;background:#F4F7EF;border:1px solid #D6DCC9;border-radius:8px;padding:12px 16px">
        <div style="font-size:10px;font-weight:700;color:#909584;text-transform:uppercase;letter-spacing:.8px">Saldo total del grupo</div>
        <div style="font-size:28px;font-weight:800;color:${g.saldoActual>0?'#9A6B07':'#3B6D11'};margin-top:2px">Q ${g.saldoActual.toLocaleString('es-GT',{minimumFractionDigits:2})}</div>
        ${g.vencidosN?`<div style="font-size:11.5px;color:#BE4326;font-weight:700;margin-top:8px">${g.vencidosN} factura(s) vencida(s)</div>`:''}
      </div>
    </div>
    ${_pdfSec('Resumen por sede')}
    <table style="width:100%;border-collapse:collapse">
      <thead><tr>
        <th style="${_pdfTH()}">Sede</th>
        <th style="${_pdfTH('text-align:right')}">Facturado</th>
        <th style="${_pdfTH('text-align:right')}">Pagado</th>
        <th style="${_pdfTH('text-align:right')}">Saldo</th>
        <th style="${_pdfTH('text-align:right')}">Vencidas</th>
      </tr></thead>
      <tbody>${filasSedes}</tbody>
    </table>
    ${_pdfSec('Facturas pendientes del grupo')}
    <table style="width:100%;border-collapse:collapse">
      <thead><tr>
        <th style="${_pdfTH()}">Fecha</th>
        <th style="${_pdfTH()}">Factura</th>
        <th style="${_pdfTH()}">Sede</th>
        <th style="${_pdfTH()}">Vence</th>
        <th style="${_pdfTH('text-align:right')}">Saldo</th>
      </tr></thead>
      <tbody>${filasPend}</tbody>
    </table>
    <div style="margin-top:24px;font-size:11px;color:#666B5C">Estado de cuenta consolidado de todas las sedes del grupo.</div>`;
  _abrirPDF(_pdfShell({titulo:'ESTADO DE CUENTA · GRUPO',subtitulo:c.nombre,orientacion:'portrait',body}));
}
window.estadoCuentaGrupoPDF=estadoCuentaGrupoPDF;
// Promedio de descuento del cliente sobre el precio base, de todos los productos con precio registrado.
// Devuelve el % promedio (negativo = descuento, positivo = recargo) o null si no hay precios.
function _promDescCli(c){
  const ds=[];
  Object.keys(c.precios||{}).map(Number).forEach(pid=>{
    const p=productos.find(x=>x.id===pid);if(!p)return;
    const base=Number(p.precio)||0,pc=Number(c.precios[pid])||0;
    if(base>0)ds.push((pc-base)/base*100);
  });
  return ds.length?ds.reduce((s,v)=>s+v,0)/ds.length:null;
}
function _promDescLabel(prom){
  if(prom===null)return '';
  if(prom<-0.05)return `Descuento promedio: <b style="color:var(--ok)">${Math.abs(prom).toFixed(1)}%</b>`;
  if(prom>0.05)return `Recargo promedio: <b style="color:var(--warn)">${prom.toFixed(1)}%</b>`;
  return `Descuento promedio: <b style="color:var(--muted-2)">0%</b>`;
}
function _actualizarPromDescCli(){
  const c=clientes.find(x=>x.id===cliActual);if(!c)return;
  const el=document.getElementById('cli-prom-desc');if(el)el.innerHTML=_promDescLabel(_promDescCli(c));
}
function setPrecioCli(prodId,val){const c=clientes.find(x=>x.id===cliActual);if(!c)return;c.precios=c.precios||{};
  if(val===''||val==null)return;c.precios[prodId]=Number(val);
  // Marcar que hay cambios sin guardar (el botón "Guardar precios" los persiste)
  _preciosSinGuardar=true;
  const btn=document.getElementById('btn-guardar-precios-cli');
  if(btn){btn.classList.add('btn-primary');btn.classList.remove('btn-ghost');btn.textContent='● Guardar precios';}
  _actualizarPromDescCli();
}
window.setPrecioCli=setPrecioCli;
let _preciosSinGuardar=false;
function guardarPreciosCli(){
  const c=clientes.find(x=>x.id===cliActual);if(!c)return;
  if(typeof guardarCliente==='function')guardarCliente(c);
  _preciosSinGuardar=false;
  const btn=document.getElementById('btn-guardar-precios-cli');
  if(btn){btn.classList.remove('btn-primary');btn.classList.add('btn-ghost');btn.textContent='✓ Precios guardados';
    setTimeout(()=>{if(btn)btn.textContent='Guardar precios';},2000);}
  toast('✓ Precios guardados','Los precios de '+c.nombre+' se guardaron correctamente');
}
window.guardarPreciosCli=guardarPreciosCli;
function addPrecioProd(){const c=clientes.find(x=>x.id===cliActual);if(!c)return;c.precios=c.precios||{};
  const v=($('#cp-add').value||'').trim();if(!v)return;
  // Multiempresa: resolver el producto DENTRO de la empresa activa. Si no se
  // filtra, un código que existe en las dos empresas resuelve al de SEFE (id
  // más bajo) y el precio quedaría guardado bajo el producto equivocado.
  const _prodsEmp=(typeof deEmpresa==='function')?deEmpresa(productos):productos;
  const p=_prodsEmp.find(x=>`${x.codigo} — ${x.nombre}`===v||x.codigo.toLowerCase()===v.toLowerCase()||x.nombre.toLowerCase()===v.toLowerCase());
  if(!p){toast('✗ Producto no encontrado','Seleccioná uno de la lista',true);return;}
  if(c.precios[p.id]!=null){toast('Ese producto ya está en la lista');return;}
  c.precios[p.id]=p.precio;renderCliDet();toast('✓ Producto agregado','Ajustá el precio de '+p.nombre);if(typeof guardarCliente==='function')guardarCliente(c);}
window.addPrecioProd=addPrecioProd;
function quitarPrecio(pid){const c=clientes.find(x=>x.id===cliActual);if(!c)return;delete c.precios[pid];renderCliDet();if(typeof guardarCliente==='function')guardarCliente(c);}
window.quitarPrecio=quitarPrecio;
// ---- Eliminar cliente (SOLO ADMIN) ----
function eliminarCliente(id){
  if(currentRole!=="admin"){toast('Sin permiso','Solo un administrador puede eliminar clientes',true);return;}
  const c=clientes.find(x=>x.id===id);if(!c)return;
  // Verificar si tiene documentos asociados
  const docsCli=documentos.filter(d=>d.clienteId===id);
  const conSaldo=docsCli.filter(d=>d.tipoDoc==='cambiaria'&&['certificada','facturado'].includes(d.estado)&&arInfo(d).saldo>0.01);
  // Verificar si tiene sedes (cliente paraguas)
  const sedes=clientes.filter(x=>x.sedesDe===id);
  let advertencia='';
  if(sedes.length)advertencia+=`<div class="note n-danger" style="margin-bottom:10px"><svg viewBox="0 0 24 24"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg>Este cliente tiene <b>${sedes.length} sede(s)</b> asociada(s). Al eliminarlo, las sedes quedarán sin cliente principal.</div>`;
  if(conSaldo.length)advertencia+=`<div class="note n-danger" style="margin-bottom:10px"><svg viewBox="0 0 24 24"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg>⚠ Este cliente tiene <b>${conSaldo.length} factura(s) con saldo pendiente</b> por un total de <b>${money(conSaldo.reduce((s,d)=>s+arInfo(d).saldo,0))}</b>.</div>`;
  const infoDocs=docsCli.length?`<div style="font-size:13px;color:var(--muted);margin-bottom:12px">Este cliente tiene <b>${docsCli.length} documento(s)</b> en el historial. Eliminar el cliente <b>NO borra</b> sus facturas (quedan en el sistema para efectos fiscales), pero ya no aparecerá en la lista de clientes.</div>`:'<div style="font-size:13px;color:var(--muted);margin-bottom:12px">Este cliente no tiene documentos asociados.</div>';
  openMod('Eliminar cliente',
    `${advertencia}
    <p style="font-size:14px;margin-bottom:10px">¿Seguro que querés eliminar a <b>${c.nombre}</b>${c.nit?' (NIT '+c.nit+')':''}?</p>
    ${infoDocs}
    <p style="font-size:12.5px;color:var(--danger)">Esta acción no se puede deshacer.</p>`,
    ()=>confirmarEliminarCliente(id));
  // Cambiar el texto del botón Guardar por algo más claro
  const btnSave=$('#m-save');
  if(btnSave){btnSave.textContent='Sí, eliminar cliente';btnSave.style.background='var(--danger)';btnSave.style.color='#fff';}
}
window.eliminarCliente=eliminarCliente;
function confirmarEliminarCliente(id){
  if(currentRole!=="admin")return;
  const idx=clientes.findIndex(x=>x.id===id);if(idx<0)return;
  const c=clientes[idx];
  clientes.splice(idx,1);
  logAudit('Cliente eliminado',c.nombre+(c.nit?' · NIT '+c.nit:''));
  // Borrar de la base de datos
  if(typeof borrarCliente==='function')borrarCliente(id);
  closeMod();
  toast('✓ Cliente eliminado',c.nombre);
  go('clientes');
}
window.confirmarEliminarCliente=confirmarEliminarCliente;

// ---- Cuentas por cobrar ----
function notasDe(f){
  const cr=documentos.filter(d=>d.tipoDoc==='notaCredito'&&d.facturaOrigenId===f.id&&d.estado!=='anulada').reduce((s,d)=>s+d.totales.total,0);
  return {cr};
}
// Dirección fiscal para la factura: la del documento si se guardó, si no la del cliente actual, y por último 'Ciudad'.
function dirFiscalDoc(f){
  const c=clientes.find(x=>x.id===f.clienteId);
  const d1=(f.clienteDireccion||'').trim();
  const d2=(c&&c.direccion||'').trim();
  return d1||d2||'Ciudad';
}
// Aviso cuando la factura saldría con 'Ciudad' (cliente sin dirección fiscal cargada)
function dirCiudadAlertHTML(f){
  if(typeof dirFiscalDoc!=='function'||dirFiscalDoc(f)!=='Ciudad')return '';
  return `<div class="note" style="background:var(--warn-bg);border:1px solid #E8D08A;color:var(--warn);margin-bottom:14px"><svg viewBox="0 0 24 24"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg><span>Este cliente no tiene <b>dirección fiscal</b> cargada — la factura saldrá con <b>"Ciudad"</b>. Podés cancelar y agregarla en <b>Editar datos → Dirección</b>.</span></div>`;
}
// ============================================================
//  Con qué sigla se identifica cada cosa en la columna Documento
// ============================================================
//   FA  factura
//   RE  recibo de un abono
//   RT  retención de IVA o ISR
//   NC  nota de crédito
//
//  Una retención NO es un tipo aparte en la base: se registra como un
//  abono cuyo método empieza con "Retenci" (Retención IVA / ISR). Es
//  la misma regla que usa el reporte de Retenciones.
//
//  Si el abono no trae número —los históricos, de antes de que se
//  usara recibo— queda sólo la sigla.
function esRetencion(a){return /^Retenci/i.test(String((a&&a.metodo)||''));}
function refRecibo(a){
  const sigla=esRetencion(a)?'RT':'RE';
  const num=(a&&(a.noRecibo||a.referencia))||'';
  return num?(sigla+'-'+num):sigla;
}

// ============================================================
//  Lo que se aplica CONTRA una factura y le baja el saldo
// ============================================================
//  Devuelve, en orden de fecha, los abonos y las notas de crédito de
//  una factura. Las notas van incluidas porque reducen la factura
//  igual que un abono — así lo calcula arInfo().
//
//  Vive en un solo lugar a propósito: lo usan la pestaña "Facturas y
//  abonos" de la ficha del cliente y el reporte del mismo nombre. Si
//  cada uno lo calculara por su cuenta, tarde o temprano dirían
//  números distintos sobre la misma factura.
function aplicacionesDeFactura(f){
  return [
    ...(f.abonos||[]).map(a=>({
      fecha:a.fecha, clase:esRetencion(a)?'retencion':'abono', monto:Number(a.monto)||0,
      anulado:!!a.anulado, noRecibo:a.noRecibo, referencia:a.referencia,
      metodo:a.metodo, ref:refRecibo(a), orden:a._id||0 })),
    ...documentos.filter(d=>d.tipoDoc==='notaCredito'&&d.facturaOrigenId===f.id&&d.estado!=='anulada')
      .map(d=>({
        fecha:d.creada, clase:'nc', monto:Number(d.totales.total)||0,
        anulado:false, doc:(d.serie?d.serie+'-':'')+(d.numeroDte||''),
        ref:(d.serie?d.serie+'-':'')+(d.numeroDte||'')||'NC', orden:d.id||0 })),
  ].sort((a,b)=>String(a.fecha||'').localeCompare(String(b.fecha||''))||(a.orden-b.orden));
}
// El texto del renglón. En texto plano, para que sirva igual en
// pantalla y al exportar a Excel.
function detalleAplicacion(x){
  if(x.clase==='nc')return 'Nota de crédito '+(x.doc||'');
  const etiqueta=x.clase==='retencion'?'Retención':'Abono';
  const num=x.noRecibo||x.referencia||'';
  return num?(etiqueta+' '+x.ref):(etiqueta+' · sin recibo');
}
function arInfo(f){
  const {cr}=notasDe(f);
  const totalAjustado=Math.round((f.totales.total-cr)*100)/100;
  const abon=(f.abonos||[]).filter(a=>!a.anulado).reduce((s,a)=>s+Number(a.monto),0);
  const saldo=Math.round((totalAjustado-abon)*100)/100;
  const estado=saldo<=0.001?'pagado':(abon>0?'parcial':'pendiente');
  // Si no hay vencimiento (ej. factura al contado, 0 días), la fecha de vencimiento es la de emisión.
  const venc=f.vencimiento?new Date(f.vencimiento):((f.tipoDoc==='cambiaria'&&(f.fechaCertificacion||f.creada))?new Date(f.fechaCertificacion||f.creada):null);
  const vencido=estado!=='pagado'&&venc&&new Date()>venc;
  return {abon,saldo,estado,vencido,venc,cr,totalAjustado};
}
// ============================================================
//  FECHAS — todo el sistema muestra dd-mm-yyyy
// ============================================================
//  fdate()     → 12-08-2026
//  fdatehora() → 12-08-2026 14:35
//
//  Toda fecha que se MUESTRE tiene que pasar por acá. Las que se
//  guardan, se comparan o van en un campo de calendario siguen en
//  aaaa-mm-dd, que es lo que exige el navegador y lo único que se
//  ordena bien alfabéticamente. Son dos cosas distintas: el formato
//  de guardar y el de mostrar.
// ============================================================

// Interpreta la fecha respetando la zona de Guatemala.
function _fechaDe(d){
  // Un texto "AAAA-MM-DD" (sólo fecha) JS lo toma como medianoche UTC,
  // y al mostrarlo en GT (UTC-6) se corre un día hacia atrás. Por eso
  // se arma como fecha LOCAL a partir de sus partes.
  const m=(typeof d==='string')&&d.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const fecha=m?new Date(+m[1],+m[2]-1,+m[3]):new Date(d);
  return isNaN(fecha.getTime())?null:fecha;
}
function fdate(d){
  if(!d)return '—';
  const f=_fechaDe(d);
  if(!f)return '—';   // antes devolvía "NaN-NaN-NaN"
  const z=n=>String(n).padStart(2,'0');
  return `${z(f.getDate())}-${z(f.getMonth()+1)}-${f.getFullYear()}`;
}
// Igual, pero con la hora. Para auditoría y los "generado el" de los
// reportes, donde saber la hora sí importa.
function fdatehora(d){
  if(!d)return '—';
  const f=_fechaDe(d);
  if(!f)return '—';
  const z=n=>String(n).padStart(2,'0');
  return `${z(f.getDate())}-${z(f.getMonth()+1)}-${f.getFullYear()} ${z(f.getHours())}:${z(f.getMinutes())}`;
}
window.fdate=fdate;
window.fdatehora=fdatehora;
function cobrosEnFiltro(f,ai){
  const cli=$('#cb-cliente')?.value,est=$('#cb-estado')?.value,met=$('#cb-metodo')?.value,desde=$('#cb-desde')?.value,hasta=$('#cb-hasta')?.value;
  if(cli&&String(f.clienteId)!==cli)return false;
  if(est){if(est==='vencido'){if(!ai.vencido)return false;}else if(ai.estado!==est||ai.vencido)return false;}
  if(met&&!(f.abonos||[]).some(a=>!a.anulado&&a.metodo===met))return false;
  if(desde&&f.vencimiento&&new Date(f.vencimiento)<new Date(desde+'T00:00:00'))return false;
  if(hasta&&f.vencimiento&&new Date(f.vencimiento)>new Date(hasta+'T23:59:59'))return false;
  return true;
}
function limpiarFiltroCobros(){['cb-cliente','cb-estado','cb-metodo','cb-desde','cb-hasta'].forEach(id=>{const e=$('#'+id);if(e)e.value='';});renderCobros();}
window.limpiarFiltroCobros=limpiarFiltroCobros;
function renderLlamarHoy(ars){
  const box=$('#cobros-llamar');if(!box)return;
  // Agrupar facturas vencidas o que vencen pronto, por cliente
  const hoy=new Date();hoy.setHours(0,0,0,0);
  const porCli={};
  ars.forEach(f=>{
    const ai=arInfo(f);if(ai.saldo<=0.001||!ai.venc)return;
    const dias=Math.floor((hoy-ai.venc)/86400000); // >0 = vencida hace N días (ai.venc usa la emisión si es contado sin fecha)
    if(dias< -3)return; // todavía falta más de 3 días, no urge llamar
    const cid=f.clienteId;
    if(!porCli[cid])porCli[cid]={cliente:f.clienteComercial||f.clienteNombre,clienteId:cid,saldo:0,facturas:0,maxDias:-999};
    porCli[cid].saldo+=ai.saldo;porCli[cid].facturas++;porCli[cid].maxDias=Math.max(porCli[cid].maxDias,dias);
  });
  const lista=Object.values(porCli).sort((a,b)=>b.maxDias-a.maxDias||b.saldo-a.saldo);
  if(!lista.length){box.style.display='none';return;}
  box.style.display='';
  const fila=c=>{
    const cli=clientes.find(x=>x.id===c.clienteId);
    const contacto=cli?.contactoPagos||{};
    const urg=c.maxDias>0;
    const etiqueta=c.maxDias>0?`Vencido hace ${c.maxDias}d`:c.maxDias===0?'Vence hoy':`Vence en ${Math.abs(c.maxDias)}d`;
    const tel=contacto.telefono||'';
    const telBtn=tel?`<a href="tel:${tel}" class="btn btn-ghost btn-sm" onclick="event.stopPropagation()" style="text-decoration:none">☎ ${tel}</a>`:'<span style="font-size:11px;color:var(--muted-2)">Sin teléfono</span>';
    const waBtn=tel?`<a href="https://wa.me/502${tel.replace(/[^0-9]/g,'')}" target="_blank" class="btn btn-ghost btn-sm" onclick="event.stopPropagation()" style="text-decoration:none;color:#25928a">WhatsApp</a>`:'';
    return `<tr style="cursor:pointer" onclick="abrirCliente(${c.clienteId})">
      <td><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${urg?'var(--danger)':'var(--warn)'};margin-right:7px"></span><b>${c.cliente}</b>${contacto.nombre?`<div style="font-size:10.5px;color:var(--muted);margin-left:16px">${contacto.nombre}</div>`:''}</td>
      <td><span class="badge ${urg?'b-danger':'b-warn'}">${etiqueta}</span></td>
      <td class="num" style="font-weight:700;color:${urg?'var(--danger)':'var(--warn)'}">${money(c.saldo)}</td>
      <td style="color:var(--muted)">${c.facturas} factura${c.facturas!==1?'s':''}</td>
      <td style="white-space:nowrap">${telBtn} ${waBtn}</td>
    </tr>`;
  };
  const totalGestionar=lista.reduce((s,c)=>s+c.saldo,0);
  box.innerHTML=`<div class="panel-head"><h3>📞 A quién llamar hoy</h3><span style="font-size:12px;color:var(--muted)">${lista.length} cliente${lista.length!==1?'s':''} · ${money(totalGestionar)} por gestionar</span></div>
    <table><thead><tr><th>Cliente</th><th>Urgencia</th><th>Saldo</th><th>Detalle</th><th>Contacto</th></tr></thead><tbody>${lista.map(fila).join('')}</tbody></table>`;
}
window.renderLlamarHoy=renderLlamarHoy;
function renderCobros(){
  // Pestañas: "Por cobrar" (cartera) y "Cobros recibidos" (abonos por recibo)
  const _tabs=$('#cb-tabs');
  if(_tabs)_tabs.querySelectorAll('.ct-tab').forEach(b=>b.classList.toggle('on',b.dataset.t===_cbTab));
  const _rec=_cbTab==='recibidos', _ruta=_cbTab==='ruta';
  ['#cobros-llamar','#cobros-aging','#cb-cartera-wrap'].forEach(id=>{const e=$(id);if(e&&(_rec||_ruta))e.style.display='none';});
  const _cw=$('#cb-cartera-wrap'),_rw=$('#cb-recibidos-wrap'),_ruw=$('#cb-ruta-wrap'),_kp=$('#cobros-kpis');
  if(_rw)_rw.style.display=_rec?'':'none';
  if(_ruw)_ruw.style.display=_ruta?'':'none';
  if(_kp)_kp.style.display=_ruta?'none':'';
  if(typeof _cbRutaBadge==='function')_cbRutaBadge();
  if(_rec){renderCobrosRecibidos();return;}
  // Cobros que los pilotos hicieron en ruta: contabilidad los procesa acá.
  if(_ruta){if(typeof renderConciliacion==='function')renderConciliacion('cb-ruta-wrap');return;}
  if(_cw)_cw.style.display='';
  const _ag=$('#cobros-aging');if(_ag)_ag.style.display='';
  const btnPG=$('#btn-pago-global');
  if(btnPG)btnPG.style.display=canRegistrarAbono()?'':'none';
  const ars=deEmpresa(documentos).filter(d=>d.tipoDoc==='cambiaria'&&d.estado!=='anulada'); // multiempresa
  // ── Panel "A quién llamar hoy" ──
  renderLlamarHoy(ars);
  const selCli=$('#cb-cliente');
  if(selCli&&selCli.dataset.built!=='1'){
    const clisConFactura=clientes.filter(c=>ars.some(f=>f.clienteId===c.id));
    selCli.innerHTML='<option value="">Todos</option>'+clisConFactura.map(c=>`<option value="${c.id}">${c.nombre}</option>`).join('');
    selCli.dataset.built='1';
  }
  const todas=ars.map(f=>({f,...arInfo(f)}));
  const info=todas.filter(x=>cobrosEnFiltro(x.f,x));
  const porCobrar=info.reduce((s,x)=>s+Math.max(0,x.saldo),0);
  const vencidoM=info.filter(x=>x.vencido).reduce((s,x)=>s+x.saldo,0);
  const vencidasN=info.filter(x=>x.vencido).length;
  const pend=info.filter(x=>x.saldo>0.001).length;
  const clis=new Set(info.filter(x=>x.saldo>0.001).map(x=>x.f.clienteId)).size;
  const k=[
    {ic:'i-green',svg:'<path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',lbl:'Total por cobrar',val:money(porCobrar),sub:pend+' facturas pendientes'},
    {ic:'i-warn',svg:'<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>',lbl:'Vencido',val:money(vencidoM),sub:'requiere gestión de cobro'},
    {ic:'i-warn',svg:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',lbl:'Facturas vencidas',val:vencidasN,sub:vencidasN===1?'ya pasó su vencimiento':'ya pasaron su vencimiento'},
    {ic:'i-lime',svg:'<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>',lbl:'Clientes con saldo',val:clis,sub:'con deuda pendiente'},
  ];
  $('#cobros-kpis').innerHTML=k.map(x=>`<div class="kpi"><div class="ic ${x.ic}"><svg viewBox="0 0 24 24" stroke="currentColor">${x.svg}</svg></div><div class="k-lbl">${x.lbl}</div><div class="k-val num">${x.val}</div><div class="k-sub">${x.sub}</div></div>`).join('');

  // Cartera por antigüedad (sobre el filtro activo)
  const buckets={al30:0,c30:0,c60:0,c90:0,c90p:0};
  info.forEach(x=>{if(x.saldo<=0.001)return;
    if(!x.venc||!x.vencido){buckets.al30+=x.saldo;return;}
    const dias=Math.floor((new Date()-x.venc)/86400000);
    if(dias<=30)buckets.c30+=x.saldo;else if(dias<=60)buckets.c60+=x.saldo;else if(dias<=90)buckets.c90+=x.saldo;else buckets.c90p+=x.saldo;});
  const maxB=Math.max(1,buckets.al30,buckets.c30,buckets.c60,buckets.c90,buckets.c90p);
  const ageRow=(lbl,v,color)=>`<div class="hbar-row"><div class="hbar-name">${lbl}</div><div class="hbar-track"><div class="hbar-fill" style="width:${Math.round(v/maxB*100)}%;background:${color}"></div></div><div class="hbar-val num">${money(v)}</div></div>`;
  $('#cobros-aging').innerHTML=`<div class="panel-head"><h3>Cartera por antigüedad</h3><span style="font-size:12px;color:var(--muted)">Saldo pendiente por rango de mora</span></div>
    <div class="panel-body">
    ${ageRow('Al día / por vencer',buckets.al30,'var(--ok)')}
    ${ageRow('0–30 días vencido',buckets.c30,'var(--warn)')}
    ${ageRow('31–60 días',buckets.c60,'#D98A2B')}
    ${ageRow('61–90 días',buckets.c90,'#C45A2C')}
    ${ageRow('+90 días',buckets.c90p,'var(--danger)')}
    </div>`;

  $('#cobros-empty').style.display=info.length?'none':'block';
  const EST={pagado:['Pagado','b-ok'],parcial:['Parcial','b-info'],pendiente:['Pendiente','b-warn']};
  $('#t-cobros').innerHTML=info.sort((a,b)=>(b.vencido?1:0)-(a.vencido?1:0)).map(x=>{
    const f=x.f;const [en,ec]=x.vencido?['Vencido','b-danger']:EST[x.estado];
    const nAbonos=(f.abonos||[]).filter(a=>!a.anulado).length;
    // Números de recibo de sus abonos (ocultos): así el buscador de la tabla
    // encuentra la factura escribiendo el No. de recibo.
    const _recs=(f.abonos||[]).filter(a=>!a.anulado&&a.noRecibo).map(a=>'recibo '+String(a.noRecibo).replace(/[<>&"]/g,'')).join(' ');
    let acts=accionesFacturaHTML(f,'dropcb-'); // Ver + Descargar factura
    acts+=`<button class="btn btn-ghost btn-sm" onclick="openHistorialAbonos(${f.id})">Abonos${nAbonos?' ('+nAbonos+')':''}</button>`;
    if(x.saldo>0.001&&canRegistrarAbono())acts=`<button class="btn btn-primary btn-sm" onclick="openAbono(${f.id})">Registrar abono</button> <button class="btn btn-ghost btn-sm" style="color:#7A4A9E" onclick="openRetencion(${f.id})" title="Registrar retención de IVA o ISR">Retención</button>`+acts;
    return `<tr>
      <td style="font-weight:600">${f.serie}-${f.numeroDte}${_recs?`<span style="display:none"> ${_recs}</span>`:''}</td>
      <td>${f.clienteComercial||f.clienteNombre}</td>
      <td style="color:var(--muted)">${fdate(f.creada)}</td>
      <td style="color:${x.vencido?'var(--danger)':'var(--muted)'};font-weight:${x.vencido?'600':'400'}">${fdate(f.vencimiento||x.venc)}</td>
      <td class="num">${money(f.totales.total)}</td>
      <td class="num" style="color:var(--ok)">${money(x.abon)}</td>
      <td class="num" style="font-weight:700">${money(x.saldo)}</td>
      <td><span class="badge ${ec}">${en}</span>${typeof badgeEntregaHTML==='function'?badgeEntregaHTML(f):''}</td>
      <td><div class="acts">${acts}</div></td></tr>`;
  }).join('');
  enhanceTable('t-cobros');
}
$('#cb-cliente').onchange=renderCobros;
$('#cb-estado').onchange=renderCobros;
$('#cb-metodo').onchange=renderCobros;
$('#cb-desde').onchange=renderCobros;
$('#cb-hasta').onchange=renderCobros;

// ══════════ COBROS RECIBIDOS (agrupados por recibo) ══════════
// Pestaña de Cobros con todos los abonos ya registrados, UN renglón por
// recibo: si un recibo pagó 3 facturas (pago global), sale una sola fila con
// las 3. Con buscador por recibo, factura, cliente o referencia.
let _cbTab='cartera',_cbrBuscar='',_cbrCli='',_cbrPeriodo='',_cbrGrupos=[],_cbrVis=[];
function setCbTab(t){_cbTab=t;renderCobros();}
window.setCbTab=setCbTab;
function _escCb(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');}
function _refFactCb(d){return d.serie&&d.numeroDte?`${d.serie}-${d.numeroDte}`:refPed(d);}
// Abonos del mismo recibo: mismo No. de recibo y mismo cliente. Sin recibo
// (p.ej. retenciones) → abono suelto.
function _claveReciboCobro(d,a){
  const r=String(a&&a.noRecibo||'').trim().toUpperCase();
  if(!r||r==='—'||r==='-')return null;
  return [d.clienteId||d.clienteNombre||'',r].join('|');
}
function _grupoReciboCobro(d,a){
  const solo=[{d,a,idx:(d.abonos||[]).indexOf(a)}];
  const k=_claveReciboCobro(d,a); if(!k)return solo;
  const out=[];
  documentos.forEach(x=>{
    if(x.estado==='anulada')return;
    (x.abonos||[]).forEach((b,idx)=>{ if(!b.anulado&&_claveReciboCobro(x,b)===k)out.push({d:x,a:b,idx}); });
  });
  return out.length?out:solo;
}
window._grupoReciboCobro=_grupoReciboCobro;
function _cbrEnPeriodo(fecha){
  if(!_cbrPeriodo)return true;
  const f=(typeof _fechaDe==='function')?_fechaDe(fecha):new Date(fecha); if(!f||isNaN(f))return true;
  const hoy=new Date(fechaHoyGT()+'T00:00:00');const y=hoy.getFullYear(),m=hoy.getMonth();
  if(_cbrPeriodo==='mes')return f>=new Date(y,m,1);
  if(_cbrPeriodo==='mesant')return f>=new Date(y,m-1,1)&&f<new Date(y,m,1);
  if(_cbrPeriodo==='2m')return f>=new Date(y,m-1,1);
  if(_cbrPeriodo==='3m')return f>=new Date(y,m-2,1);
  return true;
}
function renderCobrosRecibidos(){
  const docs=deEmpresa(documentos).filter(d=>d.tipoDoc==='cambiaria'&&d.estado!=='anulada'); // multiempresa
  let abonos=[];
  docs.forEach(d=>(d.abonos||[]).forEach((a,idx)=>{ if(!a.anulado)abonos.push({d,a,idx}); }));
  // Filtros: cliente + período + buscador
  const cliIds=[...new Set(abonos.map(x=>String(x.d.clienteId)))];
  const opts=cliIds.map(id=>{const c=clientes.find(v=>String(v.id)===id);const d0=abonos.find(x=>String(x.d.clienteId)===id).d;return {v:id,l:(c&&c.nombre)||d0.clienteComercial||d0.clienteNombre||'—'};}).sort((a,b)=>a.l.localeCompare(b.l,'es'));
  const fil=$('#cbr-filtros');
  if(fil)fil.innerHTML=`<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
    <input id="cbr-buscar" type="search" value="${_escCb(_cbrBuscar)}" oninput="_cbrBuscar=this.value;_cbrTabla()" placeholder="Buscar recibo, factura, cliente o referencia" style="font-size:12.5px;padding:6px 10px;min-width:240px;flex:1;max-width:340px">
    <select onchange="_cbrCli=this.value;renderCobros()" style="font-size:12.5px;padding:6px 10px;max-width:220px"><option value="">Todos los clientes</option>${opts.map(o=>`<option value="${o.v}"${_cbrCli===o.v?' selected':''}>${_escCb(o.l)}</option>`).join('')}</select>
    <select onchange="_cbrPeriodo=this.value;renderCobros()" style="font-size:12.5px;padding:6px 10px;max-width:180px"><option value="">Todo el tiempo</option>${[['mes','Este mes'],['mesant','Mes anterior'],['2m','Últimos 2 meses'],['3m','Últimos 3 meses']].map(([v,l])=>`<option value="${v}"${_cbrPeriodo===v?' selected':''}>${l}</option>`).join('')}</select>
  </div>`;
  if(_cbrCli)abonos=abonos.filter(x=>String(x.d.clienteId)===String(_cbrCli));
  if(_cbrPeriodo)abonos=abonos.filter(x=>_cbrEnPeriodo(x.a.fecha));
  const _fd=f=>(typeof _fechaDe==='function')?_fechaDe(f):new Date(f);
  // Agrupar por recibo
  const mapa=new Map(),grupos=[];
  abonos.forEach((x,i)=>{
    const k=_claveReciboCobro(x.d,x.a)||('suelto|'+i);
    let g=mapa.get(k);
    if(!g){g={fecha:x.a.fecha,noRecibo:x.a.noRecibo||'',cliente:x.d.clienteComercial||x.d.clienteNombre||'—',metodo:x.a.metodo||'',referencia:x.a.referencia||'',registradoPor:x.a.registradoPor||'',total:0,items:[]};mapa.set(k,g);grupos.push(g);}
    g.items.push(x); g.total+=Number(x.a.monto||0);
  });
  const _nrec=g=>{const d=String(g.noRecibo||'').replace(/\D/g,'');return d?parseInt(d,10):-1;};
  grupos.sort((a,b)=>((_fd(b.fecha)||0)-(_fd(a.fecha)||0))||(_nrec(b)-_nrec(a)));
  _cbrGrupos=grupos;
  const total=abonos.reduce((s,x)=>s+Number(x.a.monto||0),0);
  const hoy=new Date(fechaHoyGT()+'T00:00:00'); const iniMes=new Date(hoy.getFullYear(),hoy.getMonth(),1);
  const mes=abonos.filter(x=>{const f=_fd(x.a.fecha);return f&&!isNaN(f)&&f>=iniMes;}).reduce((s,x)=>s+Number(x.a.monto||0),0);
  const nRec=grupos.filter(g=>g.noRecibo).length, nMulti=grupos.filter(g=>g.items.length>1).length;
  const k=[
    {ic:'i-green',svg:'<path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',lbl:'Total abonado',val:money(total),sub:abonos.length+' abono'+(abonos.length!==1?'s':'')},
    {ic:'i-blue',svg:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',lbl:'Abonado este mes',val:money(mes),sub:'mes en curso'},
    {ic:'i-lime',svg:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',lbl:'Recibos',val:nRec,sub:nMulti?(nMulti+' con varias facturas'):'uno por factura'},
    {ic:'i-warn',svg:'<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>',lbl:'Clientes',val:new Set(abonos.map(x=>String(x.d.clienteId))).size,sub:'que abonaron'},
  ];
  $('#cobros-kpis').innerHTML=k.map(x=>`<div class="kpi"><div class="ic ${x.ic}"><svg viewBox="0 0 24 24" stroke="currentColor">${x.svg}</svg></div><div class="k-lbl">${x.lbl}</div><div class="k-val num">${x.val}</div><div class="k-sub">${x.sub}</div></div>`).join('');
  _cbrTabla();
}
// Sólo la tabla (el buscador no pierde el foco al escribir).
function _cbrTabla(){
  const q=_normBusq(String(_cbrBuscar||'').trim());
  const vis=q?_cbrGrupos.filter(g=>{
    const txt=['recibo '+g.noRecibo,g.noRecibo,g.referencia,g.cliente,g.registradoPor,g.metodo,money(g.total),String(Math.round(g.total*100)/100)]
      .concat(g.items.map(x=>_refFactCb(x.d)+' '+(x.d.numeroDte||'')+' '+String(x.a.monto)))
      .join(' ');
    return _normBusq(txt).includes(q);
  }):_cbrGrupos;
  _cbrVis=vis;
  const emp=$('#cbr-empty');
  if(emp){emp.style.display=vis.length?'none':'block';emp.textContent=q?'Ningún cobro coincide con la búsqueda.':'No hay cobros registrados.';}
  const tb=$('#t-cb-recibidos'); if(!tb)return;
  tb.innerHTML=vis.map((g,i)=>{
    const n=g.items.length;
    const fact=n>1
      ?`<b style="color:var(--ink)">${n} facturas</b><div style="font-size:11px;color:var(--muted)">${g.items.map(x=>_escCb(_refFactCb(x.d))).join(', ')}</div>`
      :_escCb(_refFactCb(g.items[0].d));
    return `<tr style="cursor:pointer" onclick="verCobroGrupo(${i})"><td style="color:var(--muted)">${fdate(g.fecha)}</td><td style="font-weight:700;color:var(--green)">${_escCb(g.noRecibo)||'<span style="color:var(--muted-2);font-weight:400">—</span>'}</td><td>${_escCb(g.cliente)}</td><td style="color:var(--blue)">${fact}</td><td>${_escCb(g.metodo)||'—'}</td><td style="color:var(--muted)">${_escCb(g.referencia)||'—'}</td><td style="color:var(--muted)">${_escCb(g.registradoPor)||'—'}</td><td class="num" style="font-weight:700;color:var(--ok)">${money(g.total)}</td><td><button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();verCobroGrupo(${i})">Ver</button></td></tr>`;
  }).join('');
  enhanceTable('t-cb-recibidos',{noSearch:true}); // ya tiene su propio buscador arriba
}
window._cbrTabla=_cbrTabla;
// Detalle de un recibo: qué facturas pagó, cuánto a cada una y cuánto les queda.
function verCobroGrupo(i){
  const g=_cbrVis[i]; if(!g)return;
  const it0=g.items[0];
  const items=_grupoReciboCobro(it0.d,it0.a); // al día
  const a0=it0.a;
  const total=items.reduce((s,x)=>s+Number(x.a.monto||0),0);
  const conFoto=items.find(x=>x.a.comprobante);
  const fila=(l,v)=>`<tr><td style="color:var(--muted);padding:3px 0">${l}</td><td style="text-align:right;font-weight:600">${v}</td></tr>`;
  const filas=items.map(x=>{const ai=arInfo(x.d);return `<tr><td style="padding:6px 0;font-family:monospace">${_escCb(_refFactCb(x.d))}</td><td style="padding:6px 0;color:var(--muted);font-size:12px">${fdate(x.a.fecha)}</td><td class="num" style="padding:6px 0;font-weight:700;color:#1a7f37;text-align:right">${money(x.a.monto)}</td><td class="num" style="padding:6px 0;color:var(--muted);text-align:right">${money(ai.saldo)}</td><td style="text-align:right"><button class="btn btn-ghost btn-sm" onclick="closeMod();openHistorialAbonos(${x.d.id})">Abonos</button> <button class="btn btn-ghost btn-sm" onclick="closeMod();verDoc(${x.d.id})">Ver →</button></td></tr>`;}).join('');
  openMod(a0.noRecibo?('Recibo '+a0.noRecibo):'Detalle del abono',
    `<div style="background:var(--surface-2);border-radius:10px;padding:14px 16px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <span style="font-family:monospace;font-weight:700;font-size:15px;color:#1a7f37">${a0.noRecibo?'Recibo '+_escCb(a0.noRecibo):'Sin No. de recibo'}</span>
        <span class="badge b-ok">${items.length>1?items.length+' facturas':'1 factura'}</span>
      </div>
      <table style="width:100%;font-size:13px">
        ${fila('Cliente',_escCb(it0.d.clienteComercial||it0.d.clienteNombre||'—'))}
        ${fila('Total del recibo',`<span style="color:#1a7f37">${money(total)}</span>`)}
        ${fila('Método',_escCb(a0.metodo)||'—')}
        ${a0.referencia?fila('Referencia',_escCb(a0.referencia)):''}
        ${fila('Cuenta',_cuentaAbonoHTML(a0))}
        ${a0.registradoPor?fila('Registrado por',_escCb(a0.registradoPor)):''}
      </table>
    </div>
    <div style="margin-top:12px;font-size:10.5px;font-weight:700;color:var(--muted-2);text-transform:uppercase;letter-spacing:.6px">${items.length>1?'Facturas pagadas con este recibo':'Factura'}</div>
    <div style="overflow-x:auto"><table style="width:100%;min-width:460px;font-size:13px;margin-top:4px">
      <thead><tr><th style="text-align:left;font-size:10.5px;color:var(--muted-2)">Factura</th><th style="text-align:left;font-size:10.5px;color:var(--muted-2)">Fecha</th><th style="text-align:right;font-size:10.5px;color:var(--muted-2)">Abono</th><th style="text-align:right;font-size:10.5px;color:var(--muted-2)">Saldo hoy</th><th></th></tr></thead>
      <tbody>${filas}</tbody>
      ${items.length>1?`<tfoot><tr><td colspan="2" style="padding-top:8px;font-weight:700;border-top:1px solid var(--line)">Total</td><td class="num" style="padding:8px 0 0;font-weight:800;color:#1a7f37;border-top:1px solid var(--line);text-align:right">${money(total)}</td><td colspan="2" style="border-top:1px solid var(--line)"></td></tr></tfoot>`:''}
    </table></div>
    ${conFoto?`<div style="text-align:right;margin-top:12px"><button class="btn btn-ghost btn-sm" onclick="verComprobante('doc',${conFoto.d.id},${conFoto.idx})">📷 Ver comprobante</button></div>`:''}`,
    ()=>closeMod());
  $('#m-save').textContent='Cerrar';$('#m-save').className='btn btn-ghost';
}
window.verCobroGrupo=verCobroGrupo;
// ---- Widget de foto de comprobante (reutilizable) ----
let _compFoto=null; // dataURL temporal de la foto cargada
function compFotoHTML(){
  return `<div id="comp-foto-wrap" style="margin-bottom:13px">
    <label>Foto del comprobante <span style="font-weight:400;color:var(--muted-2)">(opcional)</span></label>
    <input type="file" id="comp-file" accept="image/*" style="display:none" onchange="cargarCompFoto(this)">
    <div id="comp-zone">
      <div class="comp-drop" onclick="_fotoElegir('comp-file',true)">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>
        <div class="comp-drop-txt">📷 Tomar foto del recibo / boleta</div>
      </div>
      <button type="button" class="btn btn-ghost btn-sm" style="margin-top:6px" onclick="_fotoElegir('comp-file',false)">🖼 Elegir de galería</button>
    </div>
  </div>`;
}
function cargarCompFoto(input){
  const file=input.files&&input.files[0];if(!file)return;
  const reader=new FileReader();
  reader.onload=e=>{
    _compFoto=e.target.result;
    $('#comp-zone').innerHTML=`<div class="comp-preview"><img src="${_compFoto}" alt="Comprobante"><button class="comp-x" onclick="quitarCompFoto()" type="button">×</button></div>`;
  };
  reader.readAsDataURL(file);
}
window.cargarCompFoto=cargarCompFoto;
function quitarCompFoto(){
  _compFoto=null;
  const z=$('#comp-zone');
  if(z)z.innerHTML=`<div class="comp-drop" onclick="_fotoElegir('comp-file',true)">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>
    <div class="comp-drop-txt">📷 Tomar foto del recibo / boleta</div></div><button type="button" class="btn btn-ghost btn-sm" style="margin-top:6px" onclick="_fotoElegir('comp-file',false)">🖼 Elegir de galería</button>`;
}
window.quitarCompFoto=quitarCompFoto;
function verComprobante(tipo,id,idx){
  let foto=null;
  if(tipo==='compra'){const c=compras.find(x=>x.id===id);foto=c?.abonos?.[idx]?.comprobante;}
  else{const f=documentos.find(x=>x.id===id);foto=f?.abonos?.[idx]?.comprobante;}
  if(!foto){toast('Sin comprobante adjunto',null,true);return;}
  openMod('Comprobante de pago',`<div style="text-align:center"><img src="${foto}" style="max-width:100%;border-radius:10px;border:1px solid var(--line)"></div>`,()=>closeMod());
  $('#m-save').textContent='Cerrar';$('#m-save').className='btn btn-ghost';
}
window.verComprobante=verComprobante;

function _abTalonarioChange(){
  const t=(talonarios||[]).find(x=>x.id===Number($('#ab-talonario')?.value));
  if(!t)return;
  const prox=proximoReciboLibre(t,recibosUsados());
  if(prox!=null&&$('#ab-recibo'))$('#ab-recibo').value=prox;
}
window._abTalonarioChange=_abTalonarioChange;
// Flujo inverso: al escribir el No. de recibo, detecta a qué talonario
// pertenece ese número, lo selecciona solo, y avisa si está usado/anulado o
// si no cae en ningún talonario cargado.
function _abReciboBuscaTalonario(){
  const inp=document.getElementById('ab-recibo');
  const sel=document.getElementById('ab-talonario');
  const hint=document.getElementById('ab-tal-hint');
  if(!inp||!sel)return; // sin talonarios no aplica
  const raw=String(inp.value||'').replace(/\D/g,'');
  if(!raw){ if(hint)hint.style.display='none'; return; }
  const n=parseInt(raw,10);
  const t=(talonarios||[]).find(x=>x.estado!=='anulado'&&n>=x.numeroInicial&&n<=x.numeroFinal);
  const _set=(color,txt)=>{ if(hint){hint.style.display='';hint.style.color=color;hint.textContent=txt;} };
  if(!t){ _set('#A8420E','El recibo '+n+' no pertenece a ningún talonario cargado.'); return; }
  // Seleccionar el talonario detectado, si está entre las opciones con recibos libres
  const hayOpcion=Array.from(sel.options).some(o=>Number(o.value)===t.id);
  if(hayOpcion && Number(sel.value)!==t.id) sel.value=String(t.id);
  const usado=recibosUsados().has(n);
  const anulado=(typeof recibosAnulados!=='undefined'?recibosAnulados:[]).some(r=>r.numero===n);
  const desc=(t.descripcion||('Talón '+t.numeroInicial))+' ('+t.numeroInicial+'–'+t.numeroFinal+')';
  const _ruta=usado&&typeof recibosEnRuta==='function'?recibosEnRuta().get(n):null;
  if(_ruta) _set('#A8420E','Recibo '+n+' es de un cobro en ruta de '+(_ruta.cliente||'')+' ('+money(_ruta.monto)+') sin procesar: procesalo en Cobros → Cobros en ruta.');
  else if(usado) _set('#A8420E','Recibo '+n+' ya fue usado. Elegí otro número. · '+desc);
  else if(anulado) _set('#A8420E','Recibo '+n+' está anulado. Elegí otro número. · '+desc);
  else _set('var(--ok)','Talonario: '+desc+' ✓');
}
window._abReciboBuscaTalonario=_abReciboBuscaTalonario;
function openAbono(id){
  _compFoto=null;
  const f=documentos.find(d=>d.id===id);const ai=arInfo(f);const saldo=ai.saldo;
  const hoy=fechaHoyGT();
  const _tals=talonariosConLibres();
  const _hayTal=_tals.length>0;
  const _miTal=_tals.find(x=>x.t.asignadoA===currentUser)||_tals[0];
  const _recIni=_hayTal?_miTal.proximo:String(Date.now()).slice(-6);
  const _favor=saldoFavor(f.clienteId);
  openMod('Registrar abono · '+f.serie+'-'+f.numeroDte,
    `<p style="font-size:12.5px;color:var(--muted);margin-bottom:14px">${f.clienteNombre} · Saldo pendiente: <b style="color:var(--ink)">${money(saldo)}</b></p>
     ${(_favor>0.001&&saldo>0.001)?`<div class="note n-ok" style="margin-bottom:12px"><svg viewBox="0 0 24 24"><path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg><span>Este cliente tiene <b>${money(_favor)}</b> de saldo a favor. <a href="#" onclick="aplicarSaldoFavor(${f.id});return false" style="color:var(--brand);font-weight:600">Aplicarlo a esta factura</a></span></div>`:''}
     ${_hayTal?`<div class="row"><div><label>Talonario</label><select id="ab-talonario" onchange="_abTalonarioChange()">${_tals.map(x=>`<option value="${x.t.id}" ${x.t.id===_miTal.t.id?'selected':''}>${(x.t.descripcion||('Talón '+x.t.numeroInicial))} · ${x.t.asignadoA||'sin asignar'} (${x.t.numeroInicial}–${x.t.numeroFinal})</option>`).join('')}</select></div></div>`:`<div class="note" style="margin-bottom:12px;background:var(--warn-bg);color:#7A4A07;border-color:rgba(168,130,0,.2)"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/></svg><span>No hay talonarios con recibos libres. Cargá uno en <b>Talonarios</b>; por ahora el número queda libre.</span></div>`}
     <div class="row"><div><label>No. de recibo ${_hayTal?'<span style="color:var(--muted);font-weight:400">(escribilo y detecta el talonario)</span>':''}</label><input id="ab-recibo" value="${_recIni}" ${_hayTal?'oninput="_abReciboBuscaTalonario()"':''}></div><div><label>Fecha</label><input id="ab-fecha" type="date" value="${hoy}"></div></div>
     ${_hayTal?'<div id="ab-tal-hint" style="display:none;font-size:11.5px;margin:-6px 0 10px"></div>':''}
     <div class="row"><div><label>Monto del abono</label><input id="ab-monto" type="number" step="0.01" value="${saldo.toFixed(2)}" data-saldo="${saldo.toFixed(2)}" oninput="_abChkExceso()"></div><div><label>Método</label><select id="ab-met"><option>Efectivo</option><option>Transferencia</option><option>Cheque</option><option>Depósito</option><option>Tarjeta</option></select></div></div>
     <div id="ab-exceso" style="display:none;font-size:11.5px;color:#7A4A07;background:var(--warn-bg,#fff8e6);border:1px solid rgba(168,130,0,.2);border-radius:8px;padding:7px 10px;margin:-4px 0 10px"></div>
     <div class="row"><div><label>Referencia / No. boleta / cheque</label><input id="ab-ref" placeholder="Opcional"></div></div>
     <div class="row">${selectorCuentaBancoHTML('ab-cuenta','¿A qué cuenta entró el dinero?',null,f.empresa||'SEFE')}</div>
     ${(()=>{const cps=(typeof cobrosRuta!=='undefined'?cobrosRuta:[]).filter(c=>c.docId===f.id&&c.estado!=='procesado');if(!cps.length)return '';const c=cps[0];
        return `<div class="note" style="margin:0 0 12px;background:#FDF3E6;border-color:#F0D29A;color:#7a4a07"><span>🚚 Esta factura tiene un <b>cobro en ruta</b> de ${escHtml(c.piloto||'')}: ${c.modo==='cheque'?'cheque '+escHtml(c.cheque||''):'efectivo'} <b>${money(c.monto)}</b>${c.noRecibo?' · recibo '+escHtml(c.noRecibo):''}.
          <label style="display:flex;gap:8px;align-items:flex-start;margin-top:8px;cursor:pointer;color:var(--ink)"><input type="checkbox" id="ab-es-ruta" data-cobro="${c.id}" checked style="width:auto;margin-top:2px"> <span>Este pago <b>es ese cobro</b>: al guardar, el cobro en ruta queda procesado (no se queda trabado en Cobros en ruta).</span></label>
          <div style="font-size:11.5px;margin-top:6px">Lo normal es procesarlo desde <b>Cobros → Cobros en ruta → Procesar abono</b>.</div></span></div>`;})()}
     ${compFotoHTML()}
     <div class="note n-danger" id="ab-err" style="display:none;margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg><span></span></div>`,
    ()=>{
      const monto=Number($('#ab-monto').value);
      if(!(monto>0)){$('#ab-err').style.display='flex';$('#ab-err').querySelector('span').textContent='El monto debe ser mayor a cero';return;}
      if(_hayTal){
        const _t=(talonarios||[]).find(x=>x.id===Number($('#ab-talonario')?.value));
        const _n=parseInt(($('#ab-recibo')?.value||'').replace(/\D/g,''),10);
        if(!_t||isNaN(_n)||_n<_t.numeroInicial||_n>_t.numeroFinal){$('#ab-err').style.display='flex';$('#ab-err').querySelector('span').textContent='El No. de recibo debe pertenecer al talonario seleccionado'+(_t?(' ('+_t.numeroInicial+'–'+_t.numeroFinal+')'):'');return;}
        if(recibosUsados().has(_n)){const _rt=typeof recibosEnRuta==='function'?recibosEnRuta().get(_n):null;$('#ab-err').style.display='flex';$('#ab-err').querySelector('span').textContent=_rt?('El recibo '+_n+' es de un cobro en ruta sin procesar ('+(_rt.cliente||'')+' · '+money(_rt.monto)+'). Procesalo en Cobros → Cobros en ruta, para no registrarlo dos veces.'):('Ese recibo ('+_n+') ya fue usado. Elegí el siguiente libre.');return;}
      }
      // Interruptor: sin la tabla de saldo a favor (migración no aplicada aún),
      // se mantiene el bloqueo viejo para no crear créditos que no se guardan.
      if(!window._saldoFavorTabla && monto>saldo+0.001){$('#ab-err').style.display='flex';$('#ab-err').querySelector('span').textContent='El abono no puede superar el saldo de '+money(saldo);return;}
      // Todo cobro tiene que entrar a una cuenta (cualquier método). Sin cuenta el
      // dinero no llega a bancos y el saldo del banco queda mal (ver RE-30202).
      if(!($('#ab-cuenta')?.value)){$('#ab-err').style.display='flex';$('#ab-err').querySelector('span').textContent='Elegí la cuenta de banco a la que entró el dinero';return;}
      // Sobrepago permitido: se aplica hasta el saldo y el resto queda como
      // SALDO A FAVOR del cliente. El banco registra lo que entró de verdad.
      const aplicado=Math.min(monto,Math.max(0,saldo));
      const exceso=Math.round((monto-aplicado)*100)/100;
      const _cta=($('#ab-cuenta')?.value||null), _fecha=$('#ab-fecha').value||hoy;
      const _rec=$('#ab-recibo').value.trim(), _met=$('#ab-met').value, _ref=$('#ab-ref').value;
      // 1) Abono a la factura (por lo que se aplica)
      if(aplicado>0.001){
        f.abonos=f.abonos||[];
        const _ab={fecha:_fecha,monto:aplicado,metodo:_met,referencia:_ref,
          noRecibo:_rec,comprobante:_compFoto,cuentaBancoId:_cta,empresa:f.empresa||empresaParaNuevo(),
          registradoPor:currentUser,registradoEl:new Date().toISOString(),anulado:false};
        // ¿Es el cobro en ruta del piloto? Se liga y queda procesado.
        const _chk=document.getElementById('ab-es-ruta');
        if(_chk&&_chk.checked){
          const _cr=(typeof cobrosRuta!=='undefined'?cobrosRuta:[]).find(c=>String(c.id)===String(_chk.dataset.cobro)&&c.estado!=='procesado');
          if(_cr){_ab.origenCobroRuta=_cr.id;_cr.estado='procesado';_cr.procesadoPor=currentUser;_cr.procesadoFecha=new Date().toISOString();
            if(typeof guardarCobroRuta==='function')guardarCobroRuta(_cr);
            logAudit('Cobro en ruta procesado (desde Registrar abono)',(_cr.docNum||'')+' · '+(_cr.cliente||'')+' · '+money(_cr.monto));}
        }
        f.abonos.push(_ab);
        f.estadoPago=arInfo(f).estado;
        if(typeof guardarAbono==='function')guardarAbono(f.id,_ab);
        if(typeof guardarDocumento==='function')guardarDocumento(f);
      }
      // 2) Excedente → saldo a favor del cliente
      if(exceso>0.001){
        const _cr={clienteId:f.clienteId,tipo:'ingreso',monto:exceso,fecha:_fecha,documentoId:f.id,
          noRecibo:_rec,metodo:_met,referencia:_ref,cuentaBancoId:_cta,empresa:f.empresa||empresaParaNuevo(),
          concepto:'Sobrepago recibo '+(_rec||'—')+' · '+(f.clienteComercial||f.clienteNombre),
          registradoPor:currentUser,registradoEl:new Date().toISOString(),anulado:false};
        creditosCliente=creditosCliente||[];creditosCliente.push(_cr);
        if(typeof guardarCredito==='function')guardarCredito(_cr);
      }
      // 3) Movimiento de banco por lo que REALMENTE entró (depósito completo)
      if(_cta){
        registrarMovimientoBanco({cuentaId:_cta,tipo:'entrada',monto,
          concepto:'Cobro '+(_rec||'')+' · '+(f.clienteComercial||f.clienteNombre)+(exceso>0.001?' (incluye saldo a favor '+money(exceso)+')':''),
          categoria:'cobro',origen:'cobro',origenId:f.id,referencia:_ref,fecha:_fecha});
      }
      closeMod();renderCobros();
      logAudit('Abono registrado','Recibo '+(_rec||'—')+' · '+f.serie+'-'+f.numeroDte+' · '+(f.clienteComercial||f.clienteNombre)+' · '+money(monto)+(exceso>0.001?' (saldo a favor '+money(exceso)+')':''));
      toast(exceso>0.001?'✓ Cobro con saldo a favor':'✓ Abono registrado',
        (aplicado>0.001?'Aplicado '+money(aplicado):'')+(exceso>0.001?(aplicado>0.001?' · ':'')+'Saldo a favor '+money(exceso):' · saldo '+money(arInfo(f).saldo)));
    });
}
window.openAbono=openAbono;
// Aviso en vivo del sobrepago dentro del modal de abono: si el monto supera
// el saldo, muestra cuánto se aplica y cuánto queda como saldo a favor.
function _abChkExceso(){
  const inp=document.getElementById('ab-monto'), box=document.getElementById('ab-exceso');
  if(!inp||!box)return;
  const saldo=Number(inp.dataset.saldo||0), monto=Number(inp.value||0);
  const exceso=Math.round((monto-saldo)*100)/100;
  if(exceso>0.001){box.style.display='block';
    box.innerHTML=`Se aplican <b>${money(Math.max(0,saldo))}</b> a esta factura y <b>${money(exceso)}</b> quedan como <b>saldo a favor</b> del cliente.`;}
  else box.style.display='none';
}
window._abChkExceso=_abChkExceso;
// Aplicar el saldo a favor del cliente a una factura pendiente. Crea un abono
// financiado por el crédito (método "Saldo a favor") y consume el crédito.
// NO genera movimiento de banco: ese dinero ya entró cuando se registró el
// sobrepago/anticipo.
function aplicarSaldoFavor(id){
  if(!canRegistrarAbono()){toast('Sin permiso','Tu rol no puede registrar cobros',true);return;}
  const f=documentos.find(d=>d.id===id);if(!f)return;
  const saldo=arInfo(f).saldo, disp=saldoFavor(f.clienteId);
  if(disp<=0.001){toast('Sin saldo a favor','Este cliente no tiene saldo a favor disponible',true);return;}
  if(saldo<=0.001){toast('Sin saldo pendiente','Esta factura ya está saldada',true);return;}
  const aplicar=Math.round(Math.min(saldo,disp)*100)/100;
  confirmar('Aplicar saldo a favor',`Se aplicarán <b>${money(aplicar)}</b> del saldo a favor del cliente a la factura <b>${f.serie}-${f.numeroDte}</b> (saldo ${money(saldo)}).<br><span style="font-size:11.5px;color:var(--muted)">No entra dinero a banco: ese saldo ya había ingresado.</span>`,'Aplicar',()=>{
    const hoy=fechaHoyGT(), ahora=new Date().toISOString();
    f.abonos=f.abonos||[];
    const _ab={fecha:hoy,monto:aplicar,metodo:'Saldo a favor',referencia:'Aplicación de saldo a favor',
      noRecibo:'',comprobante:null,cuentaBancoId:null,
      registradoPor:currentUser,registradoEl:ahora,anulado:false,empresa:f.empresa||empresaParaNuevo()};
    f.abonos.push(_ab);
    f.estadoPago=arInfo(f).estado;
    if(typeof guardarAbono==='function')guardarAbono(f.id,_ab);
    if(typeof guardarDocumento==='function')guardarDocumento(f);
    const _cr={clienteId:f.clienteId,tipo:'aplicacion',monto:aplicar,fecha:hoy,documentoId:f.id,
      metodo:'Saldo a favor',concepto:'Aplicado a factura '+f.serie+'-'+f.numeroDte,
      registradoPor:currentUser,registradoEl:ahora,anulado:false,empresa:f.empresa||empresaParaNuevo()};
    creditosCliente=creditosCliente||[];creditosCliente.push(_cr);
    if(typeof guardarCredito==='function')guardarCredito(_cr);
    closeMod();renderCobros();
    logAudit('Saldo a favor aplicado',f.serie+'-'+f.numeroDte+' · '+(f.clienteComercial||f.clienteNombre)+' · '+money(aplicar));
    toast('✓ Saldo a favor aplicado',money(aplicar)+' a '+f.serie+'-'+f.numeroDte+' · queda a favor '+money(saldoFavor(f.clienteId)));
  });
}
window.aplicarSaldoFavor=aplicarSaldoFavor;

// ---- Pago global (un recibo, varias facturas) ----
// Todas las casillas de este modal se buscan SÓLO dentro de #ov-pago.
// Motivo: closeMod() nunca vacía el #m-body, así que el HTML del último
// modal genérico se queda pegado en la página, y como #ov está antes que
// #ov-pago, un id repetido haría que leamos la casilla equivocada.
function $pg(sel){return document.querySelector('#ov-pago '+sel);}
function _pgTalonarioChange(){
  const t=(talonarios||[]).find(x=>x.id===Number($pg('#pg-talonario')?.value));
  if(!t)return;
  const prox=proximoReciboLibre(t,recibosUsados());
  if(prox!=null&&$pg('#pg-recibo'))$pg('#pg-recibo').value=prox;
}
window._pgTalonarioChange=_pgTalonarioChange;
let _guardandoPago=false; // traba anti doble-clic del pago global (evita cobros/abonos duplicados)
function openPagoGlobal(){
  _guardandoPago=false; const _pb=document.getElementById('pg-save'); if(_pb)_pb.disabled=false;
  // Poblar datalist de clientes
  const list=$pg('#pg-cli-list');
  if(list)list.innerHTML=deEmpresa(clientes).map(c=>`<option value="${c.nombre} · ${c.nit}">`).join(''); // multiempresa
  $pg('#pg-cli-search').value='';$pg('#pg-cli-id').value='';
  // Talonarios: llenar el selector y sugerir el próximo recibo libre
  const _tals=talonariosConLibres();
  const _tsel=$pg('#pg-talonario');
  if(_tsel&&_tals.length){
    const _mi=_tals.find(x=>x.t.asignadoA===currentUser)||_tals[0];
    _tsel.innerHTML=_tals.map(x=>`<option value="${x.t.id}" ${x.t.id===_mi.t.id?'selected':''}>${(x.t.descripcion||('Talón '+x.t.numeroInicial))} · ${x.t.asignadoA||'sin asignar'} (${x.t.numeroInicial}–${x.t.numeroFinal})</option>`).join('');
    if(_tsel.parentElement)_tsel.parentElement.style.display='';
    $pg('#pg-recibo').value=_mi.proximo;
  }else{
    if(_tsel){_tsel.innerHTML='';if(_tsel.parentElement)_tsel.parentElement.style.display='none';}
    $pg('#pg-recibo').value='REC-'+String(Date.now()).slice(-6);
  }
  $pg('#pg-fecha').value=fechaHoyGT();
  $pg('#pg-met').value='Efectivo';$pg('#pg-ref').value='';
  const _cw=$pg('#pg-cuenta-wrap');if(_cw)_cw.innerHTML=selectorCuentaBancoHTML('pg-cuenta','¿A qué cuenta entró el dinero?');
  $pg('#pg-facturas-wrap').innerHTML='<div class="empty">Seleccioná un cliente para ver sus facturas pendientes.</div>';
  $pg('#pg-distribuido').textContent='Q 0.00';$pg('#pg-restante').textContent='—';
  $pg('#pg-err').style.display='none';
  $('#ov-pago').classList.add('show');
}
window.openPagoGlobal=openPagoGlobal;
function closePagoGlobal(){$('#ov-pago').classList.remove('show');}
window.closePagoGlobal=closePagoGlobal;
/* cierre por clic afuera desactivado en pago global */
function pgGetCliId(){
  const v=($pg('#pg-cli-search').value||'').trim();
  // Multiempresa: resolver SOLO entre los clientes de la empresa activa. Hay
  // clientes repetidos en las 2 empresas (mismo nombre y NIT, ej. "SEFE, S.A.").
  const c=deEmpresa(clientes).find(x=>`${x.nombre} · ${x.nit}`===v||(x.nit||'').toLowerCase()===v.toLowerCase()||(x.nombre||'').toLowerCase()===v.toLowerCase());
  return c?c.id:null;
}
function pgCargaFacturas(){
  const cliId=pgGetCliId();if(!cliId){$pg('#pg-cli-id').value='';$pg('#pg-facturas-wrap').innerHTML='<div class="empty">Seleccioná un cliente para ver sus facturas pendientes.</div>';pgActualizaTotales();return;}
  $pg('#pg-cli-id').value=String(cliId);
  const cli=clientes.find(c=>c.id===cliId);
  // Reunir todos los IDs relacionados por NIT (el cliente + sus sedes o su matriz + hermanas)
  const nit=cli.nit;
  const todosConNit=deEmpresa(clientes).filter(c=>c.nit===nit&&c.nit!=='CF').map(c=>c.id); // multiempresa
  const hayVarias=todosConNit.length>1;
  const pendientes=deEmpresa(documentos).filter(d=>todosConNit.includes(d.clienteId)&&d.tipoDoc==='cambiaria'&&d.estado!=='anulada').map(d=>{
    const sede=clientes.find(c=>c.id===d.clienteId);return {d,sede,...arInfo(d)};
  }).filter(x=>x.saldo>0.001).sort((a,b)=>new Date(a.d.creada)-new Date(b.d.creada));
  if(!pendientes.length){$pg('#pg-facturas-wrap').innerHTML=`<div class="empty">${hayVarias?`Este NIT (${nit}) no tiene facturas pendientes en ninguna sede.`:'Este cliente no tiene facturas pendientes de pago.'}</div>`;pgActualizaTotales();return;}
  $pg('#pg-facturas-wrap').innerHTML=`
    <div style="font-size:11px;font-weight:600;color:var(--muted-2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px">
      Facturas pendientes${hayVarias?` · NIT ${nit} (${todosConNit.length} sedes)`:''}
    </div>
    <table style="width:100%;border-collapse:collapse">
      <thead><tr>
        <th style="text-align:left;font-size:10.5px;font-weight:600;color:var(--muted-2);text-transform:uppercase;letter-spacing:.4px;padding:8px 0;border-bottom:1px solid var(--line)">Factura${hayVarias?' / Sede':''}</th>
        <th style="text-align:left;font-size:10.5px;font-weight:600;color:var(--muted-2);text-transform:uppercase;letter-spacing:.4px;padding:8px 0;border-bottom:1px solid var(--line)">Vence</th>
        <th style="text-align:right;font-size:10.5px;font-weight:600;color:var(--muted-2);text-transform:uppercase;letter-spacing:.4px;padding:8px 0;border-bottom:1px solid var(--line)">Total</th>
        <th style="text-align:right;font-size:10.5px;font-weight:600;color:var(--muted-2);text-transform:uppercase;letter-spacing:.4px;padding:8px 0;border-bottom:1px solid var(--line)">Saldo</th>
        <th style="text-align:right;font-size:10.5px;font-weight:600;color:var(--muted-2);text-transform:uppercase;letter-spacing:.4px;padding:8px 0;border-bottom:1px solid var(--line)">Aplicar</th>
        <th style="padding:8px 0;border-bottom:1px solid var(--line)"><button class="btn btn-ghost btn-sm" onclick="pgLimpiarTodo()" style="font-size:11px">Limpiar</button></th>
      </tr></thead>
      <tbody>${pendientes.map(x=>`<tr>
        <td style="padding:9px 0;border-bottom:1px solid var(--line)">
          <div style="font-weight:600;font-size:13px">${x.d.serie}-${x.d.numeroDte}</div>
          ${hayVarias?`<div style="font-size:10.5px;color:var(--blue)">${x.sede?.nombre||x.d.clienteNombre}</div>`:''}
          <div style="font-size:10.5px;color:var(--muted)">${fdate(x.d.creada)}</div>
        </td>
        <td style="padding:9px 0;border-bottom:1px solid var(--line);color:${x.vencido?'var(--danger)':'var(--muted)'};font-size:12.5px">${fdate(x.d.vencimiento)}</td>
        <td style="padding:9px 0;border-bottom:1px solid var(--line);text-align:right" class="num">${money(x.d.totales.total)}</td>
        <td style="padding:9px 0;border-bottom:1px solid var(--line);text-align:right;font-weight:700" class="num">${money(x.saldo)}</td>
        <td style="padding:9px 0;border-bottom:1px solid var(--line);text-align:right">
          <input type="number" step="0.01" min="0" max="${x.saldo.toFixed(2)}" class="pg-monto-input num" data-id="${x.d.id}" data-saldo="${x.saldo.toFixed(2)}" placeholder="0.00" style="width:110px;text-align:right;padding:6px 8px" oninput="pgActualizaTotales()">
        </td>
        <td style="padding:9px 0;border-bottom:1px solid var(--line);padding-left:8px">
          <button class="btn btn-ghost btn-sm" onclick="pgAplicarSaldo(${x.d.id},${x.saldo.toFixed(2)})" title="Aplicar saldo completo">Todo</button>
        </td>
      </tr>`).join('')}</tbody>
    </table>`;
  pgActualizaTotales();
}
window.pgCargaFacturas=pgCargaFacturas;
function pgActualizaTotales(){
  const inputs=Array.from(document.querySelectorAll('#ov-pago .pg-monto-input'));
  const dist=inputs.reduce((s,i)=>s+(Number(i.value)||0),0);
  $pg('#pg-distribuido').textContent=money(dist);
  $pg('#pg-distribuido').style.color=dist>0?'var(--ok)':'var(--green)';
  $pg('#pg-restante').textContent='—';$pg('#pg-restante').style.color='var(--muted)';
}
window.pgActualizaTotales=pgActualizaTotales;
function pgAplicarSaldo(docId,saldo){
  const inp=document.querySelector(`#ov-pago .pg-monto-input[data-id="${docId}"]`);
  if(inp){inp.value=saldo.toFixed(2);pgActualizaTotales();}
}
window.pgAplicarSaldo=pgAplicarSaldo;
function pgLimpiarTodo(){
  document.querySelectorAll('#ov-pago .pg-monto-input').forEach(i=>i.value='');pgActualizaTotales();
}
window.pgLimpiarTodo=pgLimpiarTodo;
function pgDistribuirFIFO(){
  // Obtener inputs ordenados por fecha (ya vienen en orden FIFO)
  const inputs=Array.from(document.querySelectorAll('#ov-pago .pg-monto-input'));
  // Primero pedimos el monto total a distribuir
  const totalStr=prompt('Monto total del pago a distribuir (Q):');
  if(!totalStr)return;
  let restante=Number(totalStr.replace(/[^0-9.]/g,''));
  if(!(restante>0)){toast('Monto inválido',null,true);return;}
  inputs.forEach(inp=>{
    const saldo=Number(inp.dataset.saldo)||0;
    const aplicar=Math.min(restante,saldo);
    inp.value=aplicar>0?aplicar.toFixed(2):'';
    restante=Math.round((restante-aplicar)*100)/100;
  });
  pgActualizaTotales();
  if(restante>0.001)toast('Distribuido','Sobra '+money(restante)+' sin asignar');
  else toast('Distribuido','Todo el monto fue asignado a facturas');
}
window.pgDistribuirFIFO=pgDistribuirFIFO;
function guardarPagoGlobal(){
  if(_guardandoPago)return; // ya se está registrando este pago; ignorar el 2º clic
  const cliId=pgGetCliId();
  if(!cliId){$pg('#pg-err').style.display='flex';$pg('#pg-err').querySelector('span').textContent='Seleccioná un cliente';return;}
  const recibo=$pg('#pg-recibo').value.trim();
  if(!recibo){$pg('#pg-err').style.display='flex';$pg('#pg-err').querySelector('span').textContent='Ingresá el número de recibo';return;}
  const _tsel2=$pg('#pg-talonario');
  if(_tsel2&&_tsel2.value&&_tsel2.options.length){
    const _t=(talonarios||[]).find(x=>x.id===Number(_tsel2.value));
    const _n=parseInt(recibo.replace(/\D/g,''),10);
    if(!_t||isNaN(_n)||_n<_t.numeroInicial||_n>_t.numeroFinal){$pg('#pg-err').style.display='flex';$pg('#pg-err').querySelector('span').textContent='El No. de recibo debe pertenecer al talonario seleccionado'+(_t?(' ('+_t.numeroInicial+'–'+_t.numeroFinal+')'):'');return;}
    if(recibosUsados().has(_n)){$pg('#pg-err').style.display='flex';$pg('#pg-err').querySelector('span').textContent='Ese recibo ('+_n+') ya fue usado. Elegí el siguiente libre.';return;}
  }
  const inputs=Array.from(document.querySelectorAll('#ov-pago .pg-monto-input')).filter(i=>Number(i.value)>0);
  if(!inputs.length){$pg('#pg-err').style.display='flex';$pg('#pg-err').querySelector('span').textContent='Asigná al menos un monto a una factura';return;}
  // Validar que ningún monto supere el saldo de su factura
  for(const inp of inputs){
    const monto=Number(inp.value);const saldo=Number(inp.dataset.saldo);
    if(monto>saldo+0.001){$pg('#pg-err').style.display='flex';$pg('#pg-err').querySelector('span').textContent=`El monto supera el saldo de la factura (máx. ${money(saldo)})`;return;}
  }
  const fecha=$pg('#pg-fecha').value||fechaHoyGT();
  const metodo=$pg('#pg-met').value;const referencia=$pg('#pg-ref').value;
  const cuentaBancoId=$pg('#pg-cuenta')?.value||null;
  // Todo cobro tiene que entrar a una cuenta (cualquier método).
  if(!cuentaBancoId){$pg('#pg-err').style.display='flex';$pg('#pg-err').querySelector('span').textContent='Elegí la cuenta de banco a la que entró el dinero';return;}
  _guardandoPago=true; const _pgBtn=document.getElementById('pg-save'); if(_pgBtn)_pgBtn.disabled=true;
  const hoy=new Date().toISOString();
  let facturasAbonadas=0;
  inputs.forEach(inp=>{
    const docId=Number(inp.dataset.id);const monto=Number(inp.value);
    const f=documentos.find(d=>d.id===docId);if(!f)return;
    f.abonos=f.abonos||[];
    const _ab={fecha,monto,metodo,referencia,noRecibo:recibo,cuentaBancoId,empresa:f.empresa||empresaParaNuevo(),
      registradoPor:currentUser,registradoEl:hoy,anulado:false};
    // Si la factura queda pagada y tenía un cobro en ruta pendiente del
    // piloto, ese cobro era este pago: se liga y queda procesado.
    if(arInfo(Object.assign({},f,{abonos:(f.abonos||[]).concat([_ab])})).saldo<=0.001){
      (typeof cobrosRuta!=='undefined'?cobrosRuta:[]).filter(c=>c.docId===f.id&&c.estado!=='procesado').forEach((c,k)=>{
        if(k===0)_ab.origenCobroRuta=c.id;
        c.estado='procesado';c.procesadoPor=currentUser;c.procesadoFecha=hoy;
        if(typeof guardarCobroRuta==='function')guardarCobroRuta(c);
        logAudit('Cobro en ruta procesado (desde pago global)',(c.docNum||'')+' · '+(c.cliente||'')+' · '+money(c.monto));
      });
    }
    f.abonos.push(_ab);
    const nuevo=arInfo(f);f.estadoPago=nuevo.estado;
    facturasAbonadas++;
    if(typeof guardarAbono==='function')guardarAbono(f.id,_ab);
    if(typeof guardarDocumento==='function')guardarDocumento(f);
  });
  const totalDist=inputs.reduce((s,i)=>s+(Number(i.value)||0),0);
  // Movimiento de banco: una sola entrada por el total cobrado
  if(cuentaBancoId&&typeof registrarMovimientoBanco==='function'){
    const _cli=clientes.find(c=>String(c.id)===String(cliId));
    registrarMovimientoBanco({cuentaId:cuentaBancoId,tipo:'entrada',monto:totalDist,
      concepto:'Cobro '+recibo+' · '+((_cli&&_cli.nombre)||'Cliente'),
      categoria:'cobro',origen:'cobro',origenId:Number(cliId)||null,referencia,fecha});
  }
  closePagoGlobal();renderCobros();
  logAudit('Pago global','Recibo '+recibo+' · '+money(totalDist)+' en '+facturasAbonadas+' factura'+(facturasAbonadas!==1?'s':'')+(cuentaBancoId?'':' · SIN cuenta de banco'));
  const _detalle='Recibo '+recibo+' · '+money(totalDist)+' distribuidos en '+facturasAbonadas+' factura'+(facturasAbonadas!==1?'s':'');
  // Si no se eligió cuenta, el cobro NO entra a bancos. Antes esto pasaba en
  // silencio y el movimiento simplemente no aparecía; ahora se avisa.
  if(!cuentaBancoId&&cuentasActivasBanco().length)
    toast('✓ Pago registrado · sin cuenta',_detalle+'. No se registró movimiento en bancos porque no se eligió cuenta.');
  else toast('✓ Pago registrado',_detalle);
}
window.guardarPagoGlobal=guardarPagoGlobal;

// ---- Historial de abonos + anulación auditada ----
// Tipos de "retención" que bajan el saldo SIN que el dinero entre completo a
// banco. Además de las de SAT (IVA/ISR), la comisión que el banco/procesador
// retiene al cobrar con tarjeta: el cliente pagó completo, pero al banco entra
// menos esa comisión. Todas arrancan con "Retenci" en el método para que el
// sistema las trate igual (esRetencion / reporte de retenciones).
const RET_TIPOS={
  IVA:    {lbl:'IVA',              nota:'La retención baja el saldo pero <b>no entra a banco</b> (el cliente la entera a SAT). Adjuntá la constancia.', clbl:'No. de constancia', cph:'No. de la constancia de retención'},
  ISR:    {lbl:'ISR',              nota:'La retención baja el saldo pero <b>no entra a banco</b> (el cliente la entera a SAT). Adjuntá la constancia.', clbl:'No. de constancia', cph:'No. de la constancia de retención'},
  TARJETA:{lbl:'comisión tarjeta', nota:'Baja el saldo pero <b>no entra a banco</b>: es la comisión que el banco/procesador retiene por cobrar con tarjeta. Adjuntá el comprobante si tenés.', clbl:'No. de referencia', cph:'No. de voucher / referencia (opcional)'}
};
// Cuando se cambia el tipo, se acomoda el texto de ayuda y la etiqueta del
// campo (lo de "constancia SAT" no aplica a la comisión de tarjeta).
function _retTipoChange(){
  const t=($('#ret-tipo')?.value)||'IVA'; const c=RET_TIPOS[t]||RET_TIPOS.IVA;
  const n=$('#ret-nota'); if(n)n.innerHTML=c.nota;
  const l=$('#ret-const-lbl'); if(l)l.textContent=c.clbl;
  const i=$('#ret-const'); if(i)i.placeholder=c.cph;
}
window._retTipoChange=_retTipoChange;

// Registrar una RETENCIÓN (IVA/ISR/comisión tarjeta): baja el saldo como un abono especial, sin entrar a banco, con su constancia/comprobante.
function openRetencion(id){
  if(!canRegistrarAbono()){toast('Sin permiso','Tu rol no puede registrar retenciones',true);return;}
  _compFoto=null;
  const f=documentos.find(d=>d.id===id);const ai=arInfo(f);const saldo=ai.saldo;
  const hoy=fechaHoyGT();
  openMod('Registrar retención · '+f.serie+'-'+f.numeroDte,
    `<p style="font-size:12.5px;color:var(--muted);margin-bottom:14px">${f.clienteComercial||f.clienteNombre} · Saldo pendiente: <b style="color:var(--ink)">${money(saldo)}</b><br><span id="ret-nota" style="font-size:11.5px">La retención baja el saldo pero <b>no entra a banco</b> (el cliente la entera a SAT). Adjuntá la constancia.</span></p>
     <div class="row"><div><label>Tipo de retención</label><select id="ret-tipo" onchange="_retTipoChange()"><option value="IVA">Retención de IVA</option><option value="ISR">Retención de ISR</option><option value="TARJETA">Comisión por tarjeta de crédito</option></select></div><div><label>Monto retenido</label><input id="ret-monto" type="number" step="0.01" placeholder="0.00"></div></div>
     <div class="row"><div><label id="ret-const-lbl">No. de constancia</label><input id="ret-const" placeholder="No. de la constancia de retención"></div><div><label>Fecha</label><input id="ret-fecha" type="date" value="${hoy}"></div></div>
     ${compFotoHTML()}
     <div class="note n-danger" id="ret-err" style="display:none;margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg><span></span></div>`,
    ()=>{
      const tipo=$('#ret-tipo')?.value||'IVA';
      const lbl=(RET_TIPOS[tipo]||RET_TIPOS.IVA).lbl; // "IVA" / "ISR" / "comisión tarjeta"
      const monto=Number($('#ret-monto')?.value);
      const nconst=($('#ret-const')?.value||'').trim();
      const fecha=$('#ret-fecha')?.value||hoy;
      const err=$('#ret-err'); const setErr=t=>{if(err){err.style.display='flex';err.querySelector('span').textContent=t;}};
      if(!(monto>0)){setErr('El monto debe ser mayor a cero');return;}
      if(monto>saldo+0.001){setErr('El monto no puede superar el saldo de '+money(saldo));return;}
      f.abonos=f.abonos||[];
      const _ab={fecha,monto,metodo:'Retención '+lbl,referencia:nconst?('Constancia '+nconst):('Retención '+lbl),noRecibo:'',comprobante:_compFoto,cuentaBancoId:null,registradoPor:currentUser,registradoEl:new Date().toISOString(),anulado:false};
      f.abonos.push(_ab);
      const nuevo=arInfo(f);f.estadoPago=nuevo.estado;
      closeMod();renderCobros();
      logAudit('Retención registrada','Factura '+f.serie+'-'+f.numeroDte+' · Ret. '+lbl+' '+money(monto)+(nconst?(' · Const. '+nconst):''));
      toast('✓ Retención registrada','Ret. '+lbl+' '+money(monto)+' · saldo '+money(nuevo.saldo));
      if(typeof guardarAbono==='function')guardarAbono(f.id,_ab);
      if(typeof guardarDocumento==='function')guardarDocumento(f);
    });
  const _b=$('#m-save'); if(_b){_b.className='btn btn-primary';_b.textContent='Registrar retención';}
}
window.openRetencion=openRetencion;
// Cuenta de banco a la que entró un abono (para el historial). Sin cuenta =
// el cobro no llegó a ningún banco: se marca en ámbar para que se vea.
function _cuentaAbonoHTML(a){
  if(!a||!a.cuentaBancoId)return '<span style="font-size:11.5px;color:#A8650E;font-weight:600">Sin cuenta</span>';
  const c=(typeof cuentasBanco!=='undefined'?cuentasBanco:[]).find(x=>Number(x.id)===Number(a.cuentaBancoId));
  if(!c)return '<span style="font-size:11.5px;color:var(--muted-2)">Cuenta #'+a.cuentaBancoId+'</span>';
  return '<div style="font-size:12.5px;font-weight:600">'+(c.nombre||'')+'</div>'+((c.banco||c.numero)?'<div style="font-size:10.5px;color:var(--muted-2)">'+[c.banco,c.numero].filter(Boolean).join(' · ')+'</div>':'');
}
// Movimiento de banco (entrada por cobro) que generó un abono. Se empareja por
// factura + cuenta + monto; si no, por referencia (cobro con sobrepago, donde el
// banco registró el depósito completo). No modifica nada.
function _movBancoDeAbono(f,a){
  if(!a||!a.cuentaBancoId||typeof movimientosBanco==='undefined')return null;
  const cta=Number(a.cuentaBancoId);
  const cand=movimientosBanco.filter(m=>!m.anulado&&m.origen==='cobro'&&Number(m.origenId)===Number(f.id)&&Number(m.cuentaId)===cta);
  let mv=cand.find(m=>Math.abs(Number(m.monto)-Number(a.monto))<0.01);
  if(!mv){
    const refA=(a.referencia!=null&&a.referencia!=='')?String(a.referencia):null;
    if(refA)mv=cand.filter(m=>String(m.referencia||'')===refA&&Number(m.monto)>=Number(a.monto)-0.01).sort((x,y)=>Number(x.monto)-Number(y.monto))[0]||null;
  }
  // PAGO GLOBAL (varias facturas, un solo depósito): la entrada del banco se
  // registra UNA vez por el total y queda ligada al CLIENTE (origenId = id del
  // cliente), no a cada factura. Se reconoce por: misma cuenta, misma
  // referencia, concepto "Cobro <recibo> · …" y origenId de un cliente del
  // mismo NIT (cliente o sus sedes). Antes no se encontraba y al anular los
  // abonos la entrada quedaba viva (caso recibo 33252, 19-11-2026: Q1,115 de
  // más en MONETARIOS BI).
  if(!mv)mv=_movPagoGlobalDeAbono(f,a);
  return mv||null;
}
function _movPagoGlobalDeAbono(f,a){
  if(!a||!a.cuentaBancoId||typeof movimientosBanco==='undefined')return null;
  const refA=(a.referencia!=null&&a.referencia!=='')?String(a.referencia):null;
  const rec=(a.noRecibo!=null&&a.noRecibo!=='')?String(a.noRecibo):null;
  if(!refA&&!rec)return null;
  const cli=(typeof clientes!=='undefined'?clientes:[]).find(c=>c.id===f.clienteId);
  const idsCli=new Set([String(f.clienteId)]);
  if(cli&&cli.nit&&cli.nit!=='CF')clientes.forEach(c=>{if(c.nit===cli.nit)idsCli.add(String(c.id));});
  const cta=Number(a.cuentaBancoId);
  return movimientosBanco.filter(m=>!m.anulado&&m.origen==='cobro'&&Number(m.cuentaId)===cta&&idsCli.has(String(m.origenId))
      &&(!refA||String(m.referencia||'')===refA)
      &&(!rec||String(m.concepto||'').indexOf('Cobro '+rec+' ')===0)
      &&Number(m.monto)>=Number(a.monto)-0.01)
    .sort((x,y)=>Number(x.monto)-Number(y.monto))[0]||null;
}
// Otros abonos VIVOS que entraron en el mismo depósito que `a` (pago global):
// misma cuenta, misma referencia y mismo recibo, en cualquier factura.
function _abonosMismoDeposito(a){
  if(!a)return [];
  const ref=String(a.referencia||''), rec=String(a.noRecibo||''), cta=Number(a.cuentaBancoId);
  if(!ref&&!rec)return [];
  const out=[];
  (typeof documentos!=='undefined'?documentos:[]).forEach(d=>(d.abonos||[]).forEach(b=>{
    if(b===a||b.anulado)return;
    if(Number(b.cuentaBancoId)===cta&&String(b.referencia||'')===ref&&String(b.noRecibo||'')===rec)out.push(b);
  }));
  return out;
}
function openHistorialAbonos(id){
  const f=documentos.find(d=>d.id===id);
  const rows=(f.abonos||[]).slice().reverse().map((a,ridx)=>{
    const idx=(f.abonos.length-1)-ridx;
    const tachado=a.anulado?'text-decoration:line-through;color:var(--muted-2)':'';
    let extra='';
    if(a.anulado)extra=`<div style="font-size:10.5px;color:var(--danger);margin-top:3px">Anulado por ${a.anuladoPor} el ${fdate(a.anuladoFecha)} · ${a.motivoAnulacion}</div>`;
    else extra=`<div style="font-size:10.5px;color:var(--muted-2);margin-top:3px">Registrado por ${a.registradoPor||'—'}</div>`;
    if(!a.anulado){
      const g=_grupoReciboCobro(f,a);
      if(g.length>1){
        const otras=g.filter(x=>x.d.id!==f.id).map(x=>_escCb(_refFactCb(x.d))).join(', ');
        extra+=`<div style="font-size:10.5px;color:var(--blue);margin-top:3px">Recibo conjunto · ${money(g.reduce((s,x)=>s+Number(x.a.monto||0),0))} en ${g.length} facturas${otras?' (también '+otras+')':''}</div>`;
      }
    }
    return `<tr>
      <td style="${tachado};font-weight:700;color:var(--green)">${a.noRecibo||'<span style="color:var(--muted-2);font-weight:400">—</span>'}</td>
      <td style="${tachado}">${fdate(a.fecha)}</td>
      <td style="${tachado}" class="num">${money(a.monto)}</td>
      <td style="${tachado}">${a.metodo||'—'}${a.referencia?`<div style="font-size:10.5px;color:var(--muted-2)">${a.referencia}</div>`:''}${extra}</td>
      <td style="${tachado}">${_cuentaAbonoHTML(a)}</td>
      <td>${a.comprobante?`<button class="btn btn-ghost btn-sm" onclick="verComprobante('doc',${f.id},${idx})">📷 Ver</button> `:''}${!a.anulado&&canRegistrarAbono()?`<button class="btn btn-ghost btn-sm" style="color:var(--blue)" onclick="openEditarAbono(${f.id},${idx})">Editar</button> `:''}${a.anulado?`<span class="badge b-muted">Anulado</span>`:(canAnular()?`<button class="btn btn-ghost btn-sm" onclick="openAnularAbono(${f.id},${idx})">Anular</button>`:'<span style="font-size:11px;color:var(--muted-2)">Sin permiso</span>')}</td>
    </tr>`;
  }).join('');
  openMod('Historial de abonos · '+f.serie+'-'+f.numeroDte,
    `<p style="font-size:12.5px;color:var(--muted);margin-bottom:13px">${f.clienteComercial||f.clienteNombre} · Saldo actual: <b style="color:var(--ink)">${money(arInfo(f).saldo)}</b></p>
     <table><thead><tr><th>No. Recibo</th><th>Fecha</th><th>Monto</th><th>Método / Ref.</th><th>Cuenta acreditada</th><th></th></tr></thead><tbody>${rows||'<tr><td colspan="6" class="empty">Sin abonos registrados</td></tr>'}</tbody></table>`,
    ()=>closeMod());
  $('#m-save').textContent='Cerrar';$('#m-save').className='btn btn-ghost';
}
window.openHistorialAbonos=openHistorialAbonos;
// Editar un abono (recibo, fecha, monto, método, referencia). Ajusta el saldo y el movimiento de banco si cambia el monto.
function openEditarAbono(facturaId,abonoIdx){
  if(!canRegistrarAbono()){toast('Sin permiso','Tu rol no puede editar abonos',true);return;}
  const f=documentos.find(d=>d.id===facturaId);const a=f&&f.abonos[abonoIdx];if(!a||a.anulado)return;
  const saldoSinEste=arInfo(f).saldo+Number(a.monto); // saldo si se quitara este abono (máximo permitido)
  const _mets=['Efectivo','Transferencia','Cheque','Depósito','Tarjeta','Cobro'];
  if(a.metodo&&_mets.indexOf(a.metodo)<0)_mets.unshift(a.metodo);
  const esc=s=>String(s||'').replace(/"/g,'&quot;');
  // Cuentas de la empresa de la factura (+ la actual aunque esté inactiva, para no perderla).
  const _ctas=(typeof cuentasActivasBanco==='function'?cuentasActivasBanco(f.empresa||'SEFE'):[]).slice();
  const _ctaAct=a.cuentaBancoId?(cuentasBanco||[]).find(x=>Number(x.id)===Number(a.cuentaBancoId)):null;
  if(_ctaAct&&!_ctas.some(x=>Number(x.id)===Number(_ctaAct.id)))_ctas.unshift(_ctaAct);
  const _ctaOpts=(a.cuentaBancoId?'':'<option value="">— Sin cuenta (no entró a banco) —</option>')+
    _ctas.map(c=>`<option value="${c.id}" ${Number(c.id)===Number(a.cuentaBancoId)?'selected':''}>${(typeof cuentaLabel==='function'?cuentaLabel(c):c.nombre)}</option>`).join('');
  openMod('Editar abono · '+f.serie+'-'+f.numeroDte,
    `<div class="row"><div><label>No. de recibo</label><input id="ea-recibo" value="${esc(a.noRecibo)}"></div><div><label>Fecha</label><input id="ea-fecha" type="date" value="${(a.fecha||'').slice(0,10)}"></div></div>
     <div class="row"><div><label>Monto</label><input id="ea-monto" type="number" step="0.01" value="${Number(a.monto)}"></div><div><label>Método</label><select id="ea-met">${_mets.map(m=>`<option ${a.metodo===m?'selected':''}>${m}</option>`).join('')}</select></div></div>
     <div class="row"><div><label>Referencia / No. boleta / cheque</label><input id="ea-ref" value="${esc(a.referencia)}"></div></div>
     ${a.metodo==='Saldo a favor'
       ?`<div class="row"><div><label>Cuenta acreditada</label><select id="ea-cuenta" disabled><option value="">— No entra a banco (es saldo a favor) —</option></select><div style="font-size:11.5px;color:var(--muted);margin-top:4px">Este abono se pagó con saldo a favor del cliente: ese dinero ya había entrado antes, por eso no lleva cuenta de banco.</div></div></div>`
       :`<div class="row"><div><label>Cuenta acreditada</label><select id="ea-cuenta">${_ctaOpts}</select></div></div>`}
     ${a.cuentaBancoId?`<div class="note" style="margin-bottom:0;font-size:11.5px;background:var(--warn-bg);color:#7A4A07;border-color:rgba(168,130,0,.2)"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/></svg><span>Este cobro entró a una cuenta de banco. Si cambiás el monto o la fecha, se ajusta también el movimiento de banco.</span></div>`:''}
     <div class="note n-danger" id="ea-err" style="display:none;margin-top:10px;margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg><span></span></div>`,
    ()=>{
      const nRec=($('#ea-recibo')?.value||'').trim(), nFecha=$('#ea-fecha')?.value||a.fecha;
      const nMonto=Number($('#ea-monto')?.value), nMet=$('#ea-met')?.value||a.metodo, nRef=($('#ea-ref')?.value||'').trim();
      const err=$('#ea-err'); const setErr=t=>{if(err){err.style.display='flex';err.querySelector('span').textContent=t;}};
      if(!(nMonto>0)){setErr('El monto debe ser mayor a cero');return;}
      if(nMonto>saldoSinEste+0.001){setErr('El monto no puede superar '+money(saldoSinEste)+' (saldo disponible de la factura)');return;}
      const montoViejo=Number(a.monto);
      const fechaVieja=a.fecha;
      // Cuenta acreditada: si el abono tenía cuenta, no se puede dejar sin cuenta
      // (el dinero ya está registrado en un banco); sí se puede pasar a otra.
      const ctaVieja=a.cuentaBancoId?Number(a.cuentaBancoId):null;
      const _selCta=$('#ea-cuenta'); const nCta=_selCta?(_selCta.value?Number(_selCta.value):null):ctaVieja;
      if(ctaVieja&&!nCta){setErr('Elegí la cuenta a la que entró el dinero');return;}
      const cambioCuenta=(ctaVieja||null)!==(nCta||null);
      const cambioMonto=Math.abs(nMonto-montoViejo)>0.001;
      const cambioFecha=String(fechaVieja||'')!==String(nFecha||'');
      // El movimiento del banco se busca ANTES de tocar el abono (con su cuenta y monto viejos).
      const mvViejo=_movBancoDeAbono(f,a);
      // Otros abonos vivos del mismo depósito (pago global), contados ANTES de tocar el abono.
      const _hermanos=mvViejo?_abonosMismoDeposito(a).length:0;
      if(cambioCuenta&&mvViejo&&mvViejo.conciliado){setErr('Ese cobro ya está CONCILIADO en la cuenta actual. Desconciliá el movimiento en la conciliación bancaria antes de cambiarle la cuenta.');return;}
      a.noRecibo=nRec;a.fecha=nFecha;a.monto=nMonto;a.metodo=nMet;a.referencia=nRef;a.cuentaBancoId=nCta;
      // Ajustar el movimiento de banco si cambió la cuenta, el monto o la fecha. Si el
      // banco registró un depósito mayor (sobrepago con saldo a favor), se ajusta por
      // la diferencia y se mueve completo a la cuenta nueva.
      // Pago global: si el depósito también cubre otros abonos y se cambia la
      // cuenta de ESTE solo, se le descuenta su parte al depósito viejo y se
      // registra su entrada en la cuenta nueva (no se arrastra a los demás).
      const _compartido=!!(mvViejo&&cambioCuenta&&_hermanos>0&&Number(mvViejo.monto)-montoViejo>0.01);
      if(_compartido){
        mvViejo.monto=Math.round((Number(mvViejo.monto)-montoViejo)*100)/100;
        if(typeof guardarMovimientoBanco==='function')guardarMovimientoBanco(mvViejo);
        if(nCta&&typeof registrarMovimientoBanco==='function')registrarMovimientoBanco({cuentaId:nCta,tipo:'entrada',monto:nMonto,
          concepto:'Cobro '+(nRec||'')+' · '+(f.clienteComercial||f.clienteNombre),
          categoria:'cobro',origen:'cobro',origenId:f.id,referencia:nRef,fecha:nFecha});
      }else if(mvViejo&&(cambioCuenta||cambioMonto||cambioFecha)){
        if(cambioMonto)mvViejo.monto=Math.round((Number(mvViejo.monto)+(nMonto-montoViejo))*100)/100;
        mvViejo.fecha=nFecha;
        if(cambioCuenta)mvViejo.cuentaId=nCta;
        if(typeof guardarMovimientoBanco==='function')guardarMovimientoBanco(mvViejo);
      }else if(cambioCuenta&&nCta&&!ctaVieja&&typeof registrarMovimientoBanco==='function'){
        // El abono no había entrado a ningún banco: se registra la entrada ahora.
        registrarMovimientoBanco({cuentaId:nCta,tipo:'entrada',monto:nMonto,
          concepto:'Cobro '+(nRec||'')+' · '+(f.clienteComercial||f.clienteNombre),
          categoria:'cobro',origen:'cobro',origenId:f.id,referencia:nRef,fecha:nFecha});
      }
      const nuevo=arInfo(f);f.estadoPago=nuevo.estado;
      openHistorialAbonos(facturaId);renderCobros();
      const _nomCta=id=>{const c=(cuentasBanco||[]).find(x=>Number(x.id)===Number(id));return c?c.nombre:(id?('#'+id):'sin cuenta');};
      logAudit('Abono editado','Factura '+f.serie+'-'+f.numeroDte+' · '+money(nMonto)+' · recibo '+(nRec||'—')+(cambioCuenta?(' · cuenta '+_nomCta(ctaVieja)+' → '+_nomCta(nCta)):''));
      toast('✓ Abono actualizado','Saldo: '+money(nuevo.saldo));
      if(typeof actualizarAbonoDB==='function')actualizarAbonoDB(a);
      if(typeof guardarDocumento==='function')guardarDocumento(f);
    });
  const _b=$('#m-save'); if(_b){_b.className='btn btn-primary';_b.textContent='Guardar cambios';}
}
window.openEditarAbono=openEditarAbono;
// Al anular un abono, borra el rastro del cobro en bancos: anula el movimiento
// de ENTRADA original (origen 'cobro') que generó ese abono. Devuelve el
// movimiento anulado, o null si el abono no había entrado a una cuenta (o no se
// encuentra). NO crea ninguna reversa. Se empareja por factura + cuenta + monto,
// igual que el ajuste al editar un abono.
function _anularEntradaBancoDeAbono(f,a){
  // Mismo emparejamiento que al editar: factura + cuenta + monto, o por
  // referencia si fue un cobro con sobrepago (depósito completo ≥ abono).
  const mv=_movBancoDeAbono(f,a);
  if(!mv)return null;
  // Si el depósito cubre OTROS abonos que siguen vivos (pago global), no se
  // anula entero: se le descuenta solo este abono. Se anula completo cuando ya
  // no le queda ningún abono vivo (o si es un cobro de una sola factura).
  const resto=Math.round((Number(mv.monto)-Number(a.monto))*100)/100;
  if(_abonosMismoDeposito(a).length&&resto>0.01){
    mv.monto=resto;
    if(typeof guardarMovimientoBanco==='function')guardarMovimientoBanco(mv);
    return Object.assign({},mv,{_parcial:true,_descontado:Number(a.monto)});
  }
  mv.anulado=true;
  if(typeof guardarMovimientoBanco==='function')guardarMovimientoBanco(mv);
  return mv;
}
window._anularEntradaBancoDeAbono=_anularEntradaBancoDeAbono;
function openAnularAbono(facturaId,abonoIdx){
  const f=documentos.find(d=>d.id===facturaId);const a=f.abonos[abonoIdx];if(!a||a.anulado)return;
  openMod('Anular abono',
    `<p style="font-size:12.5px;color:var(--muted);margin-bottom:13px">Vas a anular el abono de <b style="color:var(--ink)">${money(a.monto)}</b> del ${fdate(a.fecha)}. El saldo de la factura aumentará. Esta acción queda registrada y no se puede deshacer.</p>
     <label>Motivo de la anulación</label><textarea id="an-motivo" rows="3" placeholder="Ej. error de digitación, pago duplicado, cheque rechazado…" style="resize:vertical"></textarea>
     <div class="note n-danger" id="an-err" style="display:none;margin-top:10px;margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg><span>El motivo es obligatorio.</span></div>`,
    ()=>{
      const motivo=$('#an-motivo').value.trim();
      if(!motivo){$('#an-err').style.display='flex';return;}
      a.anulado=true;a.motivoAnulacion=motivo;a.anuladoPor=currentUser;a.anuladoFecha=new Date().toISOString();
      // Anular un abono = como si nunca hubiera existido: se BORRA el rastro en
      // bancos. Antes se creaba una "Reversa de cobro anulado" (una salida
      // compensatoria), pero eso partía la operación en dos (entrada un mes,
      // reversa otro) y dejaba movimientos cuando en realidad fue un error de
      // digitación. Ahora se ANULA la ENTRADA original: nunca entró, nunca salió.
      // (Para correcciones chicas de monto/fecha se EDITA el abono, no se anula.)
      const _mvEnt=_anularEntradaBancoDeAbono(f,a);
      if(_mvEnt&&_mvEnt._parcial)logAudit('Banco · entrada de cobro reducida','Factura '+f.serie+'-'+f.numeroDte+' · cuenta '+_mvEnt.cuentaId+' · −'+money(_mvEnt._descontado)+' → queda '+money(_mvEnt.monto)+' (depósito de varias facturas) · por anulación de abono');
      else if(_mvEnt)logAudit('Banco · entrada de cobro anulada','Factura '+f.serie+'-'+f.numeroDte+' · cuenta '+_mvEnt.cuentaId+' · '+money(_mvEnt.monto)+' · por anulación de abono');
      else if(a.cuentaBancoId){
        // El abono decía haber entrado a una cuenta de banco, pero no encontré su
        // movimiento para anularlo: aviso (antes quedaba un Q huérfano en silencio,
        // que descuadraba la conciliación).
        toast('⚠ Revisá Bancos','Anulé el abono, pero no encontré su movimiento de banco para anularlo. Revisá la cuenta y anulá ese movimiento a mano si quedó.',true);
        logAudit('Banco · movimiento de cobro NO hallado al anular abono','Factura '+f.serie+'-'+f.numeroDte+' · '+money(a.monto)+' · cuenta '+a.cuentaBancoId);
      }
      // Si el abono se pagó con saldo a favor, devolver ese crédito al cliente.
      if(a.metodo==='Saldo a favor'){
        const _cr={clienteId:f.clienteId,tipo:'ingreso',monto:a.monto,fecha:fechaHoyGT(),documentoId:f.id,
          metodo:'Saldo a favor',concepto:'Reverso por anulación de aplicación · '+f.serie+'-'+f.numeroDte,
          registradoPor:currentUser,registradoEl:new Date().toISOString(),anulado:false,empresa:f.empresa||empresaParaNuevo()};
        creditosCliente=creditosCliente||[];creditosCliente.push(_cr);
        if(typeof guardarCredito==='function')guardarCredito(_cr);
      }
      // Si el abono vino de un cobro en ruta, ese cobro vuelve a "recibido"
      // para que se pueda procesar otra vez (ej. el recibo cubría 2 facturas).
      // Antes quedaba "procesado" con su abono anulado y no había cómo rehacerlo.
      if(a.origenCobroRuta&&typeof cobrosRuta!=='undefined'){
        const _cr=cobrosRuta.find(x=>x.id===a.origenCobroRuta);
        if(_cr&&_cr.estado==='procesado'){
          _cr.estado='recibido';_cr.procesadoPor=null;_cr.procesadoFecha=null;
          if(typeof guardarCobroRuta==='function')guardarCobroRuta(_cr);
          logAudit('Cobro en ruta regresado a recibido','Recibo '+(_cr.noRecibo||'—')+' · '+(_cr.cliente||'')+' · '+money(_cr.monto)+' · por anulación de su abono');
        }
      }
      const nuevo=arInfo(f);f.estadoPago=nuevo.estado;
      openHistorialAbonos(facturaId);renderCobros();
      logAudit('Abono anulado','Factura '+f.serie+'-'+f.numeroDte+' · '+money(a.monto)+' · Motivo: '+motivo);
      toast('✓ Abono anulado','Saldo actualizado: '+money(nuevo.saldo));
      if(typeof anularAbonoDB==='function')anularAbonoDB(a);
      if(typeof guardarDocumento==='function')guardarDocumento(f);
    });
  $('#m-save').className='btn btn-primary';$('#m-save').textContent='Anular abono';
}
window.openAnularAbono=openAnularAbono;

// ---- COMPRAS ----
function apInfo(c){
  const abon=(c.abonos||[]).filter(a=>!a.anulado).reduce((s,a)=>s+Number(a.monto),0);
  const saldo=Math.round((c.total-abon)*100)/100;
  const estado=saldo<=0.001?'pagado':(abon>0?'parcial':'pendiente');
  const venc=c.vencimiento?new Date(c.vencimiento):null;
  const vencido=estado!=='pagado'&&venc&&new Date()>venc;
  return {abon,saldo,estado,vencido,venc};
}
function recRecibido(c){return c.items.reduce((s,it)=>s+(it.recibido||0),0);}

// ===== Costo promedio móvil basado en compras reales =====
// Promedio ponderado del costo de un producto según compras (no anuladas, con detalle) en [desde,hasta]
function costoPromedioRango(pid,desde,hasta){
  let sumaCosto=0,sumaCant=0;
  (typeof compras!=='undefined'?compras:[]).forEach(c=>{
    if(c.anulado||!Array.isArray(c.items)||!c.items.length)return;
    const f=new Date(c.fecha);
    if((desde&&f<desde)||(hasta&&f>hasta))return;
    c.items.forEach(it=>{
      if(it.id!==pid)return;
      const cant=Number(it.cantidad)||0,cost=Number(it.costo)||0;
      if(cant>0){sumaCosto+=cost*cant;sumaCant+=cant;}
    });
  });
  return sumaCant>0?sumaCosto/sumaCant:null;
}
// Costo "actual" del catálogo: promedio de los últimos 3 meses; si no hay compras, el costo manual (respaldo)
function costoActual(p){
  const hasta=new Date();
  const desde=new Date(hasta.getFullYear(),hasta.getMonth()-3,hasta.getDate());
  const prom=costoPromedioRango(p.id,desde,hasta);
  return prom!=null?prom:(Number(p.costo)||0);
}
// Costo del producto durante un mes concreto (para reportes por mes)
function costoProductoMes(pid,anio,mes){
  const desde=new Date(anio,mes,1);
  const hasta=new Date(anio,mes+1,0,23,59,59);
  let prom=costoPromedioRango(pid,desde,hasta);
  if(prom==null)prom=costoPromedioRango(pid,new Date(anio,mes-2,1),hasta); // sin compras ese mes: 3 meses previos
  if(prom==null){const p=productos.find(x=>x.id===pid);prom=p?(Number(p.costo)||0):0;} // respaldo: costo manual
  return prom;
}
// Costo por UNIDAD DE VENTA del mes: en caja_unidad vendido por unidad, divide el costo-caja entre las unidades por caja.
function costoUnitVentaMes(it,anio,mes){
  const costoCaja=costoProductoMes(it.id,anio,mes);
  const p=productos.find(x=>x.id===it.id);
  if(p&&p.tipoEmpaque==='caja_unidad'&&it.modoVenta!=='caja'){
    const upc=Number(p.unidadesPorCaja)||1;
    return upc>0?costoCaja/upc:costoCaja;
  }
  return costoCaja;
}
// Costo total de una línea de venta (cantidad en su unidad de venta), ya ajustado caja/unidad.
function costoLineaMes(it,anio,mes){ return costoUnitVentaMes(it,anio,mes)*(Number(it.cantidad)||0); }
// Costo total de un documento de venta.
//  · Con líneas → suma el costo por línea (costo promedio móvil del mes).
//  · Sin líneas (facturas históricas importadas sólo con el total, sin detalle
//    de productos) → usa el costo histórico guardado en la factura (repartido
//    desde el Excel de ventas-vs-costos por vendedor/mes).
function costoDoc(d){
  const items=d.items||[];
  if(items.length){
    const dt=new Date(d.creada);
    return items.reduce((a,it)=>a+costoLineaMes(it,dt.getFullYear(),dt.getMonth()),0);
  }
  return Number(d.costoHistorico)||0;
}

function recTotal(c){return c.items.reduce((s,it)=>s+it.cantidad,0);}
function limpiarFiltroCompras(){['cmp-prov','cmp-rec','cmp-desde','cmp-hasta'].forEach(id=>{const e=$('#'+id);if(e)e.value='';});renderCompras();}
window.limpiarFiltroCompras=limpiarFiltroCompras;
function renderCompras(){
  // poblar selector de proveedores
  const selProv=$('#cmp-prov');
  if(selProv&&selProv.dataset.built!=='1'){
    selProv.innerHTML='<option value="">Todos</option>'+deEmpresa(proveedores).map(p=>`<option value="${p.id}">${p.nombre}</option>`).join(''); // multiempresa
    selProv.dataset.built='1';
    selProv.onchange=renderCompras;$('#cmp-rec').onchange=renderCompras;$('#cmp-desde').onchange=renderCompras;$('#cmp-hasta').onchange=renderCompras;
  }
  const fProv=$('#cmp-prov')?.value,fRec=$('#cmp-rec')?.value,fDesde=$('#cmp-desde')?.value,fHasta=$('#cmp-hasta')?.value;
  const filtradas=deEmpresa(compras).filter(c=>{ // multiempresa: solo la empresa activa
    if(c.anulado)return false; // ocultar anuladas por defecto
    if(fProv&&String(c.proveedorId)!==fProv)return false;
    if(fRec&&c.estadoRecepcion!==fRec)return false;
    if(fDesde&&new Date(c.fecha)<new Date(fDesde+'T00:00:00'))return false;
    if(fHasta&&new Date(c.fecha)>new Date(fHasta+'T23:59:59'))return false;
    return true;
  });
  const totalComprado=filtradas.reduce((s,c)=>s+c.total,0);
  const porPagar=filtradas.filter(c=>c.facturada&&c.tipoPago==='credito').reduce((s,c)=>s+apInfo(c).saldo,0);
  const pendRec=filtradas.filter(c=>c.estadoRecepcion!=='recibida').length;
  const sinFact=filtradas.filter(c=>!c.facturada).length;
  const k=[
    {ic:'i-blue',svg:'<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>',lbl:'Total comprado',val:money(totalComprado),sub:filtradas.length+' órdenes'},
    {ic:'i-warn',svg:'<path d="M16 3h5v5M21 3l-7 7M10 14 3 21M3 16v5h5"/>',lbl:'Pendientes de recibir',val:pendRec,sub:'órdenes en camino'},
    {ic:'i-lime',svg:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',lbl:'Sin factura',val:sinFact,sub:'por registrar factura'},
    {ic:'i-green',svg:'<path d="M20 12V8H6a2 2 0 0 1 0-4h12v4"/><path d="M4 6v12a2 2 0 0 0 2 2h14v-4"/>',lbl:'Por pagar',val:money(porPagar),sub:'a proveedores'},
  ];
  $('#compras-kpis').innerHTML=k.map(x=>`<div class="kpi"><div class="ic ${x.ic}"><svg viewBox="0 0 24 24" stroke="currentColor">${x.svg}</svg></div><div class="k-lbl">${x.lbl}</div><div class="k-val num">${x.val}</div><div class="k-sub">${x.sub}</div></div>`).join('');
  $('#compras-empty').style.display=filtradas.length?'none':'block';
  const REC={pendiente:['Pendiente','b-warn'],parcial:['Parcial','b-info'],recibida:['Recibida','b-ok']};
  $('#t-compras').innerHTML=filtradas.slice().reverse().map(c=>{const ai=apInfo(c);
    const [rn,rc]=REC[c.estadoRecepcion];
    let fn,fc;
    if(!c.facturada){fn='Sin factura';fc='b-muted';}
    else if(c.tipoPago==='contado'){fn='Pagada (contado)';fc='b-ok';}
    else if(ai.vencido){fn='Vencido';fc='b-danger';}
    else if(ai.saldo<=0.001){fn='Pagada';fc='b-ok';}
    else if(ai.abon>0){fn='Abono parcial';fc='b-info';}
    else {fn='Por pagar';fc='b-warn';}
    let acts=`<button class="btn btn-ghost btn-sm" onclick="verCompra(${c.id})">Ver</button>`;
    if(c.especial&&!c.oficializada){
      const ahora=new Date();const mesActual=ahora.getFullYear()+'-'+(ahora.getMonth()+1);
      acts=`<button class="btn btn-primary btn-sm" onclick="editarCompraEspecial(${c.id})">Editar</button>`+acts;
      acts=`<button class="btn btn-ghost btn-sm" onclick="confirmar('Oficializar compra especial','CMP-${padn(c.id)} quedará como compra normal y no podrás editarla más.','Oficializar',()=>oficializarCompraEspecial(${c.id}))">Oficializar</button>`+acts;
    }
    if(!c.especial&&c.estadoRecepcion==='recibida'&&!c.facturada)acts=`<button class="btn btn-primary btn-sm" onclick="openFacturaProv(${c.id})">Registrar factura</button>`+acts;
    if(!c.especial&&c.estadoRecepcion!=='recibida')acts=`<button class="btn btn-primary btn-sm" onclick="openRecibir(${c.id})">Recibir</button>`+acts;
    // Parcial: el proveedor mandó menos y ya no llega el resto → cerrar con lo recibido
    if(!c.especial&&c.estadoRecepcion==='parcial'&&!c.anulado)acts+=`<button class="btn btn-ghost btn-sm" onclick="openCerrarCompra(${c.id})" title="Lo que falta ya no va a llegar">Cerrar con lo recibido</button>`;
    // Editar sólo mientras la orden esté PENDIENTE (sin recibir). Una vez recibida, inamovible.
    if(!c.especial&&c.estadoRecepcion==='pendiente'&&!c.anulado)acts=`<button class="btn btn-ghost btn-sm" onclick="editarCompraPendiente(${c.id})">Editar</button>`+acts;
    // Eliminar (sin inventario afectado) solo si no se ha recibido nada
    if(canAnular()&&c.estadoRecepcion==='pendiente'&&!c.especial)
      acts+=`<button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="confirmar('Eliminar compra','Se eliminará CMP-${padn(c.id)}. No hay inventario que revertir porque aún no se recibió mercadería.','Eliminar',()=>eliminarCompra(${c.id}))">Eliminar</button>`;
    // Anular (revierte inventario) si ya fue recibida
    if(canAnular()&&(c.estadoRecepcion==='recibida'||c.especial))
      acts+=`<button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="abrirAnularCompra(${c.id})">Anular</button>`;
    const espBadge=c.especial?`<span class="badge" style="background:var(--warn-bg);color:#7A4A07;font-size:10px">⚡ Especial</span>`:'';
    return `<tr><td style="font-weight:600">CMP-${padn(c.id)}${espBadge?'<br>'+espBadge:''}<div class="sub-origen">${recRecibido(c)}/${recTotal(c)} u.</div></td><td>${c.proveedorNombre}</td><td style="color:var(--muted)">${c.docProv||'—'}</td><td style="color:var(--muted)">${fdate(c.fecha)}</td><td class="num" style="font-weight:600">${money(c.total)}</td><td><span class="badge ${rc}">${rn}</span></td><td><span class="badge ${fc}">${fn}</span></td><td><div class="acts">${acts}</div></td></tr>`;
  }).join('');
  enhanceTable('t-compras');
}
