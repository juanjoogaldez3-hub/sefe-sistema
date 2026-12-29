// =====================================================================
//  FACTURAS SAT — CRUCE con compras y gastos
// =====================================================================
// satCruzar() es una función pura: compara las facturas leídas de la SAT con
// lo que ya hay en SEFE y dice en qué estado está cada una. No guarda nada.
// Lo único que se escribe desde aquí: el grupo de cada proveedor
// (sat_proveedores) y el grupo / la compra vinculada de una factura
// (sat_facturas). Las compras y los pagos se registran en sus pantallas.
// =====================================================================
// Los montos se comparan EXACTOS, al centavo (decisión de Juanjo, 29-12-2026):
// un centavo de diferencia ya es "Monto distinto". Sin margen de redondeo.
const _satCent=n=>Math.round((Number(n)||0)*100);
const SAT_GRUPOS={mercaderia:'Mercadería',gasto:'Gasto',ajena:'No es del negocio'};
// Qué clase de gasto es. Se guarda la clave (columna `categoria`); para agregar
// una, basta con sumarla aquí.
const SAT_CATEGORIAS={gasolina:'Gasolina',celulares:'Celulares e internet',oficina:'Insumos de oficina',servicios:'Luz, agua y servicios',vehiculos:'Renta de vehículos',alquiler:'Alquiler',seguros:'Seguros',profesionales:'Contabilidad y servicios profesionales',medicos:'Gastos médicos',mantenimiento:'Mantenimiento y herramientas',comida:'Comida y atenciones',parqueos:'Parqueos',fletes:'Fletes',publicidad:'Publicidad',otros:'Otros gastos'};
// Color e ícono (trazos de un SVG de 24×24) de cada categoría.
const SAT_CAT_ESTILO={
  gasolina:['#C2571A','<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M7 7h4v4H7zM14 12h2a2 2 0 0 1 2 2v3a1.5 1.5 0 0 0 3 0V9l-3-3"/>'],
  celulares:['#2F6FB3','<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>'],
  oficina:['#7A5AB5','<path d="M4 20l1-4L16 5l3 3L8 19zM14 7l3 3"/>'],
  servicios:['#A87900','<path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z"/>'],
  vehiculos:['#0F7C80','<path d="M3 16v-4l2.5-6h13L21 12v4zM3 12h18M5 16v2.5M19 16v2.5M7 14h.5M16.5 14h.5"/>'],
  alquiler:['#3E7A2E','<path d="M3 21V9l9-6 9 6v12M7 21v-8h10v8M7 17h10"/>'],
  seguros:['#24508F','<path d="M12 2.5l8 3v6c0 5-3.5 8.500-8 10-4.500-1.500-8-5-8-10v-6zM8.500 12l2.500 2.500 4.500-5"/>'],
  profesionales:['#5B6470','<rect x="5" y="2.500" width="14" height="19" rx="2"/><path d="M8.500 6.500h7v3h-7zM9 13.500h.01M12 13.500h.01M15 13.500h.01M9 17.500h.01M12 17.500h.01M15 17.500h.01"/>'],
  medicos:['#C0394B','<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>'],
  mantenimiento:['#8A5A33','<path d="M20 6.500a5 5 0 0 1-6.500 6L6.500 19.500a2.100 2.100 0 0 1-3-3L10.500 9.500a5 5 0 0 1 6-6.500l-3 3 .5 3 3 .5z"/>'],
  comida:['#B8437E','<path d="M6 3v5a2.500 2.500 0 0 0 5 0V3M8.500 3v18M17 14V3c-2 1-3.500 4-3.500 7.500V14zM17 14v7"/>'],
  parqueos:['#4454B0','<path d="M8 20V4h5.500a4.500 4.500 0 0 1 0 9H8"/>'],
  fletes:['#6B7A12','<path d="M2 17V6h12v11M14 10h4l4 4v3h-2M9 17h6M2 17h1"/><circle cx="6" cy="17.500" r="2.200"/><circle cx="17.500" cy="17.500" r="2.200"/>'],
  publicidad:['#A03FA8','<path d="M4 10v4h3l9 5V5l-9 5zM19 9.500a4 4 0 0 1 0 5M8 14l1.500 6"/>'],
  otros:['#77705F','<path d="M3 12V4h8l10 10-8 8zM7.500 8.500h.01"/>'],
  '-':['#8B8F84','<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.300-1 .8-1 1.700M12 17h.01"/>'],
};
const _satCatLbl=k=>k?(SAT_CATEGORIAS[k]||k):'Sin categoría';
const SAT_ESTADOS={
  anulada_viva:['Anulada en la SAT','var(--danger)','La SAT la tiene anulada, pero en SEFE la compra sigue vigente'],
  monto:['Monto distinto','var(--warn)',''],
  falta:['Falta registrar','var(--danger)',''],
  clasificar:['Sin clasificar','var(--warn)','Elegí si este proveedor es mercadería, gasto o no es del negocio'],
  cuadra:['Cuadra','var(--ok)',''],
  gasto:['Gasto','var(--muted)',''],
  nota:['Nota de crédito u otro','var(--muted)','No es una factura de compra'],
  ajena:['No es del negocio','var(--muted)',''],
  anulada:['Anulada','var(--muted)','No está registrada en SEFE: no hay nada que hacer'],
};
const SAT_REVISAR=['anulada_viva','monto','falta','clasificar'];
let _satTab='revisar', _satDesde='', _satHasta='', _satGrupos={}, _satCats={}, _satCat='';

// "4179e18c - 547636729" → "4179E18C-547636729"
function _satClave(d){
  const t=String(d||'').toUpperCase().replace(/\s+/g,'');
  const m=t.match(/^([0-9A-F]{8})-0*(\d+)$/);
  return m?m[1]+'-'+m[2]:t;
}
const _satNit=n=>String(n||'').toUpperCase().replace(/[^0-9A-Z]/g,'');
const _satProvKey=f=>_satNit(f.nit_emisor)||('NOMBRE:'+_satNombre(f.nombre_emisor));
function _satNombre(s){
  return String(s||'').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/SOCIEDAD ANONIMA/g,' ').replace(/[^A-Z0-9]+/g,' ').replace(/\bS A\b/g,' ').replace(/\s+/g,' ').trim();
}
const _satDia=f=>{ const t=Date.parse(String(f||'').slice(0,10)+'T12:00:00Z'); return isNaN(t)?null:Math.round(t/86400000); };

// Salidas de banco que pueden ser un gasto con factura. Sueldos, préstamos e
// impuestos quedan fuera: no llevan factura y no todos los que ven esto deben verlos.
const _SAT_SIN_GASTO=['planilla','transferencia','pago_prestamo','pago_intereses','impuestos','ajuste','cobro'];
const _satSalidas=movs=>(movs||[]).filter(m=>m.tipo==='salida'&&!m.anulado&&m.origen==='manual'&&!_SAT_SIN_GASTO.includes(m.categoria));

