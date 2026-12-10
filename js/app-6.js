// Recibir mercadería de una orden de compra. Se puede recibir en TODOS los
// cargamentos que haga falta: mientras quede algo pendiente, la orden sigue en
// "Parcial" y el botón Recibir sigue disponible.
// "Llega ahora" arranca en 0 (antes venía lleno con todo lo pendiente, y en la
// 2.ª recepción, al cambiar solo lo que llegó y dejar lo demás como venía, se
// recibía TODO y la orden se cerraba: por eso "solo dejaba 2 recepciones").
function openRecibir(id){
  const c=compras.find(x=>x.id===id); if(!c)return;
  if(c.estadoRecepcion==='recibida'){toast('Orden ya recibida completa','CMP-'+padn(c.id)+' no tiene nada pendiente',true);return;}
  const _e=s=>(typeof escHtml==='function'?escHtml(s):String(s==null?'':s));
  const _fh=f=>{try{return (typeof fdatehora==='function')?fdatehora(new Date(f)):fdate(f);}catch(e){return fdate(f);}};
  // Recepciones anteriores, agrupadas por momento (cada cargamento)
  const hist={};
  c.items.forEach(it=>(it.recepciones||[]).forEach(r=>{
    const k=String(r.fecha||'').slice(0,19); // una recepción = un mismo segundo (las viejas guardaban la hora por producto)
    (hist[k]=hist[k]||{fecha:r.fecha,por:r.recibidoPor,lineas:[]}).lineas.push(_e(it.nombre||it.codigo)+' × <b>'+r.cantidad+'</b>');
  }));
  const histArr=Object.values(hist).sort((x,y)=>String(x.fecha).localeCompare(String(y.fecha)));
  const histHTML=histArr.length?`<div style="background:var(--surface-2);border:1px solid var(--line);border-radius:10px;padding:9px 12px;margin-bottom:12px;font-size:12px">
      <div style="font-weight:700;margin-bottom:4px">Recepciones anteriores (${histArr.length})</div>
      ${histArr.map((h,i)=>`<div style="margin:3px 0"><b>${i+1}.</b> ${_fh(h.fecha)}${h.por?' · '+_e(h.por):''} — ${h.lineas.join(', ')}</div>`).join('')}
    </div>`:'';
  const filas=c.items.map((it,i)=>{
    const pend=Math.max(0,(Number(it.cantidad)||0)-(Number(it.recibido)||0));
    const prod=productos.find(x=>x.id===it.id);const esCaja=prod&&prod.tipoEmpaque==='caja_unidad';
    return `<div class="li" style="grid-template-columns:1fr 62px 62px 62px 84px">
       <div><div class="nm">${_e(it.nombre)}${esCaja?' <span class="badge b-info" style="font-size:9px">en cajas</span>':''}</div><div class="sk">${_e(it.codigo)}</div></div>
       <div class="num" style="text-align:center">${it.cantidad}</div>
       <div class="num" style="text-align:center;color:var(--muted)">${it.recibido||0}</div>
       <div class="num" style="text-align:center;font-weight:700;color:${pend?'var(--warn)':'var(--ok)'}">${pend||'✓'}</div>
       ${pend?`<input type="number" min="0" max="${pend}" value="0" data-i="${i}" data-pend="${pend}" class="rec-in" style="text-align:center" oninput="_recResumen()">`:'<div style="text-align:center;font-size:11px;color:var(--ok)">completo</div>'}
     </div>`;}).join('');
  openMod('Recibir mercadería · CMP-'+padn(c.id),
    `<p style="font-size:12.5px;color:var(--muted);margin-bottom:12px">${_e(c.proveedorNombre)} · Indicá cuánto llega en <b>este</b> cargamento. Lo que no llegue queda pendiente y lo recibís en el próximo.</p>
     ${histHTML}
     <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">
       <button class="btn btn-ghost btn-sm" type="button" onclick="_recLlenar(true)">Llenar con todo lo pendiente</button>
       <button class="btn btn-ghost btn-sm" type="button" onclick="_recLlenar(false)">Poner todo en 0</button>
     </div>
     <div class="li head" style="grid-template-columns:1fr 62px 62px 62px 84px"><span>Producto</span><span>Pedido</span><span>Recibido</span><span>Falta</span><span>Llega ahora</span></div>
     ${filas}
     <label style="display:flex;gap:8px;align-items:flex-start;margin-top:12px;font-size:12.5px;cursor:pointer;font-weight:400">
       <input type="checkbox" id="rec-cerrar" onchange="_recResumen()" style="width:auto;margin-top:2px">
       <span>Lo que falta <b>ya no va a llegar</b> (el proveedor mandó menos y ya lo facturó): <b>cerrar la orden con lo recibido</b>.</span>
     </label>
     <div id="rec-resumen" style="margin-top:10px;font-size:12.5px;border-radius:8px;padding:8px 11px;background:var(--surface-2)"></div>`,
    ()=>{let algo=false,n=0;
      const _ahora=new Date().toISOString(); // misma hora para todos los productos de ESTA recepción
      document.querySelectorAll('#m-body .rec-in').forEach(inp=>{const i=Number(inp.dataset.i);let q=Number(inp.value)||0;const it=c.items[i];const pend=Math.max(0,it.cantidad-(it.recibido||0));if(q>pend)q=pend;if(q<0)q=0;
        if(q>0){const p=productos.find(x=>x.id===it.id);
          if(p){
            // Ajuste SEGURO (atómico): suma en la base en vez de pisar el stock
            // completo; así una venta simultánea no se pierde.
            const campo=(p.tipoEmpaque==='caja_unidad')?'stockCajas':'stock';
            p[campo]=(Number(p[campo])||0)+q;
            if(typeof ajustarStockDB==='function')ajustarStockDB(p,q,campo);
            else if(typeof guardarProducto==='function')guardarProducto(p);
          }
          it.recibido=(it.recibido||0)+q;
          // Registrar quién y cuándo recibió (historial de recepciones para el cardex)
          it.recepciones=it.recepciones||[];
          it.recepciones.push({cantidad:q,fecha:_ahora,recibidoPor:currentUser});
          algo=true;n++;}});
      const _cerrar=!!($('#rec-cerrar')&&$('#rec-cerrar').checked);
      if(!algo&&!_cerrar){toast('No ingresaste cantidades a recibir','Poné cuánto llegó de cada producto en este cargamento',true);return;}
      if(!algo&&_cerrar&&!recRecibido(c)){toast('No se puede cerrar sin nada recibido','Si no llegó nada, eliminá la orden',true);return;}
      const totRec=recRecibido(c),totPed=recTotal(c);
      c.estadoRecepcion=totRec>=totPed?'recibida':'parcial';
      // Cerrar con lo recibido: lo pendiente se cancela y la orden queda por lo que llegó.
      let _cierre=null;
      if(_cerrar&&c.estadoRecepcion==='parcial')_cierre=_cerrarCompraConRecibido(c,'Cerrada al recibir: lo pendiente ya no llega');
      const nRec=histArr.length+(algo?1:0);
      closeMod();renderCompras();renderProd();
      if(_cierre)toast('✓ Orden cerrada con lo recibido','CMP-'+padn(c.id)+' · nuevo total '+money(c.total)+' · se cancelaron '+_cierre.cancelado+' u.');
      else toast('✓ Recepción '+nRec+' registrada',c.estadoRecepcion==='recibida'?'Orden completa · inventario actualizado':('Inventario actualizado · queda pendiente '+(totPed-totRec)+' u.'));
      if(algo)logAudit('Mercadería recibida','CMP-'+padn(c.id)+' · '+c.proveedorNombre+' · recepción '+nRec+' · '+n+' producto'+(n!==1?'s':'')+(_cierre?' · orden cerrada con lo recibido':(c.estadoRecepcion==='recibida'?' · orden completa':' · queda pendiente '+(totPed-totRec))));
      if(typeof guardarCompra==='function')guardarCompra(c);});
  $('#m-save').textContent='Registrar recepción';
  window._recCompra=c;
  _recResumen();
}
// Llena "Llega ahora" con todo lo pendiente (o lo pone en 0).
function _recLlenar(todo){document.querySelectorAll('#m-body .rec-in').forEach(inp=>{inp.value=todo?inp.dataset.pend:'0';});_recResumen();}
window._recLlenar=_recLlenar;
// Resumen en vivo: cuánto entra ahora y si la orden queda completa o pendiente.
function _recResumen(){
  const box=document.getElementById('rec-resumen'); if(!box)return;
  let ahora=0,falta=0,prodsPend=0;
  document.querySelectorAll('#m-body .rec-in').forEach(inp=>{
    const pend=Number(inp.dataset.pend)||0; let q=Math.min(Math.max(Number(inp.value)||0,0),pend);
    ahora+=q; if(pend-q>0){falta+=pend-q;prodsPend++;}
  });
  const cerrar=!!(document.getElementById('rec-cerrar')||{}).checked;
  const c=window._recCompra;
  if(cerrar&&c){
    // Total nuevo = lo ya recibido + lo que entra ahora, al costo de cada línea
    let nuevo=0;
    document.querySelectorAll('#m-body .rec-in').forEach(inp=>{const it=c.items[Number(inp.dataset.i)];const pend=Number(inp.dataset.pend)||0;const q=Math.min(Math.max(Number(inp.value)||0,0),pend);nuevo+=((Number(it.recibido)||0)+q)*(Number(it.costo)||0);});
    c.items.forEach(it=>{if(Math.max(0,(Number(it.cantidad)||0)-(Number(it.recibido)||0))===0)nuevo+=(Number(it.cantidad)||0)*(Number(it.costo)||0);});
    box.style.color='#7A4A07';
    box.innerHTML=(ahora?'Entran <b>'+ahora+'</b> u. ':'')+'La orden se <b>cierra con lo recibido</b>: se cancelan <b>'+falta+'</b> u. que no llegaron. Total de la orden: <s>'+money(c.total)+'</s> → <b>'+money(Math.round(nuevo*100)/100)+'</b>.';
    return;
  }
  if(!ahora){box.style.color='var(--muted)';box.innerHTML='Todavía no indicaste cantidades para este cargamento.';return;}
  if(!falta){box.style.color='var(--ok)';box.innerHTML='Con esta recepción entran <b>'+ahora+'</b> u. y la orden queda <b>COMPLETA</b>.';return;}
  box.style.color='#7A4A07';box.innerHTML='Con esta recepción entran <b>'+ahora+'</b> u. Queda <b>pendiente '+falta+' u.</b> en '+prodsPend+' producto'+(prodsPend!==1?'s':'')+' para el próximo cargamento.';
}
window._recResumen=_recResumen;

