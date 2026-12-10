// =====================================================================
//  MENÚ LATERAL: grupos que se abren/cierran, favoritos y buscador
//  (10-12-2026). El menú ya no cabía en una laptop: ahora cada grupo
//  (Ventas, Logística, Finanzas, Bodega, Administración) se despliega al
//  tocarlo, el grupo donde estás queda siempre abierto, cada usuario marca
//  con ⭐ sus módulos de todos los días y hay un buscador (Ctrl+K).
//  Lo que ve cada rol NO cambia: aplicarPermisosUI() sigue mostrando u
//  ocultando cada botón; acá sólo se agrupa y se ocultan grupos vacíos.
//  Ctrl+clic (o rueda del mouse) abre el módulo en otra pestaña.
//  Todo lo que se recuerda (grupos abiertos y favoritos) vive en este
//  navegador, por usuario.
// =====================================================================
(function(){
  const LS_GRP='sefe-nav-grupos', LS_FAV='sefe-nav-fav';
  const _u=()=>String((typeof currentUser!=='undefined'&&currentUser)||'_');
  const _leer=(k,def)=>{try{const v=JSON.parse(localStorage.getItem(k+':'+_u())||'null');return v==null?def:v;}catch(e){return def;}};
  const _guardar=(k,v)=>{try{localStorage.setItem(k+':'+_u(),JSON.stringify(v));}catch(e){}};
  const _sinAcento=t=>String(t||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
  const nav=()=>document.querySelector('.sidebar .nav:not(.nav-fijo)'); // la parte que se desplaza (favoritos y grupos)
  const botones=()=>Array.from(document.querySelectorAll('.nav .nav-grp:not(.nav-fav) button[data-view], .nav > button[data-view]'));
  const visible=b=>b&&b.style.display!=='none';
  const vistaActiva=()=>{const b=document.querySelector('.nav button[data-view].active');return b?b.dataset.view:null;};

  // ── Grupos ──────────────────────────────────────────────
  function abiertos(){return _leer(LS_GRP,{});}
  function navGrupo(k,forzar){
    const g=document.querySelector('.nav-grp[data-grp="'+k+'"]');if(!g)return;
    const abrir=forzar!==undefined?forzar:g.classList.contains('cerrado');
    g.classList.toggle('cerrado',!abrir);
    const a=abiertos();a[k]=abrir;_guardar(LS_GRP,a);
  }
  window.navGrupo=navGrupo;

  // ── Favoritos ───────────────────────────────────────────
  function favs(){return (_leer(LS_FAV,[])||[]).filter(v=>{const b=document.querySelector('.nav-grp:not(.nav-fav) button[data-view="'+v+'"], .nav > button[data-view="'+v+'"]');return visible(b);});}
  function toggleFav(v,ev){
    if(ev){ev.stopPropagation();ev.preventDefault();}
    let f=_leer(LS_FAV,[])||[];
    if(f.includes(v))f=f.filter(x=>x!==v);
    else{ if(f.length>=8){toast('Máximo 8 favoritos','Quitá alguno para agregar otro',true);return;} f.push(v); }
    _guardar(LS_FAV,f);
    pintarFavs();
    const b=document.querySelector('.nav-grp:not(.nav-fav) button[data-view="'+v+'"] span, .nav > button[data-view="'+v+'"] span');
    toast(f.includes(v)?'⭐ Agregado a favoritos':'Quitado de favoritos',b?b.textContent:'');
  }
  window.navToggleFav=toggleFav;
  function pintarFavs(){
    const box=document.getElementById('nav-fav-items');if(!box)return;
    const f=favs(), act=vistaActiva();
    box.innerHTML='';
    f.forEach(v=>{
      const orig=document.querySelector('.nav-grp:not(.nav-fav) button[data-view="'+v+'"], .nav > button[data-view="'+v+'"]');if(!orig)return;
      const c=orig.cloneNode(true);
      c.classList.toggle('active',v===act);
      c.querySelectorAll('.nav-star').forEach(s=>{s.classList.add('on');s.title='Quitar de favoritos';s.onclick=e=>toggleFav(v,e);});
      c.onclick=()=>{go(v);if(typeof toggleNav==='function')toggleNav(false);};
      box.appendChild(c);
    });
    const g=box.closest('.nav-grp');if(g)g.style.display=f.length?'':'none';
    // Estrellas de los originales
    botones().forEach(b=>{const s=b.querySelector('.nav-star');if(s){const on=f.includes(b.dataset.view);s.classList.toggle('on',on);s.title=on?'Quitar de favoritos':'Agregar a favoritos';}});
  }

  // ── Buscador ────────────────────────────────────────────
  function buscar(q){
    const n=nav();if(!n)return;
    const t=_sinAcento(q).trim();
    n.classList.toggle('buscando',!!t);
    let primero=null;
    botones().forEach(b=>{
      if(!t){b.classList.remove('nav-oculto');return;}
      const ok=visible(b)&&_sinAcento(b.textContent).includes(t);
      b.classList.toggle('nav-oculto',!ok);
      if(ok&&!primero)primero=b;
    });
    document.querySelectorAll('.nav .nav-grp:not(.nav-fav)').forEach(g=>{
      const hay=Array.from(g.querySelectorAll('button[data-view]')).some(b=>visible(b)&&!b.classList.contains('nav-oculto'));
      g.classList.toggle('nav-oculto',!!t&&!hay);
    });
    let vacio=document.getElementById('nav-buscar-vacio');
    if(t&&!primero){
      if(!vacio){vacio=document.createElement('div');vacio.id='nav-buscar-vacio';vacio.className='nav-buscar-vacio';n.appendChild(vacio);}
      vacio.textContent='Ningún módulo se llama "'+q.trim()+'"';
    }else if(vacio)vacio.remove();
    return primero;
  }
  function limpiarBusqueda(){const i=document.getElementById('nav-buscar');if(i){i.value='';}buscar('');}

  // ── Refrescar (después de aplicar permisos, cambiar de usuario o empresa) ──
  function navRefrescar(){
    const a=abiertos(), act=vistaActiva();
    document.querySelectorAll('.nav .nav-grp:not(.nav-fav)').forEach(g=>{
      const vis=Array.from(g.querySelectorAll('button[data-view]')).filter(visible);
      g.style.display=vis.length?'':'none';
      const n=g.querySelector('.nav-grp-n');if(n)n.textContent=vis.length;
      const k=g.dataset.grp;
      // El módulo actual abre su grupo, salvo que esté en Favoritos (ya se ve arriba).
      const tieneAct=act&&!favs().includes(act)&&g.querySelector('button[data-view="'+act+'"]');
      // Por defecto cerrados (así cabe todo); el del módulo actual, abierto.
      g.classList.toggle('cerrado',!(a[k]===true||tieneAct));
    });
    // Estrella en cada botón (una sola vez)
    botones().forEach(b=>{
      if(!b.title)b.title='Ctrl + clic: abrir en otra pestaña';
      if(b.querySelector('.nav-star'))return;
      const s=document.createElement('i');s.className='nav-star';s.textContent='★';s.setAttribute('role','button');
      s.onclick=e=>toggleFav(b.dataset.view,e);
      b.appendChild(s);
    });
    pintarFavs();
    const i=document.getElementById('nav-buscar');if(i&&i.value)buscar(i.value);
  }
  window.navRefrescar=navRefrescar;

  // Al cambiar de módulo: abrir su grupo y marcar el favorito activo.
  const _goOrig=window.go;
  if(typeof _goOrig==='function'){
    window.go=function(v){
      const r=_goOrig.apply(this,arguments);
      try{
        const act=vistaActiva();
        // Si el módulo está en Favoritos no se abre su grupo: ya se ve arriba.
        if(act&&!favs().includes(act)){const g=document.querySelector('.nav-grp:not(.nav-fav) button[data-view="'+act+'"]');const grp=g&&g.closest('.nav-grp');if(grp&&grp.classList.contains('cerrado'))grp.classList.remove('cerrado');}
        document.querySelectorAll('#nav-fav-items button[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===act));
        if(document.getElementById('nav-buscar')?.value)limpiarBusqueda();
      }catch(e){console.warn('menu',e);}
      return r;
    };
  }

  // Buscador: escribir filtra; Enter abre el primero; Esc limpia.
  const inp=document.getElementById('nav-buscar');
  if(inp){
    inp.addEventListener('input',()=>buscar(inp.value));
    inp.addEventListener('keydown',e=>{
      if(e.key==='Enter'){const b=buscar(inp.value);if(b){go(b.dataset.view);if(typeof toggleNav==='function')toggleNav(false);inp.blur();}}
      else if(e.key==='Escape'){limpiarBusqueda();inp.blur();}
    });
  }
  // Ctrl+K (o ⌘K): ir al buscador desde cualquier lado.
  document.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&!e.altKey&&(e.key==='k'||e.key==='K')){
      const i=document.getElementById('nav-buscar');if(!i||!i.offsetParent&&window.innerWidth>600)return;
      e.preventDefault();
      if(window.innerWidth<=600&&typeof toggleNav==='function')toggleNav(true);
      setTimeout(()=>{i.focus();i.select();},window.innerWidth<=600?260:0);
    }
  });
  // Ctrl+clic, ⌘+clic, Mayús+clic o clic con la rueda del mouse sobre un
  // módulo: abrirlo en OTRA pestaña (como un enlace normal), para trabajar
  // dos módulos a la vez. La pestaña nueva entra directo a ese módulo (#vista).
  function abrirEnPestana(v){
    const url=location.pathname+location.search+'#'+v;
    const w=window.open(url,'_blank');
    if(!w)toast('El navegador bloqueó la pestaña','Permití las ventanas emergentes de este sitio',true);
  }
  document.querySelectorAll('.sidebar .nav').forEach(_n=>{
    _n.addEventListener('click',e=>{
      const b=e.target.closest('button[data-view]');
      if(!b||e.target.closest('.nav-star'))return;
      if(e.ctrlKey||e.metaKey||e.shiftKey){e.preventDefault();e.stopPropagation();abrirEnPestana(b.dataset.view);}
    },true);
    _n.addEventListener('mousedown',e=>{if(e.button===1&&e.target.closest('button[data-view]'))e.preventDefault();});
    _n.addEventListener('auxclick',e=>{
      const b=e.target.closest('button[data-view]');
      if(b&&e.button===1&&!e.target.closest('.nav-star')){e.preventDefault();abrirEnPestana(b.dataset.view);}
    });
  });
  // Por si los permisos ya se aplicaron antes de cargar este archivo.
  try{navRefrescar();}catch(e){}
})();