function satCruzar({facturas,compras,movs,grupos,cats,provs}){
  const vivas=(compras||[]).filter(c=>!c.anulado);
  const porDoc={};
  vivas.filter(c=>c.facturada).forEach(c=>{ const k=_satClave(c.docProv); if(k&&k!=='—')(porDoc[k]=porDoc[k]||[]).push(c); });
  const suma=cs=>Math.round(cs.reduce((s,c)=>s+(Number(c.total)||0),0)*100)/100;
  const igual=(a,b)=>_satCent(a)===_satCent(b);
  const dias=(a,b)=>{ const x=_satDia(a),y=_satDia(b); return x==null||y==null?9999:Math.abs(x-y); };

  // 1) Qué compras corresponden a cada factura. Una factura puede estar
  //    repartida en varias compras: por eso se suman.
  const usadas=new Set(), provDe={};
  const filas=(facturas||[]).map(f=>{
    const k=_satClave((f.serie||'')+'-'+(f.numero||''));
    let cs=f.compra_id!=null?vivas.filter(c=>c.id===f.compra_id):[], dudosa=false;
    if(!cs.length)cs=porDoc[k]||[];
    if(!cs.length&&f.total!=null){
      // Número mal escrito: solo la serie, o el mismo número con la serie equivocada, y el mismo monto.
      cs=Object.keys(porDoc).filter(d=>d===f.serie||(String(f.numero||'').length>=7&&d.endsWith('-'+f.numero))).flatMap(d=>porDoc[d]).filter(c=>igual(c.total,f.total));
      dudosa=cs.length>0;
    }
    cs.forEach(c=>{ usadas.add(c.id); if(c.proveedorId!=null)provDe[_satProvKey(f)]=c.proveedorId; });
    return {f,doc:k,compras:cs,dudosa};
  });
  (provs||[]).forEach(p=>{ const n=_satNit(p.nit); if(n&&provDe[n]==null)provDe[n]=p.id; });
  const provPorNombre=f=>{
    const n=_satNombre(f.nombre_emisor); if(n.length<5)return null;
    const p=(provs||[]).find(x=>[x.razonSocial,x.nombre].map(_satNombre).some(m=>m.length>=5&&(m===n||n.includes(m)||m.includes(n))));
    return p?p.id:null;
  };

  // 2) Estado de cada una.
  // Lo que ya se unió a mano manda; después se buscan los posibles pagos.
  const movVivo={}; (movs||[]).forEach(m=>{ if(m.tipo==='salida'&&!m.anulado)movVivo[m.id]=m; });
  const pagosUsados=new Set((facturas||[]).filter(f=>f.mov_id!=null&&movVivo[f.mov_id]).map(f=>f.mov_id));
  const salidas=_satSalidas(movs).filter(m=>!m.usd);
  filas.forEach(x=>{
    const f=x.f, key=_satProvKey(f), otraMoneda=!!(f.moneda&&f.moneda!=='GTQ');
    const elegido=f.grupo||(grupos||{})[key]||null;
    x.grupo=elegido||(provDe[key]!=null?'mercaderia':null);
    x.categoria=x.grupo==='gasto'?((f.grupo?f.categoria:(cats||{})[key])||null):null;
    x.proveedorId=provDe[key]!=null?provDe[key]:provPorNombre(f);
    x.totalSefe=x.compras.length?suma(x.compras):null;
    if(f.anulada){ x.estado=x.compras.length?'anulada_viva':'anulada'; return; }
    if(f.tipo_dte&&!/^F/i.test(f.tipo_dte)){ x.estado='nota'; return; }
    if(x.compras.length){
      x.diferencia=otraMoneda||f.total==null?null:Math.round((x.totalSefe-f.total)*100)/100;
      x.estado=x.diferencia!=null&&x.diferencia===0?'cuadra':'monto';
      return;
    }
    if(x.grupo==='mercaderia'){
      x.estado='falta';
      if(otraMoneda||f.total==null)return;
      // ¿Ya está la compra, pero sin su factura (o con otro número)?
      const cand=vivas.filter(c=>!usadas.has(c.id)).map(c=>({c,mismo:c.proveedorId===x.proveedorId&&x.proveedorId!=null,d:dias(c.fecha,f.fecha),dif:Math.abs((Number(c.total)||0)-f.total)}))
        .filter(y=>y.mismo?(y.dif<=f.total*0.01&&y.d<=45):(x.proveedorId==null&&igual(y.c.total,f.total)&&y.d<=10))
        .sort((a,b)=>(a.c.facturada?1:0)-(b.c.facturada?1:0)||a.d-b.d)[0];
      if(cand)x.sugerida=cand.c;
      return;
    }
    if(x.grupo==='gasto'){
      x.estado='gasto'; x.pagoEstado='sin';
      if(f.mov_id!=null&&movVivo[f.mov_id]){ x.pago=movVivo[f.mov_id]; x.pagoEstado='pagado'; return; }
      if(otraMoneda||f.total==null)return;
      const m=salidas.filter(s=>!pagosUsados.has(s.id)&&igual(s.monto,f.total)&&(d=>d>=-5&&d<=45)(_satDia(s.fecha)-_satDia(f.fecha))).sort((a,b)=>dias(a.fecha,f.fecha)-dias(b.fecha,f.fecha))[0];
      if(m){ x.pago=m; x.pagoEstado='posible'; pagosUsados.add(m.id); }
      return;
    }
    x.estado=x.grupo==='ajena'?'ajena':'clasificar';
  });

  // 3) Al revés: compras con factura que la SAT no tiene. Solo entre la primera
  //    y la última factura leída (con 3 días de margen); fuera de eso no se sabe.
  const ds=(facturas||[]).map(f=>_satDia(f.fecha)).filter(d=>d!=null);
  const ini=Math.min(...ds)+3, fin=Math.max(...ds)-3;
  const sinSat=ds.length?vivas.filter(c=>c.facturada&&!usadas.has(c.id)&&(d=>d!=null&&d>=ini&&d<=fin)(_satDia(c.fecha))):[];
  return {filas,sinSat};
}
window.satCruzar=satCruzar;

// Movimientos de la empresa, con los de cuentas en dólares marcados.
function _satMovs(emp){
  const usd=new Set((cuentasBanco||[]).filter(c=>c.moneda&&c.moneda!=='GTQ').map(c=>c.id));
  return (movimientosBanco||[]).filter(m=>(m.empresa||'SEFE')===emp).map(m=>usd.has(m.cuentaId)?{...m,usd:true}:m);
}
const SAT_PAGOS={pagado:['Pagado','var(--ok)'],posible:['Posible pago','var(--info,#2B5C8A)'],sin:['Sin pago identificado','var(--warn)']};
const _satEst=x=>x.estado==='gasto'?SAT_PAGOS[x.pagoEstado]:SAT_ESTADOS[x.estado];
let _satPago='', _satSel=new Set();
// Unir pagos es cosa de quien ve Bancos.
const _satPuedeUnir=()=>!soloLectura()&&tienePermiso('bancos');
function _satDatos(){
  const emp=_satEmp(), deEmp=a=>(a||[]).filter(x=>(x.empresa||'SEFE')===emp);
  return satCruzar({facturas:(_satFacturas&&_satFacturas.filas)||[],compras:deEmp(compras),movs:_satMovs(emp),grupos:_satGrupos,cats:_satCats,provs:deEmp(proveedores)});
}
function _satEnRango(fecha){ const d=String(fecha||'').slice(0,10); return (!_satDesde||d>=_satDesde)&&(!_satHasta||d<=_satHasta); }
function _satVista(){
  const {filas,sinSat}=_satDatos(), t=_satBusca.trim().toLowerCase();
  const esta=(...v)=>!t||v.join(' ').toLowerCase().includes(t);
  const fs=filas.filter(x=>_satEnRango(x.f.fecha)&&esta(x.f.nombre_emisor,x.f.nit_emisor,x.doc,x.f.total,x.f.fecha));
  const ss=sinSat.filter(c=>_satEnRango(c.fecha)&&esta(c.proveedorNombre,c.docProv,c.total,'CMP-'+padn(c.id)));
  return {todas:fs,revisar:fs.filter(x=>SAT_REVISAR.includes(x.estado)),cuadran:fs.filter(x=>x.estado==='cuadra'),gastos:fs.filter(x=>x.estado==='gasto'),otras:fs.filter(x=>['ajena','anulada','nota'].includes(x.estado)),sinsat:ss};
}
function _satMonto(f){ return f.total==null?'—':(f.moneda&&f.moneda!=='GTQ'?escHtml(f.moneda)+' '+Number(f.total).toFixed(2):money(Number(f.total))); }
const _satMovMonto=m=>m.usd?'USD '+Number(m.monto).toFixed(2):money(m.monto);
function _satCompraLink(c){ return `<a style="color:var(--info,#2B5C8A)" href="javascript:verCompra(${Number(c.id)})">CMP-${padn(c.id)}</a>`; }

