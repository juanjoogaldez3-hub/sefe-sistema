// ============================================================
//  MÓDULO CONTROLES  (sección "Controles")
// ============================================================
//  Tres pestañas: Ambientales, Baterías y Gasolina.
//   · Parte 1 (esta): Ambientales — servicios de recarga por cliente.
//   · Parte 2 (luego): Baterías — cambios por cliente + stock.
//   · Parte 3 (luego): Gasolina — consumo por vehículo + carga a Bancos.
//
//  Acceso: es un permiso otorgable (MODULOS_PERMISOS 'controles'), así el
//  admin lo ve siempre y a los demás roles se les puede dar desde Usuarios.
// ============================================================

let _ctrlTab='amb';       // pestaña activa
let _ambVista='lista';    // 'lista' | 'cal'
let _ambCalRef=null;      // {anio,mes} del mes que se está viendo en el calendario

function renderControles(){ ctrlTab(_ctrlTab||'amb'); }
window.renderControles=renderControles;

function ctrlTab(t){
  _ctrlTab=t;
  ['amb','bat','gas'].forEach(x=>{
    const pane=document.getElementById('ctrl-'+x); if(pane)pane.hidden=(x!==t);
    const btn=document.querySelector('.ctrl-tab[data-tab="'+x+'"]');
    if(btn)btn.className='btn btn-sm ctrl-tab '+(x===t?'btn-primary':'btn-ghost');
  });
  if(t==='amb')_ambRender();
  else if(t==='bat')renderBaterias();
  else if(t==='gas')renderGasolina();
}
window.ctrlTab=ctrlTab;

// Fecha (YYYY-MM-DD) → siguiente día hábil si cae sábado o domingo (→ lunes).
function _siguienteHabil(fecha){
  if(!fecha)return fecha;
  const f=String(fecha).slice(0,10);
  const d=new Date(f+'T00:00:00Z'); if(isNaN(d))return fecha;
  const dow=d.getUTCDay();            // 0 dom … 6 sáb
  if(dow===6)d.setUTCDate(d.getUTCDate()+2);   // sábado → lunes
  else if(dow===0)d.setUTCDate(d.getUTCDate()+1); // domingo → lunes
  return d.toISOString().slice(0,10);
}
window._siguienteHabil=_siguienteHabil;

// Suma una frecuencia a una fecha (YYYY-MM-DD). unidad: 'mes' | 'semana' | 'dia'.
// Los meses se suman como calendario (si el día no existe, cae al último del mes).
function _ambSumar(fecha,val,uni){
  const f=String(fecha||'').slice(0,10); if(!/^\d{4}-\d{2}-\d{2}$/.test(f))return '';
  val=Number(val); if(!(val>0))return '';
  const [Y,M,D]=f.split('-').map(Number);
  let d;
  if(uni==='dia')d=new Date(Date.UTC(Y,M-1,D+val));
  else if(uni==='semana')d=new Date(Date.UTC(Y,M-1,D+val*7));
  else { // mes
    const total=(M-1)+val, ny=Y+Math.floor(total/12), nm=((total%12)+12)%12;
    d=new Date(Date.UTC(ny,nm,D));
    if(d.getUTCMonth()!==nm)d=new Date(Date.UTC(ny,nm+1,0)); // el día no existe → último del mes
  }
  return isNaN(d)?'':d.toISOString().slice(0,10);
}
window._ambSumar=_ambSumar;
// Etiqueta de unidad de frecuencia (singular/plural).
function _ambUniLbl(uni,n){
  const u={mes:['mes','meses'],semana:['semana','semanas'],dia:['día','días']}[uni||'mes']||['mes','meses'];
  return Number(n)===1?u[0]:u[1];
}
// Recalcula el "próximo servicio" del formulario = fecha + frecuencia (y lo corre
// al lunes si cae fin de semana). Se llama al cambiar fecha o frecuencia.
function _ambCalcProx(){
  const f=($('#amb-fecha')||{}).value, val=($('#amb-frec-val')||{}).value, uni=($('#amb-frec-uni')||{}).value||'mes';
  if(!f||!(Number(val)>0))return;
  let p=_ambSumar(f,val,uni); if(p)p=_siguienteHabil(p);
  const el=$('#amb-prox'); if(el&&p)el.value=p;
}
window._ambCalcProx=_ambCalcProx;

// Cambiar entre Lista y Calendario.
function ambVista(v){
  _ambVista=v;
  ['lista','cal'].forEach(x=>{
    const el=document.getElementById('amb-'+x); if(el)el.hidden=(x!==v);
    const btn=document.querySelector('.amb-vista[data-vista="'+x+'"]');
    if(btn)btn.className='btn btn-sm amb-vista '+(x===v?'btn-primary':'btn-ghost');
  });
  _ambRender();
}
window.ambVista=ambVista;
function _ambRender(){ if(_ambVista==='cal')renderAmbCalendario(); else renderAmbServicios(); }

// Badge según el próximo servicio (vencido / pronto / al día).
function _ctrlVenceBadge(fecha){
  if(!fecha)return '';
  const hoy=(typeof fechaHoyGT==='function')?fechaHoyGT():new Date().toISOString().slice(0,10);
  const f=String(fecha).slice(0,10);
  if(f<hoy)return ' <span class="badge b-danger" style="font-size:10px">Vencido</span>';
  const dias=(new Date(f)-new Date(hoy))/86400000;
  if(dias<=7)return ' <span class="badge b-warn" style="font-size:10px">Pronto</span>';
  return ' <span class="badge b-ok" style="font-size:10px">Al día</span>';
}

// ── Ambientales (servicios de recarga) ─────────────────────
function _ctrlNombreCliente(id){
  const c=(typeof clientes!=='undefined'?clientes:[]).find(x=>String(x.id)===String(id));
  return c?c.nombre:('Cliente '+id);
}
// Campo de cliente con BUSCADOR (igual al de crear pedido), para los modales de
// Controles: un input de texto + un input oculto con el id elegido. Reemplaza
// al <select>, que con muchos clientes era imposible de usar.
function _ctrlCampoCliente(searchId,hiddenId,cliId){
  const nom=cliId!=null?_ctrlNombreCliente(cliId):'';
  return `<input id="${searchId}" autocomplete="off" placeholder="Buscar cliente por nombre o NIT…" value="${escHtml(nom)}"><input type="hidden" id="${hiddenId}" value="${cliId!=null?cliId:''}">`;
}
// Enganchar el autocompletado (se llama justo después de abrir el modal).
function _ctrlWireCliAC(searchId,hiddenId){
  if(typeof crearAutocomplete!=='function')return;
  crearAutocomplete(searchId,
    (q)=>{const ql=q.toLowerCase();
      return deEmpresa(typeof clientes!=='undefined'?clientes:[]) // multiempresa
        .filter(c=>(c.nombre||'').toLowerCase().includes(ql)||(c.razonSocial||'').toLowerCase().includes(ql)||(c.nit||'').toLowerCase().includes(ql))
        .slice(0,8)
        .map(c=>({texto:c.nombre,sub:[(c.razonSocial&&c.razonSocial!==c.nombre?c.razonSocial:''),(c.nit?'NIT '+c.nit:'')].filter(Boolean).join(' · '),valor:c.id}));},
    (item)=>{const h=document.getElementById(hiddenId);if(h)h.value=item?item.valor:'';});
  // Si el usuario edita el texto a mano, invalidar la selección previa.
  const inp=document.getElementById(searchId);
  if(inp&&!inp._ctrlClear){inp._ctrlClear=true;inp.addEventListener('input',()=>{const h=document.getElementById(hiddenId);if(h)h.value='';});}
}
// Resolver el id del cliente al guardar: el oculto si eligió del buscador; si
// no, intenta calzar el texto escrito con un cliente (exacto o único parcial).
function _ctrlCliId(searchId,hiddenId){
  const h=document.getElementById(hiddenId);
  if(h&&h.value)return Number(h.value);
  const inp=document.getElementById(searchId);
  const txt=((inp&&inp.value)||'').trim().toLowerCase();
  if(!txt)return null;
  const cs=(typeof clientes!=='undefined'?deEmpresa(clientes):[]); // multiempresa: hay nombres repetidos
  let hit=cs.find(c=>(c.nombre||'').toLowerCase()===txt);
  if(!hit){const part=cs.filter(c=>(c.nombre||'').toLowerCase().includes(txt));if(part.length===1)hit=part[0];}
  return hit?hit.id:null;
}
function renderAmbServicios(){
  const tb=$('#t-amb'); if(!tb)return;
  const lista=deEmpresa(typeof ambServicios!=='undefined'?ambServicios:[]).slice() // multiempresa
    .sort((a,b)=>String(b.proximo||b.fecha||'').localeCompare(String(a.proximo||a.fecha||'')));
  const empty=$('#amb-empty'); if(empty)empty.style.display=lista.length?'none':'block';
  tb.innerHTML=lista.map(s=>`<tr>
      <td style="font-weight:600">${escHtml(_ctrlNombreCliente(s.clienteId))}${s.nota?`<div style="font-size:11px;color:var(--muted-2)">${escHtml(s.nota)}</div>`:''}</td>
      <td>${escHtml(s.aroma||'—')}</td>
      <td>${s.fecha?fdate(s.fecha):'—'}</td>
      <td>${s.proximo?fdate(s.proximo)+_ctrlVenceBadge(s.proximo):'<span style="color:var(--muted-2)">—</span>'}${s.frecuenciaValor?`<div style="font-size:10.5px;color:var(--muted-2)">cada ${s.frecuenciaValor} ${_ambUniLbl(s.frecuenciaUnidad,s.frecuenciaValor)}${s.historial&&s.historial.length?` · ${s.historial.length} recarga${s.historial.length!==1?'s':''}`:''}</div>`:''}</td>
      <td><div class="acts"><button class="btn btn-primary btn-sm" onclick="ambRegistrarRecarga(${s.id})" title="Registrar que se hizo la recarga y reprogramar la próxima">✓ Recarga</button><button class="btn btn-ghost btn-sm" onclick="openAmbServicio(${s.id})">Editar</button></div></td>
    </tr>`).join('');
  if(typeof enhanceTable==='function')enhanceTable('t-amb');
}
window.renderAmbServicios=renderAmbServicios;

