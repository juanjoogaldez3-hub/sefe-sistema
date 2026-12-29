// =====================================================================
//  FACTURAS SAT — facturas recibidas, leídas de la Agencia Virtual
// =====================================================================
// Aquí: conectar cada empresa con su usuario de la SAT, probar el ingreso e
// importar. El cruce con compras y gastos (y la tabla) está en app-17.js.
//
// La contraseña va directo al backend (FEL_BACKEND_URL), que la guarda
// cifrada. El navegador no la conserva ni la puede volver a leer.
// =====================================================================
let _satPrueba=null, _satEstado=null, _satFacturas=null, _satBusca='', _satError='', _satOcupado='', _satAuto=false;

function _satEmp(){ return (typeof empresaActiva!=='undefined'&&empresaActiva)||'SEFE'; }

async function _satPedir(ruta,datos){
  const {data:s}=await sb.auth.getSession();
  const token=s&&s.session&&s.session.access_token;
  if(!token)throw new Error('No hay sesión activa. Volvé a iniciar sesión.');
  let r;
  try{
    r=await fetch(FEL_BACKEND_URL.replace(/\/$/,'')+'/api/sat/'+ruta,{
      method:datos?'POST':'GET',
      headers:{'Authorization':'Bearer '+token,...(datos?{'Content-Type':'application/json'}:{})},
      body:datos?JSON.stringify(datos):undefined});
  }catch(e){ throw new Error('No se pudo hablar con el servidor. Probá de nuevo en un minuto.'); }
  const d=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error(d.error||('El servidor respondió '+r.status));
  return d;
}

async function _satCargar(){
  const emp=_satEmp();
  _satError='';
  const [est,fac,gru]=await Promise.all([
    _satPedir('estado').catch(e=>{_satError=e.message;return null;}),
    sb.from('sat_facturas').select('id,uuid,serie,numero,fecha,nit_emisor,nombre_emisor,moneda,total,anulada,tipo_dte,grupo,compra_id,iva:crudo->>totalIva').eq('empresa',emp).order('fecha',{ascending:false}).order('id',{ascending:false}).limit(1000),
    sb.from('sat_proveedores').select('nit,grupo').eq('empresa',emp).limit(1000),
  ]);
  if(emp!==_satEmp())return;               // cambiaron de empresa mientras cargaba
  if(est){_satEstado=est.empresas;_satAuto=!!est.automatica;}
  if(fac.error)_satError=_satError||('No se pudieron leer las facturas: '+fac.error.message);
  if(gru.error)_satError=_satError||('No se pudieron leer los grupos de proveedores: '+gru.error.message);
  _satGrupos=Object.fromEntries((gru.data||[]).map(g=>[g.nit,g.grupo]));
  _satFacturas={emp,filas:(fac.data||[]).map(f=>({...f,total:f.total==null?null:Number(f.total)}))};
  _satPintar();
}

function renderFacturasSAT(){
  if(_satFacturas&&_satFacturas.emp!==_satEmp())_satFacturas=null;
  _satPintar();
  _satCargar();
}
window.renderFacturasSAT=renderFacturasSAT;

function _satHora(f){ return f?new Date(f).toLocaleString('es-GT',{timeZone:'America/Guatemala',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}):'—'; }

function _satTarjeta(c){
  const admin=currentRole==='admin';
  const bien=c.conectada&&c.estado==='conectada';
  const detenida=['rechazada','bloqueado','codigo','captcha'].includes(c.estado);
  const ocupada=_satOcupado===c.empresa;
  const txt=ocupada?'Leyendo la SAT…':bien?'Conectada':c.estado&&c.estado!=='conectada'?'Con problema':'Sin conectar';
  return `<div class="panel" style="margin:0"><div class="panel-head"><h3>${escHtml(c.empresa)}</h3><span class="badge" style="background:${bien?'var(--ok-bg)':'#EEF0E8'};color:${bien?'var(--ok)':c.mensaje?'var(--danger)':'var(--muted)'}">${txt}</span></div>
    <div class="panel-body" style="font-size:13px;line-height:1.6">
      ${c.usuario?`<div>Usuario SAT: <b>${escHtml(c.usuario)}</b></div>`:''}
      <div style="color:var(--muted)">Última lectura buena: ${_satHora(c.ultimoOk)}</div>
      ${_satAuto&&bien?'<div style="color:var(--muted)">Se lee sola de lunes a viernes a las 7:00, 12:00 y 16:00.</div>':''}
      ${c.mensaje?`<div style="color:var(--danger);margin-top:6px">${escHtml(c.mensaje)}</div>`:''}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
        ${c.conectada&&!detenida&&!soloLectura()?`<button class="btn btn-primary btn-sm" ${_satOcupado?'disabled':''} onclick="satImportar('${c.empresa}')">Importar de SAT</button>`:''}
        ${admin?`<button class="btn ${c.conectada&&!detenida?'btn-ghost':'btn-primary'} btn-sm" ${_satOcupado?'disabled':''} onclick="satConectar('${c.empresa}')">${c.conectada?'Cambiar contraseña':'Conectar SAT'}</button>`:''}
        ${admin&&c.conectada?`<button class="btn btn-ghost btn-sm" ${_satOcupado?'disabled':''} onclick="satDesconectar('${c.empresa}')">Desconectar</button>`:''}
      </div>
    </div></div>`;
}