function _satDetalle(x){
  const p=[];
  if(x.compras.length)p.push(x.compras.map(_satCompraLink).join(', ')+(x.dudosa?' · el número está mal escrito en SEFE ('+escHtml(x.compras[0].docProv)+')':''));
  if(x.estado==='monto')p.push(x.diferencia==null?'Está en otra moneda: revisala a mano':`En SEFE: ${money(x.totalSefe)} (${x.diferencia>0?'+':'−'}${money(Math.abs(x.diferencia))})`);
  if(x.sugerida)p.push(`Parece ser ${_satCompraLink(x.sugerida)} (${money(x.sugerida.total)})${x.sugerida.facturada?', que tiene otro número: '+escHtml(x.sugerida.docProv||'—'):x.sugerida.estadoRecepcion==='recibida'||x.sugerida.especial?'':', todavía sin recibir completa'}`);
  if(x.estado==='gasto')p.push(x.pago?`${fdate(x.pago.fecha)} · ${escHtml(x.pago.concepto||'')}${x.pagoEstado==='pagado'?(x.pago.beneficiario?' · '+escHtml(x.pago.beneficiario):'')+' · '+_satMovMonto(x.pago):''}`:'Puede que no se haya subido, o que esté pagado junto con otros');
  else if(SAT_ESTADOS[x.estado][2])p.push(SAT_ESTADOS[x.estado][2]);
  return p.join('<br>');
}
function _satAcciones(x){
  if(soloLectura())return '';
  const b=(t,fn,cls)=>`<button class="btn ${cls||'btn-ghost'} btn-sm" onclick="${fn}">${t}</button>`, id=Number(x.f.id), s=x.sugerida;
  if(x.estado==='falta')return (s&&!s.facturada&&!s.especial&&s.estadoRecepcion==='recibida'?b('Registrar en CMP-'+padn(s.id),`satRegistrar(${id},${Number(s.id)})`,'btn-primary'):s||!tienePermiso('nuevacompra')?'':b('Crear compra',`satCrearCompra(${id})`,'btn-primary'))+' '+b('Vincular',`satVincular(${id})`);
  if(x.estado==='gasto')return !_satPuedeUnir()?'':x.pagoEstado==='pagado'?b('Quitar del pago',`satUnirA([${id}],null)`):(x.pagoEstado==='posible'?b('Confirmar pago',`satUnirA([${id}],${Number(x.pago.id)})`,'btn-primary')+' ':'')+b('Unir a un pago',`satUnir(${id})`)+(x.pagoEstado==='sin'&&!_satUsd(x)?' '+b('Registrar pago',`satPagar(${id})`):'');
  if(x.f.compra_id!=null||x.estado==='monto')return b('Vincular',`satVincular(${id})`);
  return '';
}
// Opciones del selector: mercadería, cada clase de gasto, o ajena.
function _satOpciones(x){
  const v=x.grupo==='gasto'?'gasto:'+(x.categoria||''):x.grupo||'', o=(k,l)=>`<option value="${escHtml(k)}"${k===v?' selected':''}>${escHtml(l)}</option>`;
  const cats=Object.keys(SAT_CATEGORIAS); if(x.categoria&&!cats.includes(x.categoria))cats.push(x.categoria);
  return (v?'':'<option value="">Elegir…</option>')+o('mercaderia',SAT_GRUPOS.mercaderia)+`<optgroup label="Gastos">${v==='gasto:'?o('gasto:','Gasto sin categoría'):''}${cats.map(k=>o('gasto:'+k,_satCatLbl(k))).join('')}</optgroup>`+o('ajena',SAT_GRUPOS.ajena);
}
function _satElegido(v){
  const [grupo,cat]=String(v||'').split(':');
  return !SAT_GRUPOS[grupo]||(cat&&!SAT_CATEGORIAS[cat])?null:{grupo,categoria:grupo==='gasto'?cat||null:null,lbl:grupo==='gasto'?_satCatLbl(cat):SAT_GRUPOS[grupo]};
}
// Lo que se ve (y se exporta) en la pestaña: en Gastos aplica la categoría elegida.
function _satFilasTab(v){ return _satTab==='gastos'?_satDeCat(v).filter(x=>!_satPago||x.pagoEstado===_satPago):v[_satTab]; }
const _satDeCat=v=>_satCat?v.gastos.filter(x=>(x.categoria||'-')===_satCat):v.gastos;
function satPago(k){ _satPago=k; _satRefrescar(); }
window.satPago=satPago;
// Filtro por pago y, con facturas marcadas, cuánto suman.
function _satBarraPagos(v){
  const g=_satDeCat(v), n=k=>g.filter(x=>x.pagoEstado===k).length, sel=v.gastos.filter(x=>_satSel.has(x.f.id));
  const chip=(k,l,c)=>`<button onclick="satPago('${k}')" aria-pressed="${_satPago===k}" style="cursor:pointer;font:inherit;font-size:12.5px;border-radius:99px;padding:5px 13px;border:1px solid ${_satPago===k?'var(--green)':'var(--line-strong)'};background:${_satPago===k?'var(--green)':'transparent'};color:${_satPago===k?'#fff':'inherit'}">${l} (${c})</button>`;
  return `<div style="display:flex;gap:7px;flex-wrap:wrap;margin:0 0 12px">${chip('','Todos',g.length)}${Object.entries(SAT_PAGOS).map(([k,[l]])=>chip(k,l,n(k))).join('')}</div>`
    +(sel.length?`<div id="sat-barra" style="position:sticky;top:0;z-index:3;display:flex;gap:10px;align-items:center;flex-wrap:wrap;background:#EDF3DD;border:1px solid var(--line-strong);border-radius:10px;padding:9px 13px;margin:0 0 12px;font-size:13px"><span style="flex:1 1 150px">${sel.length} factura${sel.length===1?'':'s'} · <b>${money(_satSuma(sel))}</b></span><button class="btn btn-primary btn-sm" onclick="satUnir()">Unir a un pago</button><button class="btn btn-ghost btn-sm" onclick="satPagar()">Registrar pago</button><button class="btn btn-ghost btn-sm" onclick="satMarcar()">Quitar marcas</button></div>`:'');
}
const _satUsd=x=>!!(x.f.moneda&&x.f.moneda!=='GTQ');
const _satSuma=xs=>xs.reduce((s,x)=>s+_satCent(x.f.total),0)/100;
function satMarcar(id,si){ if(id==null)_satSel.clear(); else if(si)_satSel.add(id); else _satSel.delete(id); _satRefrescar(); }
window.satMarcar=satMarcar;
function satCat(k){ _satCat=_satCat===k?'':k; _satRefrescar(); }
window.satCat=satCat;
function _satResumenGastos(gastos){
  const g={}; gastos.forEach(x=>{ const o=g[x.categoria||'-']||(g[x.categoria||'-']={n:0,t:0}); o.n++; if(!x.f.moneda||x.f.moneda==='GTQ')o.t+=_satCent(x.f.total); });
  if(_satCat&&!g[_satCat])g[_satCat]={n:0,t:0};
  const total=Object.values(g).reduce((s,o)=>s+o.t,0);
  const lista=Object.entries(g).sort((a,b)=>b[1].t-a[1].t), est=k=>SAT_CAT_ESTILO[k]||SAT_CAT_ESTILO['-'], nom=k=>k==='-'?'Sin categoría':_satCatLbl(k);
  const pct=o=>{ const p=total>0?o.t/total*100:0; return p>0&&p<1?'<1%':Math.round(p)+'%'; };
  return `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap;margin:4px 0 8px"><span style="font-size:13px;color:var(--muted)">Total en gastos: <b style="font-size:20px;color:var(--ink);margin-left:4px">${money(total/100)}</b></span><span style="font-size:12px;color:var(--muted)">${_satCat?`Viendo solo ${escHtml(nom(_satCat))} · <a href="javascript:satCat('${escHtml(_satCat)}')" style="color:var(--info,#2B5C8A);font-weight:600">Ver todas</a>`:'Tocá una categoría para ver solo esas facturas'}</span></div>
    <div aria-hidden="true" style="display:flex;gap:2px;height:10px;border-radius:6px;overflow:hidden;margin:0 0 12px">${lista.filter(([,o])=>o.t>0).map(([k,o])=>`<span title="${escHtml(nom(k))} · ${pct(o)}" style="flex:${o.t} 0 0;min-width:3px;background:${est(k)[0]};opacity:${_satCat&&_satCat!==k?.25:1}"></span>`).join('')}</div>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(clamp(140px,36vw,205px),1fr));gap:10px;margin:0 0 16px">${lista.map(([k,o])=>{ const [c,ico]=est(k), on=_satCat===k;
      return `<button onclick="satCat('${escHtml(k)}')" aria-pressed="${on}" style="display:flex;flex-wrap:wrap;gap:8px 11px;align-items:center;text-align:left;cursor:pointer;font:inherit;color:inherit;border:1px solid ${on?c:c+'33'};box-shadow:${on?'0 0 0 1px '+c:'none'};background:${c+(on?'24':'0F')};border-radius:12px;padding:10px 12px;min-width:0"><span style="flex:0 0 38px;height:38px;border-radius:10px;background:${c};display:flex;align-items:center;justify-content:center"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ico}</svg></span><span style="min-width:0;flex:1 1 104px"><span style="display:block;font-size:12px;line-height:1.25">${escHtml(nom(k))}</span><b style="display:block;font-size:15.5px;margin:2px 0 1px;white-space:nowrap">${money(o.t/100)}</b><span style="display:block;font-size:11.5px;color:var(--muted)">${o.n} factura${o.n===1?'':'s'} · ${pct(o)}</span></span></button>`; }).join('')}</div>`;
}
function _satTablaHTML(){
  if(!_satFacturas)return '<div class="empty">Cargando…</div>';
  if(!_satFacturas.filas.length)return `<div class="empty">Todavía no hay facturas leídas de ${escHtml(_satEmp())}.</div>`;
  const v=_satVista(), tabs=[['revisar','Por revisar'],['cuadran','Cuadran'],['gastos','Gastos'],['otras','Otras'],['sinsat','No están en la SAT'],['todas','Todas']];
  const cab=`<div class="ct-tabs" style="padding:0 2px;margin-bottom:12px">${tabs.map(([k,l])=>`<button class="ct-tab${_satTab===k?' on':''}" onclick="satTab('${k}')">${l} (${v[k].length})</button>`).join('')}</div>`;
  const filas=_satFilasTab(v), ver=filas.slice(0,300);
  const pie=filas.length>ver.length?`<div style="padding:10px;color:var(--muted);font-size:12px">Se muestran 300 de ${filas.length}. Usá las fechas o el buscador; el Excel las trae todas.</div>`:'';
  if(!filas.length)return cab+(_satTab==='gastos'&&(_satCat||_satPago)?_satResumenGastos(v.gastos)+_satBarraPagos(v):'')+`<div class="empty">${_satBusca||_satDesde||_satHasta||_satTab==='gastos'&&(_satCat||_satPago)?'Ninguna coincide con los filtros.':_satTab==='revisar'?'✓ Nada por revisar.':'No hay ninguna aquí.'}</div>`;
  if(_satTab==='sinsat')return cab+`<p style="font-size:12.5px;color:var(--muted);margin:0 0 10px">Compras con factura en SEFE que no aparecen entre las leídas de la SAT. Puede ser un número mal escrito, una factura a nombre de otra empresa o días que todavía no se importaron.</p>
    <table class="cards"><thead><tr><th>Fecha</th><th>Compra</th><th>Proveedor</th><th>Factura anotada</th><th style="text-align:right">Total</th></tr></thead><tbody>
    ${ver.map(c=>`<tr><td data-label="Fecha">${fdate(c.fecha)}</td><td data-label="Compra">${_satCompraLink(c)}</td><td data-label="Proveedor" style="font-weight:600">${escHtml(c.proveedorNombre||'—')}</td><td data-label="Factura anotada">${escHtml(c.docProv||'—')}</td><td data-label="Total" class="num" style="text-align:right;font-weight:600">${money(c.total)}</td></tr>`).join('')}</tbody></table>`+pie;
  const bloqueo=soloLectura()?'disabled':'', unir=_satPuedeUnir();
  return cab+(_satTab==='gastos'?_satResumenGastos(v.gastos)+_satBarraPagos(v):'')+`<table class="cards cards-fijas"><thead><tr><th>Fecha</th><th>Proveedor y factura</th><th>Grupo</th><th style="text-align:right">Total</th><th>Estado</th></tr></thead><tbody>
    ${ver.map(x=>{const f=x.f,e=_satEst(x),acc=_satAcciones(x);return `<tr>
      <td data-label="Fecha" style="white-space:nowrap">${_satTab==='gastos'&&unir?`<label style="display:inline-flex;gap:9px;align-items:center;margin:0;cursor:pointer;font:inherit;color:inherit"><input type="checkbox" aria-label="Marcar la factura ${escHtml(x.doc)}" ${_satSel.has(f.id)?'checked':''} onchange="satMarcar(${Number(f.id)},this.checked)" style="width:16px;height:16px;margin:0">${fdate(f.fecha)}</label>`:fdate(f.fecha)}</td>
      <td data-label="Proveedor" style="white-space:normal"><div><a href="javascript:satVer(${Number(f.id)})" title="Ver la factura" style="color:inherit;font-weight:700">${escHtml(f.nombre_emisor||'—')}</a><div style="font-size:11px;color:var(--muted)">NIT ${escHtml(f.nit_emisor||'—')} · <span style="white-space:nowrap">${escHtml(x.doc)}</span> · <a href="javascript:satVer(${Number(f.id)})" style="color:var(--info,#2B5C8A)">Ver</a></div></div></td>
      <td data-label="Grupo"><select ${bloqueo} aria-label="Grupo del proveedor" onchange="satGrupo(${Number(f.id)},this.value)" style="font-size:12px;padding:5px 8px;width:auto;max-width:150px">${_satOpciones(x)}</select>${f.grupo?'<div style="font-size:11px;color:var(--muted);margin-top:3px">Solo esta factura</div>':''}</td>
      <td data-label="Total" class="num" style="text-align:right;font-weight:600;white-space:nowrap">${_satMonto(f)}</td>
      <td data-label="Estado" style="white-space:normal"><div><b style="color:${e[1]}">${e[0]}</b><div style="font-size:11.5px;color:var(--muted);line-height:1.45">${_satDetalle(x)}</div>${acc?`<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:7px">${acc}</div>`:''}</div></td></tr>`;}).join('')}
  </tbody></table>`+pie;
}
function _satRefrescar(){ const t=document.getElementById('sat-tabla'); if(t)t.innerHTML=_satTablaHTML(); }
function satTab(t){ _satTab=t; _satSel.clear(); _satRefrescar(); }
function satRango(k,v){ if(k==='desde')_satDesde=v; else _satHasta=v; _satRefrescar(); }
window.satTab=satTab; window.satRango=satRango;
function _satFila(id){ return _satDatos().filas.find(x=>x.f.id===id); }