function openAmbServicio(id){
  const s=id?ambServicios.find(x=>String(x.id)===String(id)):null;
  const hoy=(typeof fechaHoyGT==='function')?fechaHoyGT():'';
  openMod(s?'Editar servicio de ambiental':'Nuevo servicio de ambiental',
    `<div class="row"><div><label>Cliente</label>${_ctrlCampoCliente('amb-cli-search','amb-cli',s?s.clienteId:null)}</div><div><label>Nota <span style="font-weight:400;color:var(--muted-2)">(detalle)</span></label><input id="amb-nota" value="${s?escHtml(s.nota||''):''}" placeholder="Ej. Baño hombres, Recepción"></div></div>
     <div class="row"><div><label>Aroma / fragancia</label><input id="amb-aroma" value="${s?escHtml(s.aroma||''):''}" placeholder="Ej. Lavanda"></div><div><label>Recarga cada <span style="font-weight:400;color:var(--muted-2)">(reprograma sola)</span></label><div style="display:flex;gap:6px"><input id="amb-frec-val" type="number" min="1" style="max-width:72px" value="${s&&s.frecuenciaValor?s.frecuenciaValor:1}" onchange="_ambCalcProx()"><select id="amb-frec-uni" onchange="_ambCalcProx()"><option value="mes" ${!s||!s.frecuenciaUnidad||s.frecuenciaUnidad==='mes'?'selected':''}>meses</option><option value="semana" ${s&&s.frecuenciaUnidad==='semana'?'selected':''}>semanas</option><option value="dia" ${s&&s.frecuenciaUnidad==='dia'?'selected':''}>días</option></select></div></div></div>
     <div class="row"><div><label>Fecha del servicio</label><input id="amb-fecha" type="date" value="${s&&s.fecha?String(s.fecha).slice(0,10):hoy}" onchange="_ambCalcProx()"></div><div><label>Próximo servicio <span style="font-weight:400;color:var(--muted-2)">(se calcula solo; podés cambiarlo)</span></label><input id="amb-prox" type="date" onchange="this.value=_siguienteHabil(this.value)" value="${s&&s.proximo?String(s.proximo).slice(0,10):''}"></div></div>
     ${s&&s.historial&&s.historial.length?`<div style="margin-top:6px"><label>Historial de recargas (${s.historial.length})</label><div style="max-height:120px;overflow:auto;border:1px solid var(--line);border-radius:8px;padding:4px 10px;font-size:12px">${s.historial.slice().reverse().map(h=>`<div style="padding:3px 0;border-bottom:1px solid var(--line);display:flex;justify-content:space-between;gap:8px"><span>${h.fecha?fdate(h.fecha):'—'}</span>${h.por?`<span style="color:var(--muted-2)">${escHtml(h.por)}</span>`:''}</div>`).join('')}</div></div>`:''}
     ${s?`<div style="margin-top:4px"><button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="_ambBorrar(${s.id})">Eliminar servicio</button></div>`:''}
     <div class="note n-danger" id="amb-err" style="display:none;margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg><span></span></div>`,
    async ()=>{
      const err=m=>{$('#amb-err').style.display='flex';$('#amb-err').querySelector('span').textContent=m;};
      const clienteId=_ctrlCliId('amb-cli-search','amb-cli');
      if(!clienteId){err('Elegí el cliente del buscador');return;}
      const rec=s||{_nuevo:true};
      rec.clienteId=clienteId;
      rec.aroma=$('#amb-aroma').value.trim();
      rec.nota=$('#amb-nota').value.trim();
      rec.fecha=$('#amb-fecha').value||null;
      rec.proximo=$('#amb-prox').value||null;
      rec.frecuenciaValor=Number($('#amb-frec-val').value)||null;
      rec.frecuenciaUnidad=$('#amb-frec-uni').value||'mes';
      // Si el próximo servicio cae sábado/domingo, se corre al lunes.
      if(rec.proximo){const hab=_siguienteHabil(rec.proximo);if(hab!==rec.proximo){rec.proximo=hab;toast('Próximo servicio movido','Caía en fin de semana → '+fdate(hab));}}
      if(!rec.creadoPor&&typeof currentUser!=='undefined')rec.creadoPor=currentUser;
      // Multiempresa: el servicio hereda la empresa de su CLIENTE (fuente de
      // verdad), no la activa — así no se cruza si el cliente es de la otra.
      if(!s){const _cliA=(typeof clientes!=='undefined'?clientes:[]).find(c=>c.id===clienteId);rec.empresa=(_cliA&&_cliA.empresa)||(typeof empresaParaNuevo==='function'?empresaParaNuevo():'SEFE');}
      // Un servicio nuevo con fecha = su primera recarga → arranca el historial.
      if(!s){rec.historial=rec.fecha?[{fecha:rec.fecha,por:rec.creadoPor||''}]:[];}
      else if(!Array.isArray(rec.historial))rec.historial=[];
      const ok=await (typeof guardarAmbServicio==='function'?guardarAmbServicio(rec):Promise.resolve(false));
      if(!ok){err('No se pudo guardar. ¿Ya corriste el SQL de Controles?');if(!s)rec._nuevo=true;return;}
      if(!s)ambServicios.push(rec);
      if(typeof logAudit==='function')logAudit(s?'Ambiental · servicio editado':'Ambiental · servicio creado',_ctrlNombreCliente(clienteId));
      closeMod();_ambRender();toast('✓ Servicio guardado',_ctrlNombreCliente(clienteId));
    });
  setTimeout(()=>_ctrlWireCliAC('amb-cli-search','amb-cli'),0);
}
window.openAmbServicio=openAmbServicio;

// Registrar que la recarga SE HIZO: guarda la fecha en el historial y reprograma
// el próximo servicio (fecha + frecuencia, corrido a lunes si cae fin de semana).
function ambRegistrarRecarga(id){
  const s=(typeof ambServicios!=='undefined'?ambServicios:[]).find(x=>String(x.id)===String(id)); if(!s)return;
  const hoy=(typeof fechaHoyGT==='function')?fechaHoyGT():new Date().toISOString().slice(0,10);
  const freqTxt=s.frecuenciaValor>0?`cada ${s.frecuenciaValor} ${_ambUniLbl(s.frecuenciaUnidad,s.frecuenciaValor)}`:null;
  openMod('Registrar recarga · '+_ctrlNombreCliente(s.clienteId),
    `<div class="row"><div><label>Fecha de la recarga</label><input id="amb-rec-fecha" type="date" value="${hoy}"></div></div>
     <div class="note n-ok" style="margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M12 16v-4M12 8h.01"/><circle cx="12" cy="12" r="10"/></svg><span>Se anota esta recarga en el historial${freqTxt?` y se reprograma el próximo servicio (<b>${freqTxt}</b>)`:'. <b>Ojo:</b> este servicio no tiene frecuencia, así que el próximo servicio no se recalcula — ponele una en "Editar"'}.</span></div>`,
    async ()=>{
      const D=($('#amb-rec-fecha').value||hoy);
      if(!Array.isArray(s.historial))s.historial=[];
      s.historial.push({fecha:D,por:(typeof currentUser!=='undefined'?currentUser:'')});
      s.fecha=D;
      if(s.frecuenciaValor>0){const p=_ambSumar(D,s.frecuenciaValor,s.frecuenciaUnidad||'mes');if(p)s.proximo=_siguienteHabil(p);}
      const ok=await (typeof guardarAmbServicio==='function'?guardarAmbServicio(s):Promise.resolve(false));
      if(!ok){toast('No se pudo guardar','Intentá de nuevo',true);return;}
      if(typeof logAudit==='function')logAudit('Ambiental · recarga registrada',_ctrlNombreCliente(s.clienteId)+' · '+fdate(D));
      closeMod();_ambRender();
      toast('✓ Recarga registrada',s.proximo?('Próximo servicio: '+fdate(s.proximo)):_ctrlNombreCliente(s.clienteId));
    });
}
window.ambRegistrarRecarga=ambRegistrarRecarga;

// ── Reporte de ambientales por cliente (PDF / Excel) ───────
function _ambEstadoTxt(prox){
  if(!prox)return '—';
  const hoy=(typeof fechaHoyGT==='function')?fechaHoyGT():new Date().toISOString().slice(0,10);
  const f=String(prox).slice(0,10);
  if(f<hoy)return 'Vencido';
  return ((new Date(f)-new Date(hoy))/86400000)<=7?'Pronto':'Al día';
}
function _ambFrecTxt(s){ return s.frecuenciaValor>0?('cada '+s.frecuenciaValor+' '+_ambUniLbl(s.frecuenciaUnidad,s.frecuenciaValor)):'—'; }
function _ambServiciosOrdenados(){
  return deEmpresa(typeof ambServicios!=='undefined'?ambServicios:[]).slice().sort((a,b)=> // multiempresa
    _ctrlNombreCliente(a.clienteId).localeCompare(_ctrlNombreCliente(b.clienteId))||
    String(a.proximo||'9999').localeCompare(String(b.proximo||'9999')));
}
function reporteAmbientalesPDF(){
  const servicios=deEmpresa(typeof ambServicios!=='undefined'?ambServicios:[]).slice(); // multiempresa
  if(!servicios.length){toast('Sin datos','No hay servicios de ambientales registrados',true);return;}
  const porCli={};
  servicios.forEach(s=>{const k=(s.clienteId==null?'—':s.clienteId);(porCli[k]=porCli[k]||[]).push(s);});
  const claves=Object.keys(porCli).sort((a,b)=>_ctrlNombreCliente(a).localeCompare(_ctrlNombreCliente(b)));
  let venc=0,pronto=0,recargas=0;
  const bloques=claves.map(cid=>{
    const rows=porCli[cid].slice().sort((a,b)=>String(a.proximo||'9999').localeCompare(String(b.proximo||'9999')));
    const filas=rows.map(s=>{
      const est=_ambEstadoTxt(s.proximo); if(est==='Vencido')venc++; else if(est==='Pronto')pronto++;
      const nrec=(s.historial&&s.historial.length)||0; recargas+=nrec;
      const color=est==='Vencido'?'#b03535':(est==='Pronto'?'#B45309':'#2e7d32');
      return `<tr>
        <td style="padding:4px 6px;font-size:11px;border-bottom:1px solid #ECEFE3">${escHtml(s.nota||'—')}</td>
        <td style="padding:4px 6px;font-size:11px;border-bottom:1px solid #ECEFE3">${escHtml(s.aroma||'—')}</td>
        <td style="padding:4px 6px;font-size:11px;border-bottom:1px solid #ECEFE3">${escHtml(_ambFrecTxt(s))}</td>
        <td style="padding:4px 6px;font-size:11px;border-bottom:1px solid #ECEFE3">${s.fecha?fdate(s.fecha):'—'}</td>
        <td style="padding:4px 6px;font-size:11px;border-bottom:1px solid #ECEFE3">${s.proximo?fdate(s.proximo):'—'}</td>
        <td style="padding:4px 6px;font-size:11px;text-align:right;border-bottom:1px solid #ECEFE3">${nrec}</td>
        <td style="padding:4px 6px;font-size:11px;font-weight:700;color:${color};border-bottom:1px solid #ECEFE3">${est}</td>
      </tr>`;
    }).join('');
    return `<div style="margin-top:12px">
      <div style="font-size:13px;font-weight:700;color:#173916;border-bottom:2px solid #A8C038;padding-bottom:3px;margin-bottom:2px">${escHtml(_ctrlNombreCliente(cid))}</div>
      <table style="width:100%;border-collapse:collapse">
        <thead><tr>${['Detalle / nota','Aroma','Frecuencia','Últ. servicio','Próximo','Recargas','Estado'].map((h,i)=>`<th style="padding:4px 6px;font-size:9.5px;text-align:${i===5?'right':'left'};color:#909584;text-transform:uppercase;letter-spacing:.4px;border-bottom:1px solid #D6DCC9">${h}</th>`).join('')}</tr></thead>
        <tbody>${filas}</tbody></table></div>`;
  }).join('');
  const kpi=(l,v)=>`<div style="flex:1;border:1px solid #D6DCC9;border-radius:8px;padding:7px 12px"><div style="font-size:9.5px;color:#909584;text-transform:uppercase;letter-spacing:.5px;font-weight:700">${l}</div><div style="font-size:19px;font-weight:800;color:#173916">${v}</div></div>`;
  const resumen=`<div style="display:flex;gap:10px;margin-bottom:4px">${kpi('Clientes',claves.length)}${kpi('Servicios',servicios.length)}${kpi('Vencidos',venc)}${kpi('Próximos (7 días)',pronto)}${kpi('Recargas hechas',recargas)}</div>`;
  _abrirPDF(_pdfShell({titulo:'AMBIENTALES POR CLIENTE',subtitulo:'Servicios de recarga y próximas fechas',orientacion:'portrait',body:resumen+bloques}));
}
window.reporteAmbientalesPDF=reporteAmbientalesPDF;