// Cierra una orden PARCIAL con lo recibido: cada línea queda con pedido =
// recibido (se guarda la cantidad original en cantidadOriginal), el total se
// recalcula y la orden pasa a "Recibida", lista para registrar la factura del
// proveedor por lo que realmente llegó. No toca inventario (lo recibido ya
// entró). Devuelve {cancelado, totalAntes}.
function _cerrarCompraConRecibido(c,motivo){
  const totalAntes=Number(c.total)||0; let cancelado=0; const det=[];
  c.items.forEach(it=>{
    const rec=Number(it.recibido)||0, ped=Number(it.cantidad)||0;
    if(rec<ped){
      if(it.cantidadOriginal==null)it.cantidadOriginal=ped;
      cancelado+=ped-rec; det.push((it.nombre||it.codigo)+' '+ped+'→'+rec);
      it.cantidad=rec;
    }
  });
  c.total=Math.round(c.items.reduce((s,it)=>s+(Number(it.cantidad)||0)*(Number(it.costo)||0),0)*100)/100;
  c.estadoRecepcion='recibida';
  logAudit('Orden de compra · cerrada con lo recibido','CMP-'+padn(c.id)+' · '+c.proveedorNombre+' · '+det.join(', ')+' · total '+money(totalAntes)+' → '+money(c.total)+' · motivo: '+motivo);
  return {cancelado,totalAntes};
}
function openCerrarCompra(id){
  const c=compras.find(x=>x.id===id); if(!c)return;
  if(c.estadoRecepcion!=='parcial'){toast('Solo órdenes en recepción parcial',c.estadoRecepcion==='pendiente'?'No ha llegado nada: si no va a llegar, eliminá la orden':'La orden ya está completa',true);return;}
  const _e=s=>(typeof escHtml==='function'?escHtml(s):String(s==null?'':s));
  let nuevo=0,cancel=0;
  const filas=c.items.map(it=>{
    const rec=Number(it.recibido)||0, ped=Number(it.cantidad)||0, can=Math.max(0,ped-rec);
    nuevo+=rec*(Number(it.costo)||0); cancel+=can;
    return `<tr><td>${_e(it.nombre||it.codigo)}</td><td class="num">${ped}</td><td class="num">${rec}</td><td class="num" style="color:${can?'var(--danger)':'var(--muted)'}">${can?'−'+can:'—'}</td></tr>`;
  }).join('');
  nuevo=Math.round(nuevo*100)/100;
  openMod('Cerrar con lo recibido · CMP-'+padn(c.id),
    `<p style="font-size:12.5px;color:var(--muted);margin-bottom:10px">${_e(c.proveedorNombre)} · Lo que falta <b>ya no va a llegar</b>. La orden queda por lo recibido y lista para registrar la factura del proveedor.</p>
     <table style="width:100%;font-size:12.5px"><thead><tr><th>Producto</th><th class="num">Pedido</th><th class="num">Recibido</th><th class="num">Se cancela</th></tr></thead><tbody>${filas}</tbody></table>
     <div style="margin:12px 0;font-size:13px">Total de la orden: <s>${money(c.total)}</s> → <b>${money(nuevo)}</b> · se cancelan <b>${cancel}</b> u.</div>
     <label>Motivo (obligatorio)</label><input id="cc-motivo" placeholder="Ej. el proveedor mandó 50 de 60 y ya facturó eso" style="width:100%">
     <div class="note n-danger" id="cc-err" style="display:none;margin-top:10px;margin-bottom:0"><span>Escribí el motivo</span></div>`,
    ()=>{
      const mot=($('#cc-motivo').value||'').trim();
      if(!mot){$('#cc-err').style.display='flex';return;}
      const r=_cerrarCompraConRecibido(c,mot);
      closeMod();renderCompras();
      toast('✓ Orden cerrada con lo recibido','CMP-'+padn(c.id)+' · nuevo total '+money(c.total)+' · se cancelaron '+r.cancelado+' u.');
      if(typeof guardarCompra==='function')guardarCompra(c);
    });
  $('#m-save').textContent='Cerrar la orden';
}
window.openCerrarCompra=openCerrarCompra;
window.openRecibir=openRecibir;
function openFacturaProv(id){
  const c=compras.find(x=>x.id===id);const hoy=fechaHoyGT();
  const prov=proveedores.find(p=>p.id===c.proveedorId);
  openMod('Registrar factura del proveedor · CMP-'+padn(c.id),
    `<p style="font-size:12.5px;color:var(--muted);margin-bottom:14px">${c.proveedorNombre} · Total: <b style="color:var(--ink)">${money(c.total)}</b></p>
     <div class="row"><div><label>No. de factura del proveedor</label><input id="fp-doc" placeholder="FACT-…"></div><div><label>Fecha</label><input id="fp-fecha" type="date" value="${hoy}"></div></div>
     <div class="row"><div><label>Forma de pago</label><select id="fp-pago"><option value="contado">Contado (pagada)</option><option value="credito" ${prov.diasCredito>0?'selected':''}>Crédito</option></select></div><div id="fp-dias-wrap" style="${prov.diasCredito>0?'':'display:none'}"><label>Días de crédito</label><input id="fp-dias" type="number" value="${prov.diasCredito||30}"></div></div>
     <div class="row" id="fp-cuenta-wrap" style="${prov.diasCredito>0?'display:none':''}">${selectorCuentaBancoHTML('fp-cuenta','¿De qué cuenta salió el dinero? (contado)',(cuentasActivasBanco(c.empresa||'SEFE')[0]||{}).id,c.empresa||'SEFE')}</div>`,
    ()=>{const tipoPago=$('#fp-pago').value;const dias=Number($('#fp-dias').value)||0;const fechaF=$('#fp-fecha').value?new Date($('#fp-fecha').value+'T12:00:00').toISOString():new Date().toISOString();
      const cuentaContado=tipoPago==='contado'?($('#fp-cuenta')?.value||null):null;
      Object.assign(c,{facturada:true,docProv:$('#fp-doc').value||'—',tipoPago,diasCredito:tipoPago==='credito'?dias:0,
        vencimiento:tipoPago==='credito'?new Date(new Date(fechaF).getTime()+dias*86400000).toISOString():null,
        abonos:tipoPago==='contado'?[{fecha:fechaF.slice(0,10),monto:c.total,metodo:'Contado',referencia:($('#fp-doc').value||null),cuentaBancoId:cuentaContado,registradoPor:currentUser,registradoEl:new Date().toISOString(),anulado:false,empresa:c.empresa||empresaParaNuevo()}]:[]});
      // El abono de contado vive en pagos_proveedor: si no se guarda ahí, se pierde al recargar
      if(tipoPago==='contado'&&c.abonos[0]&&typeof guardarPagoProveedor==='function')guardarPagoProveedor(c.id,c.abonos[0]);
      // Contado con cuenta: salida de banco + póliza de cheque, igual que "Registrar pago".
      // Antes el contado no generaba ni movimiento ni póliza.
      if(tipoPago==='contado'&&cuentaContado&&typeof registrarMovimientoBanco==='function'){
        registrarMovimientoBanco({cuentaId:cuentaContado,tipo:'salida',monto:c.total,
          concepto:a.metodo==='Contado'?('Pago contado · '+c.proveedorNombre+(c.docProv&&c.docProv!=='—'?(' · '+c.docProv):'')):('Pago a '+c.proveedorNombre+' · '+(a.noRecibo||'')),
          categoria:'proveedor',origen:'pago_proveedor',origenId:c.id,referencia:(a.metodo==='Contado'?c.docProv:a.referencia)||null,
          fecha:fechaF.slice(0,10),beneficiario:c.proveedorNombre});
      }
      closeMod();renderCompras();
      toast('✓ Factura registrada',tipoPago==='credito'?('Cuenta por pagar · vence en '+dias+' días'):('Pagada de contado'+(cuentaContado?' · con movimiento de banco':'')));
      logAudit('Factura de proveedor','CMP-'+padn(c.id)+' · '+c.proveedorNombre+' · '+tipoPago+(cuentaContado?' · con movimiento de banco':''));
      if(typeof guardarCompra==='function')guardarCompra(c);});
  setTimeout(()=>{const s=$('#fp-pago');if(s)s.onchange=()=>{const cred=s.value==='credito';$('#fp-dias-wrap').style.display=cred?'block':'none';const cw=$('#fp-cuenta-wrap');if(cw)cw.style.display=cred?'none':'';};},0);
}
window.openFacturaProv=openFacturaProv;
let _ppProv='';
let _ppEstados=new Set(),_ppPeriodo='',_ppExport=[],_ppFilterOpen=false;
let _ppTab='deuda',_ppPagosExport=[];
function setPpTab(v){_ppTab=v;renderPorPagar();}
window.setPpTab=setPpTab;
function setPpProv(v){_ppProv=v;renderPorPagar();}
window.setPpProv=setPpProv;
function togglePpEstado(v){if(_ppEstados.has(v))_ppEstados.delete(v);else _ppEstados.add(v);renderPorPagar();}
window.togglePpEstado=togglePpEstado;
function togglePpFilter(){_ppFilterOpen=!_ppFilterOpen;renderPorPagar();}
window.togglePpFilter=togglePpFilter;
function setPpPeriodo(v){_ppPeriodo=v;renderPorPagar();}
window.setPpPeriodo=setPpPeriodo;
function ppEnPeriodo(fecha){
  if(!_ppPeriodo)return true;
  const f=(typeof _fechaDe==='function')?_fechaDe(fecha):new Date(fecha); if(!f||isNaN(f))return true;
  const hoy=new Date(fechaHoyGT()+'T00:00:00');const y=hoy.getFullYear(),m=hoy.getMonth();
  if(_ppPeriodo==='mes')return f>=new Date(y,m,1);
  if(_ppPeriodo==='mesant')return f>=new Date(y,m-1,1)&&f<new Date(y,m,1);
  if(_ppPeriodo==='2m')return f>=new Date(y,m-1,1);
  if(_ppPeriodo==='3m')return f>=new Date(y,m-2,1);
  return true;
}
function renderPorPagar(){
  // Pestañas: "Por pagar" (deuda) y "Pagos realizados" (pagos a proveedores)
  const tabsEl=$('#pp-tabs');
  if(tabsEl)tabsEl.querySelectorAll('.ct-tab').forEach(b=>b.classList.toggle('on',b.dataset.t===_ppTab));
  if(_ppTab==='pagos'){ renderPpPagos(); return; }
  const _dw=$('#pp-deuda-wrap'),_pw=$('#pp-pagos-wrap'),_tt=$('#pp-title');
  if(_dw)_dw.style.display=''; if(_pw)_pw.style.display='none'; if(_tt)_tt.textContent='Cuentas por pagar';
  // Excluye compras anuladas (antes aparecían como deuda)
  const todas=deEmpresa(compras).map(c=>({c,...apInfo(c)})).filter(x=>x.c.facturada&&x.c.tipoPago==='credito'&&!x.c.anulado); // multiempresa
  // Filtro por proveedor
  const provIds=[...new Set(todas.map(x=>x.c.proveedorId))];
  const opts=provIds.map(id=>{const p=proveedores.find(v=>v.id===id);return {v:String(id),l:(p&&p.nombre)||'Sin proveedor'};}).sort((a,b)=>a.l.localeCompare(b.l,'es'));
  const fil=$('#pp-filtros');
  if(fil)fil.innerHTML=`<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
    <select onchange="setPpProv(this.value)" style="font-size:12.5px;padding:6px 10px;max-width:220px"><option value="">Todos los proveedores</option>${opts.map(o=>`<option value="${o.v}"${_ppProv===o.v?' selected':''}>${o.l}</option>`).join('')}</select>
    <div style="position:relative">
      <button class="btn btn-ghost btn-sm" onclick="togglePpFilter()"><svg viewBox="0 0 24 24" style="width:15px;height:15px" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/></svg>Filtrar${_ppEstados.size?' ('+_ppEstados.size+')':''}</button>
      <div style="display:${_ppFilterOpen?'block':'none'};position:absolute;top:100%;left:0;z-index:50;margin-top:4px;background:var(--surface);border:1px solid var(--line);border-radius:10px;box-shadow:var(--shadow-lg);padding:6px;min-width:180px">${[['vencido','Vencido'],['pendiente','Pendiente'],['parcial','Parcial'],['pagado','Pagado']].map(([v,l])=>`<label style="display:flex;align-items:center;gap:8px;padding:6px 8px;font-size:13px;cursor:pointer;border-radius:6px">
        <input type="checkbox" ${_ppEstados.has(v)?'checked':''} onchange="togglePpEstado('${v}')" style="width:auto;margin:0">${l}</label>`).join('')}</div>
    </div>
    <select onchange="setPpPeriodo(this.value)" style="font-size:12.5px;padding:6px 10px;max-width:180px"><option value="">Todo el tiempo</option>${[['mes','Este mes'],['mesant','Mes anterior'],['2m','Últimos 2 meses'],['3m','Últimos 3 meses']].map(([v,l])=>`<option value="${v}"${_ppPeriodo===v?' selected':''}>${l}</option>`).join('')}</select>
    ${canRegistrarAbono()?`<button class="btn btn-primary btn-sm" onclick="openPagoVariasProv(_ppProv)"><svg viewBox="0 0 24 24" style="width:15px;height:15px" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>Pagar varias facturas</button>`:''}
    <button class="btn btn-ghost btn-sm" onclick="exportarPorPagarExcel()"><svg viewBox="0 0 24 24" style="width:15px;height:15px" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>Excel</button>
  </div>`;
  let info=_ppProv?todas.filter(x=>String(x.c.proveedorId)===String(_ppProv)):todas;
  if(_ppEstados.size)info=info.filter(x=>_ppEstados.has(x.vencido?'vencido':x.estado));
  if(_ppPeriodo)info=info.filter(x=>ppEnPeriodo(x.c.fecha));
  const porPagar=info.reduce((s,x)=>s+Math.max(0,x.saldo),0);
  const vencidoM=info.filter(x=>x.vencido).reduce((s,x)=>s+x.saldo,0);
  const pend=info.filter(x=>x.saldo>0.001).length;
  const provs=new Set(info.filter(x=>x.saldo>0.001).map(x=>x.c.proveedorId)).size;
  const k=[
    {ic:'i-warn',svg:'<path d="M20 12V8H6a2 2 0 0 1 0-4h12v4"/><path d="M4 6v12a2 2 0 0 0 2 2h14v-4"/>',lbl:'Total por pagar',val:money(porPagar),sub:pend+' facturas pendientes'},
    {ic:'i-green',svg:'<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/>',lbl:'Vencido',val:money(vencidoM),sub:'pagos atrasados'},
    {ic:'i-blue',svg:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',lbl:'Compras a crédito',val:info.length,sub:'activas'},
    {ic:'i-lime',svg:'<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>',lbl:'Proveedores con saldo',val:provs,sub:'con deuda'},
  ];
  $('#pp-kpis').innerHTML=k.map(x=>`<div class="kpi"><div class="ic ${x.ic}"><svg viewBox="0 0 24 24" stroke="currentColor">${x.svg}</svg></div><div class="k-lbl">${x.lbl}</div><div class="k-val num">${x.val}</div><div class="k-sub">${x.sub}</div></div>`).join('');
  $('#pp-empty').style.display=info.length?'none':'block';
  const EST={pagado:['Pagado','b-ok'],parcial:['Parcial','b-info'],pendiente:['Pendiente','b-warn']};
  const infoOrd=info.slice().sort((a,b)=>(b.vencido?1:0)-(a.vencido?1:0));
  _ppExport=infoOrd.map(x=>({Compra:'CMP-'+padn(x.c.id),Factura:x.c.docProv||'',Proveedor:x.c.proveedorNombre,Fecha:fdate(x.c.fecha),Vence:fdate(x.c.vencimiento),Total:x.c.total,Abonado:x.abon,Saldo:x.saldo,Estado:x.vencido?'Vencido':({pagado:'Pagado',parcial:'Parcial',pendiente:'Pendiente'})[x.estado]}));
  $('#t-pp').innerHTML=infoOrd.map(x=>{const c=x.c;const [en,ec]=x.vencido?['Vencido','b-danger']:EST[x.estado];
    let acts=`<button class="btn btn-ghost btn-sm" onclick="verCompra(${c.id})">Ver</button>`;
    if((c.abonos||[]).filter(a=>!a.anulado).length)acts=`<button class="btn btn-ghost btn-sm" onclick="histPagosProv(${c.id})">Historial</button>`+acts;
    if(x.saldo>0.001&&canRegistrarAbono())acts=`<button class="btn btn-primary btn-sm" onclick="openAbonoProv(${c.id})">Registrar pago</button>`+acts;
    return `<tr><td style="font-weight:600">CMP-${padn(c.id)}</td><td style="font-weight:600;color:var(--blue)">${c.docProv||'—'}</td><td>${c.proveedorNombre}</td><td style="color:var(--muted)">${fdate(c.fecha)}</td><td style="color:${x.vencido?'var(--danger)':'var(--muted)'};font-weight:${x.vencido?'600':'400'}">${fdate(c.vencimiento)}</td><td class="num">${money(c.total)}</td><td class="num" style="color:var(--ok)">${money(x.abon)}</td><td class="num" style="font-weight:700">${money(x.saldo)}</td><td><span class="badge ${ec}">${en}</span></td><td><div class="acts">${acts}</div></td></tr>`;
  }).join('');
  enhanceTable('t-pp');
}
function _metodoLblProv(m){
  if(!m)return '—';
  const M={efectivo:'Efectivo',cheque:'Cheque',transferencia:'Transferencia',deposito:'Depósito',tarjeta:'Tarjeta'};
  return M[m]||(String(m).charAt(0).toUpperCase()+String(m).slice(1));
}
// ══════════ COMPROBANTES DE EGRESO (varias facturas, un solo pago) ══════════
// Cuando con UN cheque/transferencia se pagan varias facturas de un proveedor,
// cada factura lleva su propio pago, pero todos comparten el mismo No. de
// comprobante de egreso. La clave que los une: mismo proveedor + mismo
// comprobante + misma fecha + misma cuenta. Sin comprobante → pago suelto.
function _normEG(s){return String(s||'').trim().toUpperCase();}
function _clavePagoProv(c,a){
  const r=_normEG(a&&a.noRecibo);
  if(!r||r==='—'||r==='-'||(a&&a.esCierre))return null;
  const cta=a.cuentaBancoId?String(Number(a.cuentaBancoId)):'';
  return [c.proveedorId||'',r,String(a.fecha||'').slice(0,10),cta].join('|');
}
// Todos los pagos (no anulados) que salieron en el mismo comprobante que (c,a).
function _grupoPagoProv(c,a){
  const solo=[{c,a,idx:(c.abonos||[]).indexOf(a)}];
  const k=_clavePagoProv(c,a);
  if(!k)return solo;
  const out=[];
  compras.forEach(x=>{
    if(String(x.proveedorId)!==String(c.proveedorId))return;
    (x.abonos||[]).forEach((b,idx)=>{ if(!b.anulado&&_clavePagoProv(x,b)===k)out.push({c:x,a:b,idx}); });
  });
  return out.length?out:solo;
}
window._grupoPagoProv=_grupoPagoProv;
// El movimiento de banco ÚNICO de un comprobante (salida por el total).
// Null si no hay (p.ej. pagos viejos registrados uno por uno, cada uno con el suyo).
function _movDeGrupoProv(items){
  if(typeof movimientosBanco==='undefined'||!items.length)return null;
  const a0=items[0].a; if(!a0.cuentaBancoId)return null;
  const cta=Number(a0.cuentaBancoId);
  const ids=new Set(items.map(x=>Number(x.c.id)));
  const total=items.reduce((s,x)=>s+Number(x.a.monto||0),0);
  return movimientosBanco.find(m=>!m.anulado&&m.origen==='pago_proveedor'&&ids.has(Number(m.origenId))&&Number(m.cuentaId)===cta&&Math.abs(Number(m.monto)-total)<0.01)||null;
}
// Próximo comprobante de egreso: el mayor EG-#### ya usado (aunque esté
// anulado) + 1. Antes se contaban los pagos, y al anular uno se repetía número.
function _sugerirEgreso(){
  let max=0;
  compras.forEach(x=>(x.abonos||[]).forEach(b=>{const m=/^EG-?0*(\d+)$/i.exec(String(b.noRecibo||'').trim());if(m)max=Math.max(max,parseInt(m[1],10));}));
  return 'EG-'+String(max+1).padStart(4,'0');
}
function _escPP(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');}
function _docCompra(c){return c.docProv||('CMP-'+padn(c.id));}

let _ppBuscar='',_ppGrupos=[],_ppGruposVis=[];
// Pestaña "Pagos realizados": un renglón por COMPROBANTE (si un cheque pagó
// 3 facturas, sale una sola fila con las 3), con buscador.
function renderPpPagos(){
  const _dw=$('#pp-deuda-wrap'),_pw=$('#pp-pagos-wrap'),_tt=$('#pp-title');
  if(_dw)_dw.style.display='none'; if(_pw)_pw.style.display=''; if(_tt)_tt.textContent='Pagos realizados a proveedores';
  // Aplanar los abonos (pagos) de las compras no anuladas de la empresa activa
  const comprasEmp=deEmpresa(compras).filter(c=>!c.anulado); // multiempresa
  let pagos=[];
  comprasEmp.forEach(c=>(c.abonos||[]).forEach((a,idx)=>{ if(!a.anulado) pagos.push({c,a,idx}); }));
  // Filtros: proveedor + período (reusa el estado _ppProv/_ppPeriodo) + buscador
  const provIds=[...new Set(comprasEmp.map(c=>c.proveedorId))];
  const opts=provIds.map(id=>{const p=proveedores.find(v=>v.id===id);return {v:String(id),l:(p&&p.nombre)||'Sin proveedor'};}).sort((a,b)=>a.l.localeCompare(b.l,'es'));
  const fil=$('#pp-filtros');
  if(fil)fil.innerHTML=`<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
    <input id="pp-buscar" type="search" value="${_escPP(_ppBuscar)}" oninput="_ppBuscar=this.value;_ppPagosTabla()" placeholder="Buscar comprobante, cheque, factura o proveedor" style="font-size:12.5px;padding:6px 10px;min-width:240px;flex:1;max-width:340px">
    <select onchange="setPpProv(this.value)" style="font-size:12.5px;padding:6px 10px;max-width:220px"><option value="">Todos los proveedores</option>${opts.map(o=>`<option value="${o.v}"${_ppProv===o.v?' selected':''}>${o.l}</option>`).join('')}</select>
    <select onchange="setPpPeriodo(this.value)" style="font-size:12.5px;padding:6px 10px;max-width:180px"><option value="">Todo el tiempo</option>${[['mes','Este mes'],['mesant','Mes anterior'],['2m','Últimos 2 meses'],['3m','Últimos 3 meses']].map(([v,l])=>`<option value="${v}"${_ppPeriodo===v?' selected':''}>${l}</option>`).join('')}</select>
    <button class="btn btn-ghost btn-sm" onclick="exportarPagosProvExcel()"><svg viewBox="0 0 24 24" style="width:15px;height:15px" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg>Excel</button>
  </div>`;
  if(_ppProv)pagos=pagos.filter(p=>String(p.c.proveedorId)===String(_ppProv));
  if(_ppPeriodo)pagos=pagos.filter(p=>ppEnPeriodo(p.a.fecha));
  const _fd=f=>(typeof _fechaDe==='function')?_fechaDe(f):new Date(f);
  // Agrupar por comprobante
  const mapa=new Map(); const grupos=[];
  pagos.forEach((p,i)=>{
    const k=_clavePagoProv(p.c,p.a)||('suelto|'+i);
    let g=mapa.get(k);
    if(!g){g={key:k,fecha:p.a.fecha,noRecibo:p.a.noRecibo||'',proveedor:p.c.proveedorNombre||'',metodo:p.a.metodo,referencia:p.a.referencia||'',registradoPor:p.a.registradoPor||'',total:0,items:[]};mapa.set(k,g);grupos.push(g);}
    g.items.push(p); g.total+=Number(p.a.monto||0);
  });
  grupos.sort((a,b)=>(_fd(b.fecha)||0)-(_fd(a.fecha)||0));
  _ppGrupos=grupos;
  const totalPagado=pagos.reduce((s,p)=>s+Number(p.a.monto||0),0);
  const hoy=new Date(fechaHoyGT()+'T00:00:00'); const iniMes=new Date(hoy.getFullYear(),hoy.getMonth(),1);
  const pagadoMes=pagos.filter(p=>{const f=_fd(p.a.fecha);return f&&!isNaN(f)&&f>=iniMes;}).reduce((s,p)=>s+Number(p.a.monto||0),0);
  const provsPag=new Set(pagos.map(p=>p.c.proveedorId)).size;
  const k=[
    {ic:'i-green',svg:'<path d="M20 12V8H6a2 2 0 0 1 0-4h12v4"/><path d="M4 6v12a2 2 0 0 0 2 2h14v-4"/>',lbl:'Total pagado',val:money(totalPagado),sub:grupos.length+' comprobante'+(grupos.length!==1?'s':'')+' · '+pagos.length+' factura'+(pagos.length!==1?'s':'')},
    {ic:'i-blue',svg:'<path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',lbl:'Pagado este mes',val:money(pagadoMes),sub:'mes en curso'},
    {ic:'i-lime',svg:'<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>',lbl:'Proveedores pagados',val:provsPag,sub:'distintos'},
  ];
  $('#pp-kpis').innerHTML=k.map(x=>`<div class="kpi"><div class="ic ${x.ic}"><svg viewBox="0 0 24 24" stroke="currentColor">${x.svg}</svg></div><div class="k-lbl">${x.lbl}</div><div class="k-val num">${x.val}</div><div class="k-sub">${x.sub}</div></div>`).join('');
  _ppPagosTabla();
}
window.renderPpPagos=renderPpPagos;
// Sólo la tabla (para que el buscador no le quite el foco al campo al escribir).
function _ppPagosTabla(){
  const q=_normBusq(String(_ppBuscar||'').trim());
  const vis=q?_ppGrupos.filter(g=>{
    const txt=[g.noRecibo,g.referencia,g.proveedor,g.registradoPor,money(g.total),String(Math.round(g.total*100)/100)]
      .concat(g.items.map(p=>(p.c.docProv||'')+' CMP-'+padn(p.c.id)+' '+String(p.a.monto)))
      .join(' ');
    return _normBusq(txt).includes(q);
  }):_ppGrupos;
  _ppGruposVis=vis;
  const emp=$('#pp-pagos-empty');
  if(emp){emp.style.display=vis.length?'none':'block';emp.textContent=q?'Ningún pago coincide con la búsqueda.':'No hay pagos registrados.';}
  // Excel: una fila por FACTURA pagada, con su comprobante (lo que pide contabilidad)
  _ppPagosExport=[];
  vis.forEach(g=>g.items.forEach(p=>_ppPagosExport.push({Fecha:fdate(p.a.fecha),Comprobante:p.a.noRecibo||'',Compra:'CMP-'+padn(p.c.id),Proveedor:p.c.proveedorNombre,Factura:p.c.docProv||'',Metodo:_metodoLblProv(p.a.metodo),Referencia:p.a.referencia||'',Registro:p.a.registradoPor||'',Monto:Number(p.a.monto||0)})));
  $('#t-pp-pagos').innerHTML=vis.map((g,i)=>{
    const n=g.items.length;
    const fact=n>1
      ?`<b style="color:var(--ink)">${n} facturas</b><div style="font-size:11px;color:var(--muted)">${g.items.map(p=>_escPP(_docCompra(p.c))).join(', ')}</div>`
      :`${_escPP(g.items[0].c.docProv||'—')}<div style="font-size:11px;color:var(--muted)">CMP-${padn(g.items[0].c.id)}</div>`;
    return `<tr style="cursor:pointer" onclick="verPagoProvGrupo(${i})"><td style="color:var(--muted)">${fdate(g.fecha)}</td><td style="font-weight:700;color:var(--green)">${_escPP(g.noRecibo)||'—'}</td><td>${_escPP(g.proveedor)}</td><td style="color:var(--blue)">${fact}</td><td>${_metodoLblProv(g.metodo)}</td><td style="color:var(--muted)">${_escPP(g.referencia)||'—'}</td><td style="color:var(--muted)">${_escPP(g.registradoPor)||'—'}</td><td class="num" style="font-weight:700;color:var(--ok)">${money(g.total)}</td><td><button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();verPagoProvGrupo(${i})">Ver</button></td></tr>`;
  }).join('');
  enhanceTable('t-pp-pagos',{noSearch:true}); // ya tiene su propio buscador arriba
}
window._ppPagosTabla=_ppPagosTabla;
// Detalle de un comprobante: qué facturas pagó, cuánto a cada una, su póliza.
function verPagoProvGrupo(i){
  const g=_ppGruposVis[i]; if(!g)return;
  const it0=g.items[0];
  const items=_grupoPagoProv(it0.c,it0.a); // al día (incluye otras empresas/períodos del mismo comprobante)
  const total=items.reduce((s,x)=>s+Number(x.a.monto||0),0);
  const mv=_movDeGrupoProv(items)||(items.length===1&&typeof movimientosBanco!=='undefined'?movimientosBanco.find(m=>!m.anulado&&m.origen==='pago_proveedor'&&Number(m.origenId)===Number(it0.c.id)&&Math.abs(Number(m.monto)-Number(it0.a.monto))<0.01):null);
  const conFoto=items.find(x=>x.a.comprobante);
  const fila=(l,v)=>`<tr><td style="color:var(--muted);padding:3px 0">${l}</td><td style="text-align:right;font-weight:600">${v}</td></tr>`;
  const filas=items.map(x=>{const ai=apInfo(x.c);return `<tr><td style="padding:6px 0;font-weight:600;color:var(--blue)">${_escPP(x.c.docProv||'—')}</td><td style="padding:6px 0;color:var(--muted)">CMP-${padn(x.c.id)}</td><td class="num" style="padding:6px 0;font-weight:700;text-align:right">${money(x.a.monto)}</td><td class="num" style="padding:6px 0;color:var(--muted);text-align:right">${money(ai.saldo)}</td><td style="text-align:right"><button class="btn btn-ghost btn-sm" onclick="closeMod();verCompra(${x.c.id})">Ver →</button></td></tr>`;}).join('');
  const cta=it0.a.cuentaBancoId?cuentasBanco.find(c=>Number(c.id)===Number(it0.a.cuentaBancoId)):null;
  openMod('Comprobante '+(it0.a.noRecibo||'de pago'),
    `<div style="background:var(--surface-2);border-radius:10px;padding:14px 16px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
        <span style="font-family:monospace;font-weight:700;font-size:15px;color:#1a7f37">${_escPP(it0.a.noRecibo)||'Sin comprobante'}</span>
        <span class="badge b-ok">${items.length>1?items.length+' facturas':'1 factura'}</span>
      </div>
      <table style="width:100%;font-size:13px">
        ${fila('Proveedor',_escPP(it0.c.proveedorNombre))}
        ${fila('Fecha',fdate(it0.a.fecha))}
        ${fila('Total pagado',`<span style="color:#1a7f37">${money(total)}</span>`)}
        ${fila('Método',_metodoLblProv(it0.a.metodo))}
        ${it0.a.referencia?fila('No. cheque / autorización',_escPP(it0.a.referencia)):''}
        ${cta?fila('Cuenta',_escPP(cuentaLabel(cta))):''}
        ${mv&&mv.poliza?fila('Póliza','POL-'+String(mv.poliza).padStart(6,'0')):''}
        ${it0.a.registradoPor?fila('Registrado por',_escPP(it0.a.registradoPor)):''}
      </table>
    </div>
    <div style="overflow-x:auto;margin-top:12px"><table style="width:100%;min-width:420px;font-size:13px">
      <thead><tr><th style="text-align:left;font-size:10.5px;color:var(--muted-2)">Factura</th><th style="text-align:left;font-size:10.5px;color:var(--muted-2)">Compra</th><th style="text-align:right;font-size:10.5px;color:var(--muted-2)">Pagado</th><th style="text-align:right;font-size:10.5px;color:var(--muted-2)">Saldo hoy</th><th></th></tr></thead>
      <tbody>${filas}</tbody>
    </table></div>
    <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:14px">
      ${conFoto?`<button class="btn btn-ghost btn-sm" onclick="verComprobante('compra',${conFoto.c.id},${conFoto.idx})">📷 Ver comprobante</button>`:''}
      ${mv&&mv.poliza&&typeof polizaChequeUI==='function'?`<button class="btn btn-ghost btn-sm" onclick="polizaChequeUI(${mv.id})">🧾 Póliza</button>`:''}
      ${canAnular()?`<button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="anularPagoProv(${it0.c.id},${it0.idx})">${items.length>1?'Anular comprobante':'Anular pago'}</button>`:''}
    </div>`,
    ()=>closeMod());
  $('#m-save').textContent='Cerrar';$('#m-save').className='btn btn-ghost';
}
window.verPagoProvGrupo=verPagoProvGrupo;
async function exportarPagosProvExcel(){
  if(!_ppPagosExport.length){toast('Sin datos para exportar',null,true);return;}
  try{
    const {XLSX,styled:_styled}=await _cargarXLSX();
    const prov=_ppProv?(proveedores.find(p=>String(p.id)===String(_ppProv))?.nombre||'—'):'Todos';
    const per=_ppPeriodo?({mes:'Este mes',mesant:'Mes anterior','2m':'Últimos 2 meses','3m':'Últimos 3 meses'})[_ppPeriodo]:'Todo el tiempo';
    const meta=[[marcaActiva().membrete],['PAGOS A PROVEEDORES'],['Proveedor:',prov],['Período:',per],['Generado el:',fdatehora(new Date())],['Generado por:',currentUser],[]];
    const HR=7;
    const ws=XLSX.utils.aoa_to_sheet(meta);
    XLSX.utils.sheet_add_json(ws,_ppPagosExport,{origin:'A'+(HR+1)});
    const _keys=Object.keys(_ppPagosExport[0]);
    const moneyCols=_keys.map((k,i)=>/monto/i.test(k)?i:-1).filter(i=>i>=0);
    const totalRow=HR+1+_ppPagosExport.length;
    _keys.forEach((k,ci)=>{
      const val=ci===0?'TOTAL':(moneyCols.indexOf(ci)>=0?Math.round(_ppPagosExport.reduce((s,r)=>s+(Number(r[k])||0),0)*100)/100:null);
      if(val===null)return;
      const ref=XLSX.utils.encode_cell({c:ci,r:totalRow});
      ws[ref]={t:typeof val==='number'?'n':'s',v:val};
    });
    ws['!ref']=XLSX.utils.encode_range({s:{c:0,r:0},e:{c:_keys.length-1,r:totalRow}});
    _estiloExcelHoja(XLSX,ws,{styled:_styled,headerRow:HR,nCols:_keys.length,dataRows:_ppPagosExport.length,moneyCols,totalRow,brandRow:0,titleRow:1,metaRows:[2,3,4,5]});
    const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Pagos');
    descargarXlsx(XLSX,wb,'SEFE_pagos_proveedores_'+fechaHoyGT()+'.xlsx');
    toast('✓ Excel descargado','SEFE_pagos_proveedores_'+fechaHoyGT()+'.xlsx');
  }catch(e){console.error(e);toast('No se pudo generar el Excel',e.message||String(e),true);}
}
window.exportarPagosProvExcel=exportarPagosProvExcel;
async function exportarPorPagarExcel(){
  if(!_ppExport.length){toast('Sin datos para exportar',null,true);return;}
  try{
    const {XLSX,styled:_styled}=await _cargarXLSX();
    const prov=_ppProv?(proveedores.find(p=>String(p.id)===String(_ppProv))?.nombre||'—'):'Todos';
    const est=_ppEstados.size?[..._ppEstados].map(e=>({vencido:'Vencido',pendiente:'Pendiente',parcial:'Parcial',pagado:'Pagado'})[e]).join(', '):'Todos';
    const per=_ppPeriodo?({mes:'Este mes',mesant:'Mes anterior','2m':'Últimos 2 meses','3m':'Últimos 3 meses'})[_ppPeriodo]:'Todo el tiempo';
    const meta=[
      [marcaActiva().membrete],
      ['CUENTAS POR PAGAR'],
      ['Proveedor:',prov],['Estado:',est],['Período:',per],
      ['Generado el:',fdatehora(new Date())],['Generado por:',currentUser],
      []
    ];
    const HR=8; // encabezado de columnas tras el membrete
    const ws=XLSX.utils.aoa_to_sheet(meta);
    XLSX.utils.sheet_add_json(ws,_ppExport,{origin:'A'+(HR+1)});
    const _keys=Object.keys(_ppExport[0]);
    const moneyCols=_keys.map((k,i)=>/total|abonad|saldo/i.test(k)?i:-1).filter(i=>i>=0);
    // Fila de totales (Total, Abonado, Saldo).
    const totalRow=HR+1+_ppExport.length;
    _keys.forEach((k,ci)=>{
      const val=ci===0?'TOTALES':(moneyCols.indexOf(ci)>=0?Math.round(_ppExport.reduce((s,r)=>s+(Number(r[k])||0),0)*100)/100:null);
      if(val===null)return;
      const ref=XLSX.utils.encode_cell({c:ci,r:totalRow});
      ws[ref]={t:typeof val==='number'?'n':'s',v:val};
    });
    ws['!ref']=XLSX.utils.encode_range({s:{c:0,r:0},e:{c:_keys.length-1,r:totalRow}});
    _estiloExcelHoja(XLSX,ws,{styled:_styled,headerRow:HR,nCols:_keys.length,dataRows:_ppExport.length,moneyCols,totalRow,brandRow:0,titleRow:1,metaRows:[2,3,4,5,6]});
    const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Por pagar');
    descargarXlsx(XLSX,wb,'SEFE_por_pagar_'+fechaHoyGT()+'.xlsx');
    toast('✓ Excel descargado','SEFE_por_pagar_'+fechaHoyGT()+'.xlsx');
  }catch(e){console.error(e);toast('No se pudo generar el Excel',e.message||String(e),true);}
}
window.exportarPorPagarExcel=exportarPorPagarExcel;

// ===== BANCOS: cuentas =====
// Saldo actual de una cuenta = saldo inicial + entradas - salidas (movimientos no anulados)
function saldoCuenta(cuentaId){
  const c=cuentasBanco.find(x=>x.id===cuentaId);
  let s=c?c.saldoInicial:0;
  movimientosBanco.forEach(m=>{
    if(m.anulado||m.cuentaId!==cuentaId)return;
    s+=(m.tipo==='entrada'?1:-1)*Number(m.monto||0);
  });
  return s;
}
function nMovsCuenta(cuentaId){return movimientosBanco.filter(m=>!m.anulado&&m.cuentaId===cuentaId).length;}
function cuentasActivasBanco(emp){
  const todas=(typeof cuentasBanco!=='undefined'?cuentasBanco:[]).filter(c=>c.activo!==false);
  // Si se pide la de una empresa puntual (la del documento que se cobra o paga),
  // se filtra por esa, sin importar la empresa activa.
  if(emp) return todas.filter(c=> !c.empresa || c.empresa===emp );
  // Multiempresa: cada cuenta de banco pertenece a una empresa. En una sola
  // empresa, en consolidado, o si una cuenta no tiene empresa (compartida),
  // se muestran todas; si hay empresa activa, solo las suyas + las compartidas.
  if(typeof empresaActiva==='undefined'||!empresaActiva||(typeof _consolidadoScope!=='undefined'&&_consolidadoScope)) return todas;
  return todas.filter(c=> !c.empresa || c.empresa===empresaActiva );
}
// Etiqueta de una cuenta para los menús: nombre + número de cuenta entre
// paréntesis (si tiene). Ej: "MONETARIOS BI (0123456789)".
function cuentaLabel(c){ return (c&&c.nombre||'')+(c&&c.numero?` (${c.numero})`:''); }
// Selector reutilizable de cuenta de banco (para cobros, pagos, gastos)
function selectorCuentaBancoHTML(idSel,label,sel,emp){
  const cuentas=cuentasActivasBanco(emp);
  if(!cuentas.length)return `<div><label>${label}</label><div style="font-size:12px;color:var(--muted);padding:9px 0">Sin cuentas — creá una en la sección Bancos para registrar el movimiento.</div></div>`;
  return `<div><label>${label}</label><select id="${idSel}"><option value="">— Sin especificar —</option>${cuentas.map(c=>`<option value="${c.id}"${String(sel)===String(c.id)?' selected':''}>${cuentaLabel(c)}</option>`).join('')}</select></div>`;
}
// Registra un movimiento de banco (entrada/salida) ligado a un origen (cobro, pago, gasto)
function registrarMovimientoBanco({cuentaId,tipo,monto,concepto,categoria,origen,origenId,referencia,fecha,beneficiario,sinPoliza}){
  if(!cuentaId||!(monto>0))return null;
  // Multiempresa: el movimiento hereda la empresa de su cuenta de banco.
  const _ctaMov=cuentasBanco.find(x=>x.id===Number(cuentaId));
  const mov={cuentaId:Number(cuentaId),fecha:fecha||fechaHoyGT(),tipo,monto:Number(monto),
    concepto:concepto||'',categoria:categoria||'otro',origen:origen||'manual',origenId:origenId||null,
    referencia:referencia||null,registradoPor:currentUser,registradoEl:new Date().toISOString(),anulado:false,empresa:(_ctaMov&&_ctaMov.empresa)||empresaParaNuevo(),_nuevo:true};
  // Correlativo global de póliza de cheque para toda SALIDA (las reversas no llevan póliza)
  if(tipo==='salida'&&!sinPoliza){
    const maxPol=(movimientosBanco.reduce((m,x)=>Math.max(m,x.poliza||0),0)||0);
    mov.poliza=maxPol+1;
    if(beneficiario)mov.beneficiario=beneficiario;
  }
  movimientosBanco.push(mov);
  if(typeof guardarMovimientoBanco==='function')guardarMovimientoBanco(mov);
  // Abrir la póliza de cheque automáticamente para salidas
  if(tipo==='salida'&&mov.poliza){setTimeout(()=>{try{polizaChequePDF(mov,beneficiario)}catch(e){console.error('poliza',e)}},150);}
  return mov;
}
// Convierte un número a letras en español (para el monto de la póliza)
function _numLetras(n){
  n=Math.floor(Math.abs(n));
  if(n===0)return 'cero';
  const U=['','uno','dos','tres','cuatro','cinco','seis','siete','ocho','nueve','diez','once','doce','trece','catorce','quince','dieciséis','diecisiete','dieciocho','diecinueve','veinte'];
  const D=['','','','treinta','cuarenta','cincuenta','sesenta','setenta','ochenta','noventa'];
  const C=['','ciento','doscientos','trescientos','cuatrocientos','quinientos','seiscientos','setecientos','ochocientos','novecientos'];
  const chunk=x=>{
    let s='';
    const c=Math.floor(x/100),d=Math.floor((x%100)/10),u=x%10,dd=x%100;
    if(x===100)return 'cien';
    if(c)s+=C[c]+' ';
    if(dd<=20)s+=U[dd];
    else if(dd<30)s+='veinti'+U[u];
    else{s+=D[d];if(u)s+=' y '+U[u];}
    return s.trim();
  };
  let s='';
  const millones=Math.floor(n/1000000),miles=Math.floor((n%1000000)/1000),resto=n%1000;
  if(millones)s+=(millones===1?'un millón':chunk(millones)+' millones')+' ';
  if(miles)s+=(miles===1?'mil':chunk(miles)+' mil')+' ';
  if(resto)s+=chunk(resto);
  return s.trim().replace(/\s+/g,' ');
}
function montoEnLetras(monto,moneda){
  const ent=Math.floor(Math.abs(monto));
  const cent=Math.round((Math.abs(monto)-ent)*100);
  let txt=_numLetras(ent).toUpperCase();
  txt+=' CON '+String(cent).padStart(2,'0')+'/100 '+(moneda==='USD'?'DÓLARES':'QUETZALES');
  return txt;
}
const TIPO_CUENTA_LBL={monetaria:'Monetaria',ahorro:'Ahorro',efectivo:'Efectivo / Caja'};
const CAT_MOV_LBL={cobro:'Cobro',proveedor:'Proveedor',pagos:'Pagos',pago_prestamo:'Pago préstamo',pago_intereses:'Pago intereses',planilla:'Planilla',servicios:'Servicios',alquiler:'Alquiler',impuestos:'Impuestos',combustible:'Combustible',transporte:'Transporte / Fletes',mantenimiento:'Mantenimiento / Reparaciones',papeleria:'Papelería / Útiles',publicidad:'Publicidad / Mercadeo',honorarios:'Honorarios profesionales',comisiones_banco:'Comisiones bancarias',viaticos:'Viáticos',seguros:'Seguros',transferencia:'Transferencia',ajuste:'Ajuste',otro:'Otro'};
const CAT_MOV_OPCIONES=['cobro','proveedor','pagos','pago_prestamo','pago_intereses','planilla','servicios','alquiler','impuestos','combustible','transporte','mantenimiento','papeleria','publicidad','honorarios','comisiones_banco','viaticos','seguros','transferencia','ajuste','otro'];
function renderBancos(){
  if(typeof renderSinCuenta==='function')renderSinCuenta();
  const lista=deEmpresa(cuentasBanco).filter(c=>c.activo!==false); // multiempresa
  $('#bancos-empty').style.display=lista.length?'none':'block';
  const saldoTotal=lista.reduce((s,c)=>s+saldoCuenta(c.id),0);
  const hoyStr=fechaHoyGT(), mesStr=hoyStr.slice(0,7);
  const fCta=document.getElementById('mov-filtro-cuenta')?.value||'';
  const fDesde=document.getElementById('mov-desde')?.value||'';
  const fHasta=document.getElementById('mov-hasta')?.value||'';
  const hayFecha=!!(fDesde||fHasta);
  const pDesde=hayFecha?(fDesde||'0000-01-01'):(mesStr+'-01');
  const pHasta=hayFecha?(fHasta||'9999-12-31'):hoyStr;
  let entPer=0,salPer=0,entHoy=0,salHoy=0;
  deEmpresa(movimientosBanco).forEach(m=>{if(m.anulado)return;if(fCta&&String(m.cuentaId)!==String(fCta))return;const f=(m.fecha||'').slice(0,10);const mo=Number(m.monto||0); // multiempresa
    if(f>=pDesde&&f<=pHasta){if(m.tipo==='entrada')entPer+=mo;else salPer+=mo;}
    if(f===hoyStr){if(m.tipo==='entrada')entHoy+=mo;else salHoy+=mo;}});
  const perLbl=hayFecha?((fDesde===hoyStr&&fHasta===hoyStr)?'de hoy':'del período'):'del mes';
  const perSub=hayFecha?((fDesde?fdate(fDesde):'inicio')+' – '+(fHasta?fdate(fHasta):'hoy')):null;
  $('#bancos-kpis').innerHTML=kpiHTML([
    {ic:'i-green',svg:'<path d="M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11M20 10v11"/>',lbl:'Saldo total en bancos',val:money(saldoTotal),sub:lista.length+' cuenta'+(lista.length!==1?'s':'')},
    {ic:'i-blue',svg:'<path d="M12 5v14M19 12l-7 7-7-7"/>',lbl:'Entradas '+perLbl,val:money(entPer),sub:perSub||('Hoy: '+money(entHoy))},
    {ic:'i-warn',svg:'<path d="M12 19V5M5 12l7-7 7 7"/>',lbl:'Salidas '+perLbl,val:money(salPer),sub:perSub||('Hoy: '+money(salHoy))}]);
  $('#t-bancos').innerHTML=lista.map(c=>{
    const sact=saldoCuenta(c.id);
    return `<tr>
      <td style="font-weight:600"><a href="#" onclick="verEstadoCuentaBanco(${c.id});return false" style="color:var(--brand);text-decoration:none">${c.nombre}</a></td>
      <td style="color:var(--muted)">${c.banco||'—'}</td>
      <td style="color:var(--muted)">${c.numero||'—'}</td>
      <td><span class="badge b-muted" style="font-size:10px">${TIPO_CUENTA_LBL[c.tipo]||c.tipo}</span></td>
      <td class="num" style="color:var(--muted)">${moneyC(c.saldoInicial,c.moneda)}</td>
      <td class="num">${nMovsCuenta(c.id)}</td>
      <td class="num" style="font-weight:700;color:${sact>=0?'var(--ink)':'var(--danger)'}">${moneyC(sact,c.moneda)}</td>
      <td><div class="acts"><button class="btn btn-ghost btn-sm" onclick="verEstadoCuentaBanco(${c.id})" title="Estado de cuenta detallado">Estado de cuenta</button><button class="btn btn-ghost btn-sm" onclick="openCuentaBanco(${c.id})">Editar</button></div></td>
    </tr>`;
  }).join('');
  enhanceTable('t-bancos');
  // ── Movimientos recientes ──
  const selCta=document.getElementById('mov-filtro-cuenta');
  if(selCta){
    const valPrev=selCta.value;
    selCta.innerHTML='<option value="">Todas las cuentas</option>'+deEmpresa(cuentasBanco).map(c=>`<option value="${c.id}">${cuentaLabel(c)}</option>`).join('');
    selCta.value=valPrev;
  }
  const fTipo=document.getElementById('mov-filtro-tipo')?.value||'';
  let movs=deEmpresa(movimientosBanco).filter(m=>!m.anulado); // multiempresa
  if(fCta)movs=movs.filter(m=>String(m.cuentaId)===String(fCta));
  if(fTipo)movs=movs.filter(m=>m.tipo===fTipo);
  if(fDesde)movs=movs.filter(m=>(m.fecha||'').slice(0,10)>=fDesde);
  if(fHasta)movs=movs.filter(m=>(m.fecha||'').slice(0,10)<=fHasta);
  movs=movs.slice().sort((a,b)=>{const d=(b.fecha||'').localeCompare(a.fecha||'');return d!==0?d:((Number(b.id)||0)-(Number(a.id)||0));}).slice(0,200);
  const empM=document.getElementById('mov-empty');if(empM)empM.style.display=movs.length?'none':'block';
  const nombreCuenta=id=>{const c=cuentasBanco.find(x=>x.id===id);return c?c.nombre:'—';};
  const monedaCuenta=id=>{const c=cuentasBanco.find(x=>x.id===id);return c?c.moneda:'GTQ';};
  const tb=document.getElementById('t-movimientos');
  if(tb)tb.innerHTML=movs.map(m=>`<tr>
      <td style="color:var(--muted)">${m.fecha?fdate(String(m.fecha).slice(0,10)):'—'}</td>
      <td>${nombreCuenta(m.cuentaId)}</td>
      <td>${m.concepto||'—'}${m.conciliado?' <span title="Conciliado con el banco" style="color:var(--ok);font-weight:700">✔</span>':''}</td>
      <td><span class="badge b-muted" style="font-size:10px">${CAT_MOV_LBL[m.categoria]||m.categoria||'otro'}</span></td>
      <td class="num" style="color:var(--ok);font-weight:${m.tipo==='entrada'?'700':'400'}">${m.tipo==='entrada'?moneyC(m.monto,monedaCuenta(m.cuentaId)):'—'}</td>
      <td class="num" style="color:var(--danger);font-weight:${m.tipo==='salida'?'700':'400'}">${m.tipo==='salida'?moneyC(m.monto,monedaCuenta(m.cuentaId)):'—'}</td>
      <td><div class="acts">${m.poliza?`<button class="btn btn-ghost btn-sm" onclick="polizaChequeUI(${m.id})" title="Póliza de cheque POL-${String(m.poliza).padStart(6,'0')}">📄 Póliza</button>`:''}${(m.poliza||m.origen==='manual')?`<button class="btn btn-ghost btn-sm" onclick="openEditarPoliza(${m.id})" title="Editar el movimiento">✏️ Editar</button>`:''}${m.origen==='manual'?`<button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="anularMovimientoBancoUI(${m.id})" title="Anular">✕</button>`:(m.poliza?'':`<span style="font-size:10.5px;color:var(--muted-2)">auto</span>`)}</div></td>
    </tr>`).join('');
  if(tb)enhanceTable('t-movimientos');
}
function openCuentaBanco(id){
  const c=id?cuentasBanco.find(x=>x.id===id):null;
  const t=c?c.tipo:'monetaria';
  const opt=(v,l)=>`<option value="${v}"${t===v?' selected':''}>${l}</option>`;
  openMod(c?'Editar cuenta':'Nueva cuenta de banco',
    `<div class="row"><div><label>Nombre de la cuenta</label><input id="cb-nom" value="${c?c.nombre:''}" placeholder="Ej. Banrural Monetaria"></div></div>
     <div class="row"><div><label>Banco</label><input id="cb-banco" value="${c?(c.banco||''):''}" placeholder="Ej. Banrural"></div><div><label>Número de cuenta</label><input id="cb-num" value="${c?(c.numero||''):''}"></div></div>
     <div class="row"><div><label>Tipo</label><select id="cb-tipo">${opt('monetaria','Monetaria')}${opt('ahorro','Ahorro')}${opt('efectivo','Efectivo / Caja')}</select></div><div><label>Moneda</label><select id="cb-moneda"><option value="GTQ"${(c?(c.moneda||'GTQ'):'GTQ')==='GTQ'?' selected':''}>Quetzales (Q)</option><option value="USD"${(c&&c.moneda==='USD')?' selected':''}>Dólares ($)</option></select></div></div>
     <div class="row"><div><label>Saldo inicial</label><input id="cb-saldo" type="number" step="0.01" value="${c?c.saldoInicial:0}"></div></div>
     ${c?`<div style="margin-top:6px"><button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="eliminarCuentaBancoUI(${c.id})">🗑 Eliminar cuenta</button></div>`:''}`,
    ()=>{
      const nom=$('#cb-nom').value.trim();
      if(!nom){toast('Poné un nombre a la cuenta',null,true);return;}
      if(c){
        Object.assign(c,{nombre:nom,banco:$('#cb-banco').value.trim(),numero:$('#cb-num').value.trim(),tipo:$('#cb-tipo').value,moneda:$('#cb-moneda').value||'GTQ',saldoInicial:Number($('#cb-saldo').value)||0});
      }else{
        const nueva={nombre:nom,banco:$('#cb-banco').value.trim(),numero:$('#cb-num').value.trim(),tipo:$('#cb-tipo').value,moneda:$('#cb-moneda').value||'GTQ',saldoInicial:Number($('#cb-saldo').value)||0,activo:true,empresa:empresaParaNuevo(),_nuevo:true};
        cuentasBanco.push(nueva);
      }
      if(typeof guardarCuentaBanco==='function')guardarCuentaBanco(c||cuentasBanco[cuentasBanco.length-1]);
      logAudit(c?'Cuenta de banco editada':'Cuenta de banco creada',nom);
      closeMod();renderBancos();
    });
}
window.openCuentaBanco=openCuentaBanco;
window.renderBancos=renderBancos;
window.movRango=function(tipo){
  const n=fechaHoyGT();
  const d=document.getElementById('mov-desde'),h=document.getElementById('mov-hasta');
  if(tipo==='hoy'){if(d)d.value=n;if(h)h.value=n;}
  else if(tipo==='mes'){if(d)d.value=n.slice(0,7)+'-01';if(h)h.value=n;}
  else{if(d)d.value='';if(h)h.value='';}
  renderBancos();
};
window.eliminarCuentaBancoUI=function(id){
  const c=cuentasBanco.find(x=>x.id===id);if(!c)return;
  if(nMovsCuenta(id)>0){toast('No se puede eliminar','La cuenta tiene movimientos registrados. Desactivala en vez de borrarla.',true);return;}
  confirmar('¿Eliminar la cuenta "'+c.nombre+'"?','Esta acción no se puede deshacer.',()=>{
    cuentasBanco=cuentasBanco.filter(x=>x.id!==id);
    if(typeof eliminarCuentaBanco==='function')eliminarCuentaBanco(id);
    logAudit('Cuenta de banco eliminada',c.nombre);
    closeMod();renderBancos();
  });
};

// ── Compras al contado que quedaron SIN cuenta de banco asignada ──
// Un pago de contado sin cuentaBancoId y sin movimiento de banco: alguien
// en compras lo registró sin saber de qué cuenta salió. Contabilidad lo
// resuelve desde acá asignándole la cuenta (y ahí se crea el movimiento).
function comprasContadoSinCuenta(){
  const out=[];
  // Multiempresa: solo las compras de la empresa activa (este panel vive en
  // la pantalla Bancos y debe mostrar lo de una sola empresa).
  (typeof deEmpresa==='function'?deEmpresa(compras):(compras||[])).forEach(c=>{
    if(c.anulado)return;
    (c.abonos||[]).forEach((a,idx)=>{
      if(a.anulado||a.esCierre)return;
      // Contado (de la compra) y también pagos de Por pagar que salieron de un
      // banco (transferencia/cheque/depósito) sin decir de qué cuenta: sin
      // cuenta no hay movimiento ni póliza de cheque (pasó con CMP-0435).
      // Los importados/históricos/migración son de antes de Bancos: no aplican.
      if(!['Contado','Transferencia','Cheque','Depósito'].includes(a.metodo))return;
      if(a.cuentaBancoId)return; // ya tiene cuenta
      // ¿ya existe un movimiento de banco para este pago? entonces no está pendiente
      const yaHayMov=(typeof movimientosBanco!=='undefined')&&movimientosBanco.some(m=>!m.anulado&&m.origen==='pago_proveedor'&&Number(m.origenId)===Number(c.id)&&
        (a.metodo==='Contado'||Math.abs(Number(m.monto)-Number(a.monto))<0.005));
      if(yaHayMov)return;
      out.push({c,a,idx});
    });
  });
  return out;
}
function renderSinCuenta(){
  const panel=document.getElementById('panel-sin-cuenta');if(!panel)return;
  const pend=comprasContadoSinCuenta();
  if(!pend.length){panel.style.display='none';return;}
  panel.style.display='';
  const cont=document.getElementById('sin-cuenta-cont');if(cont)cont.textContent=pend.length;
  const tb=document.getElementById('t-sin-cuenta');if(!tb)return;
  tb.innerHTML=pend.map(({c,a,idx})=>`<tr>
    <td style="font-weight:600">${c.proveedorNombre||'—'}</td>
    <td style="color:var(--muted)">CMP-${padn(c.id)}${c.docProv&&c.docProv!=='—'?' · '+c.docProv:''}<div style="font-size:11px;color:var(--muted-2)">${a.metodo==='Contado'?'Contado':a.metodo+(a.noRecibo?' · '+a.noRecibo:'')}</div></td>
    <td style="color:var(--muted)">${fdate(a.fecha||c.fecha)}</td>
    <td class="num" style="font-weight:700">${money(a.monto)}</td>
    <td style="text-align:right"><button class="btn btn-primary btn-sm" onclick="asignarCuentaContado(${c.id},${idx})">Asignar cuenta</button></td>
  </tr>`).join('');
}
window.renderSinCuenta=renderSinCuenta;
function asignarCuentaContado(compraId,idx){
  if(!canRegistrarAbono()){toast('Sin permiso','Solo Admin y Contabilidad asignan cuentas',true);return;}
  const c=compras.find(x=>x.id===compraId);if(!c)return;
  const a=(c.abonos||[])[idx];if(!a||a.anulado){toast('El pago ya no está disponible',null,true);renderBancos();return;}
  if(!cuentasActivasBanco().length){toast('Sin cuentas','Creá primero una cuenta de banco',true);return;}
  openMod('Asignar cuenta · '+c.proveedorNombre,
    `<p style="font-size:12.5px;color:var(--muted);margin-bottom:14px">Compra CMP-${padn(c.id)} · ${a.metodo==='Contado'?'Pago de contado':'Pago ('+a.metodo+(a.noRecibo?' · '+a.noRecibo:'')+')'} por <b style="color:var(--ink)">${money(a.monto)}</b> del ${fdate(a.fecha||c.fecha)}.</p>
     <div class="row">${selectorCuentaBancoHTML('sc-cuenta','¿De qué cuenta salió el dinero?',(cuentasActivasBanco(c.empresa||'SEFE')[0]||{}).id,c.empresa||'SEFE')}</div>
     <div class="row"><label style="display:flex;align-items:center;gap:8px;cursor:pointer"><input type="checkbox" id="sc-poliza" checked style="width:auto"> Generar póliza de cheque</label></div>
     <div class="note n-danger" id="sc-err" style="display:none;margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg><span></span></div>`,
    ()=>{
      const cuenta=$('#sc-cuenta')?.value||null;
      if(!cuenta){$('#sc-err').style.display='flex';$('#sc-err').querySelector('span').textContent='Elegí una cuenta';return;}
      a.cuentaBancoId=cuenta;
      if(typeof actualizarCuentaPagoProveedor==='function')actualizarCuentaPagoProveedor(a);
      if(typeof registrarMovimientoBanco==='function'){
        registrarMovimientoBanco({cuentaId:cuenta,tipo:'salida',monto:a.monto,
          concepto:a.metodo==='Contado'?('Pago contado · '+c.proveedorNombre+(c.docProv&&c.docProv!=='—'?(' · '+c.docProv):'')):('Pago a '+c.proveedorNombre+' · '+(a.noRecibo||'')),
          categoria:'proveedor',origen:'pago_proveedor',origenId:c.id,referencia:(a.metodo==='Contado'?c.docProv:a.referencia)||null,
          fecha:(a.fecha||c.fecha),beneficiario:c.proveedorNombre,sinPoliza:!$('#sc-poliza')?.checked});
      }
      logAudit(a.metodo==='Contado'?'Cuenta asignada a compra contado':'Cuenta asignada a pago a proveedor','CMP-'+padn(c.id)+' · '+c.proveedorNombre+' · '+money(a.monto));
      closeMod();renderBancos();renderCompras&&renderCompras();
      toast('✓ Cuenta asignada','Movimiento de banco registrado por '+money(a.monto));
    });
}
window.asignarCuentaContado=asignarCuentaContado;
// Registrar un movimiento manual (gasto, depósito, transferencia, ajuste)
// pre: valores para dejar el formulario pre-llenado (desde la conciliación).
// onDone: se llama después de guardar (para volver a la pantalla anterior).
function openMovimientoBanco(pre,onDone){
  if(!cuentasActivasBanco().length){toast('Sin cuentas','Creá primero una cuenta de banco',true);return;}
  const hoy=fechaHoyGT();
  const cats=CAT_MOV_OPCIONES.map(k=>`<option value="${k}">${CAT_MOV_LBL[k]}</option>`).join('');
  openMod('Registrar movimiento / gasto',
    `<div class="row"><div><label>Tipo</label><select id="mv-tipo" onchange="onTipoMov()"><option value="salida">Salida (gasto/pago)</option><option value="entrada">Entrada (depósito/ingreso)</option><option value="transferencia">Transferencia entre cuentas</option></select></div><div><label>Monto</label><input id="mv-monto" type="number" step="0.01" placeholder="0.00"></div></div>
     <div class="row"><div><label id="mv-cuenta-lbl">Cuenta</label><select id="mv-cuenta">${cuentasActivasBanco().map(c=>`<option value="${c.id}">${cuentaLabel(c)}</option>`).join('')}</select></div><div><label>Fecha</label><input id="mv-fecha" type="date" value="${hoy}"></div></div>
     <div class="row" id="mv-destino-row" style="display:none"><div><label>Cuenta destino</label><select id="mv-destino">${cuentasActivasBanco().map(c=>`<option value="${c.id}">${cuentaLabel(c)}</option>`).join('')}</select></div></div>
     <div class="row"><div><label>Categoría</label><select id="mv-cat">${cats}</select></div><div><label>No. cheque / autorización / transferencia</label><input id="mv-ref" placeholder="Según la forma de pago (opcional)"></div></div>
     <div class="row"><div><label>Beneficiario / a favor de <span style="font-weight:400;color:var(--muted-2)">(para la póliza de cheque en salidas)</span></label><input id="mv-benef" placeholder="Nombre de a quién se le paga"></div></div>
     <div class="row"><div><label>Concepto / descripción</label><input id="mv-concepto" placeholder="Ej. Pago de planilla quincena, luz, alquiler..."></div></div>
     <div class="note n-danger" id="mv-err" style="display:none;margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg><span></span></div>`,
    ()=>{
      const monto=Number($('#mv-monto').value);
      const err=(msg)=>{$('#mv-err').style.display='flex';$('#mv-err').querySelector('span').textContent=msg;};
      if(!(monto>0)){err('El monto debe ser mayor a cero');return;}
      const concepto=$('#mv-concepto').value.trim();
      if(!concepto){err('Escribí un concepto para el movimiento');return;}
      const tipo=$('#mv-tipo').value, cuenta=$('#mv-cuenta').value, fecha=$('#mv-fecha').value||hoy, ref=$('#mv-ref').value;
      if(tipo==='transferencia'){
        const destino=$('#mv-destino').value;
        if(!destino||destino===cuenta){err('Elegí una cuenta destino distinta a la de origen');return;}
        const cOrig=(cuentasBanco.find(x=>String(x.id)===String(cuenta))||{}).nombre||'', cDest=(cuentasBanco.find(x=>String(x.id)===String(destino))||{}).nombre||'';
        // Dos patas: sale de la cuenta origen, entra a la destino (sin póliza)
        registrarMovimientoBanco({cuentaId:cuenta,tipo:'salida',monto,concepto:concepto+' → '+cDest,categoria:'transferencia',origen:'transferencia',referencia:ref,fecha,sinPoliza:true});
        registrarMovimientoBanco({cuentaId:destino,tipo:'entrada',monto,concepto:concepto+' ← '+cOrig,categoria:'transferencia',origen:'transferencia',referencia:ref,fecha});
        logAudit('Transferencia entre cuentas',cOrig+' → '+cDest+' · '+money(monto));
      }else{
        registrarMovimientoBanco({cuentaId:cuenta,tipo,monto,concepto,categoria:$('#mv-cat').value,origen:'manual',referencia:ref,fecha,beneficiario:$('#mv-benef')?.value||''});
        logAudit('Movimiento de banco',tipo+' · '+money(monto)+' · '+concepto);
      }
      closeMod();renderBancos();toast('✓ Movimiento registrado',concepto+' · '+money(monto));
      if(typeof onDone==='function')onDone();
    });
  // Pre-llenado (cuando se abre desde la conciliación): fija tipo, monto, etc.
  if(pre){
    const _s=(id,v)=>{const el=$(id);if(el&&v!=null&&v!=='')el.value=v;};
    _s('#mv-tipo',pre.tipo);_s('#mv-monto',pre.monto);_s('#mv-cuenta',pre.cuentaId);
    _s('#mv-fecha',pre.fecha);_s('#mv-concepto',pre.concepto);_s('#mv-ref',pre.referencia);
    if(typeof onTipoMov==='function')onTipoMov();
  }
}
window.openMovimientoBanco=openMovimientoBanco;
// Muestra la cuenta destino solo en transferencias; ajusta etiquetas
window.onTipoMov=function(){
  const t=$('#mv-tipo')?.value, esTrans=t==='transferencia';
  const dr=$('#mv-destino-row');if(dr)dr.style.display=esTrans?'flex':'none';
  const lbl=$('#mv-cuenta-lbl');if(lbl)lbl.textContent=esTrans?'Cuenta origen':'Cuenta';
};
window.anularMovimientoBancoUI=function(id){
  const m=movimientosBanco.find(x=>x.id===id);if(!m)return;
  confirmar('¿Anular este movimiento?','Se revertirá su efecto en el saldo de la cuenta.','Anular',()=>{
    m.anulado=true;
    if(typeof guardarMovimientoBanco==='function')guardarMovimientoBanco(m);
    logAudit('Movimiento de banco anulado',(m.concepto||'')+' · '+money(m.monto));
    closeMod();renderBancos();
  });
};

// ── ESTADO DE CUENTA DETALLADO POR CUENTA DE BANCO ──────────
// Calcula saldo inicial del rango, movimientos con saldo corriente, totales y desglose
function _estadoCuentaBancoData(id,desde,hasta){
  const c=cuentasBanco.find(x=>x.id===id);if(!c)return null;
  const movs=movimientosBanco.filter(m=>!m.anulado&&m.cuentaId===id)
    .slice().sort((a,b)=>{const d=((a.fecha||'')).localeCompare(b.fecha||'');return d!==0?d:((a.id||0)-(b.id||0));});
  const dz=desde||'0000-01-01',hz=hasta||'9999-12-31';
  const val=m=>m.tipo==='entrada'?Number(m.monto||0):-Number(m.monto||0);
  let saldoAntes=Number(c.saldoInicial||0);
  movs.forEach(m=>{const f=(m.fecha||'').slice(0,10);if(f<dz)saldoAntes+=val(m);});
  const enRango=movs.filter(m=>{const f=(m.fecha||'').slice(0,10);return f>=dz&&f<=hz;});
  let run=saldoAntes,totEnt=0,totSal=0;const porCat={};
  const filas=enRango.map(m=>{
    const ent=m.tipo==='entrada'?Number(m.monto||0):0,sal=m.tipo==='salida'?Number(m.monto||0):0;
    run+=ent-sal;totEnt+=ent;totSal+=sal;
    const k=m.categoria||'otro';if(!porCat[k])porCat[k]={ent:0,sal:0};porCat[k].ent+=ent;porCat[k].sal+=sal;
    return {fecha:fdate((m.fecha||'').slice(0,10)),concepto:m.concepto||'—',categoria:CAT_MOV_LBL[m.categoria]||m.categoria||'Otro',referencia:m.referencia||'',ent,sal,saldo:run,origen:m.origen||'manual'};
  });
  return {cuenta:c,saldoAntes,filas,totEnt,totSal,saldoFinal:run,porCat};
}
function verEstadoCuentaBanco(id){
  const c=cuentasBanco.find(x=>x.id===id);if(!c)return;
  openMod('Estado de cuenta · '+c.nombre,
    `<div class="row">
       <div><label>Desde</label><input id="ecb-desde" type="date" onchange="_renderEstadoCtaBco(${id})"></div>
       <div><label>Hasta</label><input id="ecb-hasta" type="date" onchange="_renderEstadoCtaBco(${id})"></div>
     </div>
     <div style="display:flex;gap:8px;flex-wrap:wrap;margin:2px 0 12px">
       <button type="button" class="btn btn-ghost btn-sm" onclick="_ecbRango('mes',${id})">Este mes</button>
       <button type="button" class="btn btn-ghost btn-sm" onclick="_ecbRango('anio',${id})">Este año</button>
       <button type="button" class="btn btn-ghost btn-sm" onclick="_ecbRango('todo',${id})">Todo</button>
       <span style="flex:1"></span>
       <button type="button" class="btn btn-ghost btn-sm" onclick="estadoCuentaBancoPDF(${id})" title="Descargar PDF"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 13h6M9 17h4"/></svg>PDF</button>
       <button type="button" class="btn btn-primary btn-sm" onclick="estadoCuentaBancoExcel(${id})" title="Descargar balance detallado en Excel"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M8 13h2l2 5 2-5h2"/></svg>Excel</button>
     </div>
     <div id="ecb-cont"></div>`, null);
  $('#m-save').style.display='none';
  $('#ov').classList.add('modal-wide');
  _renderEstadoCtaBco(id);
}
window.verEstadoCuentaBanco=verEstadoCuentaBanco;
window._ecbRango=function(tipo,id){
  const n=new Date();
  const iso=d=>d.toISOString().slice(0,10);
  if(tipo==='mes'){$('#ecb-desde').value=iso(new Date(n.getFullYear(),n.getMonth(),1));$('#ecb-hasta').value=iso(n);}
  else if(tipo==='anio'){$('#ecb-desde').value=iso(new Date(n.getFullYear(),0,1));$('#ecb-hasta').value=iso(n);}
  else{$('#ecb-desde').value='';$('#ecb-hasta').value='';}
  _renderEstadoCtaBco(id);
};
window._renderEstadoCtaBco=function(id){
  const desde=$('#ecb-desde')?.value||'',hasta=$('#ecb-hasta')?.value||'';
  const d=_estadoCuentaBancoData(id,desde,hasta);if(!d)return;
  const M=x=>moneyC(x,d.cuenta.moneda);
  const cont=$('#ecb-cont');if(!cont)return;
  const filasHTML=d.filas.length?d.filas.map(f=>`<tr>
      <td style="color:var(--muted);white-space:nowrap">${f.fecha}</td>
      <td style="word-break:break-word">${f.concepto}${f.referencia?`<span style="color:var(--muted-2);font-size:11px"> · ${f.referencia}</span>`:''}</td>
      <td><span class="badge b-muted" style="font-size:10px">${f.categoria}</span></td>
      <td class="num" style="color:var(--danger)">${f.sal?M(f.sal):'—'}</td>
      <td class="num" style="color:var(--ok)">${f.ent?M(f.ent):'—'}</td>
      <td class="num" style="font-weight:700;color:${f.saldo>=0?'var(--ink)':'var(--danger)'}">${M(f.saldo)}</td>
    </tr>`).join(''):'<tr><td colspan="6" class="empty">Sin movimientos en el rango seleccionado</td></tr>';
  cont.innerHTML=`
    <div class="kpis" style="margin-bottom:12px">${kpiHTML([
      {ic:'i-muted',svg:'<path d="M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11M20 10v11"/>',lbl:'Saldo inicial',val:M(d.saldoAntes)},
      {ic:'i-green',svg:'<path d="M12 5v14M19 12l-7 7-7-7"/>',lbl:'Entradas',val:M(d.totEnt)},
      {ic:'i-danger',svg:'<path d="M12 19V5M5 12l7-7 7 7"/>',lbl:'Salidas',val:M(d.totSal)},
      {ic:(d.saldoFinal>=0?'i-blue':'i-danger'),svg:'<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>',lbl:'Saldo final',val:M(d.saldoFinal)}])}</div>
    <div style="overflow-y:auto;overflow-x:hidden;max-height:46vh;border:1px solid var(--line);border-radius:8px">
    <table style="margin:0;width:100%;table-layout:fixed"><colgroup><col style="width:11%"><col style="width:34%"><col style="width:13%"><col style="width:14%"><col style="width:14%"><col style="width:14%"></colgroup><thead><tr><th>Fecha</th><th>Concepto</th><th>Categoría</th><th class="num">Debe</th><th class="num">Haber</th><th class="num">Saldo</th></tr></thead><tbody>
      <tr style="background:var(--bg-soft,#f6f8f2)"><td colspan="5" style="font-weight:600;color:var(--muted)">Saldo inicial ${desde?('al '+fdate(desde)):'(apertura de la cuenta)'}</td><td class="num" style="font-weight:700">${M(d.saldoAntes)}</td></tr>
      ${filasHTML}
      <tr style="border-top:2px solid var(--line-strong);font-weight:700"><td colspan="3">TOTALES DEL PERÍODO</td><td class="num" style="color:var(--danger)">${M(d.totSal)}</td><td class="num" style="color:var(--ok)">${M(d.totEnt)}</td><td class="num">${M(d.saldoFinal)}</td></tr>
    </tbody></table></div>`;
};
// PDF del estado de cuenta bancario
function estadoCuentaBancoPDF(id){
  const desde=$('#ecb-desde')?.value||'',hasta=$('#ecb-hasta')?.value||'';
  const d=_estadoCuentaBancoData(id,desde,hasta);if(!d)return;
  const c=d.cuenta;
  const sm=simboloMoneda(c.moneda);
  const periodo=(desde||hasta)?`${desde?fdate(desde):'inicio'} — ${hasta?fdate(hasta):'hoy'}`:'Historial completo';
  const filas=d.filas.length?d.filas.map(f=>`<tr>
    <td style="${_pdfTD()}">${f.fecha}</td>
    <td style="${_pdfTD()}">${f.concepto}${f.referencia?' · '+f.referencia:''}</td>
    <td style="${_pdfTD()}">${f.categoria}</td>
    <td style="${_pdfTD('text-align:right;color:#BE4326')}">${f.sal?sm+' '+f.sal.toLocaleString('es-GT',{minimumFractionDigits:2}):'—'}</td>
    <td style="${_pdfTD('text-align:right;color:#2a7d2a')}">${f.ent?sm+' '+f.ent.toLocaleString('es-GT',{minimumFractionDigits:2}):'—'}</td>
    <td style="${_pdfTD('text-align:right;font-weight:700')}">${sm} ${f.saldo.toLocaleString('es-GT',{minimumFractionDigits:2})}</td>
  </tr>`).join(''):'<tr><td colspan="6" style="padding:14px;text-align:center;color:#999">Sin movimientos en el período</td></tr>';
  const body=`
    <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:16px">
      <div style="flex:1;min-width:240px">
        <div style="font-size:10px;font-weight:700;color:#909584;text-transform:uppercase;letter-spacing:.8px">Cuenta</div>
        <div style="font-size:17px;font-weight:700;margin-top:3px;color:#173916">${c.nombre||''}</div>
        <div style="font-size:12px;color:#666B5C;margin-top:4px">${c.banco||''}${c.numero?' · No. '+c.numero:''}</div>
        <div style="font-size:12px;color:#666B5C">Tipo: ${TIPO_CUENTA_LBL[c.tipo]||c.tipo}</div>
        <div style="font-size:12px;color:#666B5C">Período: ${periodo}</div>
      </div>
      <div style="text-align:right;min-width:230px;background:#F4F7EF;border:1px solid #D6DCC9;border-radius:8px;padding:12px 16px">
        <div style="font-size:10px;font-weight:700;color:#909584;text-transform:uppercase;letter-spacing:.8px">Saldo final</div>
        <div style="font-size:28px;font-weight:800;color:${d.saldoFinal>=0?'#3B6D11':'#BE4326'};margin-top:2px">${sm} ${d.saldoFinal.toLocaleString('es-GT',{minimumFractionDigits:2})}</div>
        <div style="font-size:11.5px;color:#666B5C;margin-top:8px">Entradas: ${sm} ${d.totEnt.toLocaleString('es-GT',{minimumFractionDigits:2})}</div>
        <div style="font-size:11.5px;color:#666B5C">Salidas: ${sm} ${d.totSal.toLocaleString('es-GT',{minimumFractionDigits:2})}</div>
      </div>
    </div>
    ${_pdfSec('Movimientos con saldo corriente')}
    <table style="width:100%;border-collapse:collapse">
      <thead><tr>
        <th style="${_pdfTH()}">Fecha</th><th style="${_pdfTH()}">Concepto</th><th style="${_pdfTH()}">Categoría</th>
        <th style="${_pdfTH('text-align:right')}">Debe</th><th style="${_pdfTH('text-align:right')}">Haber</th><th style="${_pdfTH('text-align:right')}">Saldo</th>
      </tr></thead>
      <tbody>
        <tr><td colspan="5" style="${_pdfTD('font-weight:600;color:#555')}">Saldo inicial ${desde?('al '+fdate(desde)):'(apertura)'}</td><td style="${_pdfTD('text-align:right;font-weight:700')}">${sm} ${d.saldoAntes.toLocaleString('es-GT',{minimumFractionDigits:2})}</td></tr>
        ${filas}
        <tr style="background:#F4F7EF"><td colspan="3" style="${_pdfTD('font-weight:700')}">TOTALES</td><td style="${_pdfTD('text-align:right;font-weight:700;color:#BE4326')}">${sm} ${d.totSal.toLocaleString('es-GT',{minimumFractionDigits:2})}</td><td style="${_pdfTD('text-align:right;font-weight:700;color:#2a7d2a')}">${sm} ${d.totEnt.toLocaleString('es-GT',{minimumFractionDigits:2})}</td><td style="${_pdfTD('text-align:right;font-weight:800')}">${sm} ${d.saldoFinal.toLocaleString('es-GT',{minimumFractionDigits:2})}</td></tr>
      </tbody>
    </table>`;
  _abrirPDF(_pdfShell({titulo:'ESTADO DE CUENTA BANCARIO',subtitulo:c.nombre||'',orientacion:'landscape',body}));
}
window.estadoCuentaBancoPDF=estadoCuentaBancoPDF;
// Excel: balance general detallado (2 hojas: movimientos con saldo corriente + resumen por categoría)
async function estadoCuentaBancoExcel(id){
  const desde=$('#ecb-desde')?.value||'',hasta=$('#ecb-hasta')?.value||'';
  const d=_estadoCuentaBancoData(id,desde,hasta);if(!d)return;
  const c=d.cuenta;
  try{
    const {XLSX,styled:_styled}=await _cargarXLSX();
    const _Q='"Q"#,##0.00';
    const _C='_("Q"* #,##0.00_);_("Q"* (#,##0.00);_("Q"* "-"??_);_(@_)'; // formato contable
    // ── Hoja 1: Movimientos (libro mayor con saldo corriente) ──
    const meta=[
      [marcaActiva().membrete],
      ['ESTADO DE CUENTA BANCARIO'],
      ['Cuenta:',c.nombre||''],
      ['Banco:',(c.banco||'')+(c.numero?' · No. '+c.numero:'')],
      ['Tipo:',TIPO_CUENTA_LBL[c.tipo]||c.tipo],
      ['Período:',(desde?fdate(desde):'inicio')+' a '+(hasta?fdate(hasta):'hoy')],
      ['Generado:',fdatehora(new Date())],
      []
    ];
    const HR=8; // encabezado de columnas tras el membrete
    // Formato contable: Debe = salidas, Haber = entradas (como lo muestra el banco), y Saldo.
    const cab=['Fecha','Concepto','Categoría','Referencia','Origen','Debe','Haber','Saldo'];
    const filas=[['','Saldo inicial'+(desde?(' al '+fdate(desde)):' (apertura)'),'','','','','',d.saldoAntes]];
    d.filas.forEach(f=>filas.push([f.fecha,f.concepto,f.categoria,f.referencia,f.origen==='manual'?'Manual':'Automático',f.sal||0,f.ent||0,f.saldo]));
    // Columnas: Fecha, Concepto, Categoría, Referencia, Origen, Debe(salidas), Haber(entradas), Saldo.
    // Los totales van en Debe (idx 5) y Haber (idx 6); el saldo final va en su fila.
    filas.push(['','TOTALES','','','',d.totSal,d.totEnt,'']);
    filas.push(['','SALDO FINAL','','','','','',d.saldoFinal]);
    const ws1=XLSX.utils.aoa_to_sheet(meta);
    XLSX.utils.sheet_add_aoa(ws1,[cab],{origin:'A'+(HR+1)});
    XLSX.utils.sheet_add_aoa(ws1,filas,{origin:'A'+(HR+2)});
    const nData1=1+d.filas.length;   // saldo inicial + movimientos
    const totalRow1=HR+1+nData1;     // fila TOTALES
    _estiloExcelHoja(XLSX,ws1,{styled:_styled,headerRow:HR,nCols:8,dataRows:nData1,moneyCols:[5,6,7],totalRow:totalRow1,brandRow:0,titleRow:1,metaRows:[2,3,4,5,6],moneyFmt:_C});
    // Fila SALDO FINAL (debajo de TOTALES): saldo en contable y negrita.
    const _rf=totalRow1+1, _refS=XLSX.utils.encode_cell({c:7,r:_rf});
    if(ws1[_refS]){ws1[_refS].z=_C;if(_styled)ws1[_refS].s={font:{bold:true,color:{rgb:'173916'}},alignment:{horizontal:'right'}};}
    const _refL=XLSX.utils.encode_cell({c:1,r:_rf}); if(_styled&&ws1[_refL])ws1[_refL].s={font:{bold:true,color:{rgb:'173916'}}};
    // ── Hoja 2: Resumen por categoría ──
    const resumen=[
      [marcaActiva().membrete],
      ['RESUMEN POR CATEGORÍA'],
      ['Cuenta:',c.nombre||''],
      [],
      ['Categoría','Debe','Haber','Neto']
    ];
    const HR2=4;
    // Debe = salidas, Haber = entradas (mismo criterio que la hoja 1).
    Object.entries(d.porCat).sort((a,b)=>(b[1].ent+b[1].sal)-(a[1].ent+a[1].sal)).forEach(([k,o])=>{
      resumen.push([CAT_MOV_LBL[k]||k,o.sal,o.ent,o.ent-o.sal]);
    });
    const nCats=Object.keys(d.porCat).length;
    const totalRow2=HR2+1+nCats;
    resumen.push(['TOTAL',d.totSal,d.totEnt,d.totEnt-d.totSal]);
    resumen.push([]);resumen.push(['Saldo inicial:',d.saldoAntes]);resumen.push(['Saldo final:',d.saldoFinal]);
    const ws2=XLSX.utils.aoa_to_sheet(resumen);
    _estiloExcelHoja(XLSX,ws2,{styled:_styled,headerRow:HR2,nCols:4,dataRows:nCats,moneyCols:[1,2,3],totalRow:totalRow2,brandRow:0,titleRow:1,metaRows:[2],moneyFmt:_C});
    // Saldo inicial/final del pie: contable + etiqueta en negrita.
    [totalRow2+2,totalRow2+3].forEach(r=>{const rv=XLSX.utils.encode_cell({c:1,r});if(ws2[rv])ws2[rv].z=_C;const rl=XLSX.utils.encode_cell({c:0,r});if(_styled&&ws2[rl])ws2[rl].s={font:{bold:true,color:{rgb:'173916'}}};});
    const wb=XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb,ws1,'Movimientos');
    XLSX.utils.book_append_sheet(wb,ws2,'Resumen');
    const fn=`SEFE_EstadoCuenta_${(c.nombre||'cuenta').replace(/[^a-zA-Z0-9]/g,'_')}_${fechaHoyGT()}.xlsx`;
    descargarXlsx(XLSX,wb,fn);
    toast('✓ Excel descargado',fn);
  }catch(e){console.error('Error Excel estado cuenta:',e);toast('Error al generar Excel',e.message,true);}
}
window.estadoCuentaBancoExcel=estadoCuentaBancoExcel;

// ============================================================
//  CONCILIACIÓN BANCARIA (Banco Industrial · Bi en Línea)
// ============================================================
// Lee el CSV tal cual lo exporta Bi en Línea y lo cruza contra los
// movimientos de la cuenta en SEFE. Dos mañas del archivo: viene en
// Latin-1 (el navegador lo decodifica al subirlo) y la descripción puede
// traer comas sin ir entre comillas. Por eso la fila se arma tomando las
// ÚLTIMAS 4 columnas fijas (No.Doc, Debe, Haber, Saldo) — que nunca traen
// coma — y todo lo que queda en medio es la descripción.

// "DD-MM-YYYY" o "DD/MM/YYYY" → "YYYY-MM-DD"
function _fechaBI(s){
  const m=String(s||'').trim().match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
  return m?`${m[3]}-${m[2]}-${m[1]}`:'';
}
// Texto → número (tolera vacío, símbolos y espacios). El banco no usa
// separador de miles, así que no hay comas dentro de los montos.
function _numBI(s){const n=parseFloat(String(s==null?'':s).replace(/[^0-9.\-]/g,''));return isNaN(n)?0:n;}

// Parsea el CSV de Bi en Línea. Devuelve {cuenta, saldoInicial, desde,
// hasta, filas:[{fecha,tt,descripcion,noDoc,debe,haber,saldo,tipo,monto}]}.
// tipo: 'salida' cuando hay Debe, 'entrada' cuando hay Haber.
function parseCSVBanco(texto){
  const lineas=String(texto||'').split(/\r?\n/);
  let cuenta='',saldoInicial=0,desde='',hasta='',enDatos=false;
  // Columnas DESPUÉS de la descripción: No.Doc, Debe, Haber (y a veces Saldo).
  // Se cuentan desde el encabezado para adaptarse al formato que exporte el
  // banco (con o sin columna de Saldo). Contar desde la DERECHA aguanta las
  // comas dentro de la descripción (ej. "ACH EL VIEJO CAFE, S.A.").
  let kCols=4; // por defecto formato viejo con Saldo (noDoc,debe,haber,saldo)
  const filas=[];
  for(const linea of lineas){
    const l=linea.trim();
    if(!l)continue;
    if(!enDatos){
      const mc=l.match(/^Cuenta:\s*(.+)$/i); if(mc){cuenta=mc[1].trim();continue;}
      const ms=l.match(/Saldo inicial.*?:\s*([-0-9.,]+)/i); if(ms){saldoInicial=_numBI(ms[1]);continue;}
      const md=l.match(/Del\s+(\d{2}\/\d{2}\/\d{4})\s+al\s+(\d{2}\/\d{2}\/\d{4})/i); if(md){desde=_fechaBI(md[1]);hasta=_fechaBI(md[2]);continue;}
      if(/^Fecha\s*,\s*TT\s*,/i.test(l)){
        enDatos=true;
        // total de columnas − (Fecha, TT, Descripción) = columnas de la derecha
        kCols=Math.max(3, l.split(',').length-3);
      }
      continue;
    }
    if(!/^\d{2}[-/]\d{2}[-/]\d{4},/.test(l))continue; // fila válida: empieza con fecha
    const p=l.split(','); const n=p.length; if(n<kCols+2)continue;
    const iNoDoc=n-kCols, iDebe=n-kCols+1, iHaber=n-kCols+2;
    const debe=_numBI(p[iDebe]), haber=_numBI(p[iHaber]);
    const esSalida=debe>0.0000001;
    filas.push({
      fecha:_fechaBI(p[0]), tt:(p[1]||'').trim(),
      descripcion:p.slice(2,iNoDoc).join(',').trim(),
      noDoc:(p[iNoDoc]||'').trim(),
      debe, haber, saldo:(kCols>=4?_numBI(p[n-1]):0),
      tipo:esSalida?'salida':'entrada', monto:esSalida?debe:haber
    });
  }
  // 'corte' = última fecha con movimientos del archivo. Es hasta ahí donde el
  // estado de cuenta tiene datos; comparar contra SEFE más allá de esa fecha
  // sería injusto (SEFE puede tener movimientos que el banco aún no muestra).
  const corte=filas.reduce((mx,f)=>(f.fecha&&f.fecha>mx)?f.fecha:mx,'');
  return {cuenta,saldoInicial,desde,hasta,corte,filas};
}
window.parseCSVBanco=parseCSVBanco;

// Cruza las filas del banco contra los movimientos de SEFE de UNA cuenta.
// Empareja 1 a 1 por tipo (entrada/salida) + monto exacto + fecha cercana
// (±toleranciaDias). Si la referencia de SEFE coincide con el No.Doc del
// banco, ese emparejamiento gana. Devuelve los tres grupos + un resumen.
function conciliarBanco(filasBanco, movsSEFE, opts){
  const tol=(opts&&opts.toleranciaDias!=null)?opts.toleranciaDias:5;
  const dias=(a,b)=>(!a||!b)?0:Math.abs((new Date(a)-new Date(b))/86400000);
  const movs=(movsSEFE||[]).filter(m=>!m.anulado).map(m=>({m,usado:false}));
  const conciliados=[], soloBanco=[];
  filasBanco.forEach(f=>{
    let mejor=null, mejorScore=Infinity;
    movs.forEach(o=>{
      if(o.usado||o.m.tipo!==f.tipo)return;
      if(Math.abs(Number(o.m.monto)-f.monto)>=0.01)return;
      const d=dias(f.fecha,o.m.fecha); if(d>tol)return;
      const refIgual=o.m.referencia&&f.noDoc&&String(o.m.referencia)===String(f.noDoc);
      const score=refIgual?-1:d; // referencia igual manda; si no, la fecha más cercana
      if(score<mejorScore){mejorScore=score;mejor=o;}
    });
    if(mejor){mejor.usado=true;conciliados.push({banco:f,sefe:mejor.m});}
    else soloBanco.push(f);
  });
  const soloSEFE=movs.filter(o=>!o.usado).map(o=>o.m);
  const sumT=(arr,tipo)=>arr.filter(x=>(x.tipo||'')===tipo).reduce((s,x)=>s+Number(x.monto||0),0);
  const resumen={
    totalFilas:filasBanco.length,
    conciliados:conciliados.length, soloBanco:soloBanco.length, soloSEFE:soloSEFE.length,
    bancoEntradas:sumT(filasBanco,'entrada'), bancoSalidas:sumT(filasBanco,'salida'),
    soloBancoEntradas:sumT(soloBanco,'entrada'), soloBancoSalidas:sumT(soloBanco,'salida'),
    soloSEFEEntradas:sumT(soloSEFE,'entrada'), soloSEFESalidas:sumT(soloSEFE,'salida'),
    saldoFinalBanco:filasBanco.length?filasBanco[filasBanco.length-1].saldo:null
  };
  return {conciliados,soloBanco,soloSEFE,resumen};
}
window.conciliarBanco=conciliarBanco;

// ── Conciliación: pantalla ──────────────────────────────────
// Estado en memoria (persiste si se cierra el modal, así al registrar un
// movimiento faltante se puede volver sin re-subir el archivo).
let _concData=null, _concCuentaId=null, _concTab='conc', _concRes=null,
    _concRechazados=new Set(), _concManuales=[], _concEmparejando=null,
    _concArchivoNombre='', _concUltimo=null, _concBusq='';

// Multiempresa: la conciliación en memoria (cuenta elegida, archivo del banco
// subido y emparejamientos) es SIEMPRE de una empresa. Al cambiar de empresa
// hay que vaciarla, si no se queda "trabada" mostrando la conciliación de la
// empresa anterior. Lo llama cambiarEmpresa(), y openConciliacion() se cura
// solo si la cuenta elegida ya no es de la empresa activa.
function _concReset(){
  _concData=null; _concCuentaId=null; _concTab='conc'; _concRes=null;
  _concRechazados=new Set(); _concManuales=[]; _concEmparejando=null;
  _concArchivoNombre=''; _concUltimo=null; _concBusq='';
}
window._concReset=_concReset;

// Nombre de la empresa activa para los rótulos de la conciliación. Antes
// decían "SEFE" fijo, aunque estuvieras en otra empresa (LAML).
function _concEmp(){ try{ return (typeof marcaActiva==='function' && marcaActiva().nombre) || 'SEFE'; }catch(e){ return 'SEFE'; } }

function openConciliacion(){
  const _ctas=cuentasActivasBanco();
  if(!_ctas.length){toast('Sin cuentas','Creá primero una cuenta de banco',true);return;}
  // Si la cuenta que quedó en memoria no es de la empresa activa (se cambió de
  // empresa), se limpia todo y se arranca con la primera cuenta de ésta.
  if(!_concCuentaId || !_ctas.some(c=>String(c.id)===String(_concCuentaId))){
    _concReset(); const c0=_ctas[0]; _concCuentaId=c0?c0.id:null;
  }
  const ops=cuentasActivasBanco().map(c=>`<option value="${c.id}"${String(c.id)===String(_concCuentaId)?' selected':''}>${cuentaLabel(c)}</option>`).join('');
  openMod('Conciliación bancaria',
    `<div class="row">
       <div><label>1. Archivo del banco (CSV de Bi en Línea)</label>
         <input id="conc-file" type="file" accept=".csv,text/csv" onchange="_concArchivo(event)"></div>
       <div><label>2. Cuenta de ${_concEmp()}</label>
         <select id="conc-cuenta" onchange="_concSetCuenta(this.value)">${ops}</select></div>
     </div>
     <div id="conc-cont" style="margin-top:8px"></div>`, null);
  $('#m-save').style.display='none';
  $('#ov').classList.add('modal-wide');
  // Esta pantalla lleva tabla ancha: le damos más aire que el modal normal.
  const _m=document.querySelector('#ov .modal'); if(_m)_m.style.maxWidth='min(96vw,1140px)';
  _concRender();
}
window.openConciliacion=openConciliacion;

// Lee el archivo como Latin-1 (así lo exporta el banco) y lo parsea.
function _concArchivo(ev){
  const f=ev.target.files&&ev.target.files[0]; if(!f)return;
  _concArchivoNombre=f.name||'';
  const rd=new FileReader();
  rd.onload=()=>{
    try{
      const texto=new TextDecoder('windows-1252').decode(rd.result);
      _concData=parseCSVBanco(texto);
      _concRechazados=new Set(); _concManuales=[]; _concEmparejando=null;
      // Si el número de cuenta del archivo calza con una cuenta de SEFE, la elige sola.
      const num=(_concData.cuenta.match(/\d{6,}/)||[])[0];
      if(num){const m=cuentasActivasBanco().find(c=>String(c.numero||'').replace(/\D/g,'')===num);if(m){_concCuentaId=m.id;const sel=$('#conc-cuenta');if(sel)sel.value=m.id;}}
      if(!_concData.filas.length)toast('Archivo sin movimientos','¿Es el CSV que exporta Bi en Línea?',true);
      _concRender();
    }catch(e){console.error('conciliación:',e);toast('No se pudo leer el archivo',e.message||String(e),true);}
  };
  rd.readAsArrayBuffer(f);
}
window._concArchivo=_concArchivo;
window._concSetCuenta=function(id){_concCuentaId=id;_concRender();};
window._concIrTab=function(t){_concTab=t;_concRender();};

// ── Buscador de la conciliación ──
// Filtra las filas de la pestaña abierta mientras se escribe (sin redibujar,
// para no perder el cursor) y muestra en cada pestaña cuántas coincidencias
// tiene. Busca en fecha, descripción del banco, No. de documento, concepto en
// el sistema y montos — con o sin coma (misma regla _normBusq del resto).
// Las filas no se sacan de la lista: se ocultan, así los botones que ubican
// la fila por su posición (ej. "Registrar") siguen apuntando a la correcta.
function _concTxtBusq(t,x){
  const nb=(typeof _normBusq==='function')?_normBusq:(v=>String(v||'').toLowerCase());
  const mon=v=>money(Number(v)||0)+' '+String(v==null?'':v);
  const bank=f=>[fdate(f.fecha),f.descripcion,f.noDoc,mon(f.monto),f.tipo].join(' ');
  const sefe=m=>[fdate(m.fecha),m.concepto,m.referencia,mon(m.monto),m.tipo].join(' ');
  let txt='';
  if(t==='banco')txt=bank(x);
  else if(t==='sefe')txt=sefe(x);
  else txt=bank(x.banco)+' '+(x.grupo?x.sefes.map(sefe).join(' '):(x.sefe?sefe(x.sefe):''));
  return nb(txt);
}
function _concNumCoinc(r){
  const q=(typeof _normBusq==='function')?_normBusq((_concBusq||'').trim()):(_concBusq||'').trim().toLowerCase();
  if(!q||!r)return null;
  const c=(t,arr)=>arr.filter(x=>_concTxtBusq(t,x).includes(q)).length;
  return {conc:c('conc',r.conciliados),banco:c('banco',r.soloBanco),sefe:c('sefe',r.soloSEFE)};
}
// Oculta las filas de la tabla visible que no coinciden y actualiza los contadores.
function _concAplicarBusq(){
  const cont=document.getElementById('conc-tabla'); if(!cont)return;
  const nb=(typeof _normBusq==='function')?_normBusq:(v=>String(v||'').toLowerCase());
  const q=nb((_concBusq||'').trim());
  let vis=0,tot=0;
  cont.querySelectorAll('tbody > tr').forEach(tr=>{
    if(tr.dataset.sinCoinc)return;
    tot++;
    // Solo el texto que se ve en las celdas de datos (sin botones ni casillas).
    const txt=nb([...tr.children].filter(td=>!td.querySelector('button,input')).map(td=>td.textContent).join(' '));
    const ok=!q||txt.includes(q);
    tr.style.display=ok?'':'none'; if(ok)vis++;
  });
  const tb=cont.querySelector('tbody');
  let aviso=tb&&tb.querySelector('tr[data-sin-coinc]');
  if(tb&&q&&tot&&!vis){
    if(!aviso){aviso=document.createElement('tr');aviso.dataset.sinCoinc='1';tb.appendChild(aviso);}
    aviso.innerHTML='<td colspan="20" class="empty">Nada coincide con “'+escHtml(_concBusq.trim())+'” en esta pestaña.</td>';
  }else if(aviso)aviso.remove();
  const n=_concNumCoinc(_concRes);
  ['conc','banco','sefe'].forEach(t=>{
    const el=document.getElementById('conc-n-'+t); if(!el)return;
    const totT=_concRes?(t==='conc'?_concRes.conciliados:t==='banco'?_concRes.soloBanco:_concRes.soloSEFE).length:0;
    el.textContent='('+(n?(n[t]+' de '+totT):totT)+')';
  });
  const info=document.getElementById('conc-busq-info');
  if(info)info.textContent=q?(vis+' de '+tot+' en esta pestaña'):'';
  const lim=document.getElementById('conc-busq-limpiar'); if(lim)lim.style.display=q?'':'none';
  // Con una búsqueda activa, "Marcar todos" marca solo lo que se ve (y lo dice).
  const mt=document.getElementById('conc-marcar-todos');
  if(mt){mt.textContent=q?('✔ Marcar los '+vis+' visibles'):'✔ Marcar todos';mt.disabled=!!(q&&!vis);}
}
window._concBuscar=function(v){_concBusq=v||'';_concAplicarBusq();};
window._concLimpiarBusq=function(){_concBusq='';const i=document.getElementById('conc-busq');if(i){i.value='';i.focus();}_concAplicarBusq();};

// Marca/desmarca un movimiento como conciliado (persiste en la base).
window._concMarcar=function(id,val){
  const m=movimientosBanco.find(x=>String(x.id)===String(id)); if(!m)return;
  const antes=m.conciliado; m.conciliado=(val===true); m.conciliadoEl=m.conciliado?new Date().toISOString():null;
  Promise.resolve(typeof marcarConciliadoBanco==='function'?marcarConciliadoBanco(id,m.conciliado):false).then(okr=>{
    if(okr===false){m.conciliado=antes;toast('No se pudo guardar la marca','¿Ya corriste el SQL de conciliación (paso 1)?',true);_concRender();}
  });
};
// Marca un movimiento de "Sólo en <empresa>" como conciliado DIRECTO, sin
// emparejarlo con una línea de este estado de cuenta. Es el caso del arrastre:
// un movimiento (ej. de octubre) cuya línea del banco está en un mes anterior
// y ya cuadró allá. Así deja de aparecer y de arrastrarse en los próximos cortes.
window._concConciliarSolo=function(id){
  const m=movimientosBanco.find(x=>String(x.id)===String(id)); if(!m)return;
  const antes=m.conciliado, antesEl=m.conciliadoEl;
  m.conciliado=true; m.conciliadoEl=new Date().toISOString();
  _concRender();
  Promise.resolve(typeof marcarConciliadoBanco==='function'?marcarConciliadoBanco(id,true):false).then(okr=>{
    if(okr===false){ m.conciliado=antes; m.conciliadoEl=antesEl; toast('No se pudo guardar la marca','¿Ya corriste el SQL de conciliación (paso 1)?',true); _concRender(); }
    else toast('✓ Marcado como conciliado','Ya no se arrastra en próximos cortes');
  });
};
// Marca de una vez todos los que ya conciliaron solos.
window._concMarcarTodos=function(){
  if(!_concRes||!_concRes.conciliados.length)return;
  // Incluye los cruces 1 a 1 y los grupos (1 banco ↔ varios cobros).
  // Con una búsqueda activa, solo los que se ven en pantalla (las filas van en
  // el mismo orden que _concRes.conciliados).
  let lista=_concRes.conciliados;
  if(String(_concBusq||'').trim()){
    const filas=[...document.querySelectorAll('#conc-tabla tbody > tr')].filter(tr=>!tr.dataset.sinCoinc);
    if(filas.length===lista.length)lista=lista.filter((x,i)=>filas[i].style.display!=='none');
    else{const q=_normBusq(_concBusq.trim());lista=lista.filter(x=>_concTxtBusq('conc',x).includes(q));}
    if(!lista.length)return;
  }
  const ids=[];
  lista.forEach(x=>{ if(x.grupo)x.sefes.forEach(m=>ids.push(m.id)); else if(x.sefe)ids.push(x.sefe.id); });
  ids.forEach(id=>{const m=movimientosBanco.find(x=>String(x.id)===String(id));if(m){m.conciliado=true;m.conciliadoEl=new Date().toISOString();}});
  _concRender();
  Promise.resolve(typeof marcarConciliadoBanco==='function'?marcarConciliadoBanco(ids,true):false).then(okr=>{
    if(okr===false)toast('No se pudieron guardar','¿Ya corriste el SQL de conciliación (paso 1)?',true);
    else toast('✓ Marcados como conciliados',ids.length+' movimientos');
  });
};

// ── Ajustes manuales (separar / emparejar a mano, con memoria) ──
function _concBankKey(f){return f.fecha+'|'+f.tipo+'|'+f.monto+'|'+(f.noDoc||'');}
// Restaura los emparejamientos a mano guardados (conciliadoRef) cuyas líneas
// del banco estén en el archivo cargado. Es idempotente (no duplica).
function _concSeedManuales(){
  if(!_concData||!_concData.filas||!_concCuentaId)return;
  const keys=new Set(_concData.filas.map(f=>_concBankKey(f)));
  (typeof movimientosBanco!=='undefined'?movimientosBanco:[]).forEach(m=>{
    if(m.anulado||!m.conciliadoRef)return;
    if(String(m.cuentaId)!==String(_concCuentaId))return;
    if(!keys.has(m.conciliadoRef))return;
    if(_concRechazados.has(m.conciliadoRef+'||'+m.id))return;
    if(_concManuales.some(x=>String(x.sefeId)===String(m.id)&&x.bankKey===m.conciliadoRef))return;
    _concManuales.push({bankKey:m.conciliadoRef, sefeId:m.id});
  });
}
// Separar un cruce (un falso positivo del automático o un emparejado a mano).
window._concSeparar=function(bankKey,sefeId){
  const i=_concManuales.findIndex(m=>m.bankKey===bankKey&&String(m.sefeId)===String(sefeId));
  if(i>=0){
    _concManuales.splice(i,1);
    // Si era un emparejamiento a mano guardado, se borra la memoria.
    const m=movimientosBanco.find(x=>String(x.id)===String(sefeId));
    if(m&&m.conciliadoRef===bankKey){
      m.conciliado=false;m.conciliadoEl=null;m.conciliadoRef=null;
      Promise.resolve(typeof marcarConciliadoBanco==='function'?marcarConciliadoBanco(sefeId,false):false);
    }
    _concRechazados.add(bankKey+'||'+sefeId); // que no lo re-agregue el seed en esta sesión
  } else _concRechazados.add(bankKey+'||'+sefeId);
  _concRender();
};
// Empezar a emparejar a mano una fila del banco: pide elegir la de SEFE.
window._concEmparejar=function(bankKey){_concEmparejando=bankKey;_concTab='sefe';_concRender();};
window._concCancelarEmparejar=function(){_concEmparejando=null;_concRender();};
// Confirmar el emparejamiento a mano con un movimiento de SEFE.
window._concConfirmarManual=function(sefeId){
  if(!_concEmparejando)return;
  const bankKey=_concEmparejando;
  _concManuales.push({bankKey,sefeId});
  _concRechazados.delete(bankKey+'||'+sefeId);
  // Guardar el emparejamiento a mano (memoria): marca el movimiento como
  // conciliado y guarda la llave de la línea del banco.
  const m=movimientosBanco.find(x=>String(x.id)===String(sefeId));
  if(m){m.conciliado=true;m.conciliadoEl=new Date().toISOString();m.conciliadoRef=bankKey;}
  Promise.resolve(typeof marcarConciliadoBanco==='function'?marcarConciliadoBanco(sefeId,true,bankKey):false).then(okr=>{
    if(okr===false)toast('No se pudo guardar el emparejamiento','¿Ya corriste el SQL de conciliación?',true);
  });
  // Un depósito del banco puede juntar VARIOS cobros. Si con lo elegido ya
  // cuadra el monto del banco, cerramos; si todavía falta, seguimos sumando.
  const objetivo=_concMontoBanco(bankKey);
  const suma=_concSumaGrupo(bankKey);
  const resta=Math.round((objetivo-suma)*100)/100;
  if(Math.abs(resta)<0.01){
    _concEmparejando=null;_concTab='conc';_concRender();
    toast('✓ Emparejado a mano',money(objetivo)+' cuadrado'+(_concManuales.filter(x=>x.bankKey===bankKey).length>1?(' con '+_concManuales.filter(x=>x.bankKey===bankKey).length+' cobros'):''));
  }else{
    _concTab='sefe';_concRender();
    if(resta>0)toast('Llevás '+money(suma)+' de '+money(objetivo),'Faltan '+money(resta)+' — elegí otro cobro del depósito');
    else toast('Te pasaste por '+money(-resta),'Quitá alguno con ✕ en la pestaña Conciliados');
  }
};
// Monto (absoluto) de la línea del banco, leído de su llave.
function _concMontoBanco(bankKey){
  const bl=(_concData&&_concData.filas||[]).find(f=>_concBankKey(f)===bankKey);
  return bl?Math.abs(Number(bl.monto)||0):Math.abs(Number((String(bankKey).split('|')[2])||0));
}
// Suma de los cobros ya emparejados a mano con esa línea del banco.
function _concSumaGrupo(bankKey){
  return _concManuales.filter(x=>x.bankKey===bankKey).reduce((s,x)=>{
    const m=movimientosBanco.find(y=>String(y.id)===String(x.sefeId));return s+(m?Number(m.monto||0):0);
  },0);
}
// Separar TODO un grupo (depósito ↔ varios cobros): devuelve los cobros a
// "Sólo en <empresa>" y la línea a "Sólo en el banco".
window._concSepararGrupo=function(bankKey){
  _concManuales.filter(x=>x.bankKey===bankKey).forEach(p=>{
    const m=movimientosBanco.find(y=>String(y.id)===String(p.sefeId));
    if(m){m.conciliado=false;m.conciliadoEl=null;m.conciliadoRef=null;}
    Promise.resolve(typeof marcarConciliadoBanco==='function'?marcarConciliadoBanco(p.sefeId,false):false);
    _concRechazados.add(bankKey+'||'+p.sefeId);
  });
  _concManuales=_concManuales.filter(x=>x.bankKey!==bankKey);
  _concRender();
};

// ── Guardar la conciliación y ver el historial ──────────────
let _guardandoConc=false;
window._concGuardar=function(){
  if(_guardandoConc)return;                 // evita el doble clic que duplicaba la conciliación
  if(!_concUltimo||_concUltimo.saldoBanco==null){toast('Nada que guardar','Subí un estado de cuenta primero',true);return;}
  _guardandoConc=true;
  const rec=Object.assign({},_concUltimo,{archivo:_concArchivoNombre||'',guardadoPor:(typeof currentUser!=='undefined'?currentUser:'')});
  Promise.resolve(typeof guardarConciliacion==='function'?guardarConciliacion(rec):null).then(saved=>{
    if(!saved){toast('No se pudo guardar','¿Ya corriste el SQL de conciliaciones?',true);return;}
    if(typeof conciliaciones!=='undefined')conciliaciones.unshift(saved);
    if(typeof logAudit==='function')logAudit('Conciliación guardada',((cuentasBanco.find(c=>String(c.id)===String(rec.cuentaId))||{}).nombre||'')+' · '+rec.desde+'→'+rec.hasta+' · dif '+money(rec.diferencia));
    toast('✓ Conciliación guardada','Quedó en el historial');
  }).finally(()=>{ _guardandoConc=false; });
};
window._concHistorial=function(){
  const lista=(typeof conciliaciones!=='undefined'?conciliaciones:[]).slice();
  const nom=id=>(cuentasBanco.find(c=>String(c.id)===String(id))||{}).nombre||'—';
  const filas=lista.length?lista.map(c=>`<tr>
      <td style="white-space:nowrap">${c.guardadoEl?fdatehora(new Date(c.guardadoEl)):'—'}</td>
      <td>${escHtml(nom(c.cuentaId))}</td>
      <td style="white-space:nowrap">${c.desde?fdate(c.desde):'—'} → ${c.hasta?fdate(c.hasta):'—'}</td>
      <td class="num">${money(c.saldoBanco)}</td>
      <td class="num">${money(c.saldoSefe)}</td>
      <td class="num" style="font-weight:700;color:${Math.abs(c.diferencia)<0.01?'var(--ok)':'var(--warn)'}">${money(c.diferencia)}</td>
      <td class="num">${c.nConciliados}</td>
      <td class="num">${c.nSoloBanco+c.nSoloSefe}</td>
      <td>${escHtml(c.guardadoPor||'')}</td>
    </tr>`).join(''):'<tr><td colspan="9" class="empty">Todavía no hay conciliaciones guardadas.</td></tr>';
  openMod('Historial de conciliaciones',
    `<div style="display:flex;justify-content:flex-end;margin-bottom:8px">${lista.length?'<button class="btn btn-primary btn-sm" onclick="_concHistorialExcel()">Descargar Excel</button>':''}</div>
     <div style="overflow-x:auto"><table><thead><tr><th>Guardada</th><th>Cuenta</th><th>Período</th><th class="num">Saldo banco</th><th class="num">Saldo ${_concEmp()}</th><th class="num">Diferencia</th><th class="num">Concil.</th><th class="num">Faltan</th><th>Por</th></tr></thead><tbody>${filas}</tbody></table></div>`, null);
  $('#m-save').style.display='none';
  $('#ov').classList.add('modal-wide');
  const _m=document.querySelector('#ov .modal'); if(_m)_m.style.maxWidth='min(96vw,1040px)';
};
window._concHistorialExcel=async function(){
  const lista=(typeof conciliaciones!=='undefined'?conciliaciones:[]);
  if(!lista.length){toast('Sin datos para exportar',null,true);return;}
  try{
    const {XLSX,styled:_styled}=await _cargarXLSX();
    const nom=id=>(cuentasBanco.find(c=>String(c.id)===String(id))||{}).nombre||'';
    const _emp=(typeof marcaActiva==='function'?marcaActiva():{});
    const meta=[[_emp.membrete||_emp.nombre||'SEFE'],['HISTORIAL DE CONCILIACIONES'],['Generado el:',fdatehora(new Date())],['Generado por:',(typeof currentUser!=='undefined'?currentUser:'')],[]];
    const HR=5;
    const ws=XLSX.utils.aoa_to_sheet(meta);
    const _en=_emp.nombre||'SEFE';
    const data=lista.map(c=>({'Guardada':c.guardadoEl?fdatehora(new Date(c.guardadoEl)):'',Cuenta:nom(c.cuentaId),Desde:c.desde?fdate(c.desde):'',Hasta:c.hasta?fdate(c.hasta):'','Saldo banco':c.saldoBanco,['Saldo '+_en]:c.saldoSefe,'Diferencia':c.diferencia,'Conciliados':c.nConciliados,'Sólo banco':c.nSoloBanco,['Sólo '+_en]:c.nSoloSefe,'Por':c.guardadoPor||''}));
    XLSX.utils.sheet_add_json(ws,data,{origin:'A'+(HR+1)});
    const _keys=Object.keys(data[0]);
    const moneyCols=_keys.map((k,i)=>/saldo|diferencia/i.test(k)?i:-1).filter(i=>i>=0);
    _estiloExcelHoja(XLSX,ws,{styled:_styled,headerRow:HR,nCols:_keys.length,dataRows:data.length,moneyCols,totalRow:null,brandRow:0,titleRow:1,metaRows:[2,3]});
    const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Conciliaciones');
    const fn=(_en.replace(/[^a-zA-Z0-9]/g,'_')||'SEFE')+'_conciliaciones_'+fechaHoyGT()+'.xlsx';
    if(typeof descargarXlsx==='function')descargarXlsx(XLSX,wb,fn); else XLSX.writeFile(wb,fn);
    toast('✓ Excel descargado',fn);
  }catch(e){console.error('Historial Excel:',e);toast('No se pudo generar el Excel',e.message||String(e),true);}
};

// Filtra los movimientos de SEFE de la cuenta y cruza. Se ancla al CORTE del
// estado de cuenta (su última fecha): los movimientos de SEFE posteriores a
// esa fecha no cuentan (son de después del estado de cuenta) — se muestran
// aparte para que no inflen la diferencia.
function _concCalcular(){
  if(!_concData||!_concCuentaId)return null;
  const desde=_concData.desde||'0000-01-01';
  const corte=_concData.corte||_concData.hasta||'9999-12-31';
  const iso=d=>d.toISOString().slice(0,10);
  const dz=new Date(desde);dz.setDate(dz.getDate()-7);
  const dB=iso(dz);
  const dela=m=>!m.anulado&&String(m.cuentaId)===String(_concCuentaId)&&(m.fecha||'').slice(0,10)>=dB;
  const enRango=movimientosBanco.filter(m=>dela(m)&&(m.fecha||'').slice(0,10)<=corte);
  const posteriores=movimientosBanco.filter(m=>dela(m)&&(m.fecha||'').slice(0,10)>corte).length;
  const r=conciliarBanco(_concData.filas, enRango, {toleranciaDias:5});
  // Un sobrante de SEFE sólo se saca de la lista si YA está conciliado: cuadró
  // contra el banco en su mes, así que está en el saldo del banco Y en el de
  // SEFE → se cancela, no es parte de la diferencia de este corte. Los que NO
  // están conciliados SÍ se muestran —incluidos los arrastres de meses
  // anteriores—: son pendientes reales que hay que conciliar y no deben
  // perderse (además el saldo de SEFE los incluye, así que sostienen la
  // diferencia). Sacar por fecha estaba mal: escondía pendientes de verdad.
  // OJO: no sacar los que están emparejados A MANO con una línea del estado de
  // cuenta ACTUAL. _concAjustar los arma como cruces (incluidos los grupos
  // 1 banco ↔ varios cobros); si los filtráramos acá por estar "conciliados",
  // desaparecerían antes de agruparse y la línea del banco quedaría suelta.
  const _refsArchivo=new Set((_concData.filas||[]).map(f=>_concBankKey(f)));
  const _manualIds=new Set((_concManuales||[]).map(x=>String(x.sefeId)));
  const _enGrupoActual=m=> _manualIds.has(String(m.id)) || (m.conciliadoRef && _refsArchivo.has(m.conciliadoRef));
  const yaConciliados=r.soloSEFE.filter(m=>m.conciliado===true && !_enGrupoActual(m)).length;
  r.soloSEFE=r.soloSEFE.filter(m=> m.conciliado!==true || _enGrupoActual(m));
  // De los que quedan, cuántos son de un mes anterior (arrastres sin conciliar).
  const arrastres=r.soloSEFE.filter(m=>(m.fecha||'').slice(0,10)<desde).length;
  r._posteriores=posteriores; r._yaConciliados=yaConciliados; r._arrastres=arrastres; r._corte=corte; r._desde=desde;
  return r;
}

// Aplica los ajustes manuales de la sesión sobre el resultado del cruce:
// saca los cruces rechazados y arma los emparejados a mano. Recalcula el
// resumen para que la diferencia refleje los ajustes.
function _concAjustar(r){
  if(!r)return r;
  let conc=r.conciliados.slice(), sb=r.soloBanco.slice(), ss=r.soloSEFE.slice();
  conc=conc.filter(x=>{
    const k=_concBankKey(x.banco)+'||'+x.sefe.id;
    if(_concRechazados.has(k)){sb.push(x.banco);ss.push(x.sefe);return false;}
    return true;
  });
  // Emparejados a mano: se agrupan por línea del banco para permitir que UN
  // depósito del banco cuadre con VARIOS cobros del sistema (ej. el banco
  // junta 3 cobros en un solo depósito). Si al grupo le toca un solo cobro,
  // se muestra como un cruce normal 1 a 1.
  const porBanco={};
  _concManuales.forEach(mm=>{(porBanco[mm.bankKey]=porBanco[mm.bankKey]||[]).push(mm.sefeId);});
  Object.keys(porBanco).forEach(bankKey=>{
    const bi=sb.findIndex(f=>_concBankKey(f)===bankKey);
    if(bi<0)return;
    const sefes=[];
    porBanco[bankKey].forEach(sid=>{const si=ss.findIndex(m=>String(m.id)===String(sid));if(si>=0)sefes.push(ss.splice(si,1)[0]);});
    if(!sefes.length)return;
    const banco=sb.splice(bi,1)[0];
    if(sefes.length===1)conc.push({banco,sefe:sefes[0],manual:true});
    else conc.push({banco,sefes,manual:true,grupo:true});
  });
  const sumT=(arr,tipo)=>arr.filter(x=>(x.tipo||'')===tipo).reduce((s,x)=>s+Number(x.monto||0),0);
  const resumen=Object.assign({},r.resumen,{
    conciliados:conc.length, soloBanco:sb.length, soloSEFE:ss.length,
    soloBancoEntradas:sumT(sb,'entrada'), soloBancoSalidas:sumT(sb,'salida'),
    soloSEFEEntradas:sumT(ss,'entrada'), soloSEFESalidas:sumT(ss,'salida')
  });
  return {conciliados:conc, soloBanco:sb, soloSEFE:ss, resumen, _corte:r._corte, _desde:r._desde, _posteriores:r._posteriores, _yaConciliados:r._yaConciliados, _arrastres:r._arrastres};
}

function _concRender(){
  const cont=$('#conc-cont'); if(!cont)return;
  if(!_concData){cont.innerHTML='<div class="empty" style="padding:24px 10px">Subí el archivo CSV que exporta Bi en Línea (Movimientos → Exportar) y el sistema lo cruza solo con los movimientos de la cuenta.</div>';return;}
  _concSeedManuales(); // restaurar emparejamientos a mano guardados
  const r=_concAjustar(_concCalcular()); _concRes=r;
  if(!r){cont.innerHTML='<div class="empty">Elegí la cuenta de '+_concEmp()+'.</div>';return;}
  const res=r.resumen;
  const cuenta=cuentasBanco.find(c=>String(c.id)===String(_concCuentaId));
  const corte=r._corte||_concData.hasta;   // hasta la última fecha del estado de cuenta
  const _sd=(typeof _estadoCuentaBancoData==='function')?_estadoCuentaBancoData(Number(_concCuentaId),_concData.desde,corte):null;
  const saldoSEFE=_sd?_sd.saldoFinal:null;  // saldo de SEFE al corte (no a hoy)
  const sefeOpen=_sd?_sd.saldoAntes:null;   // saldo de SEFE al inicio del período
  const M=x=>x==null?'—':money(x);
  const dif=(res.saldoFinalBanco!=null&&saldoSEFE!=null)?Math.round((res.saldoFinalBanco-saldoSEFE)*100)/100:null;
  const cuadra=dif!=null&&Math.abs(dif)<0.01;
  const pct=res.totalFilas?Math.round(r.conciliados.length/res.totalFilas*100):0;
  // Resumen listo para guardar en el historial.
  _concUltimo={cuentaId:_concCuentaId, desde:_concData.desde, hasta:corte,
    saldoBanco:res.saldoFinalBanco, saldoSefe:saldoSEFE, diferencia:dif,
    nConciliados:r.conciliados.length, nSoloBanco:r.soloBanco.length, nSoloSefe:r.soloSEFE.length};
  // Tarjetas propias con grilla que se reacomoda (evita que el contenido
  // empuje el modal más ancho y corte los valores).
  const kpiT=(lbl,val,sub,col)=>`<div style="background:var(--surface-2);border:1px solid var(--line);border-radius:12px;padding:11px 14px;min-width:0">
    <div style="font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--muted)">${lbl}</div>
    <div style="font-size:18px;font-weight:800;margin-top:3px;white-space:nowrap;color:${col||'var(--ink)'}">${val}</div>
    <div style="font-size:11px;color:var(--muted);margin-top:2px">${sub||'&nbsp;'}</div></div>`;
  let html=`<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:10px;margin:12px 0 4px">
    ${kpiT('Saldo según el banco',M(res.saldoFinalBanco),corte?('al '+fdate(corte)):'')}
    ${kpiT('Saldo según '+_concEmp(),M(saldoSEFE),(cuenta?cuenta.nombre:'')+(corte?(' · al '+fdate(corte)):''))}
    ${kpiT('Diferencia',dif==null?'—':M(dif),cuadra?'¡cuadra!':'falta registrar',cuadra?'var(--ok)':'var(--warn)')}
    ${kpiT('Conciliado',r.conciliados.length+' / '+res.totalFilas,pct+'%')}
  </div>`;
  // #1 — Explicación de la diferencia (el cuadre): de qué está hecha y a
  // cuánto bajaría si se registra lo que falta.
  const bankOpen=_concData.saldoInicial||0;
  const openGap=(sefeOpen!=null)?Math.round((sefeOpen-bankOpen)*100)/100:0;
  const soloSEFEnet=Math.round((res.soloSEFEEntradas-res.soloSEFESalidas)*100)/100;
  const soloBancoNet=Math.round((res.soloBancoEntradas-res.soloBancoSalidas)*100)/100;
  const difRestante=Math.round((openGap+soloSEFEnet)*100)/100; // lo que quedaría tras registrar lo del banco
  if(dif!=null&&cuadra){
    html+=`<div style="background:var(--ok-bg,#e8f3e4);border:1px solid var(--line);border-radius:12px;padding:11px 14px;margin:6px 0 2px;font-size:13px"><b style="color:var(--ok)">✔ La cuenta cuadra con el banco.</b> El saldo de ${_concEmp()} coincide con el del estado de cuenta.</div>`;
  }else if(dif!=null){
    const parte=(emoji,txt,val,nota)=>(Math.abs(val)>=0.01)?`<div style="display:flex;justify-content:space-between;gap:12px;align-items:baseline;margin:6px 0">
      <span>${emoji} ${txt}${nota?`<div style="color:var(--muted-2);font-size:11px;margin-top:1px">${nota}</div>`:''}</span>
      <span class="num" style="font-weight:700;white-space:nowrap">${money(Math.abs(val))}</span></div>`:'';
    const p1=parte('🔴','Saldo inicial distinto — '+_concEmp()+' arranca en '+money(sefeOpen)+' y el banco en '+money(bankOpen),openGap,'Casi siempre es el saldo inicial de la cuenta mal puesto. Se corrige una sola vez.');
    const p2=parte('🟡','Falta registrar del banco ('+res.soloBanco+' mov.)',soloBancoNet,'Registralos en la pestaña “Sólo en el banco”.');
    const p3=parte('🔵','En SEFE y el banco aún no lo muestra ('+res.soloSEFE+' mov.)',soloSEFEnet,'Normal si son de fin de mes; caen en el próximo estado de cuenta.');
    html+=`<div style="background:var(--surface-2);border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin:6px 0 2px">
      <div style="font-weight:700;margin-bottom:2px">¿De qué está hecha la diferencia de ${money(Math.abs(dif))}?</div>
      ${p1}${p2}${p3}
      <div style="border-top:1px solid var(--line);margin-top:9px;padding-top:9px;font-size:12.5px">
        👉 Registrando lo que falta del banco, la diferencia quedaría en <b>${money(difRestante)}</b>${(Math.abs(openGap)>=0.01)?` — y en <b>${money(soloSEFEnet)}</b> si además corregís el saldo inicial de la cuenta`:''}.
      </div>
    </div>`;
  }
  if(r._posteriores>0){
    html+=`<div style="font-size:12px;color:var(--muted);background:var(--surface-2);border:1px dashed var(--line-strong);border-radius:10px;padding:8px 12px;margin:6px 0 2px">ℹ️ ${r._posteriores} movimiento(s) de ${_concEmp()} posteriores al ${fdate(corte)} no se cuentan acá — son de después de este estado de cuenta y aparecerán en el próximo.</div>`;
  }
  if(r._yaConciliados>0){
    html+=`<div style="font-size:12px;color:var(--muted);background:var(--surface-2);border:1px dashed var(--line-strong);border-radius:10px;padding:8px 12px;margin:6px 0 2px">ℹ️ ${r._yaConciliados} movimiento(s) de ${_concEmp()} ya conciliados no se cuentan acá — cuadraron contra el banco en su mes.</div>`;
  }
  if(r._arrastres>0){
    html+=`<div style="font-size:12px;color:#7A4A07;background:var(--warn-bg,#fbf1d9);border:1px solid var(--warn);border-radius:10px;padding:8px 12px;margin:6px 0 2px">⚠️ De la lista "Sólo en ${_concEmp()}", ${r._arrastres} son de un mes anterior y siguen SIN conciliar — revisalos y conciliálos (o corregilos) para que dejen de arrastrarse.</div>`;
  }
  if(_concEmparejando){
    const bf=(_concData&&_concData.filas||[]).find(f=>_concBankKey(f)===_concEmparejando);
    const obj=_concMontoBanco(_concEmparejando);
    const sum=_concSumaGrupo(_concEmparejando);
    const falta=Math.round((obj-sum)*100)/100;
    const nEleg=_concManuales.filter(x=>x.bankKey===_concEmparejando).length;
    html+=`<div style="background:var(--warn-bg,#fbf1d9);border:1px solid var(--warn);border-radius:10px;padding:9px 13px;margin:6px 0 2px;font-size:13px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;color:#7A4A07">
      <span>👉 Depósito del banco <b>${money(obj)}</b>${bf?' · '+escHtml(bf.descripcion):''}. Elegí abajo el/los cobros de ${_concEmp()} que lo forman (botón <b>"Emparejar con esta"</b>).${nEleg?` <b>Llevás ${money(sum)} en ${nEleg} cobro(s)</b> — ${Math.abs(falta)<0.01?'✔ cuadra':(falta>0?('faltan '+money(falta)):('te pasaste '+money(-falta)))}.`:''}</span>
      <span style="flex:1"></span>
      <button class="btn btn-ghost btn-sm" onclick="_concCancelarEmparejar()">Terminar</button></div>`;
  }
  const tab=(t,txt,n)=>`<button class="btn ${_concTab===t?'btn-primary':'btn-ghost'} btn-sm" onclick="_concIrTab('${t}')">${txt} <span id="conc-n-${t}">(${n})</span></button>`;
  const _vb=String(_concBusq||'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
  html+=`<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:14px 0 0">
    <div style="position:relative;flex:1;min-width:220px;max-width:460px">
      <input id="conc-busq" type="search" value="${_vb}" oninput="_concBuscar(this.value)" autocomplete="off"
        placeholder="Buscar: monto, descripción, No. de documento, fecha…" style="width:100%;padding-left:32px">
      <svg viewBox="0 0 24 24" style="position:absolute;left:10px;top:50%;transform:translateY(-50%);width:15px;height:15px;fill:none;stroke:var(--muted);stroke-width:2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
    </div>
    <span id="conc-busq-info" style="font-size:12px;color:var(--muted)"></span>
    <button id="conc-busq-limpiar" class="btn btn-ghost btn-sm" style="display:none" onclick="_concLimpiarBusq()">Limpiar</button>
  </div>`;
  html+=`<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0 2px">
    ${tab('conc','✅ Conciliados',r.conciliados.length)}
    ${tab('banco','🟡 Sólo en el banco',r.soloBanco.length)}
    ${tab('sefe','🔴 Sólo en '+_concEmp(),r.soloSEFE.length)}
    <span style="flex:1"></span>
    <button class="btn btn-ghost btn-sm" onclick="_concHistorial()">📋 Historial</button>
    <button class="btn btn-primary btn-sm" onclick="_concGuardar()">💾 Guardar conciliación</button>
  </div>
  <div id="conc-tabla" style="overflow-x:auto">${_concTabla(r)}</div>`;
  cont.innerHTML=html;
  _concAplicarBusq(); // reaplicar la búsqueda (al cambiar de pestaña o recalcular)
}

function _concTabla(r){
  const bdg=t=>t==='entrada'?'<span class="badge b-ok" style="font-size:10px">▲ Entrada</span>':'<span class="badge b-danger" style="font-size:10px">▼ Salida</span>';
  const doc=d=>`<div style="color:var(--muted-2);font-size:11px">Doc ${d||'—'}</div>`;
  // Suma del lado SEFE de un cruce (uno o varios cobros si es un grupo).
  const sumSefe=x=>x.grupo?x.sefes.reduce((s,m)=>s+Number(m.monto||0),0):Number((x.sefe&&x.sefe.monto)||0);
  // Etiqueta "a mano" / "dif Qxx" cuando el par es manual o los montos difieren.
  const difBadge=x=>{const d=Math.round((Number(x.banco.monto)-sumSefe(x))*100)/100;const p=[];if(x.manual)p.push(x.grupo?('a mano · '+x.sefes.length+' cobros'):'a mano');if(Math.abs(d)>=0.01)p.push('dif '+money(Math.abs(d)));return p.length?` <span class="badge b-warn" style="font-size:10px">${p.join(' · ')}</span>`:'';};
  // Celdas que cambian según sea cruce 1 a 1 o un grupo (1 banco ↔ varios cobros).
  const estaMarcado=x=>x.grupo?x.sefes.every(m=>m.conciliado):!!(x.sefe&&x.sefe.conciliado);
  const chkCell=x=>x.grupo
    ? `<input type="checkbox" checked disabled title="Emparejado a mano (${x.sefes.length} cobros)">`
    : `<input type="checkbox" ${x.sefe.conciliado?'checked':''} onclick="_concMarcar(${x.sefe.id},this.checked)">`;
  const coincideCell=x=>x.grupo
    ? `↔ <b>${x.sefes.length} cobros</b>: ${x.sefes.map(m=>escHtml(m.concepto||'movimiento')+' ('+money(m.monto)+')').join(' · ')}${difBadge(x)}`
    : `↔ ${escHtml((x.sefe&&x.sefe.concepto)||'movimiento')}${difBadge(x)}`;
  const xCell=x=>x.grupo
    ? `<button class="btn btn-ghost btn-sm" title="Separar el grupo" onclick="_concSepararGrupo('${_concBankKey(x.banco)}')">✕</button>`
    : `<button class="btn btn-ghost btn-sm" title="Separar — no es el mismo" onclick="_concSeparar('${_concBankKey(x.banco)}',${x.sefe.id})">✕</button>`;
  if(_concTab==='conc'){
    if(!r.conciliados.length)return '<div class="empty">Nada conciliado todavía.</div>';
    const marcados=r.conciliados.filter(estaMarcado).length;
    const head=`<div style="display:flex;align-items:center;gap:10px;margin:6px 0 8px;flex-wrap:wrap">
      <span style="font-size:12.5px;color:var(--muted)">Marcados como conciliados: <b style="color:var(--ink)">${marcados}</b> de ${r.conciliados.length}</span>
      <span style="flex:1"></span>
      <button id="conc-marcar-todos" class="btn btn-ghost btn-sm" onclick="_concMarcarTodos()">✔ Marcar todos</button></div>`;
    return head+`<table><thead><tr><th style="width:34px;text-align:center" title="Conciliado">✔</th><th>Fecha</th><th>Descripción (banco)</th><th>Tipo</th><th class="num">Monto</th><th>Coincide con ${_concEmp()}</th><th></th></tr></thead><tbody>`+
      r.conciliados.map(x=>`<tr><td style="text-align:center">${chkCell(x)}</td><td style="white-space:nowrap">${fdate(x.banco.fecha)}</td><td>${escHtml(x.banco.descripcion)}${doc(x.banco.noDoc)}</td><td>${bdg(x.banco.tipo)}</td><td class="num">${money(x.banco.monto)}</td><td style="color:var(--muted);font-size:12px">${coincideCell(x)}</td><td style="text-align:right">${xCell(x)}</td></tr>`).join('')+'</tbody></table>';
  }
  if(_concTab==='banco'){
    if(!r.soloBanco.length)return '<div class="empty">No falta registrar nada. 🎉</div>';
    return `<table><thead><tr><th>Fecha</th><th>Descripción (banco)</th><th>Tipo</th><th class="num">Monto</th><th></th></tr></thead><tbody>`+
      r.soloBanco.map((f,i)=>`<tr><td style="white-space:nowrap">${fdate(f.fecha)}</td><td>${escHtml(f.descripcion)}${doc(f.noDoc)}</td><td>${bdg(f.tipo)}</td><td class="num">${money(f.monto)}</td><td style="text-align:right;white-space:nowrap"><button class="btn btn-ghost btn-sm" onclick="_concEmparejar('${_concBankKey(f)}')">Emparejar</button> <button class="btn btn-primary btn-sm" onclick="_concRegistrar(${i})">Registrar en ${_concEmp()}</button></td></tr>`).join('')+'</tbody></table>';
  }
  if(!r.soloSEFE.length)return '<div class="empty">Todo lo de '+_concEmp()+' aparece en el banco. 🎉</div>';
  return `<table><thead><tr><th>Fecha</th><th>Movimiento en ${_concEmp()}</th><th>Tipo</th><th class="num">Monto</th><th></th></tr></thead><tbody>`+
    r.soloSEFE.map(m=>{const viejo=r._desde&&(m.fecha||'').slice(0,10)<r._desde;return `<tr><td style="white-space:nowrap">${fdate(m.fecha)}${viejo?'<div style="font-size:10px;color:#7A4A07;font-weight:700">⚠ mes anterior</div>':''}</td><td>${escHtml(m.concepto||'—')}${m.referencia?`<div style="color:var(--muted-2);font-size:11px">${escHtml(String(m.referencia))}</div>`:''}</td><td>${bdg(m.tipo)}</td><td class="num">${money(m.monto)}</td><td style="text-align:right;white-space:nowrap">${_concEmparejando?`<button class="btn btn-primary btn-sm" onclick="_concConfirmarManual(${m.id})">Emparejar con esta</button>`:`<button class="btn btn-ghost btn-sm" title="Marcar como conciliado — ya cuadró contra el banco en su mes (deja de arrastrarse)" onclick="_concConciliarSolo(${m.id})">✓ Conciliado</button>`}</td></tr>`;}).join('')+'</tbody></table>';
}

// Abre el formulario de movimiento pre-llenado con la fila del banco; al
// guardar vuelve a la conciliación (que recalcula y lo pasa a "conciliado").
window._concRegistrar=function(i){
  const f=_concRes&&_concRes.soloBanco[i]; if(!f)return;
  openMovimientoBanco(
    {tipo:f.tipo,monto:f.monto,fecha:f.fecha,concepto:f.descripcion,cuentaId:_concCuentaId,referencia:f.noDoc},
    ()=>openConciliacion());
};

// ── PÓLIZA DE CHEQUE (comprobante de egreso) ────────────────
function polizaChequePDF(mov,beneficiario){
  if(!mov)return;
  const c=cuentasBanco.find(x=>x.id===mov.cuentaId)||{};
  // "Páguese a la orden de": SOLO el beneficiario. Si no hay, se deja el
  // renglón vacío (—) para escribir a mano; nunca se pone el concepto ahí.
  const benef=(beneficiario||mov.beneficiario||'').trim()||'—';
  const numPol='POL-'+String(mov.poliza||0).padStart(6,'0');
  const numChq=(mov.referencia||'').toString().trim();
  const fechaTxt=mov.fecha?fdate(mov.fecha):'—';
  const montoNum=moneyC(mov.monto,c.moneda);
  const numAut=(mov.referencia||'').toString().trim();
  // Beneficiario: para pagos a proveedor usar la razón social del NIT
  let payee=benef, provNit='';
  if(mov.origen==='pago_proveedor'){
    const _cmp=compras.find(x=>x.id===mov.origenId);
    const _prov=_cmp?proveedores.find(p=>p.id===_cmp.proveedorId):null;
    if(_prov){ payee=_prov.razonSocial||_prov.nombre||benef; provNit=_prov.nit||''; }
  }
  // Concepto del egreso: quitar el prefijo "Pago a <proveedor> ·" (redundante con el beneficiario)
  let conceptoEgreso=(mov.concepto||'').trim();
  if(mov.origen==='pago_proveedor'){
    const _i=conceptoEgreso.indexOf('·');
    conceptoEgreso=(_i>=0?conceptoEgreso.slice(_i+1):'').trim();
  }
  if(!conceptoEgreso)conceptoEgreso='—';
  const sec=t=>`<div style="font-size:10px;font-weight:700;color:#173916;text-transform:uppercase;letter-spacing:.7px;margin:11px 0 4px;display:flex;align-items:center;gap:8px"><span>${t}</span><span style="flex:1;height:1px;background:#D6DCC9"></span></div>`;
  const cajaFirma=(rol)=>`<td style="width:33.3%;padding:0 8px;text-align:center;vertical-align:bottom">
      <div style="border-top:1px solid #555;margin-top:16px;padding-top:5px;font-size:10px;color:#555">${rol}</div></td>`;
  const body=`
    <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:16px;align-items:flex-start">
      <div style="flex:1;min-width:230px">
        <div style="font-size:10px;font-weight:700;color:#909584;text-transform:uppercase;letter-spacing:.8px">Fecha</div>
        <div style="font-size:14px;font-weight:700;margin-top:2px;color:#173916">Guatemala, ${fechaTxt}</div>
      </div>
      <div style="text-align:right;min-width:200px">
        <div style="font-size:10px;font-weight:700;color:#909584;text-transform:uppercase;letter-spacing:.8px">Monto</div>
        <div style="font-size:21px;font-weight:800;color:#173916;margin-top:1px">${montoNum}</div>
      </div>
    </div>

    <div style="margin-top:10px;border:1.5px solid #173916;border-radius:8px;overflow:hidden">
      <div style="padding:7px 14px;border-bottom:1px solid #D6DCC9">
        <div style="font-size:9.5px;font-weight:700;color:#909584;text-transform:uppercase;letter-spacing:.6px">Páguese a la orden de</div>
        <div style="font-size:15px;font-weight:700;color:#173916;margin-top:1px">${payee}</div>
      </div>
      <div style="padding:7px 14px">
        <div style="font-size:9.5px;font-weight:700;color:#909584;text-transform:uppercase;letter-spacing:.6px">La cantidad de</div>
        <div style="font-size:12.5px;font-weight:600;color:#333;margin-top:1px;font-style:italic">${montoEnLetras(mov.monto,c.moneda)}</div>
      </div>
    </div>

    <div style="display:flex;gap:22px;align-items:flex-start">
      <div style="flex:1;min-width:0">
        ${sec('Concepto del egreso')}
        <div style="font-size:12px;color:#333;padding:2px 2px 4px;min-height:22px">${conceptoEgreso}</div>
        <div style="font-size:11px;color:#909584;margin-top:2px">Categoría: ${CAT_MOV_LBL[mov.categoria]||mov.categoria||'Otro'}</div>
      </div>
      <div style="flex:1;min-width:0">
        ${sec('Cuenta de banco / Forma de pago')}
        <div style="font-size:13.5px;font-weight:700;color:#173916">${c.numero?c.numero+' / ':''}${c.banco||c.nombre||'—'}</div>
        ${c.nombre?`<div style="font-size:12px;color:#666B5C;margin-top:1px">${c.nombre}</div>`:''}
      </div>
    </div>

    <table style="width:100%;border-collapse:collapse;margin-top:12px"><tr>
      ${cajaFirma('Elaborado por')}
      ${cajaFirma('Autorizado por')}
      ${cajaFirma('Recibí conforme')}
    </tr></table>
    <div style="text-align:right;margin-top:12px;font-size:19px;color:#173916;font-weight:800;letter-spacing:.3px">${numAut||'________'}</div>`;
  // Carta vertical; la póliza va compacta en la mitad de arriba (horizontal) para cortar la hoja al medio.
  _abrirPDF(_pdfShell({titulo:'PÓLIZA DE CHEQUE',sinEmitido:true,orientacion:'portrait',margen:'6mm 12mm',sinPie:true,compacto:true,body}));
}
window.polizaChequePDF=polizaChequePDF;
window.polizaChequeUI=function(id){const m=movimientosBanco.find(x=>x.id===id);if(m)polizaChequePDF(m);};
// Editar los datos de una póliza (movimiento de banco)
window.openEditarPoliza=function(id){
  const m=movimientosBanco.find(x=>x.id===id);
  if(!m){toast('Movimiento no encontrado',null,true);return;}
  const esManual=m.origen==='manual';
  const esSalida=m.tipo==='salida';
  const numPol='POL-'+String(m.poliza||0).padStart(6,'0');
  const titulo=m.poliza?('Editar póliza '+numPol):'Editar movimiento';
  const cats=CAT_MOV_OPCIONES.map(k=>`<option value="${k}"${m.categoria===k?' selected':''}>${CAT_MOV_LBL[k]}</option>`).join('');
  const cEsc=(m.concepto||'').replace(/"/g,'&quot;');
  const benEsc=(m.beneficiario||'').replace(/"/g,'&quot;');
  // La cuenta solo se edita en movimientos MANUALES (los ligados a un pago van
  // atados a su cuenta para no descuadrar). El beneficiario solo aplica a
  // salidas manuales (los pagos a proveedor toman el nombre del proveedor).
  const ctaOpts=cuentasActivasBanco().map(c=>`<option value="${c.id}"${String(m.cuentaId)===String(c.id)?' selected':''}>${cuentaLabel(c)}</option>`).join('');
  const mostrarBenef=esManual&&esSalida;
  openMod(titulo,
    `<div class="row"><div><label>Fecha</label><input id="ep-fecha" type="date" value="${(m.fecha||'').slice(0,10)}"></div><div><label>Monto</label><input id="ep-monto" type="number" step="0.01" value="${Number(m.monto)}"${esManual?'':' disabled'}></div></div>
     <div class="row"><div><label>Cuenta</label><select id="ep-cuenta"${esManual?'':' disabled'}>${ctaOpts}</select></div><div><label>Categoría</label><select id="ep-cat">${cats}</select></div></div>
     <div class="row"><div><label>No. de autorización / cheque</label><input id="ep-ref" value="${(m.referencia||'').toString().replace(/"/g,'&quot;')}" placeholder="Según la forma de pago (opcional)"></div>${mostrarBenef?`<div><label>Beneficiario / a favor de <span style="font-weight:400;color:var(--muted-2)">(sale en la póliza)</span></label><input id="ep-benef" value="${benEsc}" placeholder="A quién se le paga"></div>`:'<div></div>'}</div>
     <div class="row"><div><label>Concepto</label><input id="ep-concepto" value="${cEsc}"></div></div>
     ${esManual?'':'<div class="note" style="margin-bottom:0;background:var(--warn-bg);color:#7A4A07;border-color:rgba(168,130,0,.2)"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/></svg><span>Movimiento ligado a un pago (proveedor/cobro): el monto y la cuenta no se editan aquí para no descuadrar. Podés editar fecha, No. de autorización, concepto y categoría.</span></div>'}`,
    ()=>{
      const nuevoMonto=Number($('#ep-monto').value);
      if(esManual&&!(nuevoMonto>0)){toast('Monto inválido','Debe ser mayor a cero',true);return;}
      m.fecha=$('#ep-fecha').value||m.fecha;
      if(esManual){m.monto=nuevoMonto;const cta=$('#ep-cuenta')?.value;if(cta)m.cuentaId=Number(cta);}
      m.referencia=$('#ep-ref').value.trim()||null;
      m.categoria=$('#ep-cat').value;
      m.concepto=$('#ep-concepto').value.trim();
      if(mostrarBenef){const b=$('#ep-benef');if(b)m.beneficiario=b.value.trim()||null;}
      if(typeof guardarMovimientoBanco==='function')guardarMovimientoBanco(m);
      logAudit(m.poliza?'Póliza editada':'Movimiento editado',(m.poliza?numPol+' · ':'')+money(m.monto)+' · '+(m.concepto||''));
      closeMod();renderBancos();
      toast('✓ '+(m.poliza?'Póliza actualizada':'Movimiento actualizado'),m.poliza?numPol:'');
      if(m.poliza){try{polizaChequePDF(m);}catch(e){console.error('poliza',e);}}
    });
};
function openAbonoProv(id){
  if(!canRegistrarAbono()){toast('Sin permiso','Solo Admin y Contabilidad registran pagos',true);return;}
  _compFoto=null;
  const c=compras.find(x=>x.id===id);const ai=apInfo(c);const saldo=ai.saldo;const hoy=fechaHoyGT();
  // Sugerir número de comprobante de egreso (el mayor usado + 1)
  const recSugerido=_sugerirEgreso();
  openMod('Registrar pago · CMP-'+padn(c.id),
    `<p style="font-size:12.5px;color:var(--muted);margin-bottom:14px">${c.proveedorNombre} · Saldo pendiente: <b style="color:var(--ink)">${money(saldo)}</b></p>
     <div class="row"><div><label>Monto del pago</label><input id="pp-monto" type="number" step="0.01" value="${saldo.toFixed(2)}"></div><div><label>Fecha</label><input id="pp-fecha" type="date" value="${hoy}"></div></div>
     <div class="row"><div><label>No. de comprobante de egreso</label><input id="pp-recibo" value="${recSugerido}"></div><div><label>Método</label><select id="pp-met"><option>Transferencia</option><option>Cheque</option><option>Efectivo</option><option>Depósito</option></select></div></div>
     <div class="row"><div><label>No. cheque / autorización / transferencia</label><input id="pp-ref" placeholder="Según la forma de pago"></div></div>
     <div class="row">${selectorCuentaBancoHTML('pp-cuenta','¿De qué cuenta salió el dinero?',null,c.empresa||'SEFE')}</div>
     ${compFotoHTML()}
     <div class="note n-danger" id="pp-err" style="display:none;margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg><span></span></div>`,
    async ()=>{const monto=Number($('#pp-monto').value);
      if(!(monto>0)){$('#pp-err').style.display='flex';$('#pp-err').querySelector('span').textContent='El monto debe ser mayor a cero';return;}
      if(monto>saldo+0.001){$('#pp-err').style.display='flex';$('#pp-err').querySelector('span').textContent='El pago no puede superar el saldo de '+money(saldo);return;}
      const _noRec=$('#pp-recibo').value, _cuenta=$('#pp-cuenta')?.value||null, _ref=$('#pp-ref').value;
      // Sin cuenta no hay movimiento de banco ni póliza de cheque: obligatoria,
      // salvo efectivo (puede salir de caja) o si la empresa no tiene cuentas.
      if(!_cuenta&&$('#pp-met').value!=='Efectivo'&&cuentasActivasBanco(c.empresa||'SEFE').length){$('#pp-err').style.display='flex';$('#pp-err').querySelector('span').textContent='Elegí de qué cuenta salió el dinero (sin cuenta no se genera la póliza de cheque)';return;}
      const _pago={fecha:$('#pp-fecha').value||hoy,monto,metodo:$('#pp-met').value,referencia:_ref,noRecibo:_noRec,comprobante:_compFoto,cuentaBancoId:_cuenta,registradoPor:currentUser,registradoEl:new Date().toISOString(),anulado:false,empresa:c.empresa||empresaParaNuevo()};
      // Guardar el abono PRIMERO y esperar confirmación. Si falla, no seguimos: así
      // nunca queda un movimiento de banco sin su abono (la compra mostraría pendiente).
      const _btn=$('#m-save');if(_btn)_btn.disabled=true;
      let _ok=true;
      if(typeof guardarPagoProveedor==='function')_ok=await guardarPagoProveedor(c.id,_pago);
      if(_ok===false){if(_btn)_btn.disabled=false;$('#pp-err').style.display='flex';$('#pp-err').querySelector('span').textContent='No se pudo guardar el pago. Revisá tu conexión e intentá de nuevo.';return;}
      c.abonos=c.abonos||[];c.abonos.push(_pago);
      // Movimiento de banco: salida de la cuenta elegida (recién ahora que el abono quedó guardado)
      if(_cuenta){
        registrarMovimientoBanco({cuentaId:_cuenta,tipo:'salida',monto,
          concepto:'Pago a '+c.proveedorNombre+' · '+(_noRec||''),
          categoria:'proveedor',origen:'pago_proveedor',origenId:c.id,referencia:_ref,fecha:_pago.fecha,beneficiario:c.proveedorNombre});
      }
      logAudit('Pago a proveedor','CMP-'+padn(c.id)+' · '+c.proveedorNombre+' · '+money(monto)+' · '+_noRec);
      closeMod();renderPorPagar();renderCompras();toast('✓ Pago registrado',_noRec+' · saldo '+money(apInfo(c).saldo));});
}
window.openAbonoProv=openAbonoProv;

function histPagosProv(id){
  const c=compras.find(x=>x.id===id);if(!c)return;
  const ai=apInfo(c);
  const det=a=>{
    if(a.registradoPor==='migracion'||a.metodo==='Migracion'){
      return 'Migración · '+((a.referencia||'').toLowerCase().includes('ajuste')?'Ajuste de saldo':'Saldo inicial');
    }
    return `${a.metodo||''}${a.referencia?' · '+a.referencia:''}${a.registradoPor?`<div style="color:var(--muted-2)">por ${a.registradoPor}</div>`:''}`;
  };
  // Pago hecho en un comprobante junto con otras facturas: decirlo, y que la
  // foto (guardada sólo en uno de los pagos) se pueda ver desde cualquiera.
  const conj=a=>{
    const g=_grupoPagoProv(c,a); if(g.length<2)return '';
    const otras=g.filter(x=>x.c.id!==c.id).map(x=>_escPP(_docCompra(x.c))).join(', ');
    return `<div style="color:var(--blue)">Comprobante conjunto · ${money(g.reduce((s,x)=>s+Number(x.a.monto||0),0))} en ${g.length} facturas${otras?' (también '+otras+')':''}</div>`;
  };
  const fotoDe=(a,i)=>{
    if(a.comprobante)return {id:c.id,idx:i};
    const x=_grupoPagoProv(c,a).find(y=>y.a.comprobante); return x?{id:x.c.id,idx:x.idx}:null;
  };
  const rows=(c.abonos||[]).map((a,i)=>{
    if(a.anulado)return `<tr style="opacity:.5"><td style="color:var(--muted)">${fdate(a.fecha)}</td><td style="font-weight:600;color:var(--danger)">${a.noRecibo||'—'} · ANULADO</td><td class="num" style="text-decoration:line-through">${money(a.monto)}</td><td style="color:var(--muted);font-size:11.5px">${det(a)}<div style="color:var(--danger)">Motivo: ${a.motivoAnulacion||'—'}</div></td><td></td></tr>`;
    return `<tr><td style="color:var(--muted)">${fdate(a.fecha)}</td><td style="font-weight:600;color:var(--green)">${a.noRecibo||'—'}</td><td class="num" style="font-weight:600">${money(a.monto)}</td><td style="color:var(--muted);font-size:11.5px">${det(a)}${conj(a)}</td><td style="white-space:nowrap;text-align:right">${(f=>f?`<button class="btn btn-ghost btn-sm" onclick="verComprobante('compra',${f.id},${f.idx})">📷 Ver</button>`:'')(fotoDe(a,i))}${canAnular()?`<button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="anularPagoProv(${id},${i})">Anular</button>`:''}</td></tr>`;
  }).join('');
  openMod('Historial de pagos · CMP-'+padn(c.id),
    `<p style="font-size:12.5px;color:var(--muted);margin-bottom:13px">${c.proveedorNombre} · Total ${money(c.total)} · Abonado ${money(ai.abon)} · Saldo <b style="color:var(--ink)">${money(ai.saldo)}</b></p>
     <div style="overflow-x:auto"><table style="width:100%;min-width:420px"><thead><tr><th style="text-align:left;font-size:10.5px;color:var(--muted-2);padding:6px 0">Fecha</th><th style="text-align:left;font-size:10.5px;color:var(--muted-2)">Comprobante</th><th style="text-align:right;font-size:10.5px;color:var(--muted-2)">Monto</th><th style="text-align:left;font-size:10.5px;color:var(--muted-2)">Detalle</th><th></th></tr></thead><tbody>${rows||'<tr><td colspan="5" class="empty">Sin pagos registrados</td></tr>'}</tbody></table></div>`,
    ()=>closeMod());
  $('#m-save').textContent='Cerrar';$('#m-save').className='btn btn-ghost';
}
window.histPagosProv=histPagosProv;

// Anula el movimiento de banco (salida) ligado a un pago de proveedor. Espejo
// de _anularEntradaBancoDeAbono: primero por monto exacto y, si no, por
// referencia + monto >= (para pagos que salieron junto con otros). Sin
// referencia que coincida, no adivina (no anula un pago real de otro monto).
function _anularSalidaBancoDePagoProv(c,a){
  if(!a||!a.cuentaBancoId||typeof movimientosBanco==='undefined')return null;
  const cta=Number(a.cuentaBancoId);
  const cand=movimientosBanco.filter(m=>!m.anulado&&m.origen==='pago_proveedor'&&Number(m.origenId)===Number(c.id)&&Number(m.cuentaId)===cta);
  let mv=cand.find(m=>Math.abs(Number(m.monto)-Number(a.monto))<0.01);
  if(!mv){
    const refA=(a.referencia!=null&&a.referencia!=='')?String(a.referencia):null;
    if(refA)mv=cand.filter(m=>String(m.referencia||'')===refA&&Number(m.monto)>=Number(a.monto)-0.01).sort((x,y)=>Number(x.monto)-Number(y.monto))[0]||null;
  }
  if(!mv)return null;
  mv.anulado=true;
  if(typeof guardarMovimientoBanco==='function')guardarMovimientoBanco(mv);
  return mv;
}
window._anularSalidaBancoDePagoProv=_anularSalidaBancoDePagoProv;
// ══════════ PAGAR VARIAS FACTURAS CON UN SOLO COMPROBANTE ══════════
// Igual al "pago global" de Cobros, pero para proveedores: se elige el
// proveedor, se reparte el monto entre sus facturas pendientes, y se llena UNA
// vez el comprobante, el cheque/transferencia y la cuenta. Queda un pago por
// factura (todos con el mismo comprobante) y UN SOLO movimiento de banco por el
// total: una póliza por cheque, igual que en el estado de cuenta del banco.
function _pgpPendientes(provId){
  return deEmpresa(compras)
    .filter(c=>c.facturada&&c.tipoPago==='credito'&&!c.anulado&&String(c.proveedorId)===String(provId)&&apInfo(c).saldo>0.001)
    .sort((a,b)=>String(a.vencimiento||a.fecha||'').localeCompare(String(b.vencimiento||b.fecha||'')));
}
function openPagoVariasProv(provPre){
  if(!canRegistrarAbono()){toast('Sin permiso','Solo Admin y Contabilidad registran pagos',true);return;}
  const pend=deEmpresa(compras).filter(c=>c.facturada&&c.tipoPago==='credito'&&!c.anulado&&apInfo(c).saldo>0.001);
  const provIds=[...new Set(pend.map(c=>String(c.proveedorId)))];
  if(!provIds.length){toast('No hay facturas pendientes de pago',null,true);return;}
  _compFoto=null;
  const opts=provIds.map(id=>{const p=proveedores.find(v=>String(v.id)===id);const n=pend.filter(c=>String(c.proveedorId)===id).length;return {v:id,l:((p&&p.nombre)||'Sin proveedor')+' ('+n+')'};}).sort((a,b)=>a.l.localeCompare(b.l,'es'));
  const pre=provPre&&provIds.includes(String(provPre))?String(provPre):'';
  openMod('Pagar varias facturas · un solo comprobante',
    `<p style="font-size:12.5px;color:var(--muted);margin-bottom:12px">Para cuando un mismo cheque o transferencia paga varias facturas del proveedor. Cada factura queda con su pago y en Bancos sale <b>un solo movimiento</b> por el total.</p>
     <div class="row"><div><label>Proveedor</label><select id="pgp-prov" onchange="_pgpRender()"><option value="">— Elegí el proveedor —</option>${opts.map(o=>`<option value="${o.v}"${pre===o.v?' selected':''}>${_escPP(o.l)}</option>`).join('')}</select></div></div>
     <div id="pgp-lista"></div>
     <div id="pgp-datos" style="display:none">
       <div class="row"><div><label>Fecha</label><input id="pgp-fecha" type="date" value="${fechaHoyGT()}"></div><div><label>No. de comprobante de egreso</label><input id="pgp-recibo" value="${_sugerirEgreso()}"></div></div>
       <div class="row"><div><label>Método</label><select id="pgp-met"><option>Transferencia</option><option>Cheque</option><option>Efectivo</option><option>Depósito</option></select></div><div><label>No. cheque / autorización / transferencia</label><input id="pgp-ref" placeholder="Según la forma de pago"></div></div>
       <div class="row" id="pgp-cta-row"></div>
       ${compFotoHTML()}
     </div>
     <div class="note n-danger" id="pgp-err" style="display:none;margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg><span></span></div>`,
    _guardarPagoVariasProv);
  $('#ov').classList.add('modal-wide');
  $('#m-save').textContent='Registrar pago';
  if(pre)_pgpRender();
}
window.openPagoVariasProv=openPagoVariasProv;
function _pgpRender(){
  const prov=$('#pgp-prov')?.value; const box=$('#pgp-lista'), datos=$('#pgp-datos');
  if(!box||!datos)return;
  const e=$('#pgp-err');if(e)e.style.display='none';
  if(!prov){box.innerHTML='';datos.style.display='none';return;}
  const lista=_pgpPendientes(prov);
  const emp=(lista[0]&&lista[0].empresa)||empresaParaNuevo();
  box.innerHTML=`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin:2px 0 6px">
      <div style="font-size:12px;color:var(--muted)">${lista.length} factura${lista.length!==1?'s':''} pendiente${lista.length!==1?'s':''}. Poné cuánto se paga de cada una.</div>
      <button type="button" class="btn btn-ghost btn-sm" onclick="_pgpTodo()">Pagar todo</button></div>
    <div style="overflow:auto;max-height:300px;border:1px solid var(--line);border-radius:10px">
    <table style="width:100%;min-width:520px;font-size:13px"><thead><tr><th>Factura</th><th>Compra</th><th>Vence</th><th style="text-align:right">Saldo</th><th style="text-align:right">A pagar</th><th></th></tr></thead><tbody>
    ${lista.map(c=>{const ai=apInfo(c);return `<tr><td style="font-weight:600;color:var(--blue)">${_escPP(c.docProv||'—')}</td><td>CMP-${padn(c.id)}</td><td style="color:${ai.vencido?'var(--danger)':'var(--muted)'}">${fdate(c.vencimiento)}</td><td class="num">${money(ai.saldo)}</td>
      <td style="text-align:right"><input class="pgp-monto" type="number" step="0.01" min="0" data-id="${c.id}" data-saldo="${ai.saldo.toFixed(2)}" placeholder="0.00" oninput="_pgpTotal()" style="width:110px;text-align:right;padding:5px 8px"></td>
      <td style="text-align:right"><button type="button" class="btn btn-ghost btn-sm" onclick="_pgpUna(${c.id})">Todo</button></td></tr>`;}).join('')}
    </tbody></table></div>
    <div style="display:flex;justify-content:flex-end;gap:10px;align-items:baseline;margin:10px 2px 12px"><span id="pgp-nfact" style="font-size:12px;color:var(--muted)"></span><span style="font-size:12px;color:var(--muted)">Total del comprobante</span><span id="pgp-total" style="font-size:20px;font-weight:800">${money(0)}</span></div>`;
  const row=$('#pgp-cta-row');
  if(row)row.innerHTML=selectorCuentaBancoHTML('pgp-cuenta','¿De qué cuenta salió el dinero?',null,emp);
  datos.style.display='';
  _pgpTotal();
}
window._pgpRender=_pgpRender;
function _pgpTotal(){
  const ins=Array.from(document.querySelectorAll('#pgp-lista .pgp-monto'));
  const conMonto=ins.filter(i=>Number(i.value)>0);
  const tot=conMonto.reduce((s,i)=>s+Number(i.value),0);
  const t=$('#pgp-total');if(t)t.textContent=money(Math.round(tot*100)/100);
  const n=$('#pgp-nfact');if(n)n.textContent=conMonto.length?conMonto.length+' factura'+(conMonto.length!==1?'s':'')+' ·':'';
}
window._pgpTotal=_pgpTotal;
window._pgpTodo=function(){document.querySelectorAll('#pgp-lista .pgp-monto').forEach(i=>{i.value=i.dataset.saldo;});_pgpTotal();};
window._pgpUna=function(id){const i=document.querySelector('#pgp-lista .pgp-monto[data-id="'+id+'"]');if(i){i.value=i.dataset.saldo;_pgpTotal();}};
async function _guardarPagoVariasProv(){
  const err=t=>{const e=$('#pgp-err');if(!e)return;e.style.display='flex';e.querySelector('span').textContent=t;};
  const provId=$('#pgp-prov')?.value; if(!provId)return err('Elegí el proveedor');
  const inputs=Array.from(document.querySelectorAll('#pgp-lista .pgp-monto')).filter(i=>Number(i.value)>0);
  if(!inputs.length)return err('Poné el monto a pagar en al menos una factura');
  const items=[];
  for(const inp of inputs){
    const c=compras.find(x=>x.id===Number(inp.dataset.id)); if(!c)continue;
    const monto=Math.round(Number(inp.value)*100)/100; const saldo=apInfo(c).saldo;
    if(monto>saldo+0.001)return err('El pago de '+_docCompra(c)+' supera su saldo ('+money(saldo)+')');
    items.push({c,monto});
  }
  if(!items.length)return err('Poné el monto a pagar en al menos una factura');
  if(new Set(items.map(x=>x.c.empresa||'SEFE')).size>1)return err('Las facturas son de empresas distintas: pagá las de cada empresa por separado');
  const noRec=($('#pgp-recibo')?.value||'').trim();
  if(!noRec)return err('Poné el número de comprobante de egreso');
  // El comprobante es lo que une a las facturas: no puede repetirse con otro pago.
  if(compras.some(x=>(x.abonos||[]).some(b=>!b.anulado&&_normEG(b.noRecibo)===_normEG(noRec))))
    return err('El comprobante '+noRec+' ya se usó en otro pago. Usá otro número (sugerido: '+_sugerirEgreso()+').');
  const fecha=$('#pgp-fecha')?.value||fechaHoyGT();
  const metodo=$('#pgp-met')?.value||'';
  const ref=($('#pgp-ref')?.value||'').trim();
  const cuenta=$('#pgp-cuenta')?.value||null;
  if(!cuenta&&metodo!=='Efectivo'&&cuentasActivasBanco(items[0].c.empresa||'SEFE').length)return err('Elegí de qué cuenta salió el dinero (sin cuenta no se genera la póliza de cheque)');
  const foto=_compFoto; const ahora=new Date().toISOString();
  // Guardar los pagos uno por uno y esperar cada confirmación. Si uno falla se
  // para ahí, y el banco registra sólo lo que de verdad quedó guardado.
  const guardados=[];
  for(const it of items){
    const pago={fecha,monto:it.monto,metodo,referencia:ref,noRecibo:noRec,
      comprobante:guardados.length?null:foto, // la foto va una vez (en el primero), no repetida
      cuentaBancoId:cuenta,registradoPor:currentUser,registradoEl:ahora,anulado:false,empresa:it.c.empresa||empresaParaNuevo()};
    let ok=true;
    if(typeof guardarPagoProveedor==='function')ok=await guardarPagoProveedor(it.c.id,pago);
    if(ok===false)break;
    it.c.abonos=it.c.abonos||[]; it.c.abonos.push(pago); guardados.push({c:it.c,pago});
  }
  if(!guardados.length)return err('No se pudo guardar el pago. Revisá tu conexión e intentá de nuevo.');
  const total=Math.round(guardados.reduce((s,g)=>s+g.pago.monto,0)*100)/100;
  const prov=guardados[0].c.proveedorNombre||'';
  const facts=guardados.map(g=>_docCompra(g.c)).join(', ');
  if(cuenta&&typeof registrarMovimientoBanco==='function'){
    registrarMovimientoBanco({cuentaId:cuenta,tipo:'salida',monto:total,
      concepto:'Pago a '+prov+' · '+noRec+' · Facturas '+facts,
      categoria:'proveedor',origen:'pago_proveedor',origenId:guardados[0].c.id,referencia:ref||null,fecha,beneficiario:prov});
  }
  logAudit('Pago a proveedor (varias facturas)',noRec+' · '+prov+' · '+money(total)+' · '+guardados.length+' factura'+(guardados.length!==1?'s':'')+': '+facts+(cuenta?'':' · SIN cuenta de banco'));
  closeMod();renderPorPagar();renderCompras();
  if(typeof renderBancos==='function'){try{renderBancos();}catch(e){}}
  const _det=noRec+' · '+money(total)+' en '+guardados.length+' factura'+(guardados.length!==1?'s':'');
  if(guardados.length<items.length){
    const falt=items.slice(guardados.length).map(x=>_docCompra(x.c)).join(', ');
    toast('⚠ Pago registrado a medias',_det+'. NO se guardó: '+falt+'. Registralas aparte.',true);
  }else if(!cuenta&&cuentasActivasBanco().length){
    toast('✓ Pago registrado · sin cuenta',_det+'. No se registró en Bancos porque no se eligió cuenta.');
  }else toast('✓ Pago registrado',_det);
}

function anularPagoProv(compraId,idx){
  if(!canAnular()){toast('Sin permiso','Tu rol no puede anular',true);return;}
  const c=compras.find(x=>x.id===compraId);if(!c)return;
  const a=c.abonos[idx];if(!a||a.anulado)return;
  // Si el pago salió en un comprobante junto con otras facturas, se anula el
  // comprobante COMPLETO (un cheque vale entero o no vale): todas las facturas
  // vuelven a quedar con saldo y se anula su movimiento de banco.
  const grupo=_grupoPagoProv(c,a);
  const varios=grupo.length>1;
  const total=grupo.reduce((s,x)=>s+Number(x.a.monto||0),0);
  const lista=varios?`<div style="overflow-x:auto;margin-bottom:12px"><table style="width:100%;font-size:13px"><thead><tr><th style="text-align:left;font-size:10.5px;color:var(--muted-2)">Factura</th><th style="text-align:left;font-size:10.5px;color:var(--muted-2)">Compra</th><th style="text-align:right;font-size:10.5px;color:var(--muted-2)">Monto</th></tr></thead><tbody>${grupo.map(x=>`<tr><td style="padding:4px 0;font-weight:600">${_escPP(x.c.docProv||'—')}</td><td style="color:var(--muted)">CMP-${padn(x.c.id)}</td><td class="num" style="text-align:right">${money(x.a.monto)}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="2" style="padding-top:6px;font-weight:700;border-top:1px solid var(--line)">Total</td><td class="num" style="padding-top:6px;font-weight:800;border-top:1px solid var(--line);text-align:right">${money(total)}</td></tr></tfoot></table></div>`:'';
  openMod((varios?'Anular comprobante · ':'Anular pago · ')+(a.noRecibo||''),
    `<div class="note n-danger" style="margin-bottom:13px"><svg viewBox="0 0 24 24"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg><span>${varios
      ?`El comprobante <b>${_escPP(a.noRecibo)}</b> pagó <b>${grupo.length} facturas</b> juntas por ${money(total)}. Se anula el comprobante completo: las ${grupo.length} facturas vuelven a quedar con saldo y se anula su movimiento de banco. Si sólo una estaba mal, volvé a registrar el pago correcto.`
      :`El pago de ${money(a.monto)} se marcará como anulado y el saldo de la cuenta por pagar aumentará.`}</span></div>
     ${lista}
     <label>Motivo de anulación <span style="color:var(--danger)">*</span></label>
     <textarea id="ap-motivo" rows="3" placeholder="Ej. pago duplicado, monto incorrecto, error de proveedor…" style="resize:vertical"></textarea>
     <div class="note n-danger" id="ap-err" style="display:none;margin-top:10px;margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3l16.94 0a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg><span>El motivo es obligatorio.</span></div>`,
    ()=>{
      const motivo=$('#ap-motivo').value.trim();
      if(!motivo){$('#ap-err').style.display='flex';return;}
      // Banco: primero el movimiento ÚNICO del comprobante (pago de varias
      // facturas). Si no existe (pagos viejos registrados uno por uno), el de cada pago.
      const movs=[]; let sinMov=0;
      const mvG=varios?_movDeGrupoProv(grupo):null;
      if(mvG){mvG.anulado=true;if(typeof guardarMovimientoBanco==='function')guardarMovimientoBanco(mvG);movs.push(mvG);}
      const ahora=new Date().toISOString();
      grupo.forEach(x=>{
        if(!mvG){
          const mv=_anularSalidaBancoDePagoProv(x.c,x.a);
          if(mv)movs.push(mv); else if(x.a.cuentaBancoId)sinMov++;
        }
        x.a.anulado=true;x.a.anuladoPor=currentUser;x.a.anuladoFecha=ahora;x.a.motivoAnulacion=motivo;
      });
      movs.forEach(mv=>logAudit('Banco · salida de pago a proveedor anulada','CMP-'+padn(Number(mv.origenId))+' · cuenta '+mv.cuentaId+' · '+money(mv.monto)+' · por anulación de pago'));
      if(sinMov){
        toast('⚠ Revisá Bancos','Anulé el pago, pero no encontré su movimiento de banco para anularlo. Revisá la cuenta y anulá ese movimiento a mano si quedó.',true);
        logAudit('Banco · movimiento de pago NO hallado al anular pago',grupo.map(x=>'CMP-'+padn(x.c.id)).join(', ')+' · '+money(total)+' · cuenta '+a.cuentaBancoId);
      }
      if(varios)logAudit('Comprobante de pago a proveedor anulado',(a.noRecibo||'')+' · '+(c.proveedorNombre||'')+' · '+money(total)+' · '+grupo.map(x=>'CMP-'+padn(x.c.id)).join(', ')+' · Motivo: '+motivo);
      else logAudit('Pago a proveedor anulado','CMP-'+padn(c.id)+' · '+(a.noRecibo||'')+' · '+money(a.monto)+' · Motivo: '+motivo);
      cerrarTodo();renderPorPagar();renderCompras();
      if(typeof renderBancos==='function'){try{renderBancos();}catch(e){}}
      toast(varios?'✓ Comprobante anulado':'✓ Pago anulado',varios?(grupo.length+' facturas vuelven a quedar con saldo'):('Saldo actualizado: '+money(apInfo(c).saldo)));
      if(typeof anularPagoProveedorDB==='function')grupo.forEach(x=>anularPagoProveedorDB(x.a));
    });
  $('#m-save').textContent=varios?'Anular comprobante':'Anular pago';$('#m-save').className='btn btn-primary';$('#m-save').style.background='var(--danger)';
}
window.anularPagoProv=anularPagoProv;
// Orden de compra: se muestra NUESTRO nombre del producto y SOLO el SKU del
// proveedor (nunca nuestro código interno). Ojo: cuando el producto no tenía
// SKU de proveedor, la línea guardó nuestro código en skuProveedor; en ese
// caso no se muestra nada.
function _skuProvOC(it){
  const sku=String((it&&it.skuProveedor)||'').trim();
  if(!sku)return '';
  if(sku!==String(it.codigo||'').trim())return sku;
  const p=(typeof productos!=='undefined'?productos:[]).find(x=>x.id===it.id);
  return (p&&String(p.skuProveedor||'').trim()===sku)?sku:''; // coincide de verdad con el del proveedor
}
function verCompra(id){
  const c=compras.find(x=>x.id===id);const ai=apInfo(c);
  window._pdfActual=null;window._pdfNombre=null; // esto NO es factura EcoFactura: imprimir usa la hoja interna
  const REC={pendiente:'Pendiente de recibir',parcial:'Recepción parcial',recibida:'Recibida completa'};
  $('#doc-bar-t').textContent='ORDEN DE COMPRA · CMP-'+padn(c.id);
  // Acceso directo a editar precios/cantidades cuando la orden está pendiente
  // (sin recibir). Va marcado no-print para que no salga en la impresión, y va
  // DEBAJO del encabezado verde (.ds-head tiene margen negativo y la tapaba).
  const _editable=c.estadoRecepcion==='pendiente'&&!c.especial&&!c.anulado;
  const _barraEd=_editable?`<div class="no-print" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;background:var(--warn-bg);border:1px solid #E8D08A;border-radius:10px;padding:10px 14px;margin-bottom:14px">
      <span style="font-size:12.5px;color:#7A4A07">Orden <b>pendiente</b> (sin recibir) — podés corregir <b>precios y cantidades</b> antes de recibirla.</span>
      <button class="btn btn-primary btn-sm" style="flex-shrink:0" onclick="closeDoc();editarCompraPendiente(${c.id})">Editar precios</button>
    </div>`:'';
  $('#doc-sheet').innerHTML=`
    <div class="ds-head"><div class="ds-emisor"><div class="ds-mk">${marcaActiva().monograma}</div><div><h4>${marcaActiva().nombreDoc}</h4><p>Orden de compra</p></div></div>
      <div class="ds-doctype"><div class="dt">ORDEN DE COMPRA</div><p>CMP-${padn(c.id)}${c.docProv&&c.docProv!=='—'?'<br>Factura: '+c.docProv:''}</p></div></div>
    ${_barraEd}
    <div class="ds-stamp" style="color:${c.estadoRecepcion==='recibida'?'var(--ok)':'var(--warn)'}">${REC[c.estadoRecepcion].toUpperCase()}${c.facturada?' · FACTURADA':' · SIN FACTURA'}</div>
    <div class="ds-meta"><div><div class="mt-l">Proveedor</div><div class="mt-v">${c.proveedorNombre}</div></div>
      <div style="text-align:right"><div class="mt-l">Fecha</div><div class="mt-v">${fdate(c.fecha)}</div><div class="mt-s">${c.facturada?(c.tipoPago==='credito'?'Crédito '+c.diasCredito+' días':'Contado'):'Pago por definir'}</div></div></div>
    <table class="ds-table"><thead><tr><th>Producto</th><th style="text-align:center">Pedido</th><th style="text-align:center">Recibido</th><th style="text-align:right">Costo</th><th style="text-align:right">Total</th></tr></thead>
    <tbody>${c.items.map(it=>`<tr><td><b>${it.nombre||it.nombreProveedor}</b>${_skuProvOC(it)?`<br><span style="font-size:10px;color:var(--muted)">SKU proveedor: ${_skuProvOC(it)}</span>`:''}</td><td style="text-align:center" class="num">${it.cantidad}${(it.cantidadOriginal!=null&&Number(it.cantidadOriginal)!==Number(it.cantidad))?`<div style="font-size:10px;color:var(--muted);font-weight:400">de ${it.cantidadOriginal} pedidos</div>`:''}</td><td style="text-align:center" class="num">${it.recibido||0}</td><td style="text-align:right" class="num">${money(it.costo)}</td><td style="text-align:right;font-weight:600" class="num">${money(it.cantidad*it.costo)}</td></tr>`).join('')}</tbody></table>
    <div class="ds-tot"><div class="r big"><span>TOTAL</span><b class="num">${money(c.total)}</b></div>
      ${c.facturada&&c.tipoPago==='credito'?`<div class="r"><span>Abonado</span><span class="num">${money(ai.abon)}</span></div><div class="r"><span>Saldo</span><span class="num">${money(ai.saldo)}</span></div>`:''}</div>
    <div class="ds-foot">Orden de compra interna · el inventario sube al recibir</div>`;
  $('#docov').classList.add('show');
}
window.verCompra=verCompra;

// Nueva compra
let compraCart=[];
// Multiempresa: el carrito de "Nueva compra" es de UNA empresa. Al cambiar de
// empresa se guarda aparte y se trae el de la nueva (vacío si no había), así
// productos de SEFE no terminan en una compra de LAML ni al revés.
const _compraCartPorEmp={};
function _compraAlCambiarEmpresa(empPrev){
  try{
    _compraCartPorEmp[empPrev||'SEFE']=compraCart;
    compraCart=_compraCartPorEmp[empresaActiva||'SEFE']||[];
    if(document.getElementById('co-prov'))renderCompraForm();
  }catch(e){}
}
window._compraAlCambiarEmpresa=_compraAlCambiarEmpresa;
function initCompra(){
  $('#co-prov').innerHTML=deEmpresa(proveedores).map(p=>`<option value="${p.id}">${p.nombre}</option>`).join(''); // multiempresa
  // Buscador con dropdown propio (nombres completos), igual que en pedidos
  crearAutocomplete('co-add',
    (q)=>{
      const ql=q.toLowerCase();
      return deEmpresa(productos).filter(p=>p.activo!==false).filter(p=> // multiempresa
        (p.skuProveedor||'').toLowerCase().includes(ql)||
        (p.codigo||'').toLowerCase().includes(ql)||
        (p.nombreProveedor||'').toLowerCase().includes(ql)||
        (p.nombre||'').toLowerCase().includes(ql)
      ).map(p=>{
        const distinto=(p.nombreProveedor&&p.nombreProveedor!==p.nombre);
        return {texto:`${p.skuProveedor||p.codigo} — ${p.nombreProveedor||p.nombre}`,
                sub:distinto?`Interno: ${p.codigo} · ${p.nombre}`:(p.marca||''), valor:p.id};
      });
    },
    (item)=>{ if(item){agregarCompraPorId(item.valor);$('#co-add').value='';} });
  $('#co-fecha').value=fechaHoyGT();
}
// Agrega un producto al carrito de compra por su id (usado por el autocomplete)
function agregarCompraPorId(id){
  const p=productos.find(x=>x.id===id);if(!p)return;
  if(!_agregarACompra(p))return;
  renderCompraForm();_focoCantCompra(compraCart.findIndex(c=>c.id===p.id));
}
// Igual que en Nuevo pedido: el producto entra con cantidad 0 y no se puede
// agregar otro (ni crear la compra) hasta poner su cantidad. Si ya está en la
// compra, no se suma 1 a escondidas: se lleva a su cantidad para cambiarla.
function _lineaCompraSinCant(){ return compraCart.findIndex(it=>!(Number(it.cantidad)>0)); }
function _focoCantCompra(i){
  setTimeout(()=>{const inp=document.querySelectorAll('#co-items .li')[i]?.querySelector('input[type=number]');if(inp){inp.focus();inp.select();}},30);
}
function _agregarACompra(p){
  const i0=_lineaCompraSinCant();
  if(i0>=0){
    toast('Poné la cantidad primero','"'+(compraCart[i0].nombreProveedor||compraCart[i0].nombre)+'" está en 0. Escribí cuántos van antes de agregar otro producto.',true);
    _focoCantCompra(i0);return false;
  }
  const ex=compraCart.findIndex(c=>c.id===p.id);
  if(ex>=0){toast('Ya está en la compra','"'+(p.nombreProveedor||p.nombre)+'" ya está agregado: cambiá su cantidad.');_focoCantCompra(ex);return false;}
  compraCart.push({id:p.id,codigo:p.codigo,skuProveedor:p.skuProveedor||p.codigo,nombre:p.nombre,nombreProveedor:p.nombreProveedor||p.nombre,costo:p.costo||0,cantidad:0});
  return true;
}
window.agregarCompraPorId=agregarCompraPorId;
function addCompraProducto(){
  const inp=$('#co-add');const v=(inp.value||'').trim();if(!v)return;
  // Buscar también por SKU proveedor
  const q=v.toLowerCase();
  // Multiempresa: resolver solo entre productos de la empresa activa.
  let p=((typeof deEmpresa==='function')?deEmpresa(productos):productos).find(x=>{const sku=(x.skuProveedor||x.codigo).toLowerCase();const nom=(x.nombreProveedor||x.nombre).toLowerCase();
    return `${sku} — ${nom}`===q||q.startsWith(sku)||q.includes(sku);});
  if(!p)p=buscarProducto(v);
  if(!p){toast('✗ Producto no encontrado','Buscá por Código, SKU proveedor o nombre',true);return;}
  inp.value='';
  if(!_agregarACompra(p))return;
  renderCompraForm();_focoCantCompra(compraCart.findIndex(c=>c.id===p.id));
}
window.addCompraProducto=addCompraProducto;
// Enter también agrega
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&document.activeElement.id==='co-add')addCompraProducto();});
function renderCompraForm(){
  // Multiempresa: el desplegable de proveedor debe reflejar SIEMPRE la empresa
  // activa. `initCompra()` solo corre al entrar (con la empresa del login), así
  // que al cambiar de empresa quedaba cacheado el listado de SEFE y la compra
  // terminaba creándose en SEFE aunque estuvieras en LAML. Lo reconstruimos acá
  // (a esto llega tanto go('nuevacompra') como cambiarEmpresa), conservando el
  // proveedor elegido si sigue siendo válido para no perderlo al editar el carrito.
  const _selProv=$('#co-prov')?$('#co-prov').value:null;
  const _provsEmp=(typeof deEmpresa==='function')?deEmpresa(proveedores):proveedores;
  if($('#co-prov')){
    $('#co-prov').innerHTML=_provsEmp.map(p=>`<option value="${p.id}">${p.nombre}</option>`).join('');
    if(_selProv&&_provsEmp.some(p=>String(p.id)===String(_selProv)))$('#co-prov').value=_selProv;
  }
  const bloque=$('#bloque-compra-especial');
  if(bloque)bloque.style.display=canCompraEspecial()?'block':'none';
  $('#co-empty').style.display=compraCart.length?'none':'block';
  $('#co-items').innerHTML=compraCart.map((it,i)=>{const _p=productos.find(x=>x.id===it.id);const _esCaja=_p&&(_p.tipoEmpaque==='caja_unidad'||_p.tipoEmpaque==='caja');return `<div class="li">
    <div><div class="nm">${it.nombreProveedor||it.nombre}<span style="font-size:10px;color:var(--muted);font-weight:400"> · ${it.nombre}</span>${_esCaja?' <span class="badge b-info" style="font-size:9px">cantidad en CAJAS</span>':''}</div><div class="sk">SKU prov: ${it.skuProveedor||it.codigo}</div></div>
    <input type="number" min="1" value="${it.cantidad}" placeholder="0" oninput="updCompra(${i},'cantidad',this.value)" onblur="renderCompraForm()"${Number(it.cantidad)>0?'':' style="border-color:var(--danger);background:#FDECEA"'}>
    <input type="number" min="0" step="0.01" value="${it.costo}" oninput="updCompra(${i},'costo',this.value)" onblur="renderCompraForm()">
    <div id="co-line-${i}" style="text-align:right;font-weight:600;grid-column:span 2" class="num">${money(it.cantidad*it.costo)}</div>
    <button class="x" onclick="rmCompra(${i})">×</button></div>`;}).join('');
  const total=compraCart.reduce((s,it)=>s+it.cantidad*it.costo,0);
  $('#co-tot').textContent=money(total);
  _coGoEstado();
}
// El botón de crear queda apagado mientras falte alguna cantidad.
function _coGoEstado(){
  const b=$('#co-go');if(!b)return;
  const falta=_lineaCompraSinCant()>=0;
  b.disabled=!compraCart.length||falta;
  b.title=falta?'Falta poner la cantidad de algún producto':'';
}
window.updCompra=(i,k,v)=>{compraCart[i][k]=Number(v)||0;const it=compraCart[i];const l=$('#co-line-'+i);if(l)l.textContent=money(it.cantidad*it.costo);const el=$('#co-tot');if(el)el.textContent=money(compraCart.reduce((s,x)=>s+x.cantidad*x.costo,0));if(k==='cantidad')_coGoEstado();};
window.rmCompra=i=>{compraCart.splice(i,1);renderCompraForm();};
// Toggle visual del checkbox compra especial
$('#co-especial').onchange=()=>{
  const esp=$('#co-especial').checked;
  $('#co-nota-normal').style.display=esp?'none':'flex';
  $('#co-nota-especial').style.display=esp?'flex':'none';
  $('#co-go').textContent=esp?'Crear compra especial':'Crear orden de compra';
};