// Detalle de una factura: todo lo que mandó la SAT (columna `crudo`) y, al lado,
// la compra de SEFE. La lista de la SAT no trae los productos: esos están en el
// documento, que se abre en el verificador público de la SAT.
const SAT_TIPOS={FACT:'Factura',FCAM:'Factura cambiaria',FPEQ:'Factura de pequeño contribuyente',FCAP:'Factura cambiaria de pequeño contribuyente',FESP:'Factura especial',NABN:'Nota de abono',NCRE:'Nota de crédito',NDEB:'Nota de débito',RECI:'Recibo',RDON:'Recibo por donación'};
const SAT_IMPUESTOS={impuestoPetroleo:'Impuesto al petróleo',impuestoTurismoHospedaje:'Turismo (hospedaje)',impuestoTurismoPasaje:'Turismo (pasajes)',impuestoTrimbrePrensa:'Timbre de prensa',impuestoBomberos:'Bomberos',impuestoTasaMunicipal:'Tasa municipal',impuestoBebidaAlcoholica:'Bebidas alcohólicas',impuestoTabaco:'Tabaco',impuestoCemento:'Cemento',impuestoBebidaNoAlcoholica:'Bebidas no alcohólicas',impuestoTarifaPortuaria:'Tarifa portuaria'};
function _satUrlOficial(f){
  if(!f.uuid||!f.nit_emisor||!f.nit_receptor||f.total==null)return '';
  return 'https://felpub.c.sat.gob.gt/verificador-web/publico/vistas/verificacionDte.jsf?'+new URLSearchParams({tipo:'autorizacion',numero:f.uuid,emisor:f.nit_emisor,receptor:f.nit_receptor,monto:Number(f.total).toFixed(2)});
}
// Lo que cobró el proveedor. Viene en el XML, que se pide a la SAT una sola vez
// por factura (cada pedido cuenta para el límite que activa el captcha).
let _satTrayendo=null, _satVista_id=null;
function _satProductosHTML(id,f){
  const its=f.detalle&&f.detalle.items, n=v=>v==null?'—':Number(v).toLocaleString('es-GT',{maximumFractionDigits:4}), m=v=>v==null?'—':_satMonto({total:v,moneda:f.moneda});
  if(its)return its.map(i=>`<div style="display:flex;gap:12px;justify-content:space-between;padding:8px 0;border-bottom:1px solid var(--line);font-size:13px"><div style="min-width:0;flex:1;overflow-wrap:anywhere">${escHtml(i.descripcion||'Sin descripción')}<div style="font-size:12px;color:var(--muted);margin-top:2px">${n(i.cantidad)}${i.unidad?' '+escHtml(i.unidad):''} × ${m(i.precio)}${i.descuento?' · descuento '+m(i.descuento):''}${i.servicio?' · servicio':''}</div></div><b style="white-space:nowrap">${m(i.total)}</b></div>`).join('')+'<p style="font-size:11.5px;color:var(--muted);margin:5px 0 0">Precios con IVA, como vienen en la factura.</p>';
  if(soloLectura())return '<p style="font-size:12.5px;color:var(--muted);margin:4px 0 0">Todavía no se ha traído el detalle.</p>';
  return `<button class="btn btn-ghost btn-sm" id="sat-traer" ${_satTrayendo?'disabled':''} onclick="satTraerDetalle(${Number(id)})">${_satTrayendo===id?'Consultando la SAT…':'Traer detalle'}</button><p id="sat-traer-msg" style="font-size:12px;color:var(--muted);line-height:1.5;margin:6px 0 0">${_satTrayendo===id?'Puede tardar un minuto.':'SEFE lo pide a la SAT y lo deja guardado.'}</p>`;
}
async function satTraerDetalle(id){
  if(_satTrayendo||soloLectura())return;
  const abierta=()=>_satVista_id===id&&document.getElementById('sat-productos')&&$('#ov').classList.contains('show');
  const f={moneda:(_satFila(id)||{f:{}}).f.moneda}, pinta=()=>{ if(abierta())document.getElementById('sat-productos').innerHTML=_satProductosHTML(id,f); };
  _satTrayendo=id; pinta();
  let fallo='';
  try{ const r=await _satPedir('detalle',{id}); if(r.ok&&r.detalle)f.detalle=r.detalle; else fallo=r.error||'La SAT no entregó el detalle.'; }
  catch(e){ fallo=e.message; }
  _satTrayendo=null; pinta();
  if(fallo){ const p=abierta()&&document.getElementById('sat-traer-msg'); if(p){ p.textContent=fallo; p.style.color='var(--danger)'; } else toast('No se pudo traer el detalle',escHtml(fallo),true); }
}
window.satTraerDetalle=satTraerDetalle;
async function satVer(id){
  const x=_satFila(id); if(!x)return;
  const {data,error}=await sb.from('sat_facturas').select('id,uuid,nit_receptor,leida,crudo,detalle').eq('id',id).limit(1);
  const d=(data||[]).find(z=>z.id===id);
  if(error||!d){ toast('No se pudo abrir la factura',escHtml(error?error.message:'No tenés permiso para verla'),true); return; }
  const f={...x.f,...d}, c=f.crudo||{}, e=_satEst(x), num=v=>parseFloat(String(v==null?'':v).replace(/,/g,''))||0;
  const m=v=>_satMonto({total:v,moneda:f.moneda}), hora=(String(c.fechaEmision||'').match(/T(\d{2}:\d{2})/)||[])[1];
  const fila=(l,v)=>v?`<div style="display:flex;gap:12px;padding:6px 0;border-bottom:1px solid var(--line);font-size:13px"><span style="flex:0 0 128px;color:var(--muted)">${l}</span><span style="flex:1;min-width:0;overflow-wrap:anywhere">${v}</span></div>`:'';
  const t=v=>escHtml(String(v==null?'':v).trim()), iva=num(c.totalIva);
  const imp=Object.entries(SAT_IMPUESTOS).filter(([k])=>num(c[k])>0).map(([k,l])=>fila(l,m(num(c[k])))).join('');
  const comp=x.compras.map(o=>`<div style="margin-top:8px;font-size:12.5px"><b>${_satCompraLink(o)}</b> · ${fdate(o.fecha)} · ${money(o.total)}
    ${(o.items||[]).length?`<ul style="margin:5px 0 0;padding-left:18px;color:var(--muted);line-height:1.5">${o.items.map(i=>`<li>${Number(i.cantidad)||0} × ${escHtml(i.nombre||i.nombreProveedor||'')}</li>`).join('')}</ul>`:''}</div>`).join('');
  const url=_satUrlOficial(f), sec=s=>`<h4 style="margin:16px 0 4px;font-size:13px">${s}</h4>`;
  _satVista_id=id;
  openMod('Factura '+x.doc,`
    <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start;flex-wrap:wrap">
      <div style="min-width:0;flex:1 1 200px"><b style="font-size:15px">${t(f.nombre_emisor)||'—'}</b><div style="font-size:12px;color:var(--muted)">NIT ${t(f.nit_emisor)||'—'}</div></div>
      <div style="text-align:right"><b style="font-size:19px;white-space:nowrap">${_satMonto(f)}</b><div style="font-size:12px;font-weight:600;color:${f.anulada?'var(--danger)':'var(--ok)'}">${f.anulada?'Anulada en la SAT':'Vigente en la SAT'}</div></div></div>
    ${sec('Datos de la factura')}
    ${fila('Tipo',t(SAT_TIPOS[f.tipo_dte]||f.tipo_dte))}${fila('Emisión',fdate(f.fecha)+(hora?' · '+hora:''))}${f.anulada&&c.fechaAnulacion?fila('Anulación',fdate(String(c.fechaAnulacion).slice(0,10))):''}
    ${fila('Serie y número',t(x.doc))}${fila('Autorización',t(f.uuid))}${fila('Establecimiento',t(c.nombreEstablecimiento))}
    ${fila('A nombre de',t([c.nombreReceptor,f.nit_receptor&&'NIT '+f.nit_receptor].filter(Boolean).join(' · ')))}${fila('Certificador',t(c.nombreCertificador))}
    ${sec('Productos que cobró el proveedor')}<div id="sat-productos">${_satProductosHTML(id,f)}</div>
    ${sec('Montos')}
    ${fila('IVA',iva?m(iva):'')}${imp}${fila('Total','<b>'+_satMonto(f)+'</b>')}
    ${sec('En SEFE')}
    <div style="font-size:12.5px;line-height:1.5"><b style="color:${e[1]}">${e[0]}</b><div style="color:var(--muted)">${_satDetalle(x)}</div></div>${comp}
    ${soloLectura()?'':`${sec('Clasificación de esta factura')}<select aria-label="Clasificación solo de esta factura" onchange="satSoloEsta(${Number(id)},this.value)" style="font-size:12.5px"><option value="">Igual que el proveedor</option>${x.f.grupo?_satOpciones(x):_satOpciones({grupo:null}).replace('<option value="">Elegir…</option>','')}</select><p style="font-size:11.5px;color:var(--muted);margin:4px 0 0">Cambia solo esta factura. Sirve para proveedores que venden de todo.</p>`}
    <p style="font-size:12px;color:var(--muted);line-height:1.5;margin:14px 0 0">${url?`<a href="${escHtml(url)}" target="_blank" rel="noopener noreferrer" style="color:var(--info,#2B5C8A);font-weight:600">Abrir en la página de la SAT</a>`:''}</p>`,null);
  $('#m-save').style.display='none';
}
window.satVer=satVer;