async function reporteAmbientalesExcel(){
  const servicios=_ambServiciosOrdenados();
  if(!servicios.length){toast('Sin datos','No hay servicios de ambientales registrados',true);return;}
  try{
    const {XLSX,styled}=await _cargarXLSX();
    const marca=(typeof marcaActiva()!=='undefined'&&marcaActiva().membrete)||'SEFE, S.A.';
    const aoa=[
      [marca],
      ['AMBIENTALES POR CLIENTE'],
      ['Generado el '+fdate(new Date())],
      [],
      ['Cliente','Detalle / nota','Aroma','Frecuencia','Último servicio','Próximo servicio','Recargas','Estado'],
    ];
    servicios.forEach(s=>aoa.push([
      _ctrlNombreCliente(s.clienteId), s.nota||'', s.aroma||'', _ambFrecTxt(s),
      s.fecha?fdate(s.fecha):'', s.proximo?fdate(s.proximo):'', (s.historial&&s.historial.length)||0, _ambEstadoTxt(s.proximo)
    ]));
    const ws=XLSX.utils.aoa_to_sheet(aoa);
    _estiloExcelHoja(XLSX,ws,{styled,nCols:8,headerRow:4,dataRows:servicios.length,brandRow:0,titleRow:1,metaRows:[2]});
    const wb=XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb,ws,'Ambientales');
    await descargarXlsx(XLSX,wb,'SEFE-Ambientales-por-cliente.xlsx');
  }catch(e){console.error('Excel ambientales',e);toast('No se pudo exportar','Revisá la conexión',true);}
}
window.reporteAmbientalesExcel=reporteAmbientalesExcel;

function _ambBorrar(id){
  const s=(typeof ambServicios!=='undefined'?ambServicios:[]).find(x=>String(x.id)===String(id)); if(!s)return;
  const _do=async()=>{
    const ok=await (typeof borrarAmbServicio==='function'?borrarAmbServicio(id):Promise.resolve(false));
    if(!ok){toast('No se pudo borrar','Intentá de nuevo',true);return;}
    const idx=ambServicios.findIndex(x=>String(x.id)===String(id)); if(idx>=0)ambServicios.splice(idx,1);
    if(typeof logAudit==='function')logAudit('Ambiental · servicio eliminado',_ctrlNombreCliente(s.clienteId));
    if(typeof closeMod==='function')closeMod();
    _ambRender(); toast('✓ Servicio eliminado');
  };
  if(typeof confirmar==='function')confirmar('¿Eliminar el servicio?','Se quita del control de ambientales.','Eliminar',_do);
  else if(confirm('¿Eliminar el servicio?'))_do();
}
window._ambBorrar=_ambBorrar;

// ── Ambientales · vista Calendario ─────────────────────────
// Muestra los PRÓXIMOS servicios programados, por día del mes.
const _MESES_AMB=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
function renderAmbCalendario(){
  const cont=document.getElementById('amb-cal'); if(!cont)return;
  const hoy=(typeof fechaHoyGT==='function')?fechaHoyGT():new Date().toISOString().slice(0,10);
  const anio=_ambCalRef?_ambCalRef.anio:+hoy.slice(0,4);
  const mes=_ambCalRef?_ambCalRef.mes:+hoy.slice(5,7);
  const mm=String(mes).padStart(2,'0');
  const dias=new Date(Date.UTC(anio,mes,0)).getUTCDate();
  const dowPrimero=(new Date(Date.UTC(anio,mes-1,1)).getUTCDay()+6)%7; // Lun=0 … Dom=6
  // Agrupar próximos servicios por día del mes visible
  const porDia={};
  deEmpresa(typeof ambServicios!=='undefined'?ambServicios:[]).forEach(s=>{ // multiempresa
    if(!s.proximo)return;
    const p=String(s.proximo).slice(0,10);
    if(p.slice(0,7)===`${anio}-${mm}`){const d=+p.slice(8,10);(porDia[d]=porDia[d]||[]).push(s);}
  });
  const celdas=[];
  for(let i=0;i<dowPrimero;i++)celdas.push('<div class="amb-cal-cell amb-cal-empty"></div>');
  for(let d=1;d<=dias;d++){
    const fechaStr=`${anio}-${mm}-${String(d).padStart(2,'0')}`;
    const dow=new Date(Date.UTC(anio,mes-1,d)).getUTCDay(); // 0 dom … 6 sáb
    const finde=(dow===0||dow===6), esHoy=(fechaStr===hoy);
    const items=porDia[d]||[];
    celdas.push(`<div class="amb-cal-cell${finde?' amb-cal-finde':''}${esHoy?' amb-cal-hoy':''}">
        <div class="amb-cal-num">${d}</div>
        ${items.map(s=>`<div class="amb-cal-ev" onclick="openAmbServicio(${s.id})" title="${escHtml(_ctrlNombreCliente(s.clienteId))}${s.aroma?' · '+escHtml(s.aroma):''}${s.nota?' · '+escHtml(s.nota):''}">${escHtml(_ctrlNombreCliente(s.clienteId))}</div>`).join('')}
      </div>`);
  }
  const dowLbls=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
  cont.innerHTML=`<style>
      #amb-cal .amb-cal-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:6px}
      #amb-cal .amb-cal-dow{font-size:10px;font-weight:700;color:var(--muted-2);text-transform:uppercase;text-align:center;letter-spacing:.5px;padding-bottom:2px}
      #amb-cal .amb-cal-cell{min-height:80px;border:1px solid var(--line);border-radius:8px;padding:4px;background:var(--surface);overflow:hidden}
      #amb-cal .amb-cal-empty{background:transparent;border:none}
      #amb-cal .amb-cal-finde{background:var(--surface-2)}
      #amb-cal .amb-cal-hoy{border-color:var(--green);box-shadow:0 0 0 1px var(--green) inset}
      #amb-cal .amb-cal-num{font-size:11px;font-weight:700;color:var(--muted);margin-bottom:3px}
      #amb-cal .amb-cal-ev{font-size:10.5px;background:var(--green);color:#fff;border-radius:5px;padding:2px 6px;margin-bottom:3px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    </style>
    <div style="display:flex;align-items:center;justify-content:space-between;margin:4px 0 10px">
      <div style="font-weight:700;font-size:15px;text-transform:capitalize">${_MESES_AMB[mes-1]} ${anio}</div>
      <div style="display:flex;gap:6px">
        <button class="btn btn-ghost btn-sm" onclick="ambCalMover(-1)" title="Mes anterior">‹</button>
        <button class="btn btn-ghost btn-sm" onclick="ambCalHoy()">Hoy</button>
        <button class="btn btn-ghost btn-sm" onclick="ambCalMover(1)" title="Mes siguiente">›</button>
      </div>
    </div>
    <div class="amb-cal-grid" style="margin-bottom:4px">${dowLbls.map(l=>`<div class="amb-cal-dow">${l}</div>`).join('')}</div>
    <div class="amb-cal-grid">${celdas.join('')}</div>
    <div style="font-size:11px;color:var(--muted-2);margin-top:10px">Se muestran los <b>próximos servicios</b> programados. Tocá un cliente para editarlo. Los fines de semana van en gris.</div>`;
}
window.renderAmbCalendario=renderAmbCalendario;
function ambCalMover(delta){
  const hoy=(typeof fechaHoyGT==='function')?fechaHoyGT():new Date().toISOString().slice(0,10);
  let anio=_ambCalRef?_ambCalRef.anio:+hoy.slice(0,4);
  let mes=(_ambCalRef?_ambCalRef.mes:+hoy.slice(5,7))+delta;
  if(mes<1){mes=12;anio--;} if(mes>12){mes=1;anio++;}
  _ambCalRef={anio,mes}; renderAmbCalendario();
}
function ambCalHoy(){ _ambCalRef=null; renderAmbCalendario(); }
window.ambCalMover=ambCalMover; window.ambCalHoy=ambCalHoy;