let _guardandoCompra=false;
$('#co-go').onclick=async ()=>{
  if(_guardandoCompra)return;              // evita el doble clic que duplicaba la compra
  const prov=proveedores.find(p=>p.id===Number($('#co-prov').value));
  if(!prov){toast('✗ Elegí un proveedor','No hay proveedor seleccionado para esta empresa',true);return;}
  // Multiempresa: los productos tienen que ser de la empresa del proveedor.
  {const i0=_lineaCompraSinCant();if(i0>=0){toast('Falta una cantidad','"'+(compraCart[i0].nombreProveedor||compraCart[i0].nombre)+'" está en 0. Poné la cantidad o quitalo de la compra.',true);_focoCantCompra(i0);return;}}
  if(avisarCruceEmpresa(compraCart,prov.empresa||'SEFE','esta compra'))return;
  const total=compraCart.reduce((s,it)=>s+it.cantidad*it.costo,0);
  const fecha=$('#co-fecha').value?new Date($('#co-fecha').value+'T12:00:00').toISOString():new Date().toISOString();
  const esEspecial=$('#co-especial').checked;
  const ahora=new Date();
  const mes=ahora.getFullYear()+'-'+(ahora.getMonth()+1);

  const c={id:compN++,proveedorId:prov.id,proveedorNombre:prov.nombre,
    items:compraCart.map(it=>({...it,recibido:esEspecial?it.cantidad:0})),
    total,fecha,referencia:$('#co-doc').value,
    estadoRecepcion:esEspecial?'recibida':'pendiente',
    facturada:false,docProv:'',tipoPago:null,diasCredito:0,vencimiento:null,abonos:[],
    especial:esEspecial,mes:esEspecial?mes:null,oficializada:false,empresa:(prov&&prov.empresa)||empresaParaNuevo(),_nuevo:true};

  // Compra especial: subir inventario de inmediato
  if(esEspecial){
    compraCart.forEach(it=>{const p=productos.find(x=>x.id===it.id);if(p)aplicarStock(p,it.cantidad,'caja');});
    toast('✓ Compra especial creada','CMP-'+padn(c.id)+' · inventario actualizado · recordatorio antes de fin de mes');
    logAudit('Compra especial creada','CMP-'+padn(c.id)+' · '+prov.nombre+' · '+money(total)+' · mes '+mes);
  }else{
    toast('✓ Orden de compra creada','CMP-'+padn(c.id)+' · pendiente de recibir');
    logAudit('Compra creada','CMP-'+padn(c.id)+' · '+prov.nombre+' · '+money(total));
  }
  _guardandoCompra=true; const _btnCo=$('#co-go'); if(_btnCo)_btnCo.disabled=true;
  compras.push(c);
  try{
    if(typeof guardarCompra==='function')await guardarCompra(c);
  }finally{ _guardandoCompra=false; if(_btnCo)_btnCo.disabled=false; }
  compraCart=[];$('#co-doc').value='';$('#co-especial').checked=false;
  $('#co-nota-normal').style.display='flex';$('#co-nota-especial').style.display='none';
  $('#co-go').textContent='Crear orden de compra';
  renderCompraForm();go('compras');
};

// Divide una lista de items en varias "facturas" con cantidades en múltiplos de 10;
// se permite que alguna factura pase un poco del límite para respetar los bloques de 10.