function _satPintar(){
  const box=document.getElementById('sat-body'); if(!box)return;
  const tarjetas=_satEstado?_satEstado.map(_satTarjeta).join(''):(_satError?'':'<div class="empty">Consultando el servidor… puede tardar un minuto si estaba dormido.</div>');
  box.innerHTML=`${_satError?`<div class="note" style="border:1px solid var(--danger);color:var(--danger)"><span>${escHtml(_satError)} <a href="javascript:renderFacturasSAT()">Reintentar</a></span></div>`:''}
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;margin-bottom:16px">${tarjetas}</div>
    ${currentRole==='admin'?_satPruebaHTML():''}
    <div class="panel"><div class="panel-head"><h3>Facturas recibidas · ${escHtml(_satEmp())}${_satFacturas?' ('+_satFacturas.filas.length+')':''}</h3>
      <button class="btn btn-ghost btn-sm" onclick="satExcel()">Excel</button></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding:12px 16px 0">
        <input id="sat-busca" placeholder="Buscar proveedor, NIT, número o monto" value="${escHtml(_satBusca)}" oninput="satBuscar(this.value)" style="flex:1 1 220px;max-width:320px">
        <label style="display:flex;gap:6px;align-items:center;margin:0;font-size:12px">Desde <input type="date" value="${_satDesde}" onchange="satRango('desde',this.value)" style="width:auto"></label>
        <label style="display:flex;gap:6px;align-items:center;margin:0;font-size:12px">Hasta <input type="date" value="${_satHasta}" onchange="satRango('hasta',this.value)" style="width:auto"></label></div>
      <div class="panel-body" id="sat-tabla">${_satTablaHTML()}</div></div>`;
}
function satBuscar(v){ _satBusca=v; const t=document.getElementById('sat-tabla'); if(t)t.innerHTML=_satTablaHTML(); }
window.satBuscar=satBuscar;

async function _satCorrer(empresa,ruta,datos){
  if(_satOcupado)return;
  _satOcupado=empresa; _satPintar();
  try{
    const r=await _satPedir(ruta,datos);
    if(r.ok){
      toast('✓ SAT de '+empresa,r.total+' factura'+(r.total!==1?'s':'')+' recibida'+(r.total!==1?'s':'')+' del '+fdate(r.desde)+' al '+fdate(r.hasta));
      logAudit(ruta==='conectar'?'SAT conectada':'Facturas importadas de SAT',empresa+' · '+r.total+' factura(s) · '+r.desde+' a '+r.hasta);
    }else toast('La SAT no dejó leer las facturas',escHtml(r.error),true);
  }catch(e){ toast('No se pudo leer la SAT',escHtml(e.message),true); }
  finally{ _satOcupado=''; await _satCargar(); }
}