// ============================================================
//  BATERÍAS  (parte 2) — existencias (stock) + cambios por cliente
// ============================================================
function _batNombreTipo(id){
  const t=(typeof batTipos!=='undefined'?batTipos:[]).find(x=>String(x.id)===String(id));
  return t?t.nombre:'—';
}
function _batStockBadge(stock){
  if(stock<=0)return ' <span class="badge b-danger" style="font-size:10px">Sin stock</span>';
  if(stock<=5)return ' <span class="badge b-warn" style="font-size:10px">Bajo</span>';
  return '';
}
function _batNombrePiloto(id){
  const p=(typeof pilotos!=='undefined'?pilotos:[]).find(x=>String(x.id)===String(id));
  return p?p.nombre:'—';
}
// Inventario EN MANO por piloto y tipo: entregado − colocado.
function _batEnMano(){
  const m={}; // clave `${pilotoId}|${tipoId}` → {pilotoId,tipoId,entregado,colocado}
  const k=(p,t)=>String(p)+'|'+String(t);
  const get=(p,t)=>{const key=k(p,t);return m[key]||(m[key]={pilotoId:p,tipoId:t,entregado:0,colocado:0});};
  (typeof batEntregas!=='undefined'?batEntregas:[]).forEach(e=>{if(e.pilotoId&&e.tipoId)get(e.pilotoId,e.tipoId).entregado+=Number(e.cantidad)||0;});
  (typeof batCambios!=='undefined'?batCambios:[]).forEach(c=>{if(c.pilotoId&&c.tipoId)get(c.pilotoId,c.tipoId).colocado+=Number(c.cantidad)||0;});
  return Object.values(m);
}
function renderBaterias(){
  // 1) Existencias en bodega
  const ts=$('#t-bat-stock');
  if(ts){
    const lista=(typeof batTipos!=='undefined'?batTipos:[]).slice().sort((a,b)=>String(a.nombre).localeCompare(String(b.nombre)));
    const e=$('#bat-stock-empty'); if(e)e.style.display=lista.length?'none':'block';
    ts.innerHTML=lista.map(t=>`<tr>
        <td style="font-weight:600">${escHtml(t.nombre)}</td>
        <td class="num" style="font-weight:700">${(Number(t.stock)||0)}${_batStockBadge(Number(t.stock)||0)}</td>
        <td style="text-align:right;white-space:nowrap">
          <button class="btn btn-ghost btn-sm" onclick="_batEntrada(${t.id})" title="Sumar existencias a bodega">＋ Entrada</button>
          <button class="btn btn-ghost btn-sm" onclick="openBatTipo(${t.id})">Editar</button></td>
      </tr>`).join('');
    if(typeof enhanceTable==='function')enhanceTable('t-bat-stock');
  }
  // 2) Entregas a pilotos
  const te=$('#t-bat-entregas');
  if(te){
    const lista=(typeof batEntregas!=='undefined'?batEntregas:[]).slice().sort((a,b)=>String(b.fecha||'').localeCompare(String(a.fecha||'')));
    const e=$('#bat-entregas-empty'); if(e)e.style.display=lista.length?'none':'block';
    te.innerHTML=lista.map(x=>`<tr>
        <td style="font-weight:600">${escHtml(_batNombrePiloto(x.pilotoId))}</td>
        <td>${escHtml(_batNombreTipo(x.tipoId))}</td>
        <td class="num">${Number(x.cantidad)||0}</td>
        <td>${x.fecha?fdate(x.fecha):'—'}</td>
        <td><button class="btn btn-ghost btn-sm" onclick="openBatEntrega(${x.id})">Editar</button></td>
      </tr>`).join('');
    if(typeof enhanceTable==='function')enhanceTable('t-bat-entregas');
  }
  // 3) En mano por piloto (cuadre): entregado − colocado
  const tm=$('#t-bat-enmano');
  if(tm){
    const lista=_batEnMano().filter(r=>r.entregado||r.colocado)
      .sort((a,b)=>_batNombrePiloto(a.pilotoId).localeCompare(_batNombrePiloto(b.pilotoId))||_batNombreTipo(a.tipoId).localeCompare(_batNombreTipo(b.tipoId)));
    const e=$('#bat-enmano-empty'); if(e)e.style.display=lista.length?'none':'block';
    tm.innerHTML=lista.map(r=>{const mano=r.entregado-r.colocado;return `<tr>
        <td style="font-weight:600">${escHtml(_batNombrePiloto(r.pilotoId))}</td>
        <td>${escHtml(_batNombreTipo(r.tipoId))}</td>
        <td class="num">${r.entregado}</td>
        <td class="num">${r.colocado}</td>
        <td class="num" style="font-weight:700;${mano<0?'color:var(--danger)':''}">${mano}${mano<0?' <span class="badge b-danger" style="font-size:10px">Revisar</span>':''}</td>
      </tr>`;}).join('');
    if(typeof enhanceTable==='function')enhanceTable('t-bat-enmano');
  }
  // 4) Colocaciones (cambios) por cliente
  const tc=$('#t-bat-cambios');
  if(tc){
    const lista=(typeof batCambios!=='undefined'?batCambios:[]).slice()
      .sort((a,b)=>String(b.proximo||b.fecha||'').localeCompare(String(a.proximo||a.fecha||'')));
    const e=$('#bat-cambios-empty'); if(e)e.style.display=lista.length?'none':'block';
    tc.innerHTML=lista.map(c=>`<tr>
        <td style="font-weight:600">${escHtml(_ctrlNombreCliente(c.clienteId))}${c.equipo?`<div style="font-size:11px;color:var(--muted-2)">${escHtml(c.equipo)}</div>`:''}</td>
        <td>${escHtml(_batNombrePiloto(c.pilotoId))}</td>
        <td>${escHtml(_batNombreTipo(c.tipoId))}</td>
        <td class="num">${Number(c.cantidad)||0}</td>
        <td>${c.fecha?fdate(c.fecha):'—'}</td>
        <td>${c.proximo?fdate(c.proximo)+_ctrlVenceBadge(c.proximo):'<span style="color:var(--muted-2)">—</span>'}</td>
        <td><button class="btn btn-ghost btn-sm" onclick="openBatCambio(${c.id})">Editar</button></td>
      </tr>`).join('');
    if(typeof enhanceTable==='function')enhanceTable('t-bat-cambios');
  }
}
window.renderBaterias=renderBaterias;

// Ajusta el stock de un tipo (delta + o −) y lo guarda.
async function _batAjustarStock(tipoId,delta){
  if(!tipoId||!delta)return;
  const t=(typeof batTipos!=='undefined'?batTipos:[]).find(x=>String(x.id)===String(tipoId));
  if(!t)return;
  t.stock=(Number(t.stock)||0)+delta;
  await (typeof guardarBatTipo==='function'?guardarBatTipo(t):Promise.resolve());
}

// ── Tipos / existencias ──
function openBatTipo(id){
  const t=id?batTipos.find(x=>String(x.id)===String(id)):null;
  openMod(t?'Editar tipo de batería':'Nuevo tipo de batería',
    `<div class="row"><div><label>Nombre / modelo</label><input id="bat-nom" value="${t?escHtml(t.nombre):''}" placeholder="Ej. AA, D, 9V"></div><div><label>Existencia (stock)</label><input id="bat-stock" type="number" step="1" value="${t?(Number(t.stock)||0):0}"></div></div>
     ${t?`<div style="margin-top:4px"><button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="_batTipoBorrar(${t.id})">Eliminar tipo</button></div>`:''}
     <div class="note n-danger" id="bat-err" style="display:none;margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg><span></span></div>`,
    async ()=>{
      const err=m=>{$('#bat-err').style.display='flex';$('#bat-err').querySelector('span').textContent=m;};
      const nombre=$('#bat-nom').value.trim();
      if(!nombre){err('Escribí el nombre del tipo');return;}
      const rec=t||{_nuevo:true};
      rec.nombre=nombre; rec.stock=Number($('#bat-stock').value)||0;
      const ok=await (typeof guardarBatTipo==='function'?guardarBatTipo(rec):Promise.resolve(false));
      if(!ok){err('No se pudo guardar. ¿Ya corriste el SQL de Baterías?');if(!t)rec._nuevo=true;return;}
      if(!t)batTipos.push(rec);
      if(typeof logAudit==='function')logAudit(t?'Batería · tipo editado':'Batería · tipo creado',nombre);
      closeMod();renderBaterias();toast('✓ Tipo guardado',nombre);
    });
}
window.openBatTipo=openBatTipo;

function _batEntrada(id){
  const t=batTipos.find(x=>String(x.id)===String(id)); if(!t)return;
  openMod('Entrada de baterías · '+escHtml(t.nombre),
    `<div class="row"><div><label>Cantidad que ingresa</label><input id="bat-ent" type="number" step="1" value="1"></div><div><label>Nota</label><input id="bat-ent-nota" placeholder="Ej. Compra"></div></div>
     <div style="font-size:12px;color:var(--muted)">Existencia actual: <b>${Number(t.stock)||0}</b></div>`,
    async ()=>{
      const cant=Number($('#bat-ent').value)||0;
      if(cant<=0){toast('Cantidad inválida','Poné un número mayor a 0',true);return;}
      await _batAjustarStock(t.id,cant);
      if(typeof logAudit==='function')logAudit('Batería · entrada',t.nombre+' +'+cant+($('#bat-ent-nota').value?(' · '+$('#bat-ent-nota').value.trim()):''));
      closeMod();renderBaterias();toast('✓ Entrada registrada',t.nombre+' +'+cant);
    });
}
window._batEntrada=_batEntrada;

function _batTipoBorrar(id){
  const t=batTipos.find(x=>String(x.id)===String(id)); if(!t)return;
  const usado=(typeof batCambios!=='undefined'?batCambios:[]).some(c=>String(c.tipoId)===String(id));
  const _do=async()=>{
    const ok=await (typeof borrarBatTipo==='function'?borrarBatTipo(id):Promise.resolve(false));
    if(!ok){toast('No se pudo borrar','Intentá de nuevo',true);return;}
    const idx=batTipos.findIndex(x=>String(x.id)===String(id)); if(idx>=0)batTipos.splice(idx,1);
    if(typeof logAudit==='function')logAudit('Batería · tipo eliminado',t.nombre);
    if(typeof closeMod==='function')closeMod(); renderBaterias(); toast('✓ Tipo eliminado');
  };
  const msg=usado?'Ojo: hay cambios registrados con este tipo. Se van a quedar sin tipo.':'Se quita de las existencias.';
  if(typeof confirmar==='function')confirmar('¿Eliminar el tipo?',msg,'Eliminar',_do);
  else if(confirm('¿Eliminar el tipo?'))_do();
}
window._batTipoBorrar=_batTipoBorrar;

// En mano de un piloto para un tipo (entregado − colocado), pudiendo
// excluir un cambio (el que se está editando).
function _batEnManoDe(pilotoId,tipoId,excludeId){
  if(!pilotoId||!tipoId)return 0;
  let ent=0,col=0;
  (typeof batEntregas!=='undefined'?batEntregas:[]).forEach(e=>{if(String(e.pilotoId)===String(pilotoId)&&String(e.tipoId)===String(tipoId))ent+=Number(e.cantidad)||0;});
  (typeof batCambios!=='undefined'?batCambios:[]).forEach(x=>{if(String(x.id)!==String(excludeId)&&String(x.pilotoId)===String(pilotoId)&&String(x.tipoId)===String(tipoId))col+=Number(x.cantidad)||0;});
  return ent-col;
}

// ── Colocaciones (cambios): salen del inventario del PILOTO ──
function _optTipos(sel){return `<option value="">— Elegí tipo —</option>`+
  (typeof batTipos!=='undefined'?batTipos:[]).slice().sort((a,b)=>String(a.nombre).localeCompare(String(b.nombre)))
    .map(t=>`<option value="${t.id}"${String(sel)===String(t.id)?' selected':''}>${escHtml(t.nombre)}</option>`).join('');}
function _optPilotos(sel){return `<option value="">— Elegí piloto —</option>`+
  (typeof pilotos!=='undefined'?pilotos:[]).slice().sort((a,b)=>String(a.nombre).localeCompare(String(b.nombre)))
    .map(p=>`<option value="${p.id}"${String(sel)===String(p.id)?' selected':''}>${escHtml(p.nombre)}</option>`).join('');}
// Igual que _optPilotos pero con la opción de crear uno nuevo al final.
function _optPilotosMas(sel){return _optPilotos(sel)+`<option value="__nuevo__">➕ Agregar piloto nuevo…</option>`;}
// Agrega un piloto nuevo desde un <select> (se guarda en la tabla compartida de
// pilotos, así queda disponible también para armar rutas/despachos).
async function agregarPilotoEnSelect(selectId){
  const sel=document.getElementById(selectId); if(!sel||sel.value!=='__nuevo__')return;
  const nom=((typeof window!=='undefined'&&window.prompt)?window.prompt('Nombre del piloto nuevo:'):'')||'';
  const nombre=nom.trim();
  if(!nombre){ sel.value=''; return; }
  let p=(typeof pilotos!=='undefined'?pilotos:[]).find(x=>String(x.nombre).trim().toLowerCase()===nombre.toLowerCase());
  if(!p){
    p={nombre,_nuevo:true};
    (typeof pilotos!=='undefined'?pilotos:[]).push(p);
    try{ if(typeof guardarPiloto==='function')await guardarPiloto(p); }catch(e){ console.error(e); }
    if(p._nuevo||p.id==null){ // no se pudo guardar
      const i=pilotos.indexOf(p); if(i>=0)pilotos.splice(i,1);
      sel.value=''; if(typeof toast==='function')toast('No se pudo agregar el piloto','Intentá de nuevo',true); return;
    }
    if(typeof logAudit==='function')logAudit('Piloto agregado',nombre);
    if(typeof toast==='function')toast('✓ Piloto agregado',nombre);
  }
  sel.innerHTML=_optPilotosMas(p.id);
}
window.agregarPilotoEnSelect=agregarPilotoEnSelect;
// Cambio del selector de piloto en el formulario de CAMBIO de batería: primero
// resuelve el "➕ Agregar nuevo" (si lo eligieron) y después recalcula en mano.
async function _bcPilChange(){ await agregarPilotoEnSelect('bc-pil'); if(typeof _bcActualizarEnMano==='function')_bcActualizarEnMano(); }
window._bcPilChange=_bcPilChange;

