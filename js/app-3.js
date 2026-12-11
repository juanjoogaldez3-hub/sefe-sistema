function abrirFacturarExenta(id){
  const f=documentos.find(d=>d.id===id);
  const opts=ESCENARIOS_EXENTA.map(e=>`<option value="${e.cod}">${e.cod}. ${e.desc}</option>`).join('');
  openMod('⚡ Factura Exenta de IVA — PED-'+padn(f.numero),
    notaInternaAlertHTML(f)+dirCiudadAlertHTML(f)+`<div class="note n-danger" style="margin-bottom:16px">
      <svg viewBox="0 0 24 24"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg>
      <span><b>Solo para casos especiales autorizados por SAT.</b> Esta factura no genera IVA para el receptor. Usá este tipo únicamente si el escenario aplica según la Ley del IVA. Una factura exenta emitida incorrectamente genera inconsistencias fiscales.</span>
    </div>
    <p style="font-size:12.5px;color:var(--muted);margin-bottom:14px">
      Pedido <b style="color:var(--ink)">${refPed(f)}</b> por <b style="color:var(--ink)">${money(f.totales.total)}</b> · ${f.clienteComercial||f.clienteNombre}
    </p>
    <label>Escenario de exención <span style="color:var(--danger)">*</span></label>
    <select id="ex-esc" style="margin-bottom:0"><option value="">— Seleccioná el escenario que aplica —</option>${opts}</select>${selectorNitHTML(f,clientes.find(c=>c.id===f.clienteId))}
    <label style="display:flex;align-items:center;gap:9px;margin-top:14px;padding:11px 13px;background:var(--surface-2);border:1px solid var(--line);border-radius:9px;cursor:pointer;font-size:13px">
      <input type="checkbox" id="fac-despacho" checked style="width:17px;height:17px;flex:none">
      <span>🚚 <b>Entregar a domicilio</b> — mandar esta factura a Despachos<span style="display:block;font-size:11.5px;color:var(--muted);margin-top:2px">Desmarcalo si el cliente se lleva el producto en mostrador.</span></span>
    </label>
    <div style="margin-top:16px;padding-top:13px;border-top:1px solid var(--line);text-align:center"><button class="btn btn-ghost btn-sm" onclick="cerrarTodo();editarPedido(${f.id})">✏️ Editar pedido antes de facturar</button></div>`,
    ()=>{
      const esc=Number($('#ex-esc').value);
      if(!esc){toast('Seleccioná el escenario de exención',null,true);return;}
      const cli=clientes.find(c=>c.id===f.clienteId);
      // Aplicar NIT secundario si se eligió
      const selNit=document.getElementById('fac-nit-sel');
      if(selNit && selNit.value!=='__principal__'){
        const ns=nitsSecNorm(cli)[Number(selNit.value)]||null;
        if(ns){f.nitFacturado=ns.nit;f.nombreFacturado=ns.nombre||ns.nit;}
      }else{ f.nitFacturado=null; f.nombreFacturado=null; }
      // ¿Se marcó "entregar a domicilio"? → entra al módulo de Despachos
      const _fd=document.getElementById('fac-despacho'); f.paraDespacho=_fd?_fd.checked:false;
      const dias=cli?.tiempoCredito||0;
      facturarPedidoExento(id,dias,esc);
    });
  $('#m-save').textContent='Generar Factura Exenta';
  $('#m-save').style.background='var(--warn)';
  if(((f.notaInterna)||'').trim())$('#m-save').disabled=true;
}
window.abrirFacturarExenta=abrirFacturarExenta;
async function facturarPedidoExento(id,dias,escenario){
  const f=documentos.find(d=>d.id===id);
  if(!f){toast('Pedido no encontrado',null,true);return;}
  // Candado multiempresa: no certificar un documento de una empresa cuya
  // facturación electrónica (NIT propio) todavía no está conectada (Fase 2).
  if(!empresaPuedeFacturar(f.empresa)){const _e=(empresas||[]).find(x=>x.codigo===f.empresa);toast('Facturación no disponible','La facturación electrónica de '+((_e&&_e.nombre)||f.empresa||'esta empresa')+' todavía no está lista (Fase 2 · NIT propio en EcoFactura).',true);return;}
  // EXENTA: el precio de lista incluye IVA, así que se factura la BASE (se le quita el 12%).
  // Se bajan también los precios de línea para que el detalle cuadre con el total ante SAT.
  const _IVA=1.12, _r2=n=>Math.round((Number(n)||0)*100)/100;
  const itemsEx=(f.items||[]).map(it=>({...it,precio:_r2((Number(it.precio)||0)/_IVA),descuento:_r2((Number(it.descuento)||0)/_IVA)}));
  const totalEx=_r2(itemsEx.reduce((s,it)=>s+((Number(it.cantidad)||0)*(Number(it.precio)||0)-(Number(it.descuento)||0)),0));

  // Modo simulado si no hay backend configurado
  if(typeof FEL_BACKEND_URL==='undefined' || FEL_BACKEND_URL.includes('TU-BACKEND')){
    const uuid='SIM-'+Math.random().toString(36).slice(2,10).toUpperCase();
    Object.assign(f,{tipoDoc:'cambiaria',estado:'certificada',autorizacion:uuid,serie:uuid.slice(4),numeroDte:String(1000000000+f.id),
      diasCredito:dias,vencimiento:new Date(Date.now()+dias*86400000).toISOString(),abonos:[],estadoPago:'pendiente',
      exenta:true,escenarioExenta:escenario,items:itemsEx,totales:{...f.totales,total:totalEx,baseSinIva:totalEx,iva:0},creada:new Date().toISOString(),fechaCertificacion:new Date().toISOString()});
    closeMod();renderDocs();
    toast('✓ Factura Exenta SIMULADA','Configurá el backend para emitir de verdad');
    if(typeof guardarDocumento==='function')guardarDocumento(f);
    return;
  }

  // Modo real: llamar al backend con los datos de exención (candado + carga)
  if(!_felLock('Emitiendo factura exenta…','Conectando con EcoFactura')) return;
  const hoy=fechaHoyGT();
  const venc=sumarDiasFecha(fechaHoyGT(),dias);
  const condicionPago=(dias>0)?'CREDITO':'CONTADO';
  const vendedorIniciales=inicialesVendedor(f.vendedorNombre||currentUser||'');
  const vencDDMMAAAA=(()=>{const d=new Date(Date.now()+dias*86400000);return String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')+'/'+d.getFullYear();})();
  const payload={
    numero:f.id, fecha:hoy,
    cliente:{nit:f.nitFacturado||f.clienteNit||'CF', nombre:f.nombreFacturado||f.clienteNombre||f.clienteComercial||'Consumidor Final', direccion:dirFiscalDoc(f), email:f.clienteEmail||''},
    items:itemsEx.map(it=>{
      const _uS=it.tipoEmpaque==='caja_unidad'&&it.modoVenta==='unidad';
      const _hc=it.codigo&&(''+it.codigo).trim()&&(''+it.codigo).trim().toUpperCase()!=='GEN';
      const _cod=_hc?(''+it.codigo).trim()+(_uS?'-U':''):'GEN';
      const _uni=_uS?'UNIDAD':((''+(it.unidad||'UNI')).trim()||'UNI');
      return {codigo:_cod, nombre:(_hc?_cod+' - ':'')+it.nombre+' - '+_uni, cantidad:it.cantidad, precio:it.precio, descuento:it.descuento||0, unidad:_uni, tipo:'B'};
    }),
    total:totalEx, vencimiento:venc, observaciones:f.observaciones||'',
    // Datos de exención
    exenta:true, fraseTipo:4, escenario:escenario,
    // Campos comerciales extra (para TrnCampAd en el backend)
    condicionPago:condicionPago, vendedor:vendedorIniciales, vencimientoTexto:vencDDMMAAAA,
    // Multiempresa: el backend elige credenciales/NIT emisor según esto.
    empresa:f.empresa||'SEFE',
  };

  try{
    const r=await fetch(FEL_BACKEND_URL.replace(/\/$/,'')+'/api/certificar',{
      method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload),
    });
    const data=await r.json();
    if(r.ok && data.ok){
      Object.assign(f,{tipoDoc:'cambiaria',estado:'certificada',
        autorizacion:data.uuid, serie:data.serie, numeroDte:data.numeroDTE,
        fechaCertificacion:data.fechaCert, pdfBase64:data.pdfBase64, xmlBase64:data.xmlBase64,
        diasCredito:dias, vencimiento:new Date(Date.now()+dias*86400000).toISOString(),
        abonos:[], estadoPago:'pendiente',
        exenta:true, escenarioExenta:escenario, items:itemsEx, totales:{...f.totales,total:totalEx,baseSinIva:totalEx,iva:0}, creada:new Date().toISOString()});
      closeMod();renderDocs();
      toast('✓ Factura Exenta CERTIFICADA','Autorización SAT: '+data.uuid);
      logAudit('Factura Exenta emitida (FEL real)',f.serie+'-'+f.numeroDte+' · Esc.'+escenario+' · '+money(f.totales.total));
      // Igual que la cambiaria: asegurar el guardado tras certificar (evita re-facturar).
      let _okGuardarEx=(typeof guardarDocumento==='function')?await guardarDocumento(f):true;
      if(_okGuardarEx===false){ await new Promise(r=>setTimeout(r,1500)); _okGuardarEx=await guardarDocumento(f); }
      if(_okGuardarEx===false){
        logAudit('⚠ Factura exenta certificada NO guardada',f.serie+'-'+f.numeroDte);
        toast('⚠ Certificada en SAT pero NO guardada','La factura '+f.serie+'-'+f.numeroDte+' se certificó, pero no se pudo guardar. NO la vuelvas a facturar. Recargá y verificá.',true);
      }
      if(f.pdfBase64)descargarFacturaPDF(f.id);
    }else{
      const msg=data.mensaje||data.error||'Error desconocido';
      toast('✗ EcoFactura rechazó la factura exenta',msg,true);
      logAudit('Error al facturar exenta',refPed(f)+' · '+msg);
    }
  }catch(err){
    toast('✗ No se pudo conectar con el servidor FEL','¿Está el backend andando? '+err.message,true);
  }finally{_felUnlock();}
}
window.facturarPedidoExento=facturarPedidoExento;
// Generar NE (nota de envío) o NP (nota de préstamo) desde un pedido.
// Igual que al facturar, pregunta si va a domicilio (casilla marcada por
// defecto): si queda marcada, la nota entra a Despachos como "Sin asignar".
function generarNota(id,type){
  const f=documentos.find(d=>d.id===id);
  if(!f)return;
  const lbl=(TIPO_LBL[type]||['Documento'])[0];
  openMod('Generar '+lbl.toLowerCase(),
    `<p style="font-size:12.5px;color:var(--muted);margin-bottom:8px">Se generará la ${lbl.toLowerCase()} de <b style="color:var(--ink)">${refPed(f)}</b> · ${f.clienteComercial||f.clienteNombre||''} por <b style="color:var(--ink)">${money(f.totales.total)}</b>.</p>
     <label style="display:flex;align-items:center;gap:9px;margin-top:14px;padding:11px 13px;background:var(--surface-2);border:1px solid var(--line);border-radius:9px;cursor:pointer;font-size:13px">
       <input type="checkbox" id="nota-despacho" checked style="width:17px;height:17px;flex:none">
       <span>🚚 <b>Entregar a domicilio</b> — mandar esta nota a Despachos<span style="display:block;font-size:11.5px;color:var(--muted);margin-top:2px">Desmarcalo si el cliente se lleva el producto en mostrador.</span></span>
     </label>`,
    ()=>{
      const _nd=document.getElementById('nota-despacho');
      const aDesp=_nd?_nd.checked:false;
      Object.assign(f,{tipoDoc:type,estado:'pendiente'});
      if(aDesp){
        // Entra limpia a Despachos, "Sin asignar"
        f.paraDespacho=true; f.estadoEntrega='sin'; f.pilotoId=null; f.ordenRuta=null; f.entregaInfo=null;
      }else f.paraDespacho=false;
      closeMod();
      renderDocs();
      toast('✓ '+lbl+' generada',refPed(f)+(aDesp?' · 🚚 enviada a Despachos':''));
      logAudit(lbl+' generada',refPed(f)+' · '+(f.clienteComercial||f.clienteNombre)+(aDesp?' · a Despachos':''));
      if(typeof guardarDocumento==='function')guardarDocumento(f);
    });
  $('#m-save').textContent='Generar '+lbl.toLowerCase();
}
window.generarNota=generarNota;
function cancelarPedido(id){
  const f=documentos.find(d=>d.id===id);
  if(f.inventarioRebajado){f.items.forEach(it=>{const p=productos.find(x=>x.id===it.id);if(p)aplicarStock(p,it.cantidad,it.modoVenta);});f.inventarioRebajado=false;}
  f.estado='anulada';f.anuladoFecha=new Date().toISOString();f.anuladoPor=currentUser;closeMod();renderDocs();
  toast('✓ Pedido cancelado','Inventario reintegrado');
  logAudit('Pedido cancelado',refPed(f)+' · '+(f.clienteComercial||f.clienteNombre));
  if(typeof guardarDocumento==='function')guardarDocumento(f);
}
window.cancelarPedido=cancelarPedido;

window.devolver=id=>{const f=documentos.find(d=>d.id===id);let reintegrado=false;if(f.inventarioRebajado){f.items.forEach(it=>{const p=productos.find(x=>x.id===it.id);if(p)aplicarStock(p,it.cantidad,it.modoVenta);});f.inventarioRebajado=false;reintegrado=true;}
  f.estado='devuelto';closeMod();renderDocs();toast('✓ Préstamo devuelto',reintegrado?'Inventario reingresado':'El inventario no estaba rebajado; no se modificó el stock');logAudit('Préstamo devuelto',refPed(f)+(reintegrado?'':' · sin reintegro (no estaba rebajado)'));if(typeof guardarDocumento==='function')guardarDocumento(f);};
// Abre un diálogo que pide el motivo y luego anula ante EcoFactura
function abrirAnular(id){
  const f=documentos.find(d=>d.id===id);
  if(!f){toast('Documento no encontrado',null,true);return;}
  // Si es una factura ya certificada ante SAT (tiene UUID real), hay que anular en EcoFactura
  const esRealFEL=f.autorizacion && !String(f.autorizacion).startsWith('SIM-');
  const tieneAbonos=(f.abonos||[]).length>0;
  const puedeDevolver=!tieneAbonos && (f.items||[]).length>0;
  openMod('Anular '+(f.serie?f.serie+'-'+f.numeroDte:refPed(f)),
    `<p style="font-size:12.5px;color:var(--muted);margin-bottom:6px">Vas a anular esta factura por <b style="color:var(--ink)">${money(f.totales.total)}</b>.</p>
     ${esRealFEL?'<p style="font-size:12px;color:var(--danger);margin-bottom:12px">⚠️ Esta factura está certificada ante SAT. Se anulará también en EcoFactura. Esta acción no se puede deshacer.</p>':'<p style="font-size:12px;color:var(--muted);margin-bottom:12px">El inventario se reintegrará.</p>'}
     <label>Motivo de la anulación</label>
     <input id="anular-motivo" type="text" maxlength="255" placeholder="Ej: Error en datos del cliente" style="width:100%;box-sizing:border-box">
     ${puedeDevolver?`<label style="display:flex;align-items:flex-start;gap:8px;margin-top:14px;font-size:13px;cursor:pointer;color:var(--ink)"><input type="checkbox" id="anular-devolver" style="width:auto;margin:2px 0 0 0;flex-shrink:0"><span>Devolver a pedido<br><span style="font-size:11.5px;color:var(--muted)">Queda un pedido abierto con los mismos productos para volver a facturarla.</span></span></label>`:(tieneAbonos?`<p style="font-size:11.5px;color:var(--muted-2);margin-top:12px;margin-bottom:0">Esta factura tiene abonos/cobros registrados, por eso no se puede devolver a pedido.</p>`:'')}`,
    ()=>{
      const motivo=($('#anular-motivo')?.value||'').trim();
      if(!motivo){toast('Escribí el motivo de la anulación',null,true);return false;}
      const devolver=!!($('#anular-devolver')?.checked);
      anularFacturaReal(id,motivo,devolver);
    });
}
window.abrirAnular=abrirAnular;

// Anula la factura: primero en EcoFactura (si es real), luego en el sistema
async function anularFacturaReal(id,motivo,devolverAPedido){
  if(!canAnular()){toast('Sin permiso','Tu rol no puede anular',true);return;}
  const f=documentos.find(d=>d.id===id);
  if(!f)return;
  // Idempotencia: si ya está anulada, cortar. Evita que un doble clic (sobre todo
  // en facturas simuladas, que no pasan por el candado _felLock) reintegre el
  // inventario dos veces y cree un segundo pedido de devolución.
  if(f.estado==='anulada'){toast('Esta factura ya estaba anulada',null,true);return;}
  const esRealFEL=f.autorizacion && !String(f.autorizacion).startsWith('SIM-');

  // Si es factura real certificada, anular primero en EcoFactura
  if(esRealFEL && typeof FEL_BACKEND_URL!=='undefined' && !FEL_BACKEND_URL.includes('TU-BACKEND')){
    if(!_felLock('Anulando factura…','Conectando con EcoFactura / SAT')) return;
    try{
      const r=await fetch(FEL_BACKEND_URL.replace(/\/$/,'')+'/api/anular',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({uuid:f.autorizacion,motivo,empresa:f.empresa||'SEFE'})
      });
      const data=await r.json();
      if(!(r.ok && data.ok)){
        const msg=data.mensaje||data.error||'No se pudo anular';
        toast('✗ EcoFactura no anuló la factura',msg,true);
        logAudit('Error al anular','('+(f.serie||'')+'-'+(f.numeroDte||'')+') '+msg);
        return; // NO cambiamos nada si EcoFactura rechazó
      }
      // Guardar el PDF/XML de anulación que devuelve EcoFactura (si vino)
      // para que en el sistema se vea el documento anulado, no el original.
      if(data.pdfBase64){
        f.pdfAnulacionBase64=data.pdfBase64;
      }
      if(data.xmlBase64){
        f.xmlAnulacionBase64=data.xmlBase64;
      }
      // Descargar el PDF de anulación que devuelve EcoFactura (si vino)
      if(data.pdfBase64){
        try{
          const bytes=atob(data.pdfBase64);
          const arr=new Uint8Array(bytes.length);
          for(let i=0;i<bytes.length;i++)arr[i]=bytes.charCodeAt(i);
          const blob=new Blob([arr],{type:'application/pdf'});
          const url=URL.createObjectURL(blob);
          const a=document.createElement('a');
          a.href=url;
          a.download='Anulacion-'+(f.serie||'')+'-'+(f.numeroDte||f.numero)+'.pdf';
          document.body.appendChild(a);a.click();document.body.removeChild(a);
          setTimeout(()=>URL.revokeObjectURL(url),1000);
        }catch(e){console.error('No se pudo descargar el PDF de anulación:',e);}
      }
    }catch(err){
      toast('✗ No se pudo conectar con el servidor FEL','¿Está el backend andando? '+err.message,true);
      return;
    }finally{_felUnlock();}
  }

  // EcoFactura confirmó (o era simulada): anular en el sistema y reintegrar inventario
  if(f.inventarioRebajado){
    f.items.forEach(it=>{const p=productos.find(x=>x.id===it.id);if(p)aplicarStock(p,it.cantidad,it.modoVenta);});
    f.inventarioRebajado=false;
  }
  f.estado='anulada';f.motivo=motivo;f.anuladoFecha=new Date().toISOString();f.anuladoPor=currentUser;
  if(typeof guardarDocumento==='function')await guardarDocumento(f);
  logAudit('Factura anulada',(f.serie?f.serie+'-'+f.numeroDte:refPed(f))+' · '+motivo);
  // Opción A: devolver a pedido SOLO si no tiene abonos y tiene items
  let pedNum=null;
  if(devolverAPedido && !(f.abonos||[]).length && (f.items||[]).length){
    const nuevoId=-Date.now();
    const ped={id:nuevoId,numero:corr,tipoDoc:'pedido',clienteId:f.clienteId,clienteNombre:f.clienteNombre,clienteComercial:f.clienteComercial,clienteNit:f.clienteNit,
      vendedorId:f.vendedorId,vendedorNombre:f.vendedorNombre,subVendedorNombre:f.subVendedorNombre||null,
      items:f.items.map(it=>({...it})),totales:{...f.totales},estado:'abierto',inventarioRebajado:true,
      creada:new Date().toISOString(),ordenCompra:f.ordenCompra||'',observaciones:f.observaciones||'',notaInterna:f.notaInterna||'',
      nitFacturado:f.nitFacturado,nombreFacturado:f.nombreFacturado,origenAnulacionId:f.id,empresa:f.empresa||empresaParaNuevo(),_nuevo:true};
    // la anulación reintegró el inventario; el pedido nuevo lo vuelve a reservar
    ped.items.forEach(it=>{const p=productos.find(x=>x.id===it.id);if(p)aplicarStock(p,-it.cantidad,it.modoVenta);});
    documentos.push(ped);corr++;pedNum=ped.numero;
    logAudit('Factura devuelta a pedido',(f.serie?f.serie+'-'+f.numeroDte:refPed(f))+' → PED-'+padn(ped.numero));
    if(typeof guardarDocumento==='function')await guardarDocumento(ped);
  }
  closeMod();renderDocs();
  if(pedNum!=null)toast('✓ Factura anulada y devuelta a pedido','PED-'+padn(pedNum)+' · abierto para volver a facturar');
  else toast('✓ Factura anulada',esRealFEL?'Anulada ante SAT · '+(f.serie||''):'Inventario reingresado');
}
window.anularFacturaReal=anularFacturaReal;