// El grupo se guarda por proveedor: vale para sus facturas de antes y de después.
async function satGrupo(id,valor){
  const x=_satFila(id), el=_satElegido(valor); if(!x||!el||soloLectura())return _satRefrescar();
  if(x.f.grupo)return satSoloEsta(id,valor);   // esta factura tiene grupo propio
  const {grupo,categoria}=el, f=x.f, emp=_satFacturas.emp, nit=_satProvKey(f);
  const {error}=await sb.from('sat_proveedores').upsert({empresa:emp,nit,nombre:f.nombre_emisor,grupo,categoria,actualizado:new Date().toISOString()},{onConflict:'empresa,nit'});
  if(error){ toast('No se pudo guardar el grupo',escHtml(error.message),true); return _satRefrescar(); }
  if(emp===_satEmp()){ _satGrupos[nit]=grupo; _satCats[nit]=categoria; }
  logAudit('Facturas SAT · grupo de proveedor',emp+' · '+(f.nombre_emisor||nit)+' · '+el.lbl);
  toast('✓ '+el.lbl,'Todas las facturas de '+escHtml(f.nombre_emisor||nit)+' quedan aquí');
  _satRefrescar();
}
window.satGrupo=satGrupo;

// Para proveedores que venden de todo: el grupo de UNA factura, sin tocar las
// demás. Vacío = vuelve a seguir al proveedor.
async function satSoloEsta(id,valor){
  const x=_satFila(id), el=valor?_satElegido(valor):{grupo:null,categoria:null,lbl:'igual que el proveedor'}; if(!x||!el||soloLectura())return _satRefrescar();
  const cambio={grupo:el.grupo,categoria:el.categoria};
  const {data,error}=await sb.from('sat_facturas').update(cambio).eq('id',id).select('id');
  if(error||!data||!data.length){ toast('No se pudo cambiar',escHtml(error?error.message:'No tenés permiso para cambiarla'),true); return _satRefrescar(); }
  Object.assign(x.f,cambio);
  logAudit('Facturas SAT · grupo de una factura',_satEmp()+' · '+x.doc+' · '+el.lbl);
  toast('✓ Solo esta factura',escHtml(x.doc)+' · '+el.lbl); _satRefrescar();
}
window.satSoloEsta=satSoloEsta;