function openBatCambio(id){
  const c=id?batCambios.find(x=>String(x.id)===String(id)):null;
  window._bcEditId=c?c.id:null;   // para excluir este cambio del "en mano"
  const hoy=(typeof fechaHoyGT==='function')?fechaHoyGT():'';
  openMod(c?'Editar colocación de batería':'Nueva colocación de batería',
    `<div class="row"><div><label>Cliente</label>${_ctrlCampoCliente('bc-cli-search','bc-cli',c&&c.clienteId!=null?c.clienteId:null)}</div><div><label>Equipo / ubicación</label><input id="bc-eq" value="${c?escHtml(c.equipo||''):''}" placeholder="Ej. Dispensador baño 1"></div></div>
     <div class="row"><div><label>Piloto <span style="font-weight:400;color:var(--muted-2)">(de quién sale)</span></label><select id="bc-pil" onchange="_bcPilChange()">${_optPilotosMas(c&&c.pilotoId)}</select></div><div><label>Tipo de batería</label><select id="bc-tipo" onchange="_bcActualizarEnMano()">${_optTipos(c&&c.tipoId)}</select></div></div>
     <div class="row"><div><label>Cantidad</label><input id="bc-cant" type="number" step="1" value="${c?(Number(c.cantidad)||1):1}"></div><div></div></div>
     <div class="row"><div><label>Fecha del cambio</label><input id="bc-fecha" type="date" value="${c&&c.fecha?String(c.fecha).slice(0,10):hoy}"></div><div><label>Próximo cambio <span style="font-weight:400;color:var(--muted-2)">(si cae fin de semana pasa al lunes)</span></label><input id="bc-prox" type="date" onchange="this.value=_siguienteHabil(this.value)" value="${c&&c.proximo?String(c.proximo).slice(0,10):''}"></div></div>
     <div class="row"><div style="grid-column:1/-1"><label>Nota</label><input id="bc-nota" value="${c?escHtml(c.nota||''):''}"></div></div>
     ${c?`<div style="margin-top:4px"><button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="_batCambioBorrar(${c.id})">Eliminar colocación</button></div>`:''}
     <div class="note" id="bc-info" style="display:none;margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M12 16v-4M12 8h.01"/><circle cx="12" cy="12" r="10"/></svg><span></span></div>
     <div class="note n-danger" id="bc-err" style="display:none;margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg><span></span></div>`,
    async ()=>{
      const err=m=>{$('#bc-err').style.display='flex';$('#bc-err').querySelector('span').textContent=m;};
      const clienteId=_ctrlCliId('bc-cli-search','bc-cli');
      if(!clienteId){err('Elegí el cliente del buscador');return;}
      const pilotoId=$('#bc-pil').value?Number($('#bc-pil').value):null;
      if(!pilotoId){err('Elegí de qué piloto sale la batería');return;}
      const tipoId=$('#bc-tipo').value?Number($('#bc-tipo').value):null;
      if(!tipoId){err('Elegí el tipo de batería');return;}
      const cantidad=Number($('#bc-cant').value)||0;
      if(cantidad<=0){err('La cantidad debe ser mayor a 0');return;}
      const rec=c||{_nuevo:true};
      rec.clienteId=clienteId; rec.equipo=$('#bc-eq').value.trim(); rec.pilotoId=pilotoId; rec.tipoId=tipoId; rec.cantidad=cantidad;
      rec.fecha=$('#bc-fecha').value||null;
      rec.proximo=$('#bc-prox').value||null;
      if(rec.proximo){const hab=_siguienteHabil(rec.proximo);if(hab!==rec.proximo){rec.proximo=hab;toast('Próximo cambio movido','Caía en fin de semana → '+fdate(hab));}}
      rec.nota=$('#bc-nota').value.trim();
      if(!rec.creadoPor&&typeof currentUser!=='undefined')rec.creadoPor=currentUser;
      const ok=await (typeof guardarBatCambio==='function'?guardarBatCambio(rec):Promise.resolve(false));
      if(!ok){err('No se pudo guardar. ¿Ya corriste el SQL de Baterías?');if(!c)rec._nuevo=true;return;}
      if(!c)batCambios.push(rec);
      // No toca bodega: el inventario del piloto (entregado − colocado) lo refleja solo.
      if(typeof logAudit==='function')logAudit(c?'Batería · colocación editada':'Batería · colocación creada',_batNombrePiloto(pilotoId)+' → '+_ctrlNombreCliente(clienteId)+' · '+_batNombreTipo(tipoId)+' x'+cantidad);
      closeMod();renderBaterias();toast('✓ Colocación guardada',_ctrlNombreCliente(clienteId));
    });
  setTimeout(()=>{_ctrlWireCliAC('bc-cli-search','bc-cli');_bcActualizarEnMano();},50);
}
window.openBatCambio=openBatCambio;
// Muestra cuánto tiene en mano el piloto de ese tipo (para no colocar de más).
function _bcActualizarEnMano(){
  const pil=$('#bc-pil'), tipo=$('#bc-tipo'), info=$('#bc-info'); if(!pil||!tipo||!info)return;
  if(!pil.value||!tipo.value){info.style.display='none';return;}
  const mano=_batEnManoDe(pil.value,tipo.value,(window._bcEditId||null));
  info.style.display='flex';
  info.querySelector('span').textContent='En mano de '+_batNombrePiloto(pil.value)+' ('+_batNombreTipo(tipo.value)+'): '+mano+(mano<=0?' — no le queda de este tipo':'');
}
window._bcActualizarEnMano=_bcActualizarEnMano;

function _batCambioBorrar(id){
  const c=(typeof batCambios!=='undefined'?batCambios:[]).find(x=>String(x.id)===String(id)); if(!c)return;
  const _do=async()=>{
    const ok=await (typeof borrarBatCambio==='function'?borrarBatCambio(id):Promise.resolve(false));
    if(!ok){toast('No se pudo borrar','Intentá de nuevo',true);return;}
    const idx=batCambios.findIndex(x=>String(x.id)===String(id)); if(idx>=0)batCambios.splice(idx,1);
    // No toca bodega; el en mano del piloto se recalcula solo.
    if(typeof logAudit==='function')logAudit('Batería · colocación eliminada',_ctrlNombreCliente(c.clienteId));
    if(typeof closeMod==='function')closeMod(); renderBaterias(); toast('✓ Colocación eliminada');
  };
  if(typeof confirmar==='function')confirmar('¿Eliminar la colocación?','Se quita del control. Le vuelve a contar al piloto en su inventario.','Eliminar',_do);
  else if(confirm('¿Eliminar la colocación?'))_do();
}

// ── Entregas de bodega a pilotos (descuentan de bodega) ──
function openBatEntrega(id){
  const e=id?batEntregas.find(x=>String(x.id)===String(id)):null;
  const old=e?{tipoId:e.tipoId,cantidad:Number(e.cantidad)||0}:null;
  const hoy=(typeof fechaHoyGT==='function')?fechaHoyGT():'';
  openMod(e?'Editar entrega a piloto':'Nueva entrega a piloto',
    `<div class="row"><div><label>Piloto</label><select id="be-pil" onchange="agregarPilotoEnSelect('be-pil')">${_optPilotosMas(e&&e.pilotoId)}</select></div><div><label>Tipo de batería</label><select id="be-tipo">${_optTipos(e&&e.tipoId)}</select></div></div>
     <div class="row"><div><label>Cantidad entregada</label><input id="be-cant" type="number" step="1" value="${e?(Number(e.cantidad)||1):1}"></div><div><label>Fecha</label><input id="be-fecha" type="date" value="${e&&e.fecha?String(e.fecha).slice(0,10):hoy}"></div></div>
     <div class="row"><div style="grid-column:1/-1"><label>Nota</label><input id="be-nota" value="${e?escHtml(e.nota||''):''}"></div></div>
     ${e?`<div style="margin-top:4px"><button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="_batEntregaBorrar(${e.id})">Eliminar entrega</button></div>`:''}
     <div class="note n-danger" id="be-err" style="display:none;margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg><span></span></div>`,
    async ()=>{
      const err=m=>{$('#be-err').style.display='flex';$('#be-err').querySelector('span').textContent=m;};
      const pilotoId=$('#be-pil').value?Number($('#be-pil').value):null;
      if(!pilotoId){err('Elegí el piloto');return;}
      const tipoId=$('#be-tipo').value?Number($('#be-tipo').value):null;
      if(!tipoId){err('Elegí el tipo de batería');return;}
      const cantidad=Number($('#be-cant').value)||0;
      if(cantidad<=0){err('La cantidad debe ser mayor a 0');return;}
      const rec=e||{_nuevo:true};
      rec.pilotoId=pilotoId; rec.tipoId=tipoId; rec.cantidad=cantidad; rec.fecha=$('#be-fecha').value||null; rec.nota=$('#be-nota').value.trim();
      if(!rec.creadoPor&&typeof currentUser!=='undefined')rec.creadoPor=currentUser;
      const ok=await (typeof guardarBatEntrega==='function'?guardarBatEntrega(rec):Promise.resolve(false));
      if(!ok){err('No se pudo guardar. ¿Ya corriste el SQL de entregas?');if(!e)rec._nuevo=true;return;}
      if(!e)batEntregas.push(rec);
      // La entrega SALE de bodega: descuenta del stock del tipo (en edición, delta).
      if(!old){ await _batAjustarStock(tipoId,-cantidad); }
      else if(String(old.tipoId)===String(tipoId)){ await _batAjustarStock(tipoId, old.cantidad-cantidad); }
      else { await _batAjustarStock(old.tipoId, old.cantidad); await _batAjustarStock(tipoId, -cantidad); }
      if(typeof logAudit==='function')logAudit(e?'Batería · entrega editada':'Batería · entrega a piloto',_batNombrePiloto(pilotoId)+' · '+_batNombreTipo(tipoId)+' x'+cantidad);
      closeMod();renderBaterias();toast('✓ Entrega guardada',_batNombrePiloto(pilotoId));
    });
}
window.openBatEntrega=openBatEntrega;

function _batEntregaBorrar(id){
  const e=(typeof batEntregas!=='undefined'?batEntregas:[]).find(x=>String(x.id)===String(id)); if(!e)return;
  const _do=async()=>{
    const ok=await (typeof borrarBatEntrega==='function'?borrarBatEntrega(id):Promise.resolve(false));
    if(!ok){toast('No se pudo borrar','Intentá de nuevo',true);return;}
    const idx=batEntregas.findIndex(x=>String(x.id)===String(id)); if(idx>=0)batEntregas.splice(idx,1);
    // Devolver a bodega lo entregado
    await _batAjustarStock(e.tipoId, Number(e.cantidad)||0);
    if(typeof logAudit==='function')logAudit('Batería · entrega eliminada',_batNombrePiloto(e.pilotoId));
    if(typeof closeMod==='function')closeMod(); renderBaterias(); toast('✓ Entrega eliminada (devuelta a bodega)');
  };
  if(typeof confirmar==='function')confirmar('¿Eliminar la entrega?','Se devuelve la cantidad a bodega.','Eliminar',_do);
  else if(confirm('¿Eliminar la entrega?'))_do();
}
window._batEntregaBorrar=_batEntregaBorrar;
window._batCambioBorrar=_batCambioBorrar;