window.anular=id=>{const f=documentos.find(d=>d.id===id);if(f.inventarioRebajado){f.items.forEach(it=>{const p=productos.find(x=>x.id===it.id);if(p)aplicarStock(p,it.cantidad,it.modoVenta);});f.inventarioRebajado=false;}
  f.estado='anulada';f.anuladoFecha=new Date().toISOString();f.anuladoPor=currentUser;closeMod();renderDocs();toast('✓ Anulado','Inventario reingresado');logAudit('Documento anulado',(f.serie?f.serie+'-'+f.numeroDte:refPed(f)));if(typeof guardarDocumento==='function')guardarDocumento(f);};
window.editarPedido=id=>{const f=documentos.find(d=>d.id===id);if(f.tipoDoc!=='pedido'||f.estado!=='abierto')return;
  editId=id;editOldMap={};f.items.forEach(it=>editOldMap[it.id]={q:it.cantidad,modo:it.modoVenta});
  cart=f.items.map(it=>({...it}));
  initForm();
  const cli=clientes.find(c=>c.id===f.clienteId);
  if(cli){$('#f-cli').value=String(cli.id);$('#f-cli-search').value=`${cli.nombre} · ${cli.nit}`;actualizarVendedorInfo(cli);poblarSelectorNitPedido(cli,f.nitFacturado);}
  if(f.subVendedorNombre&&$('#f-subvend')){$('#f-subvend').value=f.subVendedorNombre;}
  $('#f-oc').value=f.ordenCompra||'';$('#f-obs').value=f.observaciones||'';if($('#f-nota'))$('#f-nota').value=f.notaInterna||'';
  go('pedido');render();toast('Editando PED-'+padn(f.numero),'Ajustá productos o cliente y guardá');};
window.cancelarEdicion=()=>{editId=null;editOldMap={};cart=[];if($('#f-cli'))$('#f-cli').value='';if($('#f-cli-search'))$('#f-cli-search').value='';if(typeof actualizarVendedorInfo==='function')actualizarVendedorInfo(null);$('#f-oc').value='';$('#f-obs').value='';if($('#f-nota'))$('#f-nota').value='';if($('#f-subvend'))$('#f-subvend').value='';if($('#f-subvend-wrap'))$('#f-subvend-wrap').style.display='none';if($('#f-nit-wrap'))$('#f-nit-wrap').style.display='none';render();go('documentos');};
window.regresar=id=>{const f=documentos.find(d=>d.id===id);if(!['envio','prestamo'].includes(f.tipoDoc)||f.estado!=='pendiente')return;
  Object.assign(f,{tipoDoc:'pedido',estado:'abierto'});delete f.autorizacion;delete f.serie;delete f.numeroDte;
  closeMod();renderDocs();
  logAudit('Regresado a pedido',refPed(f));
  if(typeof guardarDocumento==='function')guardarDocumento(f); // persistir: sin esto, al refrescar volvía a nota de envío/préstamo
  toast('✓ Regresado a pedido',refPed(f)+' · ahora podés editarlo o facturarlo de nuevo');};

// ---- Nota de Crédito ----
function openNotaCD(facturaId){
  const f=documentos.find(d=>d.id===facturaId);
  const ai=arInfo(f);const hoy=fechaHoyGT();
  const maxCred=Math.max(0,ai.totalAjustado);
  openMod('Nota de Crédito · '+f.serie+'-'+f.numeroDte,
    `<p style="font-size:12.5px;color:var(--muted);margin-bottom:13px">${f.clienteComercial||f.clienteNombre} · Total: <b style="color:var(--ink)">${money(f.totales.total)}</b>${ai.cr?` · Saldo ajustado: <b>${money(ai.totalAjustado)}</b>`:''}</p>
     <div class="row"><div><label>Monto de la nota</label><input id="cd-monto" type="number" step="0.01" value="${Math.min(maxCred,f.totales.total).toFixed(2)}"></div><div><label>Fecha</label><input id="cd-fecha" type="date" value="${hoy}"></div></div>
     <label>Motivo</label><textarea id="cd-motivo" rows="3" placeholder="Ej. devolución de mercadería, descuento por daño, corrección de precio…" style="resize:vertical"></textarea>
     <div class="note n-danger" id="cd-err" style="display:none;margin-top:10px;margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg><span></span></div>`,
    ()=>{
      const monto=Number($('#cd-monto').value);const motivo=$('#cd-motivo').value.trim();
      if(!(monto>0)){$('#cd-err').style.display='flex';$('#cd-err').querySelector('span').textContent='El monto debe ser mayor a cero';return;}
      if(monto>maxCred+0.001){$('#cd-err').style.display='flex';$('#cd-err').querySelector('span').textContent='La nota de crédito no puede superar '+money(maxCred);return;}
      if(!motivo){$('#cd-err').style.display='flex';$('#cd-err').querySelector('span').textContent='El motivo es obligatorio';return;}
      crearNotaCD(f,monto,motivo,$('#cd-fecha').value||hoy);
    });
}
window.openNotaCD=openNotaCD;
let _creandoNC=false;
async function crearNotaCD(f,monto,motivo,fecha){
  if(_creandoNC)return;              // evita el doble clic que duplicaba la nota de crédito
  _creandoNC=true; const _ncBtn=document.getElementById('m-save'); if(_ncBtn)_ncBtn.disabled=true;
  try{
  const uuid='SIM-'+Math.random().toString(36).slice(2,10).toUpperCase();
  // Id temporal negativo (no puede chocar con un id real de la base). El número
  // de DTE simulado se deriva del correlativo, que es estable y no depende del id.
  const nuevoIdNC=-Date.now();
  const doc={id:nuevoIdNC,numero:corr,tipoDoc:'notaCredito',clienteId:f.clienteId,clienteNombre:f.clienteNombre,clienteComercial:f.clienteComercial,clienteNit:f.clienteNit,
    items:[],totales:{total:monto,baseSinIva:monto/1.12,iva:monto-monto/1.12},estado:'certificada',
    autorizacion:uuid,serie:uuid.slice(4),numeroDte:String(1000000000+corr),
    creada:new Date(/^\d{4}-\d{2}-\d{2}$/.test(fecha)?fecha+'T12:00:00':fecha).toISOString(),facturaOrigenId:f.id,motivo,creadoPor:currentUser,empresa:f.empresa||empresaParaNuevo(),_nuevo:true};
  documentos.push(doc);corr++;
  // Esperamos el id real antes de seguir, para que los botones no queden con el temporal
  if(typeof guardarDocumento==='function')await guardarDocumento(doc);
  const nuevo=arInfo(f);f.estadoPago=nuevo.estado;
  closeMod();renderDocs();
  toast('✓ Nota de Crédito generada',money(monto)+' · saldo de la factura: '+money(nuevo.saldo));
  logAudit('Nota de crédito','Factura '+f.serie+'-'+f.numeroDte+' · '+money(monto)+' · Motivo: '+motivo);
  }finally{ _creandoNC=false; if(_ncBtn)_ncBtn.disabled=false; }
}
window.crearNotaCD=crearNotaCD;
window.anularNotaCD=id=>{const d=documentos.find(x=>x.id===id);if(!d)return;
  d.estado='anulada';d.anuladoPor=currentUser;d.anuladoFecha=new Date().toISOString();
  if(typeof guardarDocumento==='function')guardarDocumento(d);
  const f=documentos.find(x=>x.id===d.facturaOrigenId);
  if(f){const nuevo=arInfo(f);f.estadoPago=nuevo.estado;toast('✓ '+(TIPO_LBL[d.tipoDoc]||['Documento'])[0]+' anulada','Saldo de la factura recalculado: '+money(nuevo.saldo));}
  else toast('✓ '+(TIPO_LBL[d.tipoDoc]||['Documento'])[0]+' anulada');
  renderDocs();};