// Abre "Registrar factura" de la compra, ya con el número y la fecha de la SAT.
function satRegistrar(id,compraId){
  const x=_satFila(id), c=compras.find(y=>y.id===compraId); if(!x||!c||soloLectura())return;
  openFacturaProv(compraId);
  const d=$('#fp-doc'), fe=$('#fp-fecha'); if(d)d.value=x.doc; if(fe&&x.f.fecha)fe.value=x.f.fecha;
}
window.satRegistrar=satRegistrar;

// La SAT no manda los productos en la lista: se llena proveedor y fecha, y los
// productos los pone la persona. No se guarda nada hasta que ella crea la compra.
function satCrearCompra(id){
  const x=_satFila(id); if(!x||soloLectura())return;
  if(compraCart.length){ toast('Hay una compra a medias','Terminala o vaciala en Nueva compra antes de empezar otra',true); return; }
  go('nuevacompra');
  const p=$('#co-prov'), hay=p&&x.proveedorId!=null&&[...p.options].some(o=>o.value===String(x.proveedorId));
  if(hay)p.value=String(x.proveedorId);
  if($('#co-fecha')&&x.f.fecha)$('#co-fecha').value=x.f.fecha;
  if($('#co-doc'))$('#co-doc').value=x.doc;
  toast(hay?'Agregá los productos':'Elegí el proveedor y agregá los productos',escHtml(x.f.nombre_emisor||'')+' · debe sumar '+_satMonto(x.f)+(hay?'':' · no lo encontré entre tus proveedores'),!hay);
}
window.satCrearCompra=satCrearCompra;

function satVincular(id){
  const x=_satFila(id); if(!x||soloLectura())return;
  const f=x.f, emp=_satFacturas.emp, dif=c=>Math.abs((Number(c.total)||0)-(Number(f.total)||0));
  const cs=compras.filter(c=>!c.anulado&&(c.empresa||'SEFE')===emp).sort((a,b)=>dif(a)-dif(b)).slice(0,60);
  openMod('Vincular factura '+x.doc,`
    <p style="font-size:12.5px;color:var(--muted);line-height:1.5;margin-bottom:12px">${escHtml(f.nombre_emisor||'')} · ${fdate(f.fecha)} · <b>${_satMonto(f)}</b><br>Elegí la compra que corresponde. Arriba salen las de monto más parecido. Solo se vinculan: la compra no cambia.</p>
    <label>Compra</label><select id="sat-compra"><option value="">Ninguna (buscar por número de factura)</option>${cs.map(c=>`<option value="${Number(c.id)}"${f.compra_id===c.id?' selected':''}>CMP-${padn(c.id)} · ${fdate(c.fecha)} · ${escHtml(c.proveedorNombre||'')} · ${money(c.total)}</option>`).join('')}</select>`,
    async()=>{
      const v=$('#sat-compra').value, compra_id=v?Number(v):null;
      const {data,error}=await sb.from('sat_facturas').update({compra_id}).eq('id',f.id).select('id');
      if(error||!data||!data.length){ toast('No se pudo vincular',escHtml(error?error.message:'No tenés permiso para cambiarla'),true); return; }
      f.compra_id=compra_id; closeMod();
      logAudit('Facturas SAT · vínculo',emp+' · '+x.doc+' · '+(compra_id?'CMP-'+padn(compra_id):'sin vincular'));
      toast(compra_id?'✓ Factura vinculada':'✓ Vínculo quitado',x.doc); _satRefrescar();
    });
}
window.satVincular=satVincular;