// ── Reporte de baterías por cliente ────────────────────────
function _batEstadoTxt(prox){
  if(!prox)return '—';
  const hoy=(typeof fechaHoyGT==='function')?fechaHoyGT():new Date().toISOString().slice(0,10);
  const f=String(prox).slice(0,10);
  if(f<hoy)return 'Vencido';
  return ((new Date(f)-new Date(hoy))/86400000)<=7?'Pronto':'Al día';
}
function _batCambiosOrdenados(){
  return (typeof batCambios!=='undefined'?batCambios:[]).slice().sort((a,b)=>
    _ctrlNombreCliente(a.clienteId).localeCompare(_ctrlNombreCliente(b.clienteId))||
    String(a.proximo||'9999').localeCompare(String(b.proximo||'9999')));
}
function reporteBateriasPDF(){
  const cambios=(typeof batCambios!=='undefined'?batCambios:[]).slice();
  if(!cambios.length){toast('Sin datos','No hay colocaciones registradas',true);return;}
  const porCli={};
  cambios.forEach(c=>{const k=(c.clienteId==null?'—':c.clienteId);(porCli[k]=porCli[k]||[]).push(c);});
  const claves=Object.keys(porCli).sort((a,b)=>_ctrlNombreCliente(a).localeCompare(_ctrlNombreCliente(b)));
  let venc=0,pronto=0;
  const bloques=claves.map(cid=>{
    const rows=porCli[cid].slice().sort((a,b)=>String(a.proximo||'9999').localeCompare(String(b.proximo||'9999')));
    const filas=rows.map(c=>{
      const est=_batEstadoTxt(c.proximo); if(est==='Vencido')venc++; else if(est==='Pronto')pronto++;
      const color=est==='Vencido'?'#b03535':(est==='Pronto'?'#B45309':'#2e7d32');
      return `<tr>
        <td style="padding:4px 6px;font-size:11px;border-bottom:1px solid #ECEFE3">${escHtml(c.equipo||'—')}</td>
        <td style="padding:4px 6px;font-size:11px;border-bottom:1px solid #ECEFE3">${escHtml(_batNombreTipo(c.tipoId))}</td>
        <td style="padding:4px 6px;font-size:11px;text-align:right;border-bottom:1px solid #ECEFE3">${Number(c.cantidad)||0}</td>
        <td style="padding:4px 6px;font-size:11px;border-bottom:1px solid #ECEFE3">${escHtml(_batNombrePiloto(c.pilotoId))}</td>
        <td style="padding:4px 6px;font-size:11px;border-bottom:1px solid #ECEFE3">${c.fecha?fdate(c.fecha):'—'}</td>
        <td style="padding:4px 6px;font-size:11px;border-bottom:1px solid #ECEFE3">${c.proximo?fdate(c.proximo):'—'}</td>
        <td style="padding:4px 6px;font-size:11px;font-weight:700;color:${color};border-bottom:1px solid #ECEFE3">${est}</td>
      </tr>`;
    }).join('');
    return `<div style="margin-top:12px">
      <div style="font-size:13px;font-weight:700;color:#173916;border-bottom:2px solid #A8C038;padding-bottom:3px;margin-bottom:2px">${escHtml(_ctrlNombreCliente(cid))}</div>
      <table style="width:100%;border-collapse:collapse">
        <thead><tr>${['Equipo / ubicación','Tipo','Cant.','Piloto','Últ. cambio','Próximo','Estado'].map((h,i)=>`<th style="padding:4px 6px;font-size:9.5px;text-align:${i===2?'right':'left'};color:#909584;text-transform:uppercase;letter-spacing:.4px;border-bottom:1px solid #D6DCC9">${h}</th>`).join('')}</tr></thead>
        <tbody>${filas}</tbody></table></div>`;
  }).join('');
  const kpi=(l,v)=>`<div style="flex:1;border:1px solid #D6DCC9;border-radius:8px;padding:7px 12px"><div style="font-size:9.5px;color:#909584;text-transform:uppercase;letter-spacing:.5px;font-weight:700">${l}</div><div style="font-size:19px;font-weight:800;color:#173916">${v}</div></div>`;
  const resumen=`<div style="display:flex;gap:10px;margin-bottom:4px">${kpi('Clientes',claves.length)}${kpi('Colocaciones',cambios.length)}${kpi('Vencidos',venc)}${kpi('Próximos (7 días)',pronto)}</div>`;
  _abrirPDF(_pdfShell({titulo:'BATERÍAS POR CLIENTE',subtitulo:'Colocaciones y próximos cambios',orientacion:'portrait',body:resumen+bloques}));
}
window.reporteBateriasPDF=reporteBateriasPDF;

async function reporteBateriasExcel(){
  const cambios=_batCambiosOrdenados();
  if(!cambios.length){toast('Sin datos','No hay colocaciones registradas',true);return;}
  try{
    const {XLSX,styled}=await _cargarXLSX();
    const marca=(typeof marcaActiva()!=='undefined'&&marcaActiva().membrete)||'SEFE, S.A.';
    const aoa=[
      [marca],
      ['BATERÍAS POR CLIENTE'],
      ['Generado el '+fdate(new Date())],
      [],
      ['Cliente','Equipo / ubicación','Piloto','Tipo','Cantidad','Último cambio','Próximo cambio','Estado'],
    ];
    cambios.forEach(c=>aoa.push([
      _ctrlNombreCliente(c.clienteId), c.equipo||'', _batNombrePiloto(c.pilotoId), _batNombreTipo(c.tipoId),
      Number(c.cantidad)||0, c.fecha?fdate(c.fecha):'', c.proximo?fdate(c.proximo):'', _batEstadoTxt(c.proximo)
    ]));
    const ws=XLSX.utils.aoa_to_sheet(aoa);
    _estiloExcelHoja(XLSX,ws,{styled,nCols:8,headerRow:4,dataRows:cambios.length,brandRow:0,titleRow:1,metaRows:[2]});
    const wb=XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb,ws,'Baterías');
    await descargarXlsx(XLSX,wb,'SEFE-Baterias-por-cliente.xlsx');
  }catch(e){console.error('Excel baterías',e);toast('No se pudo exportar','Revisá la conexión',true);}
}
window.reporteBateriasExcel=reporteBateriasExcel;

// ============================================================
//  GASOLINA  (parte 3) — consumo por vehículo/piloto + Bancos
// ============================================================
function _gasQuien(g){
  const pil=g.pilotoId?_batNombrePiloto(g.pilotoId):'';
  if(pil&&g.vehiculo)return pil+' · '+g.vehiculo;
  return pil||g.vehiculo||'—';
}
// Rendimiento km/gal: km recorridos desde la carga anterior del mismo
// VEHÍCULO ÷ galones de esta carga. El odómetro (kilometraje) es del
// vehículo, no del piloto: un mismo piloto puede manejar varios vehículos
// (y un vehículo lo manejan varios pilotos), así que comparar por piloto
// mezclaba odómetros de vehículos distintos y daba rendimientos absurdos.
// Sin placa no se puede saber de qué odómetro se trata → no se calcula.
function _gasRendimiento(g){
  if(g.kilometraje==null||!(Number(g.galones)>0))return null;
  const veh=String(g.vehiculo||'').trim().toUpperCase();
  if(!veh)return null;
  const prev=(typeof gasolina!=='undefined'?gasolina:[])
    .filter(x=>String(x.id)!==String(g.id)&&String(x.vehiculo||'').trim().toUpperCase()===veh&&x.kilometraje!=null&&Number(x.kilometraje)<Number(g.kilometraje))
    .sort((a,b)=>Number(b.kilometraje)-Number(a.kilometraje))[0];
  if(!prev)return null;
  const km=Number(g.kilometraje)-Number(prev.kilometraje);
  if(km<=0)return null;
  return Math.round(km/Number(g.galones)*10)/10;
}
function renderGasolina(){
  const tb=$('#t-gas'); if(!tb)return;
  const lista=deEmpresa(typeof gasolina!=='undefined'?gasolina:[]).slice().sort((a,b)=>String(b.fecha||'').localeCompare(String(a.fecha||''))); // multiempresa
  const empty=$('#gas-empty'); if(empty)empty.style.display=lista.length?'none':'block';
  // KPIs del mes
  const mes=((typeof fechaHoyGT==='function')?fechaHoyGT():new Date().toISOString().slice(0,10)).slice(0,7);
  const delMes=lista.filter(g=>String(g.fecha||'').slice(0,7)===mes);
  const galMes=delMes.reduce((s,g)=>s+(Number(g.galones)||0),0);
  const qMes=delMes.reduce((s,g)=>s+(Number(g.monto)||0),0);
  const set=(id,v)=>{const el=document.getElementById(id);if(el)el.textContent=v;};
  set('gas-kpi-gal',(Math.round(galMes*10)/10)+' gal');
  set('gas-kpi-monto',money(qMes));
  set('gas-kpi-n',delMes.length);
  // Resumen "Consumo por unidad" (por vehículo/placa)
  const tbU=$('#t-gas-uni');
  if(tbU){
    const uni=_gasResumenUnidad();
    const emptyU=$('#gas-uni-empty'); if(emptyU)emptyU.style.display=uni.length?'none':'block';
    tbU.innerHTML=uni.map(u=>`<tr>
      <td style="font-weight:600">${escHtml(u.unidad)}</td>
      <td style="color:var(--muted);font-size:12px">${escHtml(u.pilotos||'—')}</td>
      <td class="num">${u.cargas}</td>
      <td class="num">${Math.round(u.galones*10)/10}</td>
      <td class="num" style="font-weight:700">${money(u.monto)}</td>
      <td class="num">${u.km?u.km.toLocaleString('es-GT'):'—'}</td>
      <td class="num" style="font-weight:700">${u.rend!=null?u.rend+' km/gal':'<span style="color:var(--muted-2)">—</span>'}</td>
    </tr>`).join('');
    if(typeof enhanceTable==='function')enhanceTable('t-gas-uni');
  }
  tb.innerHTML=lista.map(g=>{
    const rend=_gasRendimiento(g);
    return `<tr>
      <td>${g.fecha?fdate(g.fecha):'—'}</td>
      <td style="font-weight:600">${escHtml(_gasQuien(g))}${(typeof empTag==='function')?' '+empTag(g.empresa):''}</td>
      <td class="num">${(Math.round((Number(g.galones)||0)*10)/10)}</td>
      <td class="num" style="font-weight:700">${money(g.monto)}</td>
      <td class="num">${g.kilometraje!=null?Number(g.kilometraje).toLocaleString('es-GT'):'—'}</td>
      <td class="num">${rend!=null?rend+' km/gal':'<span style="color:var(--muted-2)">—</span>'}</td>
      <td><button class="btn btn-ghost btn-sm" onclick="openGasolina(${g.id})">Editar</button></td>
    </tr>`;
  }).join('');
  if(typeof enhanceTable==='function')enhanceTable('t-gas');
}
window.renderGasolina=renderGasolina;