// Pie de "quien recibe" de la Nota de préstamo / Nota de envío. Si ya se
// entregó en ruta, se llena con la firma (de la tabla de evidencias, traída
// al abrir), el nombre de quien recibió y la fecha y hora de la entrega.
function _firmaRecepcionNota(f,margen,lblFecha){
  const ei=(f&&f.entregaInfo)||{};
  const entregado=f&&f.estadoEntrega==='entregado';
  const firma=entregado?((f._evid&&f._evid.firma)||ei.firma||''):'';
  const nombre=entregado?(ei.recibe||(f._evid&&f._evid.recibe)||''):'';
  const fecha=entregado&&ei.fecha?fdatehora(ei.fecha):'';
  const esc=v=>String(v||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const celda=(contenido,lbl)=>`<div style="text-align:center;display:flex;flex-direction:column;justify-content:flex-end">
      <div style="min-height:${firma?72:0}px;display:flex;align-items:flex-end;justify-content:center;padding-bottom:4px">${contenido}</div>
      <div style="border-top:1.2px solid #aeb3a2;padding-top:7px;font-size:11px;color:#7a7f6e">${lbl}</div></div>`;
  return `<div style="margin-top:${firma?Math.max(20,margen-34):margen}px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:26px">
      ${celda(firma?`<img src="${firma}" alt="Firma" style="max-width:190px;max-height:70px">`:'','Firma de quien recibe')}
      ${celda(nombre?`<span style="font-family:var(--disp);font-size:14px;font-weight:700;color:#1c1f17">${esc(nombre)}</span>`:'','Nombre de quien recibe')}
      ${celda(fecha?`<span style="font-size:13px;font-weight:600;color:#1c1f17">${esc(fecha)}</span>`:'',lblFecha)}
    </div>`;
}
function notaPrestamoHTML(f){
  const cli=clientes.find(c=>c.id===f.clienteId)||{};
  const dir=cli.direccion||'';
  const razon=f.clienteNombre||f.clienteComercial||'Cliente';
  const comercial=(f.clienteComercial&&f.clienteComercial!==razon)?f.clienteComercial:'';
  const fechaLarga=f.creada?fdate(f.creada):'';
  const firmante='Gerencia General';
  const filas=(f.items||[]).map(it=>`<tr>
      <td class="num" style="padding:12px 16px;font-size:13px;font-weight:600;border-bottom:1px solid #EEF1E8">${it.codigo||'—'}</td>
      <td style="padding:12px 16px;font-size:13px;border-bottom:1px solid #EEF1E8">${it.nombre}</td>
      <td class="num" style="padding:12px 16px;font-size:13px;text-align:right;font-weight:600;border-bottom:1px solid #EEF1E8">${Number(it.cantidad).toFixed(2)}</td>
      <td class="num" style="padding:12px 16px;font-size:13px;text-align:right;border-bottom:1px solid #EEF1E8">${money(Number(it.precio)||0)}</td>
    </tr>`).join('');
  return `
  <div style="font-family:'Inter',sans-serif;color:#1c1f17;-webkit-print-color-adjust:exact;print-color-adjust:exact">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:24px">
      <div>
        <img src="${marcaActiva().logo}" alt="${marcaActiva().membrete}" style="width:172px;height:auto;display:block">
        <div style="font-size:11px;color:#7a7f6e;margin-top:10px;line-height:1.5">${marcaActiva().membrete}<br>NIT ${marcaActiva().nit} · ${marcaActiva().ciudadPais}</div>
      </div>
      <div style="text-align:right;flex-shrink:0">
        <div style="display:inline-block;background:var(--green);color:#fff;font-family:var(--disp);font-weight:600;font-size:14px;letter-spacing:.3px;padding:8px 16px;border-radius:8px">NOTA DE PRÉSTAMO</div>
        <div style="margin-top:14px;font-size:12px;color:#7a7f6e">Referencia</div>
        <div style="font-family:var(--disp);font-size:20px;font-weight:700;letter-spacing:-.3px">${refPed(f)}</div>
        <div style="margin-top:10px;font-size:12px;color:#3a3f33">Guatemala, ${fechaLarga}</div>
      </div>
    </div>
    <div style="height:3px;background:var(--lime);width:100%;border-radius:2px;margin:22px 0 26px"></div>
    <div style="font-size:13.5px;line-height:1.6">
      <div style="font-size:11px;font-weight:700;color:#9aa089;text-transform:uppercase;letter-spacing:.6px;margin-bottom:5px">Señores</div>
      <div style="font-family:var(--disp);font-size:16px;font-weight:700">${razon}${f.sede?` · ${String(f.sede).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")}`:""}</div>
      ${comercial?`<div style="color:#3a3f33">${comercial}</div>`:''}
      ${dir?`<div style="color:#3a3f33">${dir}</div>`:''}
      <div style="color:#7a7f6e;margin-top:2px">Presente.</div>
    </div>
    <p style="font-size:13.5px;line-height:1.7;color:#3a3f33;margin-top:22px">Estimados señores:</p>
    <p style="font-size:13.5px;line-height:1.7;color:#3a3f33;margin-top:10px">Por este medio hacemos de su conocimiento que se instaló en su establecimiento el siguiente equipo, propiedad de Soluciones Efectivas:</p>
    <table style="width:100%;border-collapse:collapse;margin-top:18px;border:1px solid #E1E6D6;border-radius:10px;overflow:hidden">
      <thead><tr style="background:var(--green);color:#fff">
        <th style="text-align:left;font-size:10.5px;font-weight:600;text-transform:uppercase;letter-spacing:.5px;padding:11px 16px;width:120px">Código</th>
        <th style="text-align:left;font-size:10.5px;font-weight:600;text-transform:uppercase;letter-spacing:.5px;padding:11px 16px">Producto</th>
        <th style="text-align:right;font-size:10.5px;font-weight:600;text-transform:uppercase;letter-spacing:.5px;padding:11px 16px;width:100px">Cantidad</th>
        <th style="text-align:right;font-size:10.5px;font-weight:600;text-transform:uppercase;letter-spacing:.5px;padding:11px 16px;width:120px">Valor unitario</th>
      </tr></thead>
      <tbody>${filas}</tbody>
    </table>
    <p style="font-size:12.5px;line-height:1.7;color:#3a3f33;margin-top:20px">Este equipo es <b style="color:var(--green)">propiedad de Soluciones Efectivas</b> y se entrega en calidad de préstamo por el consumo de nuestros productos. Deberá ser devuelto en el momento en que la relación comercial finalice.</p>
    <div style="margin-top:18px;border:1px solid #DCE6C9;background:#F4F8EA;border-radius:12px;padding:16px 20px">
      <div style="font-family:var(--disp);font-size:13px;font-weight:700;color:var(--green);letter-spacing:.2px;margin-bottom:7px">Garantía del equipo</div>
      <p style="font-size:12.5px;line-height:1.65;color:#3a3f33">El equipo tiene garantía por desperfectos de fabricación, exceptuando si el daño es causado por el mal uso del equipo, en cuyo caso el cliente se hará cargo de acuerdo al valor del mismo.</p>
      <div style="display:flex;align-items:center;justify-content:space-between;margin-top:12px;padding-top:12px;border-top:1px dashed #C9D6AD">
        <span style="font-size:11px;font-weight:700;color:#7a7f6e;text-transform:uppercase;letter-spacing:.5px">Costo total del equipo</span>
        <span class="num" style="font-family:var(--disp);font-size:19px;font-weight:700;color:var(--green);letter-spacing:-.3px">${money(f.totales.total)}</span>
      </div>
    </div>
    <p style="font-size:13px;line-height:1.7;color:#3a3f33;margin-top:24px">Agradeciendo de antemano su atención, me suscribo.</p>
    <p style="font-size:13px;color:#3a3f33;margin-top:18px">Atentamente,</p>
    <div style="margin-top:30px"><div style="width:240px;border-top:1.5px solid #1c1f17;padding-top:7px">
      <div style="font-family:var(--disp);font-size:14px;font-weight:700">${firmante}</div>
      <div style="font-size:11.5px;color:#7a7f6e">${marcaActiva().membrete}</div>
    </div></div>
    ${_firmaRecepcionNota(f,46,'Fecha de recepción')}
  </div>`;
}
function notaEnvioHTML(f){
  const cli=clientes.find(c=>c.id===f.clienteId)||{};
  const razon=f.clienteNombre||f.clienteComercial||'Cliente';
  const comercial=(f.clienteComercial&&f.clienteComercial!==razon)?f.clienteComercial:'';
  // Dirección de entrega si existe, si no la de facturación
  const dirFiscal=cli.direccion||'';
  const dirEntrega=cli.direccionEntrega||dirFiscal;
  const cc=cli.contactoCompras||{};
  const fechaLarga=f.creada?fdate(f.creada):'';
  const firmante='Gerencia General';
  let totalGen=0;
  const filas=(f.items||[]).map(it=>{
    const cant=Number(it.cantidad)||0;
    const pu=Number(it.precio)||0;
    const tot=cant*pu-(Number(it.descuento)||0);
    totalGen+=tot;
    return `<tr>
      <td class="num" style="padding:11px 14px;font-size:12.5px;font-weight:600;border-bottom:1px solid #EEF1E8">${it.codigo||'—'}</td>
      <td style="padding:11px 14px;font-size:12.5px;border-bottom:1px solid #EEF1E8">${it.nombre}</td>
      <td class="num" style="padding:11px 14px;font-size:12.5px;text-align:right;font-weight:600;border-bottom:1px solid #EEF1E8">${cant.toFixed(2)}</td>
      <td class="num" style="padding:11px 14px;font-size:12.5px;text-align:right;border-bottom:1px solid #EEF1E8">${money(pu)}</td>
      <td class="num" style="padding:11px 14px;font-size:12.5px;text-align:right;font-weight:600;border-bottom:1px solid #EEF1E8">${money(tot)}</td>
    </tr>`;
  }).join('');
  return `
  <div style="font-family:'Inter',sans-serif;color:#1c1f17;-webkit-print-color-adjust:exact;print-color-adjust:exact">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:24px">
      <div>
        <img src="${marcaActiva().logo}" alt="${marcaActiva().membrete}" style="width:172px;height:auto;display:block">
        <div style="font-size:11px;color:#7a7f6e;margin-top:10px;line-height:1.5">${marcaActiva().membrete}<br>NIT ${marcaActiva().nit} · ${marcaActiva().ciudadPais}</div>
      </div>
      <div style="text-align:right;flex-shrink:0">
        <div style="display:inline-block;background:var(--green);color:#fff;font-family:var(--disp);font-weight:600;font-size:14px;letter-spacing:.3px;padding:8px 16px;border-radius:8px">NOTA DE ENVÍO</div>
        <div style="margin-top:14px;font-size:12px;color:#7a7f6e">Referencia</div>
        <div style="font-family:var(--disp);font-size:20px;font-weight:700;letter-spacing:-.3px">${refPed(f)}</div>
        <div style="margin-top:10px;font-size:12px;color:#3a3f33">Guatemala, ${fechaLarga}</div>
      </div>
    </div>
    <div style="height:3px;background:var(--lime);width:100%;border-radius:2px;margin:22px 0 26px"></div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px">
      <div style="font-size:13px;line-height:1.55">
        <div style="font-size:11px;font-weight:700;color:#9aa089;text-transform:uppercase;letter-spacing:.6px;margin-bottom:5px">Cliente</div>
        <div style="font-family:var(--disp);font-size:15px;font-weight:700">${razon}</div>
        ${comercial?`<div style="color:#3a3f33">${comercial}</div>`:''}
        ${cli.nit?`<div style="color:#7a7f6e;font-size:12px;margin-top:2px">NIT ${cli.nit}</div>`:''}
      </div>
      <div style="font-size:13px;line-height:1.55;background:#F4F8EA;border:1px solid #DCE6C9;border-radius:12px;padding:14px 18px">
        <div style="font-size:11px;font-weight:700;color:var(--green);text-transform:uppercase;letter-spacing:.6px;margin-bottom:5px">🚚 Entregar en</div>
        <div style="color:#3a3f33">${dirEntrega||'—'}</div>
        ${cc.nombre?`<div style="color:#7a7f6e;font-size:12px;margin-top:6px">Contacto: ${cc.nombre}${cc.telefono?' · ☎ '+cc.telefono:''}</div>`:''}
      </div>
    </div>
    <table style="width:100%;border-collapse:collapse;margin-top:22px;border:1px solid #E1E6D6;border-radius:10px;overflow:hidden">
      <thead><tr style="background:var(--green);color:#fff">
        <th style="text-align:left;font-size:10.5px;font-weight:600;text-transform:uppercase;letter-spacing:.5px;padding:11px 14px;width:110px">Código</th>
        <th style="text-align:left;font-size:10.5px;font-weight:600;text-transform:uppercase;letter-spacing:.5px;padding:11px 14px">Producto</th>
        <th style="text-align:right;font-size:10.5px;font-weight:600;text-transform:uppercase;letter-spacing:.5px;padding:11px 14px;width:90px">Cantidad</th>
        <th style="text-align:right;font-size:10.5px;font-weight:600;text-transform:uppercase;letter-spacing:.5px;padding:11px 14px;width:110px">P. Unitario</th>
        <th style="text-align:right;font-size:10.5px;font-weight:600;text-transform:uppercase;letter-spacing:.5px;padding:11px 14px;width:120px">Total</th>
      </tr></thead>
      <tbody>${filas}</tbody>
      <tfoot><tr>
        <td colspan="4" style="padding:12px 14px;text-align:right;font-size:12px;font-weight:700;color:#7a7f6e;text-transform:uppercase;letter-spacing:.5px">Total</td>
        <td class="num" style="padding:12px 14px;text-align:right;font-family:var(--disp);font-size:16px;font-weight:700;color:var(--green)">${money(totalGen)}</td>
      </tr></tfoot>
    </table>
    ${f.observaciones?`<div style="margin-top:16px;font-size:12.5px;color:#3a3f33"><b>Observaciones:</b> ${f.observaciones}</div>`:''}
    <p style="font-size:12px;line-height:1.6;color:#7a7f6e;margin-top:22px">Documento no tributario para control de despacho y entrega de mercadería. No genera crédito fiscal. Verifique las cantidades al momento de recibir.</p>
    <div style="margin-top:24px"><div style="width:240px;border-top:1.5px solid #1c1f17;padding-top:7px">
      <div style="font-family:var(--disp);font-size:14px;font-weight:700">${firmante}</div>
      <div style="font-size:11.5px;color:#7a7f6e">Entregado por · ${marcaActiva().membrete}</div>
    </div></div>
    ${_firmaRecepcionNota(f,52,'Fecha y hora de recepción')}
  </div>`;
}
let _docSedeId=null;
// Poner/cambiar la sede de una Nota de préstamo (texto libre; sale al lado del nombre).
function editarSedeNP(){
  const f=documentos.find(d=>d.id===_docSedeId);
  if(!f||f.tipoDoc!=='prestamo'){toast('Abrí una nota de préstamo primero',null,true);return;}
  const _esc=s=>String(s||'').replace(/"/g,'&quot;');
  openMod('Sede · '+refPed(f),
    `<label>Sede <span style="color:var(--muted);font-weight:400">(sale al lado del nombre; dejala vacía para quitarla)</span></label>
     <input id="np-sede" maxlength="120" value="${_esc(f.sede)}" placeholder="Ej. Zona 10, Bodega Central…" autocomplete="off">`,
    ()=>{
      f.sede=(($('#np-sede')?.value)||'').trim()||null;
      if(typeof guardarDocumento==='function')guardarDocumento(f);
      closeMod();
      $('#doc-sheet').innerHTML=notaPrestamoHTML(f)+((f.estadoEntrega==='entregado'&&typeof reciboEntregaHTML==='function')?reciboEntregaHTML(f):'');
      logAudit('Sede en NP',refPed(f)+' · '+(f.sede||'(sin sede)'));
      toast('✓ Sede actualizada',f.sede||'Sede quitada');
    });
}
window.editarSedeNP=editarSedeNP;
async function verDoc(id){
  const f=documentos.find(d=>d.id===id);
  window._docAbiertoId=f?f.id:null; // para el botón WhatsApp de la barra
  // Botón "Sede" sólo para notas de préstamo; se oculta para el resto.
  const _sedeBtn=document.getElementById('doc-sede-btn');
  if(_sedeBtn)_sedeBtn.style.display=(f&&f.tipoDoc==='prestamo')?'':'none';
  if(f&&f.tipoDoc==='prestamo')_docSedeId=f.id;
  // El PDF oficial ya no viene en la carga inicial (pesaba 24 MB): si esta
  // factura tiene uno, se trae a pedido antes de decidir cómo mostrarla.
  if(f && !f.pdfBase64 && f.autorizacion && typeof asegurarPdfDoc==='function')await asegurarPdfDoc(f);
  // Firma/foto de la entrega: viven en una tabla aparte; se traen al abrir.
  if(f && f.entregaInfo && f.entregaInfo.evidencia && typeof traerEvidenciaEntrega==='function')await traerEvidenciaEntrega(f);

  // Si la factura tiene el PDF oficial de EcoFactura, mostrarlo directamente
  if(f.pdfBase64){
    const numeroTit=(f.serie?f.serie+'-'+f.numeroDte:refPed(f));
    const esAnulada=f.estado==='anulada';
    $('#doc-bar-t').textContent=TIPO_TIT[f.tipoDoc]+'  ·  '+numeroTit+(esAnulada?'  ·  ANULADA':'');
    // Si está anulada y EcoFactura devolvió el PDF de anulación, mostrar ese; si no, el original con aviso
    const _firm=esAnulada?null:await pdfFirmadoDe(f); // entrega firmada → la factura se ve firmada
    const pdfMostrar=_firm||((esAnulada&&f.pdfAnulacionBase64)?f.pdfAnulacionBase64:f.pdfBase64);
    const pdfUrl='data:application/pdf;base64,'+pdfMostrar;
    const nombreArch=(esAnulada?'Anulacion-':'Factura-')+(f.serie||'')+'-'+(f.numeroDte||f.numero)+'.pdf';
    const bannerAnulada=esAnulada?`<div style="background:#FDECEA;border:1.5px solid var(--danger);color:#B3261E;border-radius:10px;padding:12px 16px;margin-bottom:12px;display:flex;align-items:center;gap:10px">
        <svg viewBox="0 0 24 24" style="width:22px;height:22px;flex:none" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M4.9 4.9 19.1 19.1"/></svg>
        <div><b>FACTURA ANULADA</b>${f.anuladoFecha?` · ${fdate(f.anuladoFecha)}`:''}${f.motivo?`<div style="font-size:12px;font-weight:500;margin-top:2px">Motivo: ${f.motivo}</div>`:''}${!f.pdfAnulacionBase64?`<div style="font-size:11.5px;color:#8A1C13;margin-top:3px">Se muestra la factura original. La anulación está registrada ante SAT.</div>`:''}</div>
      </div>`:'';
    $('#doc-sheet').innerHTML=`
      ${bannerAnulada}
      <div style="width:100%;height:82vh;background:#525659;border-radius:8px;overflow:hidden">
        <iframe src="${pdfUrl}#zoom=page-width&toolbar=1" style="width:100%;height:100%;border:none" title="Factura EcoFactura"></iframe>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:12px;flex-wrap:wrap">
        <span style="font-size:12px;color:var(--muted)">${esAnulada&&f.pdfAnulacionBase64?'Documento de anulación certificado por EcoFactura ante SAT':'Documento oficial certificado por EcoFactura ante SAT'} · Aut.: ${f.autorizacion}</span>
        <span style="display:flex;gap:8px;flex-wrap:wrap">${_firm?`<button class="btn btn-ghost btn-sm" onclick="descargarFacturaPDF(${f.id},true)">⬇ Sin firma</button>`:''}<button class="btn btn-primary btn-sm" onclick="descargarFacturaPDF(${f.id})">⬇ Descargar PDF${_firm?' firmado':''}</button></span>
      </div>
      ${(f.entregaInfo&&(f.estadoEntrega==='entregado'||(f.entregaInfo.intentos&&f.entregaInfo.intentos.length)||(f.entregaInfo.parciales&&f.entregaInfo.parciales.length)))?`<div style="background:#fff;border-radius:10px;padding:20px 24px;margin-top:14px;color:#1a1a17">${reciboEntregaHTML(f)}</div>`:''}`;
    // Guardar referencia para imprimir/descargar
    window._pdfActual=pdfUrl;
    window._pdfNombre=nombreArch;
    $('#docov').classList.add('show');
    return;
  }
  window._pdfActual=null;
  window._pdfNombre=null;

  // Nota de préstamo / envío: la firma de la entrega va en el pie de la nota,
  // y abajo el comprobante completo (foto, observación, parciales, intentos).
  const _compNota=()=>(f.entregaInfo&&(f.estadoEntrega==='entregado'||(f.entregaInfo.intentos&&f.entregaInfo.intentos.length)||(f.entregaInfo.parciales&&f.entregaInfo.parciales.length))&&typeof reciboEntregaHTML==='function')?reciboEntregaHTML(f):'';
  if(f.tipoDoc==='prestamo'){
    $('#doc-bar-t').textContent=TIPO_TIT[f.tipoDoc]+'  ·  PED-'+padn(f.numero);
    $('#doc-sheet').innerHTML=notaPrestamoHTML(f)+_compNota();
    $('#docov').classList.add('show');
    return;
  }
  if(f.tipoDoc==='envio'){
    $('#doc-bar-t').textContent=TIPO_TIT[f.tipoDoc]+'  ·  PED-'+padn(f.numero);
    $('#doc-sheet').innerHTML=notaEnvioHTML(f)+_compNota();
    $('#docov').classList.add('show');
    return;
  }

  const fiscal=FISCAL[f.tipoDoc];const cert=['certificada','facturado'].includes(f.estado);
  const esNotaCD=f.tipoDoc==='notaCredito';
  const origenDoc=f.facturaOrigenId?documentos.find(x=>x.id===f.facturaOrigenId):null;
  let stamp='';
  if(f.tipoDoc==='pedido')stamp=`<div class="ds-stamp" style="color:var(--purple)">PEDIDO · SIN FACTURAR</div>`;
  else if(f.estado==='anulada')stamp=`<div class="ds-stamp" style="color:var(--danger)">ANULADO</div>`;
  else if(!fiscal&&!esNotaCD)stamp=`<div class="ds-stamp" style="color:var(--muted)">DOCUMENTO NO TRIBUTARIO · NO GENERA CRÉDITO FISCAL</div>`;
  else if(!cert)stamp=`<div class="ds-stamp" style="color:var(--warn)">PENDIENTE DE CERTIFICAR</div>`;
  let felBox='';
  if(cert)felBox=`<div class="ds-fel"><div class="ft">Documento Tributario Electrónico Certificado</div><p>Número de autorización: <b>${f.autorizacion}</b><br>Serie: ${f.serie} &nbsp; Número: ${f.numeroDte}<br>Certificado por EcoFactura ante SAT</p>${f.pdfBase64?`<button class="btn btn-primary btn-sm" style="margin-top:8px" onclick="verFacturaPDF(${f.id})">📄 Ver PDF de la factura</button>`:''}</div>`;
  else if(f.tipoDoc==='pedido')felBox=`<div class="ds-foot">Pedido de venta. Facturalo o generá una nota de envío o préstamo desde Documentos.</div>`;
  else if(!fiscal)felBox=`<div class="ds-foot">${f.tipoDoc==='envio'?'Nota de envío para control de despacho. Puede facturarse posteriormente.':'Nota de préstamo de mercadería. Puede facturarse o devolverse.'}</div>`;
  const numeroTit=esNotaCD?(f.serie+'-'+f.numeroDte):(refPed(f));
  $('#doc-bar-t').textContent=TIPO_TIT[f.tipoDoc]+'  ·  '+numeroTit;
  const docTypeRef=esNotaCD?`Ref. ${f.serie} · ${f.numeroDte}${origenDoc?`<br>Aplica a: ${origenDoc.serie}-${origenDoc.numeroDte}`:''}`:(f.tipoDoc==='pedido'?'No. pedido: PED-'+padn(f.numero):'Pedido: PED-'+padn(f.numero)+(f.serie?`<br>Serie ${f.serie} · ${f.numeroDte}`:''));
  const tablaBody=esNotaCD?
    `<tr><td><b>Crédito aplicado a factura</b><br><span style="font-size:10px;color:var(--muted)">${f.motivo||''}</span></td><td style="text-align:center" class="num">1</td><td style="text-align:right" class="num">${money(f.totales.total)}</td><td style="text-align:right;font-weight:600" class="num">${money(f.totales.total)}</td></tr>`
    :f.items.map(it=>`<tr><td><b>${it.nombre}</b><br><span style="font-size:10px;color:var(--muted)">${it.codigo}</span></td><td style="text-align:center" class="num">${it.cantidad}</td><td style="text-align:right" class="num">${money(it.precio)}</td><td style="text-align:right;font-weight:600" class="num">${money(it.cantidad*it.precio-it.descuento)}</td></tr>`).join('');
  $('#doc-sheet').innerHTML=`
    <div class="ds-head">
      <div class="ds-emisor"><div class="ds-mk">${marcaActiva().monograma}</div><div><h4>${marcaActiva().nombreDoc}</h4><p>NIT: ${marcaActiva().nit}<br>${marcaActiva().ciudadDoc}</p></div></div>
      <div class="ds-doctype"><div class="dt">${TIPO_TIT[f.tipoDoc]}</div><p>${docTypeRef}</p></div>
    </div>${stamp}
    <div class="ds-meta">
      <div><div class="mt-l">Facturado a</div><div class="mt-v">${f.nombreFacturado||f.clienteNombre}</div><div class="mt-s">NIT: ${f.nitFacturado||f.clienteNit}</div>${f.nitFacturado?`<div class="mt-s" style="color:var(--muted-2);font-size:10.5px">Venta registrada a: ${f.clienteComercial||f.clienteNombre}</div>`:''}</div>
      <div style="text-align:right"><div class="mt-l">Fecha</div><div class="mt-v">${fdate(f.creada)}</div>${f.ordenCompra?`<div class="mt-s">OC: ${f.ordenCompra}</div>`:''}</div>
    </div>
    <table class="ds-table"><thead><tr><th>Descripción</th><th style="text-align:center">Cant.</th><th style="text-align:right">Precio</th><th style="text-align:right">Total</th></tr></thead>
    <tbody>${tablaBody}</tbody></table>
    <div class="ds-tot">
      ${(f.exenta||f.esExenta)?`<div class="r"><span style="color:var(--warn);font-weight:600">⚡ Exenta de IVA</span><span style="font-size:11px;color:var(--muted)">Esc.${f.escenarioExenta||f.escExenta} — ${ESCENARIOS_EXENTA?.find(e=>e.cod===(f.escenarioExenta||f.escExenta))?.desc||''}</span></div>
      <div class="r"><span>Base</span><span class="num">${money(f.totales.total)}</span></div>
      <div class="r"><span>IVA</span><span class="num" style="color:var(--muted)">Q 0.00 (Exenta)</span></div>`
      :`<div class="r"><span>Base (sin IVA)</span><span class="num">${money(f.totales.baseSinIva)}</span></div>
      <div class="r"><span>IVA (12%)</span><span class="num">${money(f.totales.iva)}</span></div>`}
      <div class="r big"><span>TOTAL</span><b class="num">${money(f.totales.total)}</b></div>
    </div>
    ${reciboEntregaHTML(f)}${f.notaInterna?`<div class="ds-internal" style="margin-top:12px;background:#FFF8E1;border:1px dashed #C9A227;border-radius:8px;padding:10px 14px;font-size:12.5px;color:#7A5C00"><b>📌 Nota interna</b> (no aparece en factura): ${f.notaInterna}</div>`:''}
    ${felBox}`;
  $('#docov').classList.add('show');
}
window.verDoc=verDoc;

// Manda una factura/nota al módulo de Despachos (entrega a domicilio) o la saca.
// Al mandarla entra siempre limpia como "Por asignar" (sin piloto ni orden).
function toggleDespacho(id){
  const f=documentos.find(d=>d.id===id); if(!f)return;
  const ref=f.serie?f.serie+'-'+f.numeroDte:refPed(f);
  if(f.paraDespacho){
    f.paraDespacho=false;
    toast('Quitada de Despachos',ref+' ya no aparece en el módulo de entregas.');
    logAudit('Quitada de Despachos',ref);
  }else{
    f.paraDespacho=true;
    // Arranca limpia en "Por asignar" (por si el documento traía datos viejos de entrega)
    f.estadoEntrega='sin'; f.pilotoId=null; f.ordenRuta=null; f.entregaInfo=null;
    toast('🚚 Enviada a Despachos','Ya aparece en Despachos para asignarle piloto y ruta.');
    logAudit('Enviada a Despachos',ref);
  }
  if(typeof guardarDocumento==='function')guardarDocumento(f);
  if(typeof renderDocs==='function')renderDocs();
  if(typeof renderDespachos==='function')renderDespachos();
}
window.toggleDespacho=toggleDespacho;

// Imprimir/descargar: si hay PDF oficial de EcoFactura, abrirlo; si no, imprimir la vista
// ============================================================
//  Esperar a que las imágenes estén listas antes de imprimir
// ============================================================
//  El logo va incrustado en el HTML como imagen en base64 (~40 KB).
//  Aunque no se descargue de internet, el navegador igual necesita un
//  momento para decodificarla. Si se llama a window.print() antes de
//  eso, el PDF sale SIN LOGO — y a la segunda sale bien, porque ya
//  quedó decodificada. De ahí el "hay que cerrar y volver a abrir".
//
//  Espera a que todas las imágenes del contenedor estén listas, más
//  dos cuadros de dibujo para que el navegador alcance a pintarlas.
//  Con tope de 3 segundos: si una imagen nunca carga, se imprime
//  igual en vez de dejar al usuario esperando para siempre.
function esperarImagenes(contenedor){
  const cont=contenedor||document;
  const imgs=Array.prototype.slice.call(cont.querySelectorAll('img'));
  const listas=imgs.map(img=>{
    if(img.complete && img.naturalWidth>0){
      return img.decode ? img.decode().catch(()=>{}) : Promise.resolve();
    }
    return new Promise(res=>{ img.onload=img.onerror=()=>res(); });
  });
  const pintado=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const tope=new Promise(r=>setTimeout(r,3000));
  return Promise.race([Promise.all(listas).then(pintado), tope]);
}
window.esperarImagenes=esperarImagenes;

async function imprimirDoc(){
  if(window._pdfActual){
    // Abrir el PDF oficial de EcoFactura en pestaña nueva (desde ahí se imprime/descarga)
    const w=window.open('','_blank');
    if(w){ w.document.write('<iframe src="'+window._pdfActual+'" style="width:100%;height:100%;border:none"></iframe>'); w.document.title='Factura EcoFactura'; }
    else { toast('Permití las ventanas emergentes para ver el PDF',null,true); }
  } else {
    // Sin esto el logo no alcanza a dibujarse y el PDF sale sin él.
    await esperarImagenes(document.getElementById('docov')||document);
    window.print();
  }
}
window.imprimirDoc=imprimirDoc;

// ══════════ FACTURA FIRMADA (lo que hoy se hace a mano en OneDrive) ══════════
// Cuando la entrega tiene firma, la factura se ve y se descarga con:
//   · la FECHA de entrega (dd/mm/aa) en "LUGAR Y FECHA ACEPTACIÓN",
//   · la FIRMA en "FIRMA Y SELLO DE ACEPTANTE… RECIBÍ CONFORME",
//   · "Recibió: <nombre>" en el renglón de OBSERVACIONES (a la derecha, para
//     no pisar observaciones impresas).
// El PDF OFICIAL certificado no se toca en la base: la versión firmada se arma
// al verla/descargarla y queda en memoria. Medidas tomadas del formato de
// EcoFactura (carta 612×792 pt, origen abajo-izquierda) y de cómo lo firman
// hoy en OneDrive.
const _SELLO_FACT={
  fecha:{cx:300,y:62,size:32},              // centrada en el recuadro del medio
  firma:{x:428,y:46,w:156,h:64},            // recuadro derecho (puede pisar la leyenda, como hoy)
  nombre:{xDer:585,y:617,size:11}           // renglón OBSERVACIONES (línea base, desde ARRIBA)
};
function _b64aBytes(b64){const bin=atob(b64);const a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return a;}
// Helvetica estándar sólo escribe Latin-1: lo demás se cambia por '?' (no rompe el PDF).
function _textoPdf(s){return String(s||'').normalize('NFC').replace(/[^ -~ -ÿ]/g,'?');}
// Recorta los márgenes transparentes de la firma (el lienzo es ancho y la
// firma ocupa una parte): así sale del tamaño correcto en el recuadro.
function _recortarFirma(dataUrl){
  return new Promise((ok,mal)=>{
    const img=new Image();
    img.onerror=()=>mal(new Error('Firma ilegible'));
    img.onload=()=>{
      const cv=document.createElement('canvas');cv.width=img.width;cv.height=img.height;
      const cx=cv.getContext('2d');cx.drawImage(img,0,0);
      const px=cx.getImageData(0,0,cv.width,cv.height).data;
      let x0=cv.width,y0=cv.height,x1=-1,y1=-1;
      for(let y=0;y<cv.height;y++)for(let x=0;x<cv.width;x++){if(px[(y*cv.width+x)*4+3]>20){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;}}
      if(x1<0){ok(null);return;}
      const m=4;x0=Math.max(0,x0-m);y0=Math.max(0,y0-m);x1=Math.min(cv.width-1,x1+m);y1=Math.min(cv.height-1,y1+m);
      const out=document.createElement('canvas');out.width=x1-x0+1;out.height=y1-y0+1;
      const oc=out.getContext('2d');oc.drawImage(cv,x0,y0,out.width,out.height,0,0,out.width,out.height);
      // Teñir de azul pavo real #00509E (las firmas viejas se guardaron en otro color)
      oc.globalCompositeOperation='source-in';oc.fillStyle='#00509E';oc.fillRect(0,0,out.width,out.height);
      ok({url:out.toDataURL('image/png'),w:out.width,h:out.height});
    };
    img.src=dataUrl;
  });
}
// Devuelve el PDF firmado (base64) o null si la factura no tiene entrega
// firmada / PDF oficial. Se cachea por entrega.
async function pdfFirmadoDe(f){
  if(!f||f.estado==='anulada'||f.estadoEntrega!=='entregado'||!f.entregaInfo)return null;
  const ei=f.entregaInfo;
  if(ei.evidencia&&typeof traerEvidenciaEntrega==='function')await traerEvidenciaEntrega(f);
  const firma=(f._evid&&f._evid.firma)||ei.firma;
  if(!firma)return null;
  if(f._pdfFirmado&&f._pdfFirmadoClave===ei.fecha)return f._pdfFirmado;
  if(!f.pdfBase64&&typeof asegurarPdfDoc==='function')await asegurarPdfDoc(f);
  if(!f.pdfBase64)return null;
  try{
    const {PDFDocument,StandardFonts,rgb}=await import('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm');
    const doc=await PDFDocument.load(_b64aBytes(f.pdfBase64),{ignoreEncryption:true});
    const pags=doc.getPages(); const pg=pags[pags.length-1]; // el pie va en la última hoja
    const {width,height}=pg.getSize(); const kx=width/612, ky=height/792;
    const tinta=rgb(0,80/255,158/255); // #00509E, el mismo azul de la firma
    const font=await doc.embedFont(StandardFonts.Helvetica);
    // Fecha de entrega (hora de Guatemala), dd/mm/aa
    const fl=fechaLocalDe(ei.fecha)||fechaHoyGT();
    const txtF=fl.slice(8,10)+'/'+fl.slice(5,7)+'/'+fl.slice(2,4);
    const S=_SELLO_FACT, sz=S.fecha.size*ky;
    pg.drawText(txtF,{x:S.fecha.cx*kx-font.widthOfTextAtSize(txtF,sz)/2,y:S.fecha.y*ky,size:sz,font,color:tinta});
    // Firma, ajustada al recuadro sin deformarla
    const rec=await _recortarFirma(firma);
    if(rec){
      const png=await doc.embedPng(rec.url);
      const k=Math.min(S.firma.w*kx/rec.w,S.firma.h*ky/rec.h);
      const w=rec.w*k,h=rec.h*k;
      pg.drawImage(png,{x:S.firma.x*kx+(S.firma.w*kx-w)/2,y:S.firma.y*ky+(S.firma.h*ky-h)/2,width:w,height:h});
    }
    // Quién recibió
    const recibe=(f._evid&&f._evid.recibe)||ei.recibe;
    if(recibe){
      const t=_textoPdf('Recibió: '+recibe), sn=S.nombre.size*ky;
      pg.drawText(t,{x:S.nombre.xDer*kx-font.widthOfTextAtSize(t,sn),y:height-S.nombre.y*ky,size:sn,font,color:tinta});
    }
    f._pdfFirmado=await doc.saveAsBase64(); f._pdfFirmadoClave=ei.fecha;
    return f._pdfFirmado;
  }catch(e){console.error('No se pudo firmar el PDF',e);return null;}
}
window.pdfFirmadoDe=pdfFirmadoDe;

// Descargar la factura como archivo. Si la entrega tiene firma, baja la
// versión FIRMADA; con sinFirma=true, el PDF oficial tal cual.
async function descargarFacturaPDF(id,sinFirma){
  const f=documentos.find(d=>d.id===id);
  if(f && !(f.estado==='anulada' && f.pdfAnulacionBase64) && typeof asegurarPdfDoc==='function')await asegurarPdfDoc(f);
  const firmado=(!sinFirma&&f)?await pdfFirmadoDe(f):null;
  const pdf=firmado||((f && f.estado==='anulada' && f.pdfAnulacionBase64)?f.pdfAnulacionBase64:(f&&f.pdfBase64));
  if(!f||!pdf){toast('Esta factura no tiene PDF',null,true);return;}
  try{
    const bytes=atob(pdf);
    const arr=new Uint8Array(bytes.length);
    for(let i=0;i<bytes.length;i++)arr[i]=bytes.charCodeAt(i);
    const blob=new Blob([arr],{type:'application/pdf'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;
    a.download=firmado?nombreArchivoFactura(f).replace(/\.pdf$/,'-firmada.pdf'):nombreArchivoFactura(f);
    document.body.appendChild(a);a.click();
    document.body.removeChild(a);
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    toast('✓ PDF descargado',a.download);
  }catch(e){toast('Error al descargar',e.message,true);}
}
window.descargarFacturaPDF=descargarFacturaPDF;

// ══════════ COMPARTIR POR WHATSAPP ══════════
// Botón de la barra del documento. En el celular abre el menú de compartir
// del teléfono con el PDF adjunto (se elige WhatsApp y el contacto). En la
// compu descarga el PDF y abre el chat del cliente con el mensaje listo
// (WhatsApp Web no deja adjuntar archivos por enlace: se arrastra el PDF).
// Facturas FEL: el PDF oficial (firmado si ya se entregó). Pedidos y notas:
// se arma un PDF de la vista que está en pantalla.
function _waNumero(t){
  let n=String(t||'').replace(/\D/g,'');
  if(n.length===8)n='502'+n;           // número de Guatemala sin código de país
  return n.length>=10?n:'';
}
function _waTelefonosCliente(f){
  const c=(typeof clientes!=='undefined'?clientes:[]).find(x=>x.id===f.clienteId);
  if(!c)return [];
  const out=[];
  const add=(t,lbl)=>{const n=_waNumero(t);if(n&&!out.some(x=>x.n===n))out.push({n,lbl,raw:t});};
  // Facturas con saldo → primero el de pagos; lo demás → primero compras.
  const pag=c.contactoPagos||{}, com=c.contactoCompras||{};
  const conSaldo=f.tipoDoc==='cambiaria'&&typeof arInfo==='function'&&arInfo(f).saldo>0.001;
  const lista=conSaldo?[[pag,'Pagos'],[com,'Compras']]:[[com,'Compras'],[pag,'Pagos']];
  lista.forEach(([k,l])=>add(k.telefono,l+(k.nombre?' · '+k.nombre:'')));
  return out;
}
function _waMensaje(f){
  const m=(typeof marcaActiva==='function'?marcaActiva():null);
  const emp=(m&&(m.nombreCorto||m.nombre))||'';
  const num=f.serie?(f.serie+'-'+f.numeroDte):(typeof refPed==='function'?refPed(f):'PED-'+padn(f.numero));
  const tipo=(typeof TIPO_TIT!=='undefined'&&TIPO_TIT[f.tipoDoc])?TIPO_TIT[f.tipoDoc].toLowerCase():'documento';
  let t='Buen día. Le compartimos su '+tipo+' '+num+' por '+money(f.totales&&f.totales.total||0)+'.';
  if(f.tipoDoc==='cambiaria'&&typeof arInfo==='function'){
    const ai=arInfo(f);
    if(ai.saldo>0.001&&f.vencimiento)t+=' Vence el '+fdate(f.vencimiento)+'.';
    if(ai.saldo>0.001&&ai.saldo<Number(f.totales&&f.totales.total||0)-0.001)t+=' Saldo pendiente: '+money(ai.saldo)+'.';
  }
  return t+(emp?'\n'+emp:'')+'\n¡Gracias por su compra!';
}
async function _cargarHtml2pdf(){
  if(window.html2pdf)return window.html2pdf;
  await new Promise((ok,mal)=>{const s=document.createElement('script');
    s.src='https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
    s.onload=ok;s.onerror=()=>mal(new Error('No se pudo cargar el generador de PDF'));document.head.appendChild(s);});
  return window.html2pdf;
}
// Devuelve un File con el PDF del documento (o null si no se pudo).
async function _pdfParaCompartir(f){
  const limpio=t=>String(t||'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-zA-Z0-9-]/g,'_');
  if(f.autorizacion||f.pdfBase64){
    if(!(f.estado==='anulada'&&f.pdfAnulacionBase64)&&typeof asegurarPdfDoc==='function')await asegurarPdfDoc(f);
    const firmado=f.estado!=='anulada'?await pdfFirmadoDe(f):null;
    const b64=firmado||((f.estado==='anulada'&&f.pdfAnulacionBase64)?f.pdfAnulacionBase64:f.pdfBase64);
    if(b64){
      const bin=atob(b64),arr=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);
      return new File([arr],nombreArchivoFactura(f),{type:'application/pdf'});
    }
  }
  // Pedido / nota de envío / préstamo: PDF de la hoja que se ve en pantalla.
  const hoja=document.getElementById('doc-sheet');
  if(!hoja||!hoja.innerHTML.trim())return null;
  const h2p=await _cargarHtml2pdf();
  if(typeof esperarImagenes==='function')await esperarImagenes(hoja);
  const nombre=(typeof TIPO_TIT!=='undefined'&&TIPO_TIT[f.tipoDoc]?limpio(TIPO_TIT[f.tipoDoc]):'Documento')+'-'+limpio(typeof refPed==='function'?refPed(f):'PED-'+padn(f.numero))+'-'+limpio(f.clienteComercial||f.clienteNombre||'').slice(0,30)+'.pdf';
  const blob=await h2p().set({margin:8,filename:nombre,image:{type:'jpeg',quality:0.92},
    html2canvas:{scale:2,useCORS:true,backgroundColor:'#ffffff'},jsPDF:{unit:'mm',format:'letter',orientation:'portrait'},
    pagebreak:{mode:['css','legacy']}}).from(hoja).outputPdf('blob');
  return new File([blob],nombre,{type:'application/pdf'});
}
// El PDF se empieza a preparar APENAS se abre la ventana: los navegadores sólo
// dejan abrir otra pestaña o el menú de compartir justo después del clic, y si
// el PDF se armaba después del clic (bajarlo, firmarlo) se pasaba ese tiempo y
// no abría nada (pasó el 08-12-2026 desde la compu).
let _waPdf=null;   // {file} | {error}
function compartirWhatsApp(id){
  const f=documentos.find(d=>d.id===(id!=null?id:window._docAbiertoId));
  if(!f){toast('Abrí un documento primero',null,true);return;}
  const tels=_waTelefonosCliente(f);
  const movil=/Android|iPhone|iPad|Mobi/i.test(navigator.userAgent||'');
  const puedeArchivo=!!(navigator.canShare&&navigator.share);
  const opts=tels.map((t,i)=>`<option value="${t.n}"${i===0?' selected':''}>${escHtml(t.raw)} · ${escHtml(t.lbl)}</option>`).join('');
  const btnShare=`<button class="btn btn-primary btn-sm wa-share" style="background:#25D366;border-color:#25D366" disabled onclick="_waCompartirArchivo(${f.id})">📎 Compartir el PDF${movil?'':' con la app de WhatsApp'}</button>`;
  openMod('Compartir por WhatsApp',
    `<div class="row"><div><label>Número del cliente</label>${tels.length
        ?`<select id="wa-tel" onchange="document.getElementById('wa-tel-otro').value=''">${opts}<option value="">Otro número…</option></select>`:''}
        <input id="wa-tel-otro" type="tel" placeholder="${tels.length?'O escribí otro número':'Ej. 5555 1234'}" style="margin-top:${tels.length?'6px':'0'}"></div></div>
     <div class="row"><div><label>Mensaje</label><textarea id="wa-msg" rows="4" style="resize:vertical">${escHtml(_waMensaje(f))}</textarea></div></div>
     <div id="wa-pdf-est" style="font-size:12px;color:var(--muted);margin:-4px 0 10px">⏳ Preparando el PDF…</div>
     ${movil
       ?`<div style="display:flex;flex-direction:column;gap:8px">${puedeArchivo?btnShare:''}
           <button class="btn btn-ghost btn-sm" onclick="_waAbrirChat(${f.id},'app')">💬 Solo mandar el mensaje al número (sin PDF)</button></div>
         <div class="note" style="margin:10px 0 0"><span>${puedeArchivo?'Con <b>Compartir el PDF</b> se abre el menú del teléfono con el PDF adjunto: elegí WhatsApp y el contacto.':'Este teléfono no deja adjuntar el PDF: se manda sólo el mensaje.'}</span></div>`
       :`<div style="display:flex;flex-direction:column;gap:8px">
           <button class="btn btn-primary btn-sm" style="background:#25D366;border-color:#25D366" onclick="_waAbrirChat(${f.id},'web')">🌐 Abrir en WhatsApp Web</button>
           <button class="btn btn-ghost btn-sm" onclick="_waAbrirChat(${f.id},'app')">💻 Abrir en la app de WhatsApp de la compu</button>
           ${puedeArchivo?btnShare.replace('btn-primary','btn-ghost').replace('background:#25D366;border-color:#25D366','color:#128C7E'):''}</div>
         <div class="note" style="margin:10px 0 0"><span>Se abre el chat del cliente con el mensaje listo y el PDF queda <b>descargado</b> en la compu: <b>arrastralo al chat</b> (o usá el clip 📎) para adjuntarlo. WhatsApp no deja adjuntarlo solo desde un enlace.</span></div>`}
     <div class="note n-danger" id="wa-err" style="display:none;margin:10px 0 0"><span></span></div>`,
    null);
  const b=$('#m-save');if(b)b.style.display='none';
  // Preparar el PDF ya (no al hacer clic).
  _waPdf=null;
  const est=t=>{const e=document.getElementById('wa-pdf-est');if(e)e.innerHTML=t;};
  _pdfParaCompartir(f).then(file=>{
    _waPdf=file?{file}:{error:'Este documento no tiene PDF'};
    est(file?'✓ PDF listo: <b>'+escHtml(file.name)+'</b>':'⚠ Este documento no tiene PDF; se manda sólo el mensaje.');
    const sb=document.querySelector('#m-body .wa-share');
    if(sb&&file){let ok=true;try{ok=!navigator.canShare||navigator.canShare({files:[file]});}catch(e){ok=false;}
      if(ok)sb.disabled=false;else sb.style.display='none';}
  }).catch(e=>{console.error('pdf whatsapp',e);_waPdf={error:e.message||String(e)};est('⚠ No se pudo armar el PDF ('+escHtml(e.message||'error')+'). Podés mandar sólo el mensaje.');});
}
function _waRef(f){return f.serie?(f.serie+'-'+f.numeroDte):('PED-'+padn(f.numero));}
function _waNumElegido(){
  const otro=_waNumero($('#wa-tel-otro')&&$('#wa-tel-otro').value);
  return otro||($('#wa-tel')&&$('#wa-tel').value)||'';
}
function _waErr(t){const e=$('#wa-err');if(e){e.style.display='flex';e.querySelector('span').textContent=t;}}
function _waDescargar(file){
  const u=URL.createObjectURL(file);const a=document.createElement('a');a.href=u;a.download=file.name;
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),10000);
}
// Abre el chat del cliente con el mensaje (SIN esperar nada: así el navegador no lo bloquea).
// donde: 'web' = WhatsApp Web · 'app' = la app (en el celular, wa.me abre la app).
window._waAbrirChat=function(id,donde){
  const f=documentos.find(d=>d.id===id);if(!f)return;
  const n=_waNumElegido(), msg=($('#wa-msg')&&$('#wa-msg').value.trim())||'';
  const movil=/Android|iPhone|iPad|Mobi/i.test(navigator.userAgent||'');
  if(!n&&donde==='web'){_waErr('Elegí o escribí el número del cliente');return;}
  const q='text='+encodeURIComponent(msg);
  let url;
  if(movil)url='https://wa.me/'+n+'?'+q;
  else if(donde==='web')url='https://web.whatsapp.com/send?phone='+n+'&'+q;
  else url='whatsapp://send?'+(n?'phone='+n+'&':'')+q;
  if(donde==='web'||movil){const w=window.open(url,'_blank');if(!w){_waErr('El navegador bloqueó la ventana. Permití las ventanas emergentes de este sitio e intentá de nuevo.');return;}}
  else window.location.href=url; // abre la app instalada
  // En la compu, el PDF queda descargado para arrastrarlo al chat.
  if(!movil&&_waPdf&&_waPdf.file)_waDescargar(_waPdf.file);
  closeMod();
  logAudit('Documento compartido por WhatsApp',_waRef(f)+(n?' · '+n:'')+(movil?' · sin PDF':(donde==='web'?' · WhatsApp Web':' · app')));
  if(!movil)toast(_waPdf&&_waPdf.file?'✓ PDF descargado':'Chat abierto',_waPdf&&_waPdf.file?'Arrastralo al chat de WhatsApp para adjuntarlo':'Sin PDF: se mandó sólo el mensaje');
};
// Menú de compartir del sistema con el PDF adjunto (celular, y en Windows con la app de WhatsApp).
window._waCompartirArchivo=async function(id){
  const f=documentos.find(d=>d.id===id);if(!f)return;
  if(!_waPdf||!_waPdf.file){_waErr('El PDF todavía se está preparando');return;}
  const msg=($('#wa-msg')&&$('#wa-msg').value.trim())||'';
  try{
    await navigator.share({files:[_waPdf.file],text:msg,title:_waPdf.file.name});
    closeMod();logAudit('Documento compartido por WhatsApp',_waRef(f)+' · PDF adjunto');
  }catch(e){if(e&&e.name==='AbortError')return;_waErr('No se pudo compartir ('+(e.message||e.name||e)+'). Usá la otra opción.');}
};
window.compartirWhatsApp=compartirWhatsApp;

// ══════════ DESCARGAR TODAS LAS PENDIENTES EN UN SOLO PDF ══════════
// Junta en UN PDF las facturas cambiarias con saldo (para mandarle al
// cliente o imprimir de un solo). Usa los PDF oficiales de EcoFactura, uno
// detrás de otro, ordenados por vencimiento. Se usa desde Cobros ("Por
// cobrar", respeta los filtros) y desde la ficha del cliente.
function _pendientesDe(docs){
  return (docs||[]).filter(f=>f.tipoDoc==='cambiaria'&&f.estado!=='anulada'&&!f.anulado&&arInfo(f).saldo>0.001)
    .sort((a,b)=>String(a.vencimiento||a.creada||'').localeCompare(String(b.vencimiento||b.creada||''))||((a.id||0)-(b.id||0)));
}
let _descargandoPend=false;
async function descargarPendientesPDF(facturas,nombre){
  if(_descargandoPend){toast('Ya se está armando el PDF','Esperá a que termine');return;}
  const lista=_pendientesDe(facturas);
  if(!lista.length){toast('No hay facturas pendientes','No hay facturas con saldo en lo que estás viendo',true);return;}
  if(lista.length>40&&!confirm('Vas a descargar '+lista.length+' facturas en un solo PDF. Puede tardar un poco. ¿Seguir?'))return;
  _descargandoPend=true;
  const sinPdf=[];
  try{
    toast('Armando el PDF…',lista.length+' factura'+(lista.length!==1?'s':'')+' pendiente'+(lista.length!==1?'s':''));
    const {PDFDocument}=await import('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/+esm');
    const final=await PDFDocument.create();
    for(const f of lista){
      try{
        if(!f.pdfBase64&&typeof asegurarPdfDoc==='function')await asegurarPdfDoc(f);
        if(!f.pdfBase64){sinPdf.push(f);continue;}
        const _b64=(await pdfFirmadoDe(f))||f.pdfBase64; // firmada si se entregó con firma
        const bin=atob(_b64); const arr=new Uint8Array(bin.length);
        for(let i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);
        const src=await PDFDocument.load(arr,{ignoreEncryption:true});
        const pags=await final.copyPages(src,src.getPageIndices());
        pags.forEach(p=>final.addPage(p));
      }catch(e){console.error('PDF de',f.serie+'-'+f.numeroDte,e);sinPdf.push(f);}
    }
    const nOk=lista.length-sinPdf.length;
    if(!nOk){toast('No se pudo armar el PDF','Ninguna de las facturas tiene PDF disponible',true);return;}
    const bytes=await final.save();
    const limpio=String(nombre||'Cobros').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-zA-Z0-9 ]/g,'').trim().replace(/\s+/g,'_').slice(0,40)||'Cobros';
    const blob=new Blob([bytes],{type:'application/pdf'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url; a.download='Facturas-pendientes-'+limpio+'-'+fechaHoyGT()+'.pdf';
    document.body.appendChild(a);a.click();document.body.removeChild(a);
    setTimeout(()=>URL.revokeObjectURL(url),2000);
    if(sinPdf.length)toast('⚠ PDF descargado con '+nOk+' de '+lista.length,'Sin PDF: '+sinPdf.map(f=>f.serie?f.serie+'-'+f.numeroDte:refPed(f)).join(', '),true);
    else toast('✓ PDF descargado',nOk+' factura'+(nOk!==1?'s':'')+' pendiente'+(nOk!==1?'s':'')+' en un solo archivo');
  }catch(e){console.error(e);toast('No se pudo armar el PDF',e.message||String(e),true);}
  finally{_descargandoPend=false;}
}
window.descargarPendientesPDF=descargarPendientesPDF;
// Cobros → "Por cobrar": las pendientes de lo que se está viendo (filtros).
function descargarPendientesCobros(){
  const ars=deEmpresa(documentos).filter(d=>d.tipoDoc==='cambiaria'&&d.estado!=='anulada');
  const vis=ars.filter(f=>cobrosEnFiltro(f,{...arInfo(f)}));
  const cliId=$('#cb-cliente')?.value;
  const cli=cliId?clientes.find(c=>String(c.id)===String(cliId)):null;
  descargarPendientesPDF(vis,cli?cli.nombre:'Cobros');
}
window.descargarPendientesCobros=descargarPendientesCobros;
// Ficha del cliente: todas las pendientes de ese cliente.
function descargarPendientesCliente(id){
  const c=clientes.find(x=>x.id===id); if(!c)return;
  const facturas=(typeof clienteStats==='function')?clienteStats(c).facturas:documentos.filter(d=>d.clienteId===id);
  descargarPendientesPDF(facturas,c.nombre);
}
window.descargarPendientesCliente=descargarPendientesCliente;

// Arma el nombre del archivo: Factura-SERIE-CLIENTE.pdf (limpio para nombre de archivo)
function nombreArchivoFactura(f){
  const cli=(f.clienteComercial||f.clienteNombre||'Cliente')
    .normalize('NFD').replace(/[\u0300-\u036f]/g,'')   // quita acentos
    .replace(/[^a-zA-Z0-9 ]/g,'').trim().replace(/\s+/g,'_').slice(0,40); // limpia y acorta
  const serie=f.serie||'SF';
  const prefijo=(f.estado==='anulada'&&f.pdfAnulacionBase64)?'ANULADA-':'';
  return prefijo+'Factura-'+serie+'-'+cli+'.pdf';
}

// Bloque de comprobante de recepción / entrega en el PDF
// Intentos de entrega que no se pudieron completar (motivo, comentario, quién).
function _intentosEntregaHTML(ei){
  const its=(ei&&Array.isArray(ei.intentos))?ei.intentos:[];
  if(!its.length)return '';
  return `<div style="margin-top:12px;font-size:11.5px;color:var(--muted)"><div style="font-weight:700;color:var(--danger);margin-bottom:4px">Intentos sin entregar (${its.length})</div>${its.map(x=>`<div>✕ ${fdatehora(x.fecha)} · ${escHtml(x.piloto||'—')} · <b style="color:var(--ink)">${escHtml(x.motivo||'')}</b>${x.comentario?' — '+escHtml(x.comentario):''}</div>`).join('')}</div>`;
}
// Entregas parciales: qué se entregó en cada una, cuándo, quién recibió y su firma.
function _parcialesHTML(f){
  const ps=(f.entregaInfo&&Array.isArray(f.entregaInfo.parciales))?f.entregaInfo.parciales:[];
  if(!ps.length)return '';
  return `<div style="margin-top:12px;font-size:11.5px;color:var(--muted)"><div style="font-weight:700;color:#a35a00;margin-bottom:4px">Entregas parciales (${ps.length})</div>${ps.map((x,n)=>{
    const det=Object.entries(x.lineas||{}).map(([i,q])=>q+'× '+escHtml(((f.items||[])[i]||{}).nombre||'')).join(', ');
    return `<div style="display:flex;gap:12px;align-items:center;padding:6px 0;border-top:1px dashed var(--line)"><div style="flex:1">${n+1}. ${fdatehora(x.fecha)} · ${escHtml(x.piloto||'—')} · recibió <b style="color:var(--ink)">${escHtml(x.recibe||'—')}</b><div style="color:var(--ink)">${det}</div>${x.observacion?`<div>Obs.: ${escHtml(x.observacion)}</div>`:''}</div>${x.firma?`<img src="${x.firma}" style="max-width:110px;max-height:48px;border-bottom:1px solid var(--ink)">`:''}</div>`;}).join('')}
    ${f.estadoEntrega!=='entregado'&&typeof _faltanTxt==='function'?`<div style="margin-top:4px;font-weight:600;color:#a35a00">Faltan: ${escHtml(_faltanTxt(f))}</div>`:''}</div>`;
}
function reciboEntregaHTML(f){
  const ei=f.entregaInfo;if(!ei)return '';
  // Todavía sin entregar (solo hubo intentos fallidos): mostrar solo eso.
  if(f.estadoEntrega!=='entregado')return `<div style="font-size:10px;font-weight:700;color:var(--muted-2);text-transform:uppercase;letter-spacing:.6px">Entrega pendiente</div>${_parcialesHTML(f)}${_intentosEntregaHTML(ei)}`;
  // Firma/foto: de la tabla aparte (f._evid, traída al abrir) o, en entregas
  // viejas / si la tabla no estaba, guardada dentro de la entrega.
  const _ev=f._evid||{};
  const firmaSrc=_ev.firma||ei.firma||'';
  const fotoSrc=_ev.foto||'';
  const fechaEnt=fdatehora(ei.fecha);
  const modoTxt={efectivo:'Pagado en efectivo'+(ei.monto?' · '+money(ei.monto):''),cheque:'Pagado con cheque '+(ei.cheque||'')+(ei.banco?' ('+ei.banco+')':'')+(ei.monto?' · '+money(ei.monto):''),contrasena:'Contraseña de pago No. '+(ei.contrasena||''),credito:'Recibido a crédito',pagada:'Ya estaba pagada (no se cobró en la entrega)',prestamo:'Instalación · equipo en préstamo (no se cobra)'}[ei.modoPago]||'';
  return `<div style="margin-top:22px;border-top:1.5px dashed var(--line-strong);padding-top:16px">
    <div style="font-size:10px;font-weight:700;color:var(--muted-2);text-transform:uppercase;letter-spacing:.6px;margin-bottom:10px">Comprobante de recepción</div>
    <div style="display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap">
      <div style="flex:1;min-width:160px;font-size:11.5px;color:var(--muted)">
        <div>Entregado: <b style="color:var(--ink)">${fechaEnt}</b></div>
        <div>Piloto: <b style="color:var(--ink)">${ei.piloto||'—'}</b></div>
        ${modoTxt?`<div>Pago: <b style="color:var(--ink)">${modoTxt}</b></div>`:''}
        ${ei.recibe?`<div>Recibió: <b style="color:var(--ink)">${escHtml(ei.recibe)}</b></div>`:''}
        ${ei.lineas&&Object.keys(ei.lineas).length?`<div>En esta entrega: <b style="color:var(--ink)">${Object.entries(ei.lineas).map(([i,q])=>q+'× '+escHtml(((f.items||[])[i]||{}).nombre||'')).join(', ')}</b></div>`:''}
        ${ei.observacion?`<div>Obs.: ${escHtml(ei.observacion)}</div>`:''}
        ${(typeof correccionesTxt==='function'&&correccionesTxt(ei))?`<div style="color:#7a4a07">✏️ ${escHtml(correccionesTxt(ei))}</div>`:''}
        ${_parcialesHTML(f)}
        ${_intentosEntregaHTML(ei)}
      </div>
      ${firmaSrc?`<div style="text-align:center">
        <img src="${firmaSrc}" style="max-width:170px;max-height:75px;border-bottom:1.5px solid var(--ink)">
        <div style="font-size:10px;color:var(--muted-2);margin-top:3px">Firma de recepción</div>
      </div>`:''}
      ${fotoSrc?`<div style="text-align:center">
        <img src="${fotoSrc}" style="max-width:200px;max-height:150px;border-radius:6px;border:1px solid var(--line)">
        <div style="font-size:10px;color:var(--muted-2);margin-top:3px">Foto de la entrega</div>
      </div>`:((ei.conFoto&&f._evid!==undefined)?`<div style="align-self:center;font-size:11px;color:var(--muted-2);max-width:170px">📷 Tuvo foto, pero ya se borró (las fotos se guardan 30 días).</div>`:'')}
    </div>
  </div>`;
}
function closeDoc(){$('#docov').classList.remove('show');}
window.closeDoc=closeDoc;
$('#docov').onclick=e=>{if(e.target.id==='docov')closeDoc();};

function saldoCliente(c){return documentos.filter(d=>d.clienteId===c.id&&d.tipoDoc==='cambiaria'&&d.estado!=='anulada').reduce((s,f)=>s+arInfo(f).saldo,0);}
// ── Saldo a favor del cliente (sobrepagos / anticipos) ──────
// Lo que ENTRÓ de crédito menos lo que ya se APLICÓ, sin anulados.
function saldoFavor(clienteId){
  if(clienteId==null)return 0;
  const cid=Number(clienteId);
  let s=0;
  (creditosCliente||[]).forEach(c=>{ if(c.anulado)return; if(Number(c.clienteId)!==cid)return;
    s += (c.tipo==='aplicacion' ? -Number(c.monto||0) : Number(c.monto||0)); });
  return Math.round(s*100)/100;
}
window.saldoFavor=saldoFavor;
function tcLabel(n){return n===0?'Contado':n+' días';}
// Filtro por vendedor del catálogo de clientes (default: '' = Todos).
let _cliFiltroVend='';
function _cliSetFiltroVend(v){_cliFiltroVend=v||'';renderCli();}
// Clientes que faltan ubicar, respetando el mismo filtro por vendedor que la
// lista (para que "Ubicar (N)" y el asistente muestren lo mismo que se ve).
function _clientesUbicPendientes(){
  let base=(typeof esVentas==='function'&&esVentas())?deEmpresa(clientes).filter(c=>c.vendedorId===miVendedorId()):deEmpresa(clientes); // multiempresa
  if((typeof esVentas!=='function'||!esVentas())&&_cliFiltroVend){
    base=(_cliFiltroVend==='none')?base.filter(c=>c.vendedorId==null):base.filter(c=>String(c.vendedorId)===String(_cliFiltroVend));
  }
  return base.filter(c=>!c.sedesDe&&(c.lat==null||c.lng==null));
}
window._clientesUbicPendientes=_clientesUbicPendientes;
window._cliSetFiltroVend=_cliSetFiltroVend;
function renderCli(){
  const acc=$('#cli-acciones');
  // Filtro por vendedor (default: Todos). Solo para roles que ven todos los
  // clientes; el vendedor ya ve únicamente los suyos, así que no le hace falta.
  let filtroHTML='';
  if(!esVentas()){
    const _clisF=deEmpresa(clientes); // multiempresa: opciones de la empresa activa
    const vendConCli=[...new Set(_clisF.map(c=>c.vendedorId).filter(v=>v!=null))];
    const opts='<option value="">Todos los vendedores</option>'+
      (typeof vendedores!=='undefined'?vendedores:[]).filter(v=>vendConCli.includes(v.id)).sort((a,b)=>String(a.nombre).localeCompare(String(b.nombre),'es')).map(v=>`<option value="${v.id}"${String(_cliFiltroVend)===String(v.id)?' selected':''}>${escHtml(v.nombre)}</option>`).join('')+
      (_clisF.some(c=>c.vendedorId==null)?`<option value="none"${_cliFiltroVend==='none'?' selected':''}>Sin vendedor asignado</option>`:'');
    filtroHTML=`<select id="cli-filtro-vend" onchange="_cliSetFiltroVend(this.value)" title="Filtrar por vendedor" style="padding:7px 10px;border:1px solid var(--line);border-radius:8px;font-size:12.5px;background:#fff;color:var(--ink)">${opts}</select> `;
  }
  // Cuántos clientes (no-sede) están sin ubicación, para el botón de asignar en tanda.
  const _sinUbic=_clientesUbicPendientes().length;
  const btnUbicar=(canCrearCliente()&&_sinUbic>0)?` <button class="btn btn-ghost btn-sm" onclick="openPendientesUbicacion()" title="Asignar ubicación a los clientes que no tienen"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:15px;height:15px"><path d="M12 21s-6-5.686-6-10a6 6 0 0 1 12 0c0 4.314-6 10-6 10z"/><circle cx="12" cy="11" r="2"/></svg>Ubicar (${_sinUbic})</button>`:'';
  if(acc)acc.innerHTML=filtroHTML+`<button class="btn btn-ghost btn-sm" onclick="openMapaClientes()" title="Ver todos los clientes en el mapa"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:15px;height:15px"><path d="M9 20l-6 2V5l6-2 6 2 6-2v13l-6 2-6-2z"/><path d="M9 3v15M15 5v15"/></svg>Mapa</button>`+btnUbicar+
    (canCrearCliente()?` <button class="btn btn-ghost btn-sm" id="btn-nuevo-cli" onclick="openCli()"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>Nuevo</button>`+
    ` <button class="btn btn-ghost btn-sm" onclick="completarRazonSocial()" title="Consultar SAT y rellenar razón social de clientes que no la tienen" style="color:var(--blue)">Completar razón social</button>`:'');
  const _clis=deEmpresa(clientes); // multiempresa: solo la empresa activa
  let listaBase=esVentas()?_clis.filter(c=>c.vendedorId===miVendedorId()):_clis;
  // Aplicar el filtro por vendedor (si se eligió uno).
  if(!esVentas()&&_cliFiltroVend){
    listaBase=(_cliFiltroVend==='none')?listaBase.filter(c=>c.vendedorId==null):listaBase.filter(c=>String(c.vendedorId)===String(_cliFiltroVend));
  }
  const filasCli=listaBase.slice().reverse().map(c=>{const saldo=saldoCliente(c);
  const esSede=!!c.sedesDe;const padre=esSede?clientes.find(x=>x.id===c.sedesDe):null;
  const nSedes=clientes.filter(x=>x.sedesDe===c.id).length;
  return `<tr style="cursor:pointer${c.activo===false?';opacity:.55':''}" onclick="abrirCliente(${c.id})">
    <td style="font-weight:600">${esSede?`<span style="color:var(--muted-2);font-size:11px;margin-right:4px">↳</span>`:''}${c.nombre}${c.activo===false?` <span class="badge b-muted" style="font-size:10px">Inactivo</span>`:''}${nSedes?`<div style="font-size:10.5px;color:var(--blue);margin-top:2px">${nSedes} sede${nSedes!==1?'s':''}</div>`:''}${esSede?`<div style="font-size:10.5px;color:var(--muted-2);margin-top:2px">Sede de ${padre?.nombre||'—'}</div>`:''}
    </td>
    <td style="color:var(--muted)">${c.razonSocial||'—'}</td>
    <td class="num">${c.nit}</td>
    <td style="color:var(--muted)">${c.contactoPagos&&c.contactoPagos.nombre?`${c.contactoPagos.nombre}${c.contactoPagos.telefono?`<div style="font-size:10.5px;color:var(--muted-2);margin-top:1px">☎ ${c.contactoPagos.telefono}</div>`:''}`:'—'}</td>
    <td style="color:var(--muted);font-size:12px">${c.fechaAlta?fdate(c.fechaAlta):'—'}</td>
    <td>${tcLabel(c.tiempoCredito||0)}</td>
    <td class="num" style="font-weight:${saldo>0?'700':'400'};color:${saldo>0?'var(--warn)':'var(--muted-2)'}">${saldo>0?money(saldo):'—'}</td>
    <td><button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();abrirCliente(${c.id})">Abrir</button></td>
  </tr>`;});renderPaginado('t-cli',filasCli,'Sin clientes');enhanceTable('t-cli');}

// ---- Detalle de cliente ----
let cliTab='precios',cliActual=null;
// cliForzarPropio: cuando es true, se muestra el estado de cuenta PROPIO del
// cliente aunque sea un principal (paraguas), en vez de la vista de grupo. Sirve
// para que un principal que también factura (ej. REYES DEL ASADO) pueda ver sus
// propios movimientos; si no, la vista de grupo se abría en bucle y nunca se
// llegaba a su detalle.
let cliForzarPropio=false;
function abrirCliente(id, verPropio){cliActual=id;cliTab='precios';cliForzarPropio=!!verPropio;
  document.querySelectorAll('.view').forEach(s=>s.classList.remove('active'));
  $('#v-clientedet').classList.add('active');
  $('#ttl').textContent='Cliente';$('#sub').textContent='Ficha integral del cliente';
  renderCliDet();
}
window.abrirCliente=abrirCliente;
function contactoCard(tit,c){return `<div class="panel" style="margin:0"><div class="panel-body" style="padding:15px 17px">
  <div style="font-size:10.5px;font-weight:700;color:var(--muted-2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:9px">${tit}</div>
  <div style="font-family:var(--disp);font-weight:600;font-size:14px">${c&&c.nombre?c.nombre:'—'}</div>
  <div style="font-size:12px;color:var(--muted);margin-top:5px">${c&&c.telefono?'☎ '+c.telefono:''}</div>
  <div style="font-size:12px;color:var(--muted)">${c&&c.correo?'✉ '+c.correo:''}</div></div></div>`;}
function clienteStats(c){
  // Cada cliente/sede maneja su propia cuenta (independiente): solo sus propias facturas.
  const facturas=documentos.filter(d=>d.clienteId===c.id&&d.tipoDoc==='cambiaria'&&d.estado!=='anulada').sort((a,b)=>new Date(a.creada)-new Date(b.creada));
  const totalFacturado=facturas.reduce((s,f)=>s+f.totales.total,0);
  const totalCobrado=facturas.reduce((s,f)=>s+arInfo(f).abon,0);
  const saldoActual=facturas.reduce((s,f)=>s+arInfo(f).saldo,0);
  const vencidos=facturas.filter(f=>arInfo(f).vencido);
  const ultima=facturas.length?facturas[facturas.length-1].creada:null;
  let frecuencia=null;
  if(facturas.length>=2){const dias=facturas.map(f=>new Date(f.creada).getTime());let sum=0;for(let i=1;i<dias.length;i++)sum+=(dias[i]-dias[i-1]);frecuencia=Math.round(sum/(facturas.length-1)/86400000);}
  const pagadasConAbono=facturas.filter(f=>(f.abonos||[]).length&&arInfo(f).saldo<=0.001);
  let promPago=null;
  if(pagadasConAbono.length){const tot=pagadasConAbono.reduce((s,f)=>{const activos=(f.abonos||[]).filter(a=>!a.anulado);const ult=activos[activos.length-1];if(!ult)return s;const dp=(_fechaDe(ult.fecha)-_fechaDe(f.creada))/86400000;return s+Math.max(0,dp);},0);promPago=Math.round(tot/pagadasConAbono.length);}
  const buckets={c30:0,c60:0,c90:0,c90p:0};
  facturas.forEach(f=>{const ai=arInfo(f);if(ai.saldo<=0.001||!f.vencimiento)return;const dias=Math.floor((new Date()-new Date(f.vencimiento))/86400000);if(dias<=0)return;
    if(dias<=30)buckets.c30+=ai.saldo;else if(dias<=60)buckets.c60+=ai.saldo;else if(dias<=90)buckets.c90+=ai.saldo;else buckets.c90p+=ai.saldo;});
  const movimientos=[];
  facturas.forEach(f=>{
    // Se anota desde dónde arrancan los movimientos de ESTA factura,
    // para marcarlos todos al final del bloque sin tener que repetir
    // los datos en cada push.
    const _desde=movimientos.length;
    movimientos.push({fecha:f.creada,doc:f.serie+'-'+f.numeroDte,detalle:'Factura Cambiaria',cargo:f.totales.total,abono:0,mov:'factura'});
    (f.abonos||[]).forEach(a=>{
      if(a.anulado)movimientos.push({fecha:a.anuladoFecha||a.fecha,doc:refRecibo(a),detalle:`${esRetencion(a)?'Retención':'Abono'} ANULADO (${money(a.monto)} · ${a.motivoAnulacion||'sin motivo'})`,cargo:0,abono:0,mov:'abono'});
      // En una retención el método ya dice "Retención IVA/ISR", así que
      // se usa tal cual: anteponerle "Retención ·" lo dejaría repetido.
      else movimientos.push({fecha:a.fecha,doc:refRecibo(a),detalle:(esRetencion(a)?String(a.metodo||'Retención'):('Abono'+(a.metodo?' · '+a.metodo:'')))+(a.referencia?' ('+a.referencia+')':''),cargo:0,abono:Number(a.monto),mov:'abono'});
    });
    documentos.filter(d=>d.facturaOrigenId===f.id).forEach(n=>{
      if(n.estado==='anulada')movimientos.push({fecha:n.anuladoFecha||n.creada,doc:n.serie+'-'+n.numeroDte,detalle:`${(TIPO_LBL[n.tipoDoc]||['Documento'])[0]} ANULADA (${money(n.totales.total)} · ${n.motivo||'sin motivo'})`,cargo:0,abono:0,mov:'nota',docId:n.id});
      else if(n.tipoDoc==='notaCredito')movimientos.push({fecha:n.creada,doc:n.serie+'-'+n.numeroDte,detalle:'Nota de Crédito · '+(n.motivo||''),cargo:0,abono:n.totales.total,mov:'nota',docId:n.id});
    });
    // Marcar todo lo que salió de esta factura: la propia factura, sus
    // abonos y sus notas. Con esto se pueden agrupar después.
    for(let i=_desde;i<movimientos.length;i++){
      movimientos[i].fFac=f.creada;      // fecha de emisión de la factura
      movimientos[i].idFac=f.id;
      movimientos[i].esFac=(i===_desde); // la factura encabeza su grupo
    }
  });
  // Los abonos van PEGADOS A SU FACTURA, y los grupos se ordenan por la
  // fecha de emisión de la factura.
  //
  // Antes era una lista plana por fecha: un abono de julio quedaba lejos
  // de la factura de junio que estaba pagando, y había que ir cruzando
  // renglones para entender qué pagaba qué.
  movimientos.sort((a,b)=>
    (new Date(a.fFac||0)-new Date(b.fFac||0))          // por fecha de la factura
    || ((a.idFac||0)-(b.idFac||0))                     // desempate estable
    || ((b.esFac?1:0)-(a.esFac?1:0))                   // la factura, arriba de su grupo
    || (new Date(a.fecha||0)-new Date(b.fecha||0))     // y sus movimientos por fecha
  );
  // El saldo corrido se calcula DESPUÉS de ordenar, en el mismo orden en
  // que se va a leer. Al revés, la columna no cuadraría con la pantalla.
  let bal=0;movimientos.forEach(m=>{bal+=m.cargo-m.abono;m.balance=bal;});
  return {facturas,totalFacturado,totalCobrado,saldoActual,vencidos,ultima,frecuencia,promPago,buckets,movimientos};
}
// ¿Este cliente es un principal (paraguas) con sedes?
function esPrincipal(c){return clientes.some(x=>x.sedesDe===c.id);}
// Devuelve las sedes de un principal
function obtenerSedes(c){return clientes.filter(x=>x.sedesDe===c.id).sort((a,b)=>(a.nombre||'').localeCompare(b.nombre||'','es'));}
// Estadísticas consolidadas del grupo (principal + todas sus sedes)
function grupoStats(principal){
  const sedes=obtenerSedes(principal);
  // El principal es paraguas: el grupo son sus sedes (y el principal mismo por si tuviera facturas sueltas)
  const miembros=[principal,...sedes];
  let totalFacturado=0,totalCobrado=0,saldoActual=0,vencidosN=0;
  const buckets={c30:0,c60:0,c90:0,c90p:0};
  const porSede=miembros.map(m=>{
    const st=clienteStats(m);
    totalFacturado+=st.totalFacturado;
    totalCobrado+=st.totalCobrado;
    saldoActual+=st.saldoActual;
    vencidosN+=st.vencidos.length;
    buckets.c30+=st.buckets.c30;buckets.c60+=st.buckets.c60;buckets.c90+=st.buckets.c90;buckets.c90p+=st.buckets.c90p;
    return {cliente:m,st,esPrincipal:m.id===principal.id};
  }).filter(x=>x.esPrincipal?x.st.totalFacturado>0||sedes.length===0:true); // ocultar el principal si no compra
  return {sedes,porSede,totalFacturado,totalCobrado,saldoActual,vencidosN,buckets};
}
function fichaIntegral(c,st){
  const k=(lbl,val,sub,color)=>`<div class="kpi"><div class="k-lbl">${lbl}</div><div class="k-val num" style="${color?'color:'+color:''}">${val}</div>${sub?`<div class="k-sub">${sub}</div>`:''}</div>`;
  const kpis=[
    k('Total facturado',money(st.totalFacturado),st.facturas.length+' Factura(s) Cambiaria(s)'),
    k('Total cobrado',money(st.totalCobrado)),
    k('Saldo actual',money(st.saldoActual),null,st.saldoActual>0?'var(--warn)':'var(--ok)'),
    (saldoFavor(c.id)>0.001?k('Saldo a favor',money(saldoFavor(c.id)),'a aplicar en próximas facturas','var(--ok)'):''),
    k('Documentos vencidos',st.vencidos.length,st.vencidos.length?'requiere gestión':'al día',st.vencidos.length?'var(--danger)':'var(--ok)'),
    k('Última compra',st.ultima?fdate(st.ultima):'—'),
    k('Frecuencia de compra',st.frecuencia?'cada '+st.frecuencia+' días':'—'),
    k('Promedio días de pago',st.promPago!=null?st.promPago+' días':'—'),
    k('Tiempo de crédito',tcLabel(c.tiempoCredito||0)),
  ];
  const maxB=Math.max(1,st.buckets.c30,st.buckets.c60,st.buckets.c90,st.buckets.c90p);
  const ageRow=(lbl,v,color)=>`<div class="hbar-row"><div class="hbar-name">${lbl}</div><div class="hbar-track"><div class="hbar-fill" style="width:${Math.round(v/maxB*100)}%;background:${color}"></div></div><div class="hbar-val num">${money(v)}</div></div>`;
  const hayMora=st.buckets.c30+st.buckets.c60+st.buckets.c90+st.buckets.c90p>0;
  // Del más viejo al más nuevo, que es como se lee un estado de cuenta.
  //
  // Antes se mostraba al revés, y eso rompía la columna de Saldo: el
  // saldo corrido se calcula sumando en orden cronológico (ver
  // clienteStats), así que listado de nuevo a viejo cada fila mostraba
  // un acumulado que no correspondía a lo que se venía leyendo. El
  // encabezado ya decía "orden cronológico"; ahora es cierto.
  // Acciones por fila: ver/imprimir la factura o la nota; ver los abonos.
  const _accMov=m=>{
    if(m.mov==='factura')return `<button class="btn btn-ghost btn-sm" onclick="verDoc(${m.idFac})">Ver</button><button class="btn btn-ghost btn-sm" onclick="descargarFacturaPDF(${m.idFac})" title="Descargar PDF">PDF</button>`;
    if(m.mov==='nota')return `<button class="btn btn-ghost btn-sm" onclick="verDoc(${m.docId})">Ver</button><button class="btn btn-ghost btn-sm" onclick="descargarFacturaPDF(${m.docId})" title="Descargar PDF">PDF</button>`;
    if(m.mov==='abono')return `<button class="btn btn-ghost btn-sm" onclick="openHistorialAbonos(${m.idFac})">Ver abono</button>`;
    return '';
  };
  const movRows=st.movimientos.length?st.movimientos.map(m=>`<tr>
      <td style="color:var(--muted)">${fdate(m.fecha)}</td>
      <td style="font-weight:600">${m.doc}</td>
      <td style="color:var(--muted)">${m.detalle}</td>
      <td class="num" style="color:${m.cargo?'var(--ink)':'var(--muted-2)'}">${m.cargo?money(m.cargo):'—'}</td>
      <td class="num" style="color:${m.abono?'var(--ok)':'var(--muted-2)'}">${m.abono?money(m.abono):'—'}</td>
      <td class="num" style="font-weight:700;color:${m.balance>0?'var(--warn)':'var(--ok)'}">${money(m.balance)}</td>
      <td><div class="acts">${_accMov(m)}</div></td></tr>`).join(''):'<tr><td colspan="7" class="empty">Sin movimientos todavía</td></tr>';
  return `<div class="panel"><div class="panel-head"><h3>Estado de cuenta</h3></div><div class="panel-body">
    <div class="kpis" style="margin-bottom:${hayMora?'16px':'0'}">${kpis.join('')}</div>
    ${hayMora?`<div style="font-size:10.5px;font-weight:700;color:var(--muted-2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px">Antigüedad de saldos</div>
    ${ageRow('0–30 días',st.buckets.c30,'var(--warn)')}${ageRow('31–60 días',st.buckets.c60,'#D98A2B')}${ageRow('61–90 días',st.buckets.c90,'#C45A2C')}${ageRow('+90 días',st.buckets.c90p,'var(--danger)')}`:''}
  </div>
  <div style="border-top:1px solid var(--line)">
    <div style="padding:13px 20px 0;font-size:10.5px;font-weight:700;color:var(--muted-2);text-transform:uppercase;letter-spacing:.5px">Movimientos (cada factura con sus abonos, por fecha de factura)</div>
    <div style="max-height:300px;overflow:auto">
      <table><thead><tr><th>Fecha</th><th>Documento</th><th>Detalle</th><th>Cargo</th><th>Abono</th><th>Saldo</th><th>Acciones</th></tr></thead><tbody>${movRows}</tbody></table>
    </div>
  </div></div>`;
}
// Vista consolidada del cliente PRINCIPAL (paraguas): total del grupo + desglose por sede
function renderGrupoConsolidado(c){
  const g=grupoStats(c);
  const k=(lbl,val,sub,color)=>`<div class="kpi"><div class="kpi-label">${lbl}</div><div class="kpi-value"${color?` style="color:${color}"`:''}>${val}</div>${sub?`<div class="kpi-sub">${sub}</div>`:''}</div>`;
  const kpis=[
    k('Saldo del grupo',money(g.saldoActual),g.sedes.length+' sede(s)',g.saldoActual>0?'var(--warn)':'var(--ok)'),
    k('Total facturado',money(g.totalFacturado)),
    k('Total cobrado',money(g.totalCobrado)),
    k('Facturas vencidas',g.vencidosN,g.vencidosN?'requiere gestión':'al día',g.vencidosN?'var(--danger)':'var(--ok)'),
  ].join('');
  const maxB=Math.max(1,g.buckets.c30,g.buckets.c60,g.buckets.c90,g.buckets.c90p);
  const ageRow=(lbl,v,color)=>`<div class="hbar-row"><div class="hbar-name">${lbl}</div><div class="hbar-track"><div class="hbar-fill" style="width:${Math.round(v/maxB*100)}%;background:${color}"></div></div><div class="hbar-val num">${money(v)}</div></div>`;
  const hayMora=g.buckets.c30+g.buckets.c60+g.buckets.c90+g.buckets.c90p>0;
  const filasSedes=g.porSede.map(x=>{
    const s=x.cliente, st=x.st;
    const etiqueta=x.esPrincipal?' <span class="badge b-muted" style="font-size:9px">Principal</span>':'';
    // El renglón del PRINCIPAL abre su detalle PROPIO (verPropio=true); si no,
    // volvería a esta misma vista de grupo en bucle.
    const _abrir=x.esPrincipal?`abrirCliente(${s.id},true)`:`abrirCliente(${s.id})`;
    return `<tr style="cursor:pointer" onclick="${_abrir}">
      <td style="font-weight:600">${s.nombre}${etiqueta}<div style="font-size:10.5px;color:var(--muted)">${s.direccion||''}</div></td>
      <td class="num" style="color:var(--muted)">${money(st.totalFacturado)}</td>
      <td class="num" style="color:var(--ok)">${money(st.totalCobrado)}</td>
      <td class="num" style="font-weight:700;color:${st.saldoActual>0?'var(--warn)':'var(--muted-2)'}">${st.saldoActual>0?money(st.saldoActual):'—'}</td>
      <td class="num" style="color:${st.vencidos.length?'var(--danger)':'var(--muted-2)'}">${st.vencidos.length||'—'}</td>
      <td><button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();${_abrir}">Abrir</button></td>
    </tr>`;
  }).join('');
  const vend=c.vendedorId?vendedores.find(v=>v.id===c.vendedorId)?.nombre:null;
  $('#v-clientedet').innerHTML=`
    <button class="btn btn-ghost btn-sm" style="margin-bottom:16px" onclick="go('clientes')">← Volver a clientes</button>
    <div class="panel"><div class="panel-body">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px">
        <div><div style="font-family:var(--disp);font-size:22px;font-weight:700;letter-spacing:-.4px">${c.nombre} <span class="badge b-info" style="font-size:11px;vertical-align:middle">Grupo · ${g.sedes.length} sede${g.sedes.length!==1?'s':''}</span></div>
        <div style="font-size:13px;color:var(--muted);margin-top:3px">${c.razonSocial||''} · NIT ${c.nit}${vend?` · Vendedor: ${vend}`:''}</div>
        <div style="font-size:12px;color:var(--muted-2);margin-top:2px">Cliente paraguas — el detalle de compras y pagos se maneja en cada sede</div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-ghost btn-sm" onclick="estadoCuentaGrupoPDF(${c.id})" title="Estado de cuenta consolidado del grupo en PDF"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 13h6M9 17h4"/></svg>Estado de cuenta del grupo</button>
          ${canRegistrarAbono()?`<button class="btn btn-primary btn-sm" onclick="openPagoGlobalCliente(${(g.sedes[0]||c).id})"><svg viewBox="0 0 24 24"><path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>Pago del grupo</button>`:''}
          ${canCrearCliente()?`<button class="btn btn-ghost btn-sm" onclick="openCliSede(${c.id})"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>Agregar sede</button>`:''}
          ${canCrearCliente()?`<button class="btn btn-ghost btn-sm" onclick="openCli(${c.id})">Editar datos</button>`:''}
        </div>
      </div>
    </div></div>
    <div class="panel"><div class="panel-head"><h3>Estado de cuenta consolidado</h3></div><div class="panel-body">
      <div class="kpis" style="margin-bottom:${hayMora?'16px':'0'}">${kpis}</div>
      ${hayMora?`<div style="font-size:10.5px;font-weight:700;color:var(--muted-2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px">Antigüedad de saldos (todo el grupo)</div>
      ${ageRow('0–30 días',g.buckets.c30,'var(--warn)')}${ageRow('31–60 días',g.buckets.c60,'#D98A2B')}${ageRow('61–90 días',g.buckets.c90,'#C45A2C')}${ageRow('+90 días',g.buckets.c90p,'var(--danger)')}`:''}
    </div></div>
    <div class="panel"><div class="panel-head"><h3>Sedes del grupo</h3><span style="font-size:12px;color:var(--muted)">Tocá una sede para ver su detalle</span></div>
      <table><thead><tr><th>Sede</th><th>Facturado</th><th>Cobrado</th><th>Saldo</th><th>Vencidas</th><th></th></tr></thead>
      <tbody>${filasSedes||'<tr><td colspan="6" class="empty">Sin sedes</td></tr>'}</tbody></table>
    </div>`;
}
// ---- Cobros: configuración y seguimiento de cobro del cliente ----
const DIAS_COBRO=[['lun','Lun'],['mar','Mar'],['mie','Mié'],['jue','Jue'],['vie','Vie'],['sab','Sáb'],['dom','Dom']];
const RESULT_SEG={pago:['Pagó','b-ok'],parcial:['Abono parcial','b-info'],promesa:['Prometió pago','b-warn'],noestaba:['No estaba','b-muted'],sinrespuesta:['Sin respuesta','b-muted'],reprogramado:['Reprogramado','b-info'],otro:['Otro','b-muted']};
// Resultados para el seguimiento de VENTA (cliente que dejó de comprar, etc.).
const RESULT_SEG_VENTA={comprara:['Va a comprar','b-ok'],tiempo:['Pidió tiempo','b-warn'],pensando:['Lo está pensando','b-info'],nointeresa:['No le interesa','b-muted'],nocontesta:['No contestó','b-muted'],otro:['Otro','b-muted']};
// Etiqueta [texto,badge] de un seguimiento, según sea de venta o de cobro.
function _resultSeg(s){return (((s&&s.tipo)==='venta')?RESULT_SEG_VENTA:RESULT_SEG)[s&&s.resultado]||['—','b-muted'];}
window._resultSeg=_resultSeg;
function escHtml(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function guardarCobroInfo(cliId){
  const c=clientes.find(x=>x.id===cliId);if(!c)return;
  const dias=Array.from(document.querySelectorAll('.co-dia:checked')).map(x=>x.value);
  c.cobroInfo={dias,horario:($('#co-horario')?.value||'').trim(),frecuencia:$('#co-frec')?.value||'',notas:($('#co-notas')?.value||'').trim()};
  if(typeof guardarCliente==='function')guardarCliente(c);
  logAudit('Config. de cobro actualizada',c.nombre);
  toast('✓ Configuración de cobro guardada',c.nombre);
}
window.guardarCobroInfo=guardarCobroInfo;
function agregarSeguimiento(cliId){
  const c=clientes.find(x=>x.id===cliId);if(!c)return;
  const fecha=$('#sg-fecha')?.value||fechaHoyGT();
  const resultado=$('#sg-result')?.value||'otro';
  const nota=($('#sg-nota')?.value||'').trim();
  const proximaFecha=$('#sg-prox')?.value||'';
  if(!nota&&!proximaFecha){toast('Falta información','Escribí una nota o una fecha de próximo seguimiento',true);return;}
  c.seguimientos=Array.isArray(c.seguimientos)?c.seguimientos:[];
  const nid=c.seguimientos.reduce((m,s)=>Math.max(m,s.id||0),0)+1;
  c.seguimientos.push({id:nid,fecha,resultado,nota,proximaFecha,usuario:currentUser,registrado:new Date().toISOString()});
  if(typeof guardarCliente==='function')guardarCliente(c);
  logAudit('Seguimiento de cobro',c.nombre+' · '+((RESULT_SEG[resultado]||[])[0]||resultado));
  renderCliDet();
  if(typeof actualizarBellRecordatorios==='function')actualizarBellRecordatorios();
  toast('✓ Seguimiento agregado',c.nombre);
}
window.agregarSeguimiento=agregarSeguimiento;
function borrarSeguimiento(cliId,segId){
  const c=clientes.find(x=>x.id===cliId);if(!c)return;
  c.seguimientos=(c.seguimientos||[]).filter(s=>s.id!==segId);
  if(typeof guardarCliente==='function')guardarCliente(c);
  renderCliDet();
  toast('Seguimiento eliminado');
}
window.borrarSeguimiento=borrarSeguimiento;

// ========== MÓDULO RECORDATORIOS (general, para todos) ==========
let recFiltro='pendientes';
const _escRec=s=>String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
// Recordatorios visibles para el usuario actual (admin ve todos; el resto los asignados a él o creados por él)
function recVisibles(){
  if(currentRole==='admin'||currentRole==='gerencia')return recordatorios.slice();
  // Las contraseñas de pago las ve todo el mundo en el listado (menos los
  // repartidores, que no tienen nada que ver con cobrarlas); el resto, solo
  // propias/asignadas.
  const verContra=currentRole!=='piloto';
  return recordatorios.filter(r=>(verContra&&r.tipo==='contrasena')||r.asignadoA===currentUser||r.creadoPor===currentUser);
}
// Recordatorios que DISPARAN notificación (campana/pop-up) para el usuario actual.
// Contraseñas de pago: notifican a admin/gerencia/cobros/contabilidad (+ creador/asignado); no a todos.
function recNotificables(){
  if(currentRole==='admin'||currentRole==='gerencia')return recordatorios.slice();
  const notifContra=currentRole==='cobros'||currentRole==='contabilidad';
  return recordatorios.filter(r=>r.tipo==='contrasena'
    ?(notifContra||r.asignadoA===currentUser||r.creadoPor===currentUser)
    :(r.asignadoA===currentUser||r.creadoPor===currentUser));
}
// Recordatorios pendientes de HOY o vencidos, del usuario actual (para la campana/pop-up)
function recordatoriosPendientesHoy(){
  const hoy=fechaHoyGT();
  return recNotificables().filter(r=>!r.hecho&&r.fechaVencimiento&&r.fechaVencimiento<=hoy)
    .sort((a,b)=>(a.fechaVencimiento||'').localeCompare(b.fechaVencimiento||''));
}
window.setRecFiltro=function(f){recFiltro=f;document.querySelectorAll('#rec-tabs .ct-tab').forEach(b=>b.classList.toggle('on',b.dataset.f===f));renderRecordatorios();};