// Une una factura (o las marcadas) a una salida de banco que ya existe. Solo
// guarda el vínculo: el movimiento de banco no cambia.
function satUnir(id){
  if(!_satPuedeUnir())return;
  const emp=_satFacturas.emp, todas=_satDatos().filas.filter(x=>x.estado==='gasto');
  const xs=todas.filter(x=>id!=null?x.f.id===id:_satSel.has(x.f.id)); if(!xs.length)return;
  const ids=xs.map(x=>x.f.id), total=_satSuma(xs), usd=xs.some(x=>x.f.moneda&&x.f.moneda!=='GTQ');
  const fin=Math.max(...xs.map(x=>_satDia(x.f.fecha))), ini=Math.min(...xs.map(x=>_satDia(x.f.fecha)));
  const ya=m=>_satSuma(todas.filter(x=>x.pagoEstado==='pagado'&&x.pago.id===m.id&&!ids.includes(x.f.id)));
  const actual=xs[0].f.mov_id;
  // Primero los del monto justo (con lo ya unido), luego los de fecha más cercana.
  const ms=_satSalidas(_satMovs(emp)).filter(m=>m.id===actual||(d=>d>=ini-15&&d<=fin+75)(_satDia(m.fecha)))
    .map(m=>({m,ya:ya(m),d:Math.abs(_satDia(m.fecha)-fin)})).map(o=>({...o,justo:!o.m.usd&&!usd&&_satCent(o.m.monto)===_satCent(total+o.ya)}))
    .sort((a,b)=>(b.justo-a.justo)||a.d-b.d||b.m.id-a.m.id);
  if(!ms.length){ toast('No hay salidas de banco en esas fechas','Registrá primero el pago en Bancos y después volvé a unirlas',true); return; }
  openMod(ids.length===1?'Unir a un pago · '+xs[0].doc:'Unir '+ids.length+' facturas a un pago',`
    <p style="font-size:12.5px;color:var(--muted);line-height:1.5;margin-bottom:12px">${ids.length===1?escHtml(xs[0].f.nombre_emisor||''):ids.length+' facturas'} · <b>${ids.length===1?_satMonto(xs[0].f):money(total)}</b><br>Elegí el pago que ya está en Bancos. Varias facturas pueden ir al mismo pago. El movimiento de banco no cambia.</p>
    <label for="sat-mov">Pago</label><select id="sat-mov"><option value="">Elegir…</option>${ms.map(({m,ya,justo})=>`<option value="${Number(m.id)}"${m.id===actual?' selected':''}>${justo?'★ ':''}${fdate(m.fecha)} · ${_satMovMonto(m)} · ${escHtml(m.concepto||'')}${m.beneficiario?' · '+escHtml(m.beneficiario):''}${ya?' · ya tiene '+money(ya):''}</option>`).join('')}</select>
    <div id="sat-mov-info" style="font-size:12.5px;line-height:1.6;margin-top:12px"></div>
    <p style="font-size:11.5px;color:var(--muted);line-height:1.5;margin:12px 0 0">★ El monto es justo. No salen sueldos, préstamos ni impuestos.</p>`,
    async()=>{ const v=Number($('#sat-mov').value); if(!v){ toast('Elegí un pago',null,true); return; } if(await satUnirA(ids,v))closeMod(); });
  const info=()=>{
    const o=ms.find(z=>z.m.id===Number($('#sat-mov').value)), el=$('#sat-mov-info'); if(!o){ el.innerHTML=''; return; }
    if(usd||o.m.usd){ el.innerHTML='Está en otra moneda: SEFE no compara los montos.'; return; }
    const suma=(_satCent(total)+_satCent(o.ya))/100, dif=(_satCent(o.m.monto)-_satCent(suma))/100;
    el.innerHTML=`Pago: <b>${money(o.m.monto)}</b><br>Facturas unidas: <b>${money(suma)}</b>${o.ya?` (${money(o.ya)} ya estaban)`:''}<br>`+(dif===0?'<b style="color:var(--ok)">✓ Cuadra exacto</b>':dif>0?`<b>Faltan ${money(dif)} por justificar</b>`:`<b style="color:var(--danger)">Las facturas se pasan por ${money(-dif)}</b>`);
  };
  $('#sat-mov').onchange=info; info();
}
window.satUnir=satUnir;
async function satUnirA(ids,mov_id){
  if(!_satPuedeUnir()||!_satFacturas)return false;
  const emp=_satFacturas.emp, fs=_satFacturas.filas.filter(f=>ids.includes(f.id)), m=mov_id==null?null:_satMovs(emp).find(z=>z.id===mov_id);
  if(!fs.length||(mov_id!=null&&!m))return false;
  const {data,error}=await sb.from('sat_facturas').update({mov_id}).in('id',ids).select('id');
  if(error||!data||!data.length){ toast('No se pudo guardar',escHtml(error?error.message:'No tenés permiso para cambiarlas'),true); return false; }
  const ok=new Set(data.map(d=>d.id)); fs.forEach(f=>{ if(ok.has(f.id)){ f.mov_id=mov_id; _satSel.delete(f.id); } });
  logAudit('Facturas SAT · pago de gasto',emp+' · '+fs.map(f=>f.serie+'-'+f.numero).join(', ')+' · '+(m?'movimiento '+m.id+(m.poliza?' (póliza '+m.poliza+')':''):'sin pago'));
  if(ok.size<ids.length)toast('Solo se guardaron '+ok.size+' de '+ids.length,'Probá de nuevo con las que faltan',true);
  else toast(m?'✓ '+(ids.length===1?'Factura unida':ids.length+' facturas unidas')+' al pago':'✓ Se quitó del pago',m?fdate(m.fecha)+' · '+escHtml(m.concepto||''):null);
  _satRefrescar(); return true;
}
window.satUnirA=satUnirA;