// Al elegir piloto/fecha en una carga NUEVA, si la placa está vacía (o la
// puso el sistema), se propone el panel que ese piloto lleva ese día.
function _gasVehSugerido(){
  const inp=document.getElementById('gas-veh'), pil=document.getElementById('gas-pil');
  if(!inp||!pil||typeof vehiculoDe!=='function')return;
  if(inp.value.trim()&&inp.dataset.auto!=='1')return; // la escribió la persona: no se pisa
  const v=vehiculoDe(pil.value,(document.getElementById('gas-fecha')||{}).value||undefined);
  if(v){inp.value=v;inp.dataset.auto='1';}else if(inp.dataset.auto==='1'){inp.value='';}
}
window._gasVehSugerido=_gasVehSugerido;
function openGasolina(id){
  const g=id?gasolina.find(x=>String(x.id)===String(id)):null;
  if(!g)setTimeout(()=>{try{_gasVehSugerido();}catch(e){}},0);
  const hoy=(typeof fechaHoyGT==='function')?fechaHoyGT():'';
  openMod(g?'Editar carga de combustible':'Nueva carga de combustible',
    `<div class="row"><div><label>Piloto</label><select id="gas-pil" onchange="agregarPilotoEnSelect('gas-pil');_gasVehSugerido()">${_optPilotosMas(g&&g.pilotoId)}</select></div><div><label>Vehículo <span style="font-weight:400;color:var(--muted-2)">(placa / opcional)</span></label><input id="gas-veh" value="${g?escHtml(g.vehiculo||''):''}" placeholder="Ej. P-123ABC"></div></div>
     <div class="row"><div><label>Fecha</label><input id="gas-fecha" type="date" value="${g&&g.fecha?String(g.fecha).slice(0,10):hoy}" onchange="_gasVehSugerido()"></div><div><label>Kilometraje del tablero <span style="font-weight:400;color:var(--muted-2)">(odómetro total)</span></label><input id="gas-km" type="number" step="1" value="${g&&g.kilometraje!=null?g.kilometraje:''}" placeholder="Ej. 251726 (lo que marca el tablero)"></div></div>
     <div class="row"><div><label>Galones</label><input id="gas-gal" type="number" step="0.01" value="${g?(Number(g.galones)||''):''}" placeholder="0.00"></div><div><label>Monto (Q)</label><input id="gas-monto" type="number" step="0.01" value="${g?(Number(g.monto)||''):''}" placeholder="0.00"></div></div>
     <div class="row"><div><label>Nota</label><input id="gas-nota" value="${g?escHtml(g.nota||''):''}"></div><div>${(typeof haymultiempresa==='function'&&haymultiempresa())?`<label>Empresa <span style="font-weight:400;color:var(--muted-2)">(quién la pagó)</span></label><select id="gas-emp">${(empresas||[]).filter(e=>e.activo).map(e=>`<option value="${e.codigo}"${String((g&&g.empresa)||empresaParaNuevo())===e.codigo?' selected':''}>${escHtml(e.nombre)}</option>`).join('')}</select>`:''}</div></div>
     ${g?`<div style="margin-top:4px"><button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="_gasBorrar(${g.id})">Eliminar carga</button></div>`:''}
     <div class="note n-danger" id="gas-err" style="display:none;margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg><span></span></div>`,
    async ()=>{
      const err=m=>{$('#gas-err').style.display='flex';$('#gas-err').querySelector('span').textContent=m;};
      const _pv=$('#gas-pil').value;
      const pilotoId=(_pv&&_pv!=='__nuevo__')?Number(_pv):null;
      const vehiculo=$('#gas-veh').value.trim();
      if(!pilotoId&&!vehiculo){err('Elegí el piloto o escribí el vehículo');return;}
      const monto=Number($('#gas-monto').value)||0;
      const galones=Number($('#gas-gal').value)||0;
      if(monto<=0&&galones<=0){err('Poné al menos los galones o el monto');return;}
      const g0=g||{_nuevo:true};
      g0.pilotoId=pilotoId; g0.vehiculo=vehiculo; g0.fecha=$('#gas-fecha').value||null;
      g0.galones=galones; g0.monto=monto;
      g0.kilometraje=$('#gas-km').value!==''?Number($('#gas-km').value):null;
      g0.nota=$('#gas-nota').value.trim();
      const _empEl=document.getElementById('gas-emp');
      g0.empresa=_empEl?_empEl.value:(g0.empresa||(typeof empresaParaNuevo==='function'?empresaParaNuevo():'SEFE'));
      if(!g0.creadoPor&&typeof currentUser!=='undefined')g0.creadoPor=currentUser;
      const ok=await (typeof guardarGasolina==='function'?guardarGasolina(g0):Promise.resolve(false));
      if(!ok){err('No se pudo guardar. ¿Ya corriste el SQL de Gasolina?');if(!g)g0._nuevo=true;return;}
      if(!g)gasolina.push(g0);
      if(typeof logAudit==='function')logAudit(g?'Gasolina · carga editada':'Gasolina · carga registrada',_gasQuien(g0)+' · '+money(monto));
      closeMod();renderGasolina();toast('✓ Carga guardada',_gasQuien(g0));
    });
}
window.openGasolina=openGasolina;

function _gasBorrar(id){
  const g=(typeof gasolina!=='undefined'?gasolina:[]).find(x=>String(x.id)===String(id)); if(!g)return;
  const _do=async()=>{
    const ok=await (typeof borrarGasolina==='function'?borrarGasolina(id):Promise.resolve(false));
    if(!ok){toast('No se pudo borrar','Intentá de nuevo',true);return;}
    const idx=gasolina.findIndex(x=>String(x.id)===String(id)); if(idx>=0)gasolina.splice(idx,1);
    if(typeof logAudit==='function')logAudit('Gasolina · carga eliminada',_gasQuien(g));
    if(typeof closeMod==='function')closeMod(); renderGasolina();
    toast('✓ Carga eliminada');
  };
  const msg='Se quita la carga del control.';
  if(typeof confirmar==='function')confirmar('¿Eliminar la carga?',msg,'Eliminar',_do);
  else if(confirm('¿Eliminar la carga?'))_do();
}
window._gasBorrar=_gasBorrar;

// ── Reporte de gasolina ────────────────────────────────────
function reporteGasolinaExcel(){ return _reporteGasolina(true); }
function reporteGasolinaPDF(){ return _reporteGasolina(false); }
window.reporteGasolinaExcel=reporteGasolinaExcel; window.reporteGasolinaPDF=reporteGasolinaPDF;
async function _reporteGasolina(excel){
  const lista=deEmpresa(typeof gasolina!=='undefined'?gasolina:[]).slice() // multiempresa
    .sort((a,b)=>_gasQuien(a).localeCompare(_gasQuien(b))||String(a.fecha||'').localeCompare(String(b.fecha||'')));
  if(!lista.length){toast('Sin datos','No hay cargas registradas',true);return;}
  const totGal=lista.reduce((s,g)=>s+(Number(g.galones)||0),0);
  const totQ=lista.reduce((s,g)=>s+(Number(g.monto)||0),0);
  if(excel){
    try{
      const {XLSX,styled}=await _cargarXLSX();
      const marca=(typeof marcaActiva()!=='undefined'&&marcaActiva().membrete)||'SEFE, S.A.';
      const aoa=[[marca],['CONSUMO DE COMBUSTIBLE'],['Generado el '+fdate(new Date())],[],
        ['Fecha','Piloto / vehículo','Galones','Monto','Kilometraje','Rendimiento (km/gal)']];
      lista.forEach(g=>{const r=_gasRendimiento(g);aoa.push([g.fecha?fdate(g.fecha):'',_gasQuien(g),Number(g.galones)||0,Number(g.monto)||0,g.kilometraje!=null?Number(g.kilometraje):'',r!=null?r:'']);});
      aoa.push(['Total','',totGal,totQ,'','']);
      const ws=XLSX.utils.aoa_to_sheet(aoa);
      _estiloExcelHoja(XLSX,ws,{styled,nCols:6,headerRow:4,dataRows:lista.length,moneyCols:[3],totalRow:5+lista.length,brandRow:0,titleRow:1,metaRows:[2]});
      const wb=XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb,ws,'Combustible');
      await descargarXlsx(XLSX,wb,'SEFE-Consumo-combustible.xlsx');
    }catch(e){console.error('Excel gasolina',e);toast('No se pudo exportar','Revisá la conexión',true);}
    return;
  }
  const filas=lista.map(g=>{const r=_gasRendimiento(g);return `<tr>
      <td style="padding:4px 6px;font-size:11px;border-bottom:1px solid #ECEFE3">${g.fecha?fdate(g.fecha):'—'}</td>
      <td style="padding:4px 6px;font-size:11px;border-bottom:1px solid #ECEFE3">${escHtml(_gasQuien(g))}</td>
      <td style="padding:4px 6px;font-size:11px;text-align:right;border-bottom:1px solid #ECEFE3">${Math.round((Number(g.galones)||0)*10)/10}</td>
      <td style="padding:4px 6px;font-size:11px;text-align:right;border-bottom:1px solid #ECEFE3">${money(g.monto)}</td>
      <td style="padding:4px 6px;font-size:11px;text-align:right;border-bottom:1px solid #ECEFE3">${g.kilometraje!=null?Number(g.kilometraje).toLocaleString('es-GT'):'—'}</td>
      <td style="padding:4px 6px;font-size:11px;text-align:right;border-bottom:1px solid #ECEFE3">${r!=null?r+' km/gal':'—'}</td>
    </tr>`;}).join('');
  const kpi=(l,v)=>`<div style="flex:1;border:1px solid #D6DCC9;border-radius:8px;padding:7px 12px"><div style="font-size:9.5px;color:#909584;text-transform:uppercase;letter-spacing:.5px;font-weight:700">${l}</div><div style="font-size:19px;font-weight:800;color:#173916">${v}</div></div>`;
  const body=`<div style="display:flex;gap:10px;margin-bottom:8px">${kpi('Cargas',lista.length)}${kpi('Galones',Math.round(totGal*10)/10)}${kpi('Total',money(totQ))}</div>
    <table style="width:100%;border-collapse:collapse">
      <thead><tr>${['Fecha','Piloto / vehículo','Galones','Monto','Kilometraje','Rend. km/gal'].map((h,i)=>`<th style="padding:4px 6px;font-size:9.5px;text-align:${i>=2?'right':'left'};color:#909584;text-transform:uppercase;letter-spacing:.4px;border-bottom:1px solid #D6DCC9">${h}</th>`).join('')}</tr></thead>
      <tbody>${filas}</tbody>
      <tfoot><tr style="font-weight:700;color:#173916"><td style="padding:5px 6px;border-top:2px solid #173916">Total</td><td style="border-top:2px solid #173916"></td><td style="padding:5px 6px;text-align:right;border-top:2px solid #173916">${Math.round(totGal*10)/10}</td><td style="padding:5px 6px;text-align:right;border-top:2px solid #173916">${money(totQ)}</td><td style="border-top:2px solid #173916"></td><td style="border-top:2px solid #173916"></td></tr></tfoot>
    </table>`;
  _abrirPDF(_pdfShell({titulo:'CONSUMO DE COMBUSTIBLE',subtitulo:'Cargas por piloto / vehículo',orientacion:'portrait',body}));
}