function satConectar(empresa){
  if(currentRole!=='admin')return;
  openMod('Conectar SAT · '+empresa,`
    <p style="font-size:12.5px;color:var(--muted);line-height:1.5;margin-bottom:14px">Son los mismos datos con los que entrás a la <b>Agencia Virtual de la SAT</b> para <b>${empresa}</b>. SEFE solo lee facturas recibidas: no emite, no anula ni presenta declaraciones.</p>
    <div style="margin-bottom:12px"><label>Usuario (NIT sin guion)</label><input id="sat-usuario" autocomplete="off" maxlength="14" inputmode="text"></div>
    <div style="margin-bottom:12px"><label>Contraseña de la Agencia Virtual</label><input id="sat-clave" type="password" autocomplete="new-password" maxlength="50"></div>
    <p style="font-size:12px;color:var(--muted);line-height:1.5">La contraseña se guarda cifrada en el servidor y no se vuelve a mostrar. Si la SAT la rechaza, no se intenta otra vez con la misma, para que no te bloquee el usuario.</p>`,
    ()=>{
      const u=$('#sat-usuario'), c=$('#sat-clave');
      const usuario=(u.value||'').trim(), clave=c.value||'';
      if(!usuario||!clave){ toast('Faltan datos','Escribí el usuario y la contraseña de la SAT',true); return; }
      c.value=''; closeMod();
      _satCorrer(empresa,'conectar',{empresa,usuario,clave});
    });
  $('#m-save').textContent='Conectar y probar';
}
window.satConectar=satConectar;
// Prueba suelta: entrar con un usuario que no es de SEFE ni de LAML para saber
// si la SAT deja. El servidor no guarda ni la clave ni las facturas.
function _satPruebaHTML(){
  const p=_satPrueba, ocupada=_satOcupado==='PRUEBA';
  return `<div class="panel"><div class="panel-body" style="font-size:13px;line-height:1.6">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
      <div><b>Probar el ingreso con otro usuario</b><div style="color:var(--muted)">Solo comprueba si la SAT deja entrar. No guarda la contraseña ni las facturas.</div></div>
      <button class="btn btn-ghost btn-sm" ${_satOcupado?'disabled':''} onclick="satProbar()">${ocupada?'Probando…':'Hacer una prueba'}</button></div>
    ${p?`<div style="margin-top:12px;color:${p.ok?'var(--ok)':'var(--danger)'}">${p.ok?`✓ Funciona: la SAT dejó entrar y se leyeron <b>${Number(p.total)||0}</b> facturas del ${fdate(p.desde)} al ${fdate(p.hasta)}.`:`${p.entro?'La SAT aceptó la contraseña, pero falta un ajuste. ':''}${escHtml(p.error)}`}</div>
      ${p.detalle?`<div style="margin-top:8px"><label>Detalle para Claude (sin contraseña ni facturas)</label><textarea id="sat-detalle" readonly rows="4" style="width:100%;font-size:11px;font-family:monospace">${escHtml(JSON.stringify(p.detalle))}</textarea>
      <button class="btn btn-ghost btn-sm" style="margin-top:6px" onclick="satCopiarDetalle()">Copiar detalle</button></div>`:''}`:''}
  </div></div>`;
}
function satProbar(){
  if(currentRole!=='admin'||_satOcupado)return;
  openMod('Probar el ingreso a la SAT',`
    <p style="font-size:12.5px;color:var(--muted);line-height:1.5;margin-bottom:14px">Usá un usuario tuyo o que tengás autorización para usar. SEFE entra una vez, cuenta las facturas recibidas de los últimos 30 días y sale. <b>No guarda nada.</b></p>
    <div style="margin-bottom:12px"><label>Usuario (NIT sin guion)</label><input id="sat-usuario" autocomplete="off" maxlength="14"></div>
    <div><label>Contraseña de la Agencia Virtual</label><input id="sat-clave" type="password" autocomplete="new-password" maxlength="50"></div>`,
    async()=>{
      const u=$('#sat-usuario'), c=$('#sat-clave');
      const usuario=(u.value||'').trim(), clave=c.value||'';
      if(!usuario||!clave){ toast('Faltan datos','Escribí el usuario y la contraseña de la SAT',true); return; }
      u.value=''; c.value=''; closeMod();
      _satPrueba=null; _satOcupado='PRUEBA'; _satPintar();
      try{ _satPrueba=await _satPedir('probar',{usuario,clave}); }
      catch(e){ _satPrueba={ok:false,error:e.message}; }
      finally{ _satOcupado=''; _satPintar(); }
    });
  $('#m-save').textContent='Probar';
}
window.satProbar=satProbar;
async function satCopiarDetalle(){
  const t=document.getElementById('sat-detalle'); if(!t)return;
  try{ await navigator.clipboard.writeText(t.value); toast('✓ Detalle copiado','Pegalo en el chat con Claude'); }
  catch(e){ t.focus(); t.select(); toast('Copialo a mano','El texto ya quedó seleccionado',true); }
}
window.satCopiarDetalle=satCopiarDetalle;
function satImportar(empresa){ if(!soloLectura())_satCorrer(empresa,'importar',{empresa}); }
window.satImportar=satImportar;
function satDesconectar(empresa){
  if(currentRole!=='admin')return;
  confirmar('Desconectar SAT de '+empresa,'Se borran el usuario y la contraseña guardados. Las facturas ya leídas se quedan.','Desconectar',async()=>{
    try{ await _satPedir('desconectar',{empresa}); logAudit('SAT desconectada',empresa); toast('✓ SAT desconectada',empresa); }
    catch(e){ toast('No se pudo desconectar',escHtml(e.message),true); }
    _satCargar();
  });
}
window.satDesconectar=satDesconectar;