// Registra en Bancos la salida que paga una o varias facturas de gasto, con su
// póliza, y las deja unidas. Es el mismo movimiento manual de Bancos.
const SAT_CAT_BANCO={gasolina:'combustible',celulares:'servicios',oficina:'papeleria',servicios:'servicios',vehiculos:'alquiler',alquiler:'alquiler',seguros:'seguros',profesionales:'honorarios',mantenimiento:'mantenimiento',comida:'viaticos',parqueos:'viaticos',fletes:'transporte',publicidad:'publicidad'};
function satPagar(id){
  if(!_satPuedeUnir())return;
  const emp=_satFacturas.emp, todas=_satDatos().filas.filter(x=>x.estado==='gasto');
  const xs=todas.filter(x=>id!=null?x.f.id===id:_satSel.has(x.f.id)); if(!xs.length)return;
  if(xs.some(x=>x.pagoEstado==='pagado')){ toast('Hay facturas que ya tienen pago','Quitá la marca a las que dicen Pagado',true); return; }
  if(xs.some(x=>_satUsd(x)||x.f.total==null)){ toast('Hay facturas en otra moneda o sin monto','Registrá ese pago desde Bancos y después unilo',true); return; }
  const cuentas=cuentasActivasBanco(emp).filter(c=>!c.moneda||c.moneda==='GTQ');
  if(!cuentas.length){ toast('Sin cuentas en quetzales','Creá primero la cuenta en Bancos',true); return; }
  const ids=xs.map(x=>x.f.id), total=_satSuma(xs), uno=xs.length===1, igual=k=>new Set(xs.map(k)).size===1;
  const cat=igual(x=>x.categoria)?xs[0].categoria:null, benef=igual(x=>_satProvKey(x.f))?xs[0].f.nombre_emisor||'':'';
  const concepto=(cat?_satCatLbl(cat):'Gastos')+' · '+(uno?'factura '+xs[0].doc:xs.length+' facturas'), catB=SAT_CAT_BANCO[cat]||'otro';
  const ds=xs.map(x=>_satDia(x.f.fecha)), ini=Math.min(...ds)-15, fin=Math.max(...ds)+75;
  const ya=m=>_satSuma(todas.filter(x=>x.pagoEstado==='pagado'&&x.pago.id===m.id));
  // Salidas por el mismo monto que todavía no están justificadas con facturas.
  const parecidas=()=>{ const v=_satCent($('#sp-monto').value); return _satSalidas(_satMovs(emp)).filter(m=>!m.usd&&m.id!=null&&_satCent(m.monto)===v&&(d=>d>=ini&&d<=fin)(_satDia(m.fecha))&&_satCent(ya(m))<v); };
  openMod('Registrar pago · '+(uno?xs[0].doc:xs.length+' facturas'),`
    <p style="font-size:12.5px;color:var(--muted);line-height:1.5;margin-bottom:12px">Se registra la salida en Bancos con su póliza y ${uno?'la factura queda pagada':'las facturas quedan pagadas'}. No mueve dinero del banco: la transferencia o el cheque se hacen aparte.</p>
    <div class="row"><div><label for="sp-cuenta">Cuenta</label><select id="sp-cuenta"><option value="">Elegir…</option>${cuentas.map(c=>`<option value="${Number(c.id)}">${escHtml(cuentaLabel(c))}</option>`).join('')}</select></div><div><label for="sp-fecha">Fecha</label><input id="sp-fecha" type="date" value="${fechaHoyGT()}"></div></div>
    <div class="row"><div><label for="sp-monto">Monto</label><input id="sp-monto" type="number" step="0.01" min="0" value="${total.toFixed(2)}"></div><div><label for="sp-cat">Categoría</label><select id="sp-cat">${CAT_MOV_OPCIONES.filter(k=>!_SAT_SIN_GASTO.includes(k)).map(k=>`<option value="${k}"${k===catB?' selected':''}>${CAT_MOV_LBL[k]}</option>`).join('')}</select></div></div>
    <div class="row"><div><label for="sp-benef">Beneficiario / a favor de</label><input id="sp-benef" maxlength="150" value="${escHtml(benef)}" placeholder="A quién se le paga"></div><div><label for="sp-ref">No. cheque / transferencia</label><input id="sp-ref" maxlength="60" placeholder="Opcional"></div></div>
    <div class="row"><div><label for="sp-concepto">Concepto</label><input id="sp-concepto" maxlength="200" value="${escHtml(concepto)}"></div></div>
    <div id="sp-info" style="font-size:12.5px;line-height:1.6"></div>`,
    async()=>{
      const monto=_satCent($('#sp-monto').value)/100, cuentaId=Number($('#sp-cuenta').value), con=$('#sp-concepto').value.trim(), ben=$('#sp-benef').value.trim(), fecha=$('#sp-fecha').value;
      const falta=!cuentaId?'Elegí la cuenta':!fecha?'Poné la fecha':!(monto>0)?'El monto debe ser mayor a cero':!ben?'Escribí a quién se le paga':!con?'Escribí un concepto':'';
      if(falta){ toast(falta,null,true); return; }
      if(parecidas().length&&!($('#sp-otro')||{}).checked){ toast('Ya hay una salida por ese monto','Unila, o marcá que es otro pago',true); return; }
      const mov=registrarMovimientoBanco({cuentaId,tipo:'salida',monto,concepto:con,categoria:$('#sp-cat').value,origen:'manual',referencia:$('#sp-ref').value.trim(),fecha,beneficiario:ben});
      if(!mov)return;
      try{ await mov._guardado; }catch(e){ console.error('pago SAT',e); }
      if(mov.id==null){
        const i=movimientosBanco.indexOf(mov); if(i>=0)movimientosBanco.splice(i,1);
        toast('No se pudo confirmar el pago','Revisá en Bancos si quedó antes de repetirlo. Si no está, la póliza que se abrió no vale.',true); return;
      }
      logAudit('Movimiento de banco','salida · '+money(monto)+' · '+con);
      closeMod();
      if(!await satUnirA(ids,mov.id))toast('El pago sí se registró, pero no quedó unido','No lo registrés otra vez: usá "Unir a un pago"',true);
    });
  const info=()=>{
    const dif=(_satCent($('#sp-monto').value)-_satCent(total))/100, ps=parecidas();
    $('#sp-info').innerHTML=(dif>0?`El pago es <b>${money(dif)}</b> más que ${uno?'la factura':'las facturas'} (${money(total)}).`:dif<0?`<b style="color:var(--danger)">El pago es ${money(-dif)} menos que ${uno?'la factura':'las facturas'}</b> (${money(total)}).`:'')
      +(ps.length?`<div style="border:1px solid var(--warn);border-radius:10px;padding:10px 12px;margin-top:8px"><b>Ya hay ${ps.length===1?'una salida':ps.length+' salidas'} por ese monto:</b>${ps.slice(0,3).map(m=>`<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px"><span style="flex:1 1 180px">${fdate(m.fecha)} · ${escHtml(m.concepto||'')}${m.beneficiario?' · '+escHtml(m.beneficiario):''}</span><button type="button" class="btn btn-ghost btn-sm" onclick="satUnirA([${ids.map(Number).join(',')}],${Number(m.id)}).then(ok=>ok&&closeMod())">Unir a esta</button></div>`).join('')}<label style="display:flex;gap:8px;align-items:center;margin:10px 0 0;cursor:pointer;font-weight:400"><input type="checkbox" id="sp-otro" style="width:16px;height:16px;margin:0">Es otro pago, registrarlo igual</label></div>`:'');
  };
  $('#sp-monto').oninput=info; info();
}
window.satPagar=satPagar;

function _satFilasExcel(){
  const quitar=h=>_desHtml(h);
  const v=_satFilasTab(_satVista());
  if(_satTab==='sinsat')return v.map(c=>({Fecha:fdate(c.fecha),Compra:'CMP-'+padn(c.id),Proveedor:c.proveedorNombre||'','Factura anotada':c.docProv||'',Total:Number(c.total)||0}));
  return v.map(x=>({Fecha:fdate(x.f.fecha),Proveedor:x.f.nombre_emisor||'',NIT:x.f.nit_emisor||'',Factura:x.doc,Tipo:x.f.tipo_dte||'',Grupo:SAT_GRUPOS[x.grupo]||'','Categoría':x.grupo==='gasto'?_satCatLbl(x.categoria):'',Moneda:x.f.moneda||'GTQ',Total:x.f.total==null?null:Number(x.f.total),IVA:x.f.iva==null||x.f.iva===''?null:Number(x.f.iva),'Total en SEFE':x.totalSefe,Estado:_satEst(x)[0],Detalle:quitar(_satDetalle(x))}));
}
function _desHtml(h){ return String(h||'').replace(/<br>/g,' · ').replace(/<[^>]+>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&amp;/g,'&'); }
async function satExcel(){
  const filas=_satFacturas?_satFilasExcel():[];
  if(!filas.length){ toast('Sin datos para exportar',null,true); return; }
  try{
    const {XLSX,styled}=await _cargarXLSX(), keys=Object.keys(filas[0]), HR=6;
    const ws=XLSX.utils.aoa_to_sheet([[marcaActiva().membrete],['FACTURAS SAT · '+_satEmp()],['Período:',(_satDesde?fdate(_satDesde):'inicio')+' a '+(_satHasta?fdate(_satHasta):'hoy')],['Generado el:',fdatehora(new Date())],['Generado por:',currentUser],[]]);
    XLSX.utils.sheet_add_json(ws,filas,{origin:'A'+(HR+1)});
    _estiloExcelHoja(XLSX,ws,{styled,headerRow:HR,nCols:keys.length,dataRows:filas.length,moneyCols:keys.map((k,i)=>/^(Total|IVA)/.test(k)?i:-1).filter(i=>i>=0),brandRow:0,titleRow:1,metaRows:[2,3,4]});
    const wb=XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb,ws,'Facturas SAT');
    const n=_satEmp()+'_facturas_sat_'+fechaHoyGT()+'.xlsx'; descargarXlsx(XLSX,wb,n); toast('✓ Excel descargado',n);
  }catch(e){ console.error(e); toast('No se pudo generar el Excel',escHtml(e.message||String(e)),true); }
}
window.satExcel=satExcel;