// ── Reportes de gasolina: selector + cortes ────────────────
function reporteGasolinaUI(){
  const fila=(titulo,desc,fn)=>`<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 0;border-bottom:1px solid var(--line)">
      <div><div style="font-weight:600">${titulo}</div><div style="font-size:12px;color:var(--muted)">${desc}</div></div>
      <div style="display:flex;gap:6px;white-space:nowrap">
        <button class="btn btn-ghost btn-sm" onclick="${fn}(false)">PDF</button>
        <button class="btn btn-ghost btn-sm" onclick="${fn}(true)">Excel</button>
      </div></div>`;
  openMod('Reportes de gasolina',
    fila('Detalle de cargas','Todas las cargas con galones, monto, kilometraje y rendimiento.','_reporteGasolina')+
    fila('Resumen por unidad','Total de galones, gasto, km recorridos y rendimiento promedio, por vehículo.','_reporteGasUnidad')+
    fila('Consumo por mes','Galones y gasto mes a mes (con gráfico), para ver la tendencia.','_reporteGasMes'),
    null);
  if($('#m-save'))$('#m-save').style.display='none';
}
window.reporteGasolinaUI=reporteGasolinaUI;

// Agrega por UNIDAD (vehículo/placa): cargas, galones, gasto, km recorridos
// y rendimiento promedio. El kilometraje es del odómetro del VEHÍCULO, así
// que se agrupa por placa — no por piloto (un piloto usa varias unidades).
// Km recorridos y galones-del-rendimiento se cuentan "de carga a carga"
// (tanque a tanque): los km entre dos cargas se atribuyen a los galones de
// la carga que cierra ese tramo.
function _gasResumenUnidad(){
  const por={};
  deEmpresa(typeof gasolina!=='undefined'?gasolina:[]).forEach(g=>{ // multiempresa
    const veh=String(g.vehiculo||'').trim();
    const k=veh?veh.toUpperCase():'—';
    const o=por[k]||(por[k]={unidad:veh||'Sin placa',pilotos:new Set(),cargas:0,galones:0,monto:0,km:0,galRend:0,_lecturas:[]});
    o.cargas++; o.galones+=Number(g.galones)||0; o.monto+=Number(g.monto)||0;
    const pil=g.pilotoId?_batNombrePiloto(g.pilotoId):''; if(pil)o.pilotos.add(pil);
    if(g.kilometraje!=null)o._lecturas.push({km:Number(g.kilometraje),gal:Number(g.galones)||0});
  });
  Object.values(por).forEach(o=>{
    o._lecturas.sort((a,b)=>a.km-b.km);
    for(let i=1;i<o._lecturas.length;i++){const d=o._lecturas[i].km-o._lecturas[i-1].km;if(d>0){o.km+=d;o.galRend+=o._lecturas[i].gal;}}
    o.rend=o.galRend>0?Math.round(o.km/o.galRend*10)/10:null;
    o.pilotos=[...o.pilotos].sort((a,b)=>a.localeCompare(b,'es')).join(', ');
    delete o._lecturas;
  });
  return Object.values(por).sort((a,b)=>a.unidad.localeCompare(b.unidad,'es'));
}
async function _reporteGasUnidad(excel){
  const rows=_gasResumenUnidad();
  if(!rows.length){toast('Sin datos','No hay cargas registradas',true);return;}
  const totGal=rows.reduce((s,r)=>s+r.galones,0), totQ=rows.reduce((s,r)=>s+r.monto,0), totKm=rows.reduce((s,r)=>s+r.km,0);
  if(excel){
    try{
      const {XLSX,styled}=await _cargarXLSX();
      const marca=(typeof marcaActiva()!=='undefined'&&marcaActiva().membrete)||'SEFE, S.A.';
      const aoa=[[marca],['GASOLINA · RESUMEN POR UNIDAD'],['Generado el '+fdate(new Date())],[],
        ['Unidad','Piloto(s)','Galones','Gasto','Km recorridos','Rendimiento (km/gal)']];
      rows.forEach(r=>aoa.push([r.unidad,r.pilotos,Math.round(r.galones*10)/10,r.monto,r.km,r.rend!=null?r.rend:'']));
      aoa.push(['Total','',Math.round(totGal*10)/10,totQ,totKm,'']);
      const ws=XLSX.utils.aoa_to_sheet(aoa);
      _estiloExcelHoja(XLSX,ws,{styled,nCols:6,headerRow:4,dataRows:rows.length,moneyCols:[3],totalRow:5+rows.length,brandRow:0,titleRow:1,metaRows:[2]});
      const wb=XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb,ws,'Por unidad');
      await descargarXlsx(XLSX,wb,'SEFE-Gasolina-por-unidad.xlsx');
    }catch(e){console.error(e);toast('No se pudo exportar','',true);}
    return;
  }
  const filas=rows.map(r=>`<tr>
      <td style="padding:4px 6px;font-size:11px;font-weight:600;border-bottom:1px solid #ECEFE3">${escHtml(r.unidad)}</td>
      <td style="padding:4px 6px;font-size:10.5px;color:#666;border-bottom:1px solid #ECEFE3">${escHtml(r.pilotos||'—')}</td>
      <td style="padding:4px 6px;font-size:11px;text-align:right;border-bottom:1px solid #ECEFE3">${Math.round(r.galones*10)/10}</td>
      <td style="padding:4px 6px;font-size:11px;text-align:right;border-bottom:1px solid #ECEFE3">${money(r.monto)}</td>
      <td style="padding:4px 6px;font-size:11px;text-align:right;border-bottom:1px solid #ECEFE3">${r.km.toLocaleString('es-GT')}</td>
      <td style="padding:4px 6px;font-size:11px;text-align:right;font-weight:700;border-bottom:1px solid #ECEFE3">${r.rend!=null?r.rend+' km/gal':'—'}</td>
    </tr>`).join('');
  const body=`<table style="width:100%;border-collapse:collapse">
      <thead><tr>${['Unidad','Piloto(s)','Galones','Gasto','Km recorridos','Rendimiento'].map((h,i)=>`<th style="padding:4px 6px;font-size:9.5px;text-align:${i>1?'right':'left'};color:#909584;text-transform:uppercase;letter-spacing:.4px;border-bottom:1px solid #D6DCC9">${h}</th>`).join('')}</tr></thead>
      <tbody>${filas}</tbody>
      <tfoot><tr style="font-weight:700;color:#173916"><td style="padding:5px 6px;border-top:2px solid #173916" colspan="2">Total</td><td style="padding:5px 6px;text-align:right;border-top:2px solid #173916">${Math.round(totGal*10)/10}</td><td style="padding:5px 6px;text-align:right;border-top:2px solid #173916">${money(totQ)}</td><td style="padding:5px 6px;text-align:right;border-top:2px solid #173916">${totKm.toLocaleString('es-GT')}</td><td style="border-top:2px solid #173916"></td></tr></tfoot>
    </table>`;
  _abrirPDF(_pdfShell({titulo:'GASOLINA · RESUMEN POR UNIDAD',subtitulo:'Galones, gasto y rendimiento por vehículo',orientacion:'portrait',body}));
}
window._reporteGasUnidad=_reporteGasUnidad;

// Agrega por mes: galones y gasto.
function _gasPorMes(){
  const por={};
  deEmpresa(typeof gasolina!=='undefined'?gasolina:[]).forEach(g=>{ // multiempresa
    const m=String(g.fecha||'').slice(0,7); if(!m)return;
    const o=por[m]||(por[m]={mes:m,galones:0,monto:0});
    o.galones+=Number(g.galones)||0; o.monto+=Number(g.monto)||0;
  });
  const MES=['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];
  return Object.values(por).sort((a,b)=>a.mes.localeCompare(b.mes))
    .map(o=>Object.assign(o,{label:MES[(+o.mes.slice(5,7))-1]+' '+o.mes.slice(0,4)}));
}
async function _reporteGasMes(excel){
  const meses=_gasPorMes();
  if(!meses.length){toast('Sin datos','No hay cargas registradas',true);return;}
  const totGal=meses.reduce((s,m)=>s+m.galones,0), totQ=meses.reduce((s,m)=>s+m.monto,0);
  if(excel){
    try{
      const {XLSX,styled}=await _cargarXLSX();
      const marca=(typeof marcaActiva()!=='undefined'&&marcaActiva().membrete)||'SEFE, S.A.';
      const aoa=[[marca],['GASOLINA · CONSUMO POR MES'],['Generado el '+fdate(new Date())],[],['Mes','Galones','Gasto']];
      meses.forEach(m=>aoa.push([m.label,Math.round(m.galones*10)/10,m.monto]));
      aoa.push(['Total',Math.round(totGal*10)/10,totQ]);
      const ws=XLSX.utils.aoa_to_sheet(aoa);
      _estiloExcelHoja(XLSX,ws,{styled,nCols:3,headerRow:4,dataRows:meses.length,moneyCols:[2],totalRow:5+meses.length,brandRow:0,titleRow:1,metaRows:[2]});
      const wb=XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb,ws,'Por mes');
      await descargarXlsx(XLSX,wb,'SEFE-Gasolina-por-mes.xlsx');
    }catch(e){console.error(e);toast('No se pudo exportar','',true);}
    return;
  }
  const maxQ=Math.max(1,...meses.map(m=>m.monto));
  const barras=meses.map(m=>`<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;min-width:0">
      <div style="font-size:9px;color:#666B5C;margin-bottom:2px">${money(m.monto)}</div>
      <div style="width:60%;max-width:34px;background:#173916;border-radius:4px 4px 0 0;height:${Math.max(2,Math.round(m.monto/maxQ*120))}px"></div>
      <div style="font-size:9px;color:#333;margin-top:3px;white-space:nowrap">${m.label}</div></div>`).join('');
  const filas=meses.map(m=>`<tr>
      <td style="padding:4px 6px;font-size:11px;border-bottom:1px solid #ECEFE3">${m.label}</td>
      <td style="padding:4px 6px;font-size:11px;text-align:right;border-bottom:1px solid #ECEFE3">${Math.round(m.galones*10)/10}</td>
      <td style="padding:4px 6px;font-size:11px;text-align:right;border-bottom:1px solid #ECEFE3">${money(m.monto)}</td>
    </tr>`).join('');
  const body=`<div style="display:flex;align-items:flex-end;gap:8px;height:150px;padding:6px 0 0;border-bottom:1px solid #D6DCC9;margin-bottom:12px">${barras}</div>
    <table style="width:100%;border-collapse:collapse">
      <thead><tr>${['Mes','Galones','Gasto'].map((h,i)=>`<th style="padding:4px 6px;font-size:9.5px;text-align:${i?'right':'left'};color:#909584;text-transform:uppercase;letter-spacing:.4px;border-bottom:1px solid #D6DCC9">${h}</th>`).join('')}</tr></thead>
      <tbody>${filas}</tbody>
      <tfoot><tr style="font-weight:700;color:#173916"><td style="padding:5px 6px;border-top:2px solid #173916">Total</td><td style="padding:5px 6px;text-align:right;border-top:2px solid #173916">${Math.round(totGal*10)/10}</td><td style="padding:5px 6px;text-align:right;border-top:2px solid #173916">${money(totQ)}</td></tr></tfoot>
    </table>`;
  _abrirPDF(_pdfShell({titulo:'GASOLINA · CONSUMO POR MES',subtitulo:'Galones y gasto mes a mes',orientacion:'portrait',body}));
}
window._reporteGasMes=_reporteGasMes;
