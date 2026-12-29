// =====================================================================
//  SEFE · dividir.js — PANTALLA DIVIDIDA (dos módulos a la vez)
//  "Dividir pantalla" (arriba, solo en la compu) abre a la derecha un segundo
//  SEFE dentro de un marco: mismo usuario y misma sesión (sessionStorage se
//  comparte dentro de la pestaña), pero con sus propios filtros, formularios
//  y empresa activa. Lo de la izquierda no se recarga ni se toca. Los cambios
//  pasan de un lado al otro por realtime.js, igual que entre dos pestañas.
//  El lado derecho se reconoce con _LADO2 (app-1.js): no puede volver a
//  dividirse y guarda sus borradores aparte.
// =====================================================================
(function(){
  const raiz=document.documentElement, MIN_VENTANA=1100, MIN_LADO=380, LS='sefe-lado-ancho';
  if(_LADO2){ raiz.classList.add('sin-menu','es-lado2'); return; }
  let caja=null;
  const app=()=>document.getElementById('app-layout');
  const marco=()=>caja&&caja.querySelector('iframe');
  const dentro=()=>{ try{ const f=marco(); return f&&f.contentWindow; }catch(e){ return null; } };
  // Módulos que esta persona ve en su menú.
  const modulos=()=>[...document.querySelectorAll('.nav .nav-grp:not(.nav-fav) button[data-view], .nav > button[data-view]')]
    .filter(b=>b.style.display!=='none'&&VISTAS_VALIDAS.includes(b.dataset.view))
    .map(b=>({v:b.dataset.view,l:((b.querySelector('span')||b).textContent||'').trim(),svg:(b.querySelector('svg')||{}).outerHTML||''}));

  function ancho(px,guardar){
    const w=Math.round(Math.max(MIN_LADO,Math.min(innerWidth-MIN_LADO,px)));
    raiz.style.setProperty('--lado',w+'px');
    const d=caja&&caja.querySelector('.ld-barra'); if(d)d.setAttribute('aria-valuenow',Math.round(w/innerWidth*100));
    if(guardar)try{ localStorage.setItem(LS,String(w/innerWidth)); }catch(e){}
    return w;
  }
  const actual=()=>parseFloat(raiz.style.getPropertyValue('--lado'))||innerWidth/2;
  function proporcion(){ let r=0; try{ r=Number(localStorage.getItem(LS)); }catch(e){} return r>0.1&&r<0.9?r:0.5; }

  function dividirPantalla(v){
    if(!caja){
      if(innerWidth<MIN_VENTANA){ toast('La ventana es muy angosta para dividirla','Agrandá la ventana, o usá Ctrl + clic en el menú para abrir otra pestaña',true); return; }
      const y=window.scrollY;
      caja=document.createElement('div'); caja.id='lado2'; caja.setAttribute('role','region'); caja.setAttribute('aria-label','Segundo módulo');
      caja.innerHTML=`<div class="ld-barra" role="separator" aria-orientation="vertical" aria-label="Mover la división" tabindex="0" title="Arrastrá para cambiar el tamaño · doble clic: mitad y mitad"></div>
        <div class="ld-cab"><select id="ld-sel" aria-label="Módulo del lado derecho"><option value="">Elegí un módulo…</option>${modulos().map(m=>`<option value="${m.v}">${escHtml(m.l)}</option>`).join('')}</select><span style="flex:1"></span>
          <button type="button" class="btn btn-ghost btn-sm" id="ld-grande">Agrandar</button><button type="button" class="btn btn-ghost btn-sm" id="ld-cerrar">Cerrar</button></div>
        <div class="ld-cuerpo"><div class="ld-elegir"><h3>¿Qué querés ver de este lado?</h3><div>${modulos().map(m=>`<button type="button" data-v="${m.v}">${m.svg}<span>${escHtml(m.l)}</span></button>`).join('')}</div></div></div>`;
      document.body.appendChild(caja);
      ancho(innerWidth*proporcion());
      raiz.classList.add('dividida','sin-menu');
      window.scrollTo(0,0); app().scrollTop=y;
      caja.querySelector('#ld-sel').onchange=e=>{ if(e.target.value)abrir(e.target.value); };
      caja.querySelectorAll('.ld-elegir button').forEach(b=>b.onclick=()=>abrir(b.dataset.v));
      caja.querySelector('#ld-cerrar').onclick=()=>cerrarDivision();
      caja.querySelector('#ld-grande').onclick=e=>{ e.target.textContent=caja.classList.toggle('grande')?'Volver a dividir':'Agrandar'; };
      arrastre(caja.querySelector('.ld-barra'));
      boton();
    }
    if(v)abrir(v);
  }
  function abrir(v){
    const s=caja.querySelector('#ld-sel'); s.value=v;
    let f=marco();
    if(f){ const w=dentro(); if(w)w.location.hash=v; return; }
    f=document.createElement('iframe'); f.name='sefe-lado2'; f.title='Segundo módulo';
    // El "?lado=2" hace falta: un marco con la misma dirección que la página puede quedar bloqueado.
    f.src=location.pathname+'?lado=2#'+v;
    f.onload=()=>{ const w=dentro(); if(!w)return;
      const marcar=()=>{ const h=(w.location.hash||'').slice(1); if(caja&&[...s.options].some(o=>o.value===h))s.value=h; };
      w.addEventListener('hashchange',marcar); marcar(); };
    const c=caja.querySelector('.ld-cuerpo'); c.innerHTML=''; c.appendChild(f);
  }
  // Cierra el lado derecho. Si ahí hay algo a medias, pregunta (con el aviso del
  // navegador, para no tapar una ventana abierta del lado izquierdo).
  function cerrarDivision(sinPreguntar){
    if(!caja)return;
    if(!sinPreguntar){
      let algo=false; try{ const d=dentro(); algo=!!(d&&d._aMedias&&d._aMedias(true)); }catch(e){}
      if(algo&&!window.confirm('Del lado derecho hay algo sin guardar. ¿Cerrarlo de todos modos?'))return;
    }
    const y=app().scrollTop;
    caja.remove(); caja=null;
    raiz.classList.remove('dividida','sin-menu'); raiz.style.removeProperty('--lado');
    if(typeof toggleNav==='function')toggleNav(false);
    window.scrollTo(0,y); boton();
  }
  function arrastre(b){
    b.onpointerdown=e=>{ e.preventDefault(); b.setPointerCapture(e.pointerId); caja.classList.add('moviendo'); b.onpointermove=m=>ancho(innerWidth-m.clientX); };
    b.onpointerup=b.onpointercancel=()=>{ b.onpointermove=null; if(caja)caja.classList.remove('moviendo'); ancho(actual(),true); };
    b.ondblclick=()=>ancho(innerWidth/2,true);
    b.onkeydown=e=>{ const d={ArrowLeft:40,ArrowRight:-40}[e.key]; if(d){ e.preventDefault(); ancho(actual()+d,true); } };
  }
  function boton(){
    const b=document.getElementById('btn-dividir'); if(!b)return;
    b.setAttribute('aria-pressed',String(!!caja)); b.querySelector('span').textContent=caja?'Quitar división':'Dividir pantalla';
  }
  window.addEventListener('resize',()=>{ if(caja)ancho(innerWidth*proporcion()); });
  // Al cerrar sesión se quita el segundo lado.
  const _salir=window.logoutAuth;
  window.logoutAuth=async function(){ cerrarDivision(true); return _salir.apply(this,arguments); };
  window.logout=()=>window.logoutAuth();
  window.dividirPantalla=dividirPantalla; window.cerrarDivision=cerrarDivision;
  window.alternarDivision=()=>caja?cerrarDivision():dividirPantalla();
})();
