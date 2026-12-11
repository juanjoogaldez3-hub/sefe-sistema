// ============================================================
//  SEFE · cola.js — LA ENTREGA SE GUARDA AUNQUE NO HAYA SEÑAL
// ============================================================
//  Problema: el repartidor confirma una entrega (firma, foto, cobro) en un
//  lugar sin señal. Cada guardado a la base fallaba en silencio y, al
//  cerrar la app, la entrega se perdía.
//
//  Solución: cuando un guardado del REPARTIDOR falla por falta de red, se
//  deja en una cola dentro del teléfono (IndexedDB; si no hay, localStorage)
//  y se reintenta solo:
//    · cuando vuelve la conexión (evento "online"),
//    · cada 20 segundos mientras haya algo pendiente,
//    · al volver a abrir el sistema (después de cargar los datos).
//  Si la app se recarga con cosas pendientes, se vuelven a aplicar en la
//  pantalla (para que no aparezca "en ruta" algo ya entregado).
//
//  Qué entra a la cola (solo si quien guarda es repartidor):
//    doc     → datos de la ENTREGA del documento (estado, entrega_info,
//              preparación, ruta). Solo esos campos: no pisa lo demás.
//    evid    → firma y foto de la entrega (entregas_evidencia)
//    cobro   → cobro en ruta nuevo (se revisa que no exista antes de crearlo)
//    cobroU  → cambio a un cobro en ruta (boleta, estado)
//    parada  → parada de ruta completada / no hecha
//    evidp   → firma y foto de la parada
//  Cada cosa tiene una llave: si se guarda dos veces lo mismo, queda solo
//  la última versión.
// ============================================================
(function () {
  'use strict';

  const DB_NOMBRE = 'sefe-cola', STORE = 'ops', LS_KEY = 'sefe_cola_ops';
  let _db = null, _enviando = false, _timer = null;

  // ── ¿El error es por falta de red? (no por permisos ni datos) ──
  function esErrorRed(err) {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
    const t = String((err && (err.message || err.details || err.hint)) || err || '');
    return /failed to fetch|networkerror|network request failed|load failed|fetch failed|err_internet|err_network|timeout|timed out|conexi[oó]n/i.test(t);
  }

  // ── ¿Quien guarda es repartidor? (la cola es para la ruta) ──
  function esRepartidor() {
    try {
      if (typeof currentRole !== 'undefined' && currentRole === 'piloto') return true;
      if (typeof soyRepartidor === 'function' && soyRepartidor()) return true;
    } catch (e) {}
    return false;
  }

  // ── Almacén: IndexedDB con respaldo en localStorage ──
  function abrir() {
    if (_db) return Promise.resolve(_db);
    return new Promise((ok) => {
      try {
        if (typeof indexedDB === 'undefined') return ok(null);
        const r = indexedDB.open(DB_NOMBRE, 1);
        r.onupgradeneeded = () => { try { r.result.createObjectStore(STORE, { keyPath: 'k' }); } catch (e) {} };
        r.onsuccess = () => { _db = r.result; ok(_db); };
        r.onerror = () => ok(null);
      } catch (e) { ok(null); }
    });
  }
  function lsLeer() { try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]'); } catch (e) { return []; } }
  function lsGuardar(a) { try { localStorage.setItem(LS_KEY, JSON.stringify(a)); return true; } catch (e) { return false; } }

  async function poner(op) {
    op.creado = op.creado || new Date().toISOString();
    op.intentos = 0;
    const db = await abrir();
    if (db) {
      await new Promise((ok) => {
        try { const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put(op); tx.oncomplete = ok; tx.onerror = ok; } catch (e) { ok(); }
      });
    } else {
      const a = lsLeer().filter((x) => x.k !== op.k); a.push(op);
      if (!lsGuardar(a) && op.tipo === 'evid' && op.row && op.row.foto) {
        // Sin espacio: se guarda sin la foto (la firma y la entrega no se pierden).
        op.row.foto = null; const b = lsLeer().filter((x) => x.k !== op.k); b.push(op); lsGuardar(b);
      }
    }
    // Un solo aviso aunque se guarden varias partes juntas (entrega + firma + cobro).
    if (!_avisado && typeof toast === 'function') {
      _avisado = true; setTimeout(() => { _avisado = false; }, 4000);
      toast('📶 Sin señal: guardado en el teléfono', 'Se envía solo cuando vuelva la conexión. No cierres el sistema.');
    }
    pintar(); programar();
  }
  let _avisado = false;
  async function todas() {
    const db = await abrir();
    if (!db) return lsLeer();
    return new Promise((ok) => {
      try {
        const r = db.transaction(STORE, 'readonly').objectStore(STORE).getAll();
        r.onsuccess = () => ok((r.result || []).sort((a, b) => String(a.creado).localeCompare(String(b.creado))));
        r.onerror = () => ok([]);
      } catch (e) { ok([]); }
    });
  }
  async function quitar(k) {
    const db = await abrir();
    if (!db) { lsGuardar(lsLeer().filter((x) => x.k !== k)); return; }
    await new Promise((ok) => { try { const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).delete(k); tx.oncomplete = ok; tx.onerror = ok; } catch (e) { ok(); } });
  }
  async function actualizar(op) {
    const db = await abrir();
    if (!db) { const a = lsLeer().map((x) => (x.k === op.k ? op : x)); lsGuardar(a); return; }
    await new Promise((ok) => { try { const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put(op); tx.oncomplete = ok; tx.onerror = ok; } catch (e) { ok(); } });
  }

  // ── Enviar lo pendiente ──
  async function enviarUna(op) {
    if (op.tipo === 'doc') {
      const { data, error } = await sb.from('documentos').update(op.patch).eq('id', op.id).select('id');
      if (error) return { error };
      return { ok: true, vacio: !data || !data.length };
    }
    if (op.tipo === 'evid') {
      const { error } = await sb.from('entregas_evidencia').upsert(op.row, { onConflict: 'documento_id' });
      return error ? { error } : { ok: true };
    }
    if (op.tipo === 'evidp') {
      const { error } = await sb.from('paradas_evidencia').upsert(op.row, { onConflict: 'parada_id' });
      return error ? { error } : { ok: true };
    }
    if (op.tipo === 'parada') {
      const { error } = await sb.from('paradas_ruta').update(op.row).eq('id', op.id);
      return error ? { error } : { ok: true };
    }
    if (op.tipo === 'cobroU') {
      const { error } = await sb.from('cobros_ruta').update(op.row).eq('id', op.id);
      return error ? { error } : { ok: true };
    }
    if (op.tipo === 'cobro') {
      // Antes de crearlo, ¿ya llegó? (si se cortó la señal justo después de
      // guardarse, no hay que duplicarlo).
      const r = op.row;
      let q = sb.from('cobros_ruta').select('*').eq('documento_id', r.documento_id).eq('monto', r.monto).eq('piloto', r.piloto);
      if (r.no_recibo) q = q.eq('no_recibo', r.no_recibo);
      const ya = await q.limit(1);
      if (ya.error) return { error: ya.error };
      let fila = ya.data && ya.data[0];
      if (!fila) {
        const ins = await sb.from('cobros_ruta').insert(r).select().single();
        if (ins.error && (ins.error.code === '23505' || /duplicate key/i.test(String(ins.error.message || '')))) {
          // La red lo reenvió y ya estaba guardado: se usa el que quedó.
          const ya2 = await sb.from('cobros_ruta').select('*').eq('documento_id', r.documento_id).eq('monto', r.monto).eq('fecha', r.fecha).limit(1);
          fila = ya2.data && ya2.data[0];
          if (!fila) return { ok: true };
        } else if (ins.error) return { error: ins.error };
        else fila = ins.data;
      }
      // La copia de esta pantalla adopta el id real.
      try {
        const loc = cobrosRuta.find((c) => c._colaKey === op.k);
        if (loc) { loc.id = fila.id; delete loc._colaKey; delete loc._nuevo; }
        else if (!cobrosRuta.some((c) => c.id === fila.id) && typeof mapCobroRutaFromDB === 'function') cobrosRuta.push(mapCobroRutaFromDB(fila));
      } catch (e) {}
      return { ok: true };
    }
    return { ok: true }; // tipo desconocido: se descarta
  }

  async function enviar() {
    if (_enviando) return;
    if (typeof sb === 'undefined' || (typeof navigator !== 'undefined' && navigator.onLine === false)) { pintar(); return; }
    _enviando = true;
    let enviados = 0, fallidos = 0;
    try {
      const ops = await todas();
      for (const op of ops) {
        let r;
        try { r = await enviarUna(op); } catch (e) { r = { error: e }; }
        if (r && r.ok) { await quitar(op.k); enviados++; continue; }
        if (esErrorRed(r && r.error)) break; // sigue sin red: se reintenta después
        // Error de datos/permisos: se reintenta unas veces y luego se avisa.
        op.intentos = (op.intentos || 0) + 1; op.ultimoError = String((r && r.error && (r.error.message || r.error)) || '');
        if (op.intentos >= 5) {
          console.error('[cola] no se pudo enviar y se descarta', op, r && r.error);
          await quitar(op.k); fallidos++;
          if (typeof logAudit === 'function') try { logAudit('Entrega sin señal: no se pudo enviar', (op.desc || op.k) + ' · ' + op.ultimoError); } catch (e) {}
        } else await actualizar(op);
      }
    } finally {
      _enviando = false;
    }
    if (enviados && typeof toast === 'function') toast('✓ Se enviaron ' + enviados + ' cambio' + (enviados !== 1 ? 's' : '') + ' guardados sin señal', 'Ya quedaron registrados en el sistema.');
    if (fallidos && typeof toast === 'function') toast('⚠ ' + fallidos + ' cambio' + (fallidos !== 1 ? 's' : '') + ' no se pudo enviar', 'Avisale a logística para revisarlo.', true);
    if (enviados) redibujar();
    await pintar(); programar();
  }

  function programar() {
    clearTimeout(_timer);
    todas().then((ops) => { if (ops.length) _timer = setTimeout(enviar, 20000); });
  }

  function redibujar() {
    try {
      const v = (document.querySelector('.view.active') || {}).id || '';
      const fn = { 'v-misentregas': 'renderMisEntregas', 'v-panel': 'renderPanel', 'v-despachos': 'renderDespachos', 'v-cuadre': 'renderCuadre' }[v];
      if (fn && typeof window[fn] === 'function') window[fn]();
    } catch (e) {}
  }

  // Tras cargar los datos de la base (al entrar o al reconectar), lo que
  // sigue en la cola todavía no está allá: se vuelve a aplicar en pantalla.
  async function aplicarLocal() {
    const ops = await todas(); if (!ops.length) return;
    const camel = { estado_entrega: 'estadoEntrega', entrega_info: 'entregaInfo', preparacion: 'preparacion', eta_entrega: 'etaEntrega', fecha_entrega: 'fechaEntrega', nota_entrega: 'notaEntrega', orden_ruta: 'ordenRuta', piloto_id: 'pilotoId' };
    ops.forEach((op) => {
      try {
        if (op.tipo === 'doc') {
          const d = documentos.find((x) => x.id === op.id); if (!d) return;
          Object.keys(op.patch).forEach((k) => { if (camel[k]) d[camel[k]] = op.patch[k]; });
        } else if (op.tipo === 'parada' && typeof paradasRuta !== 'undefined') {
          const p = paradasRuta.find((x) => x.id === op.id); if (!p || typeof mapParadaRutaFromDB !== 'function') return;
          const m = mapParadaRutaFromDB({ ...op.row, id: op.id });
          ['hecha', 'hechaFecha', 'hechaInfo', 'ordenRuta'].forEach((k) => { p[k] = m[k]; });
        } else if (op.tipo === 'cobro' && typeof cobrosRuta !== 'undefined' && typeof mapCobroRutaFromDB === 'function') {
          if (!cobrosRuta.some((c) => c._colaKey === op.k)) { const c = mapCobroRutaFromDB({ ...op.row, id: -Date.now() }); c._colaKey = op.k; cobrosRuta.push(c); }
        }
      } catch (e) {}
    });
  }

  // ── Aviso en pantalla ──
  async function pintar() {
    const ops = await todas();
    window._colaN = ops.length; // lo usa la actualización automática para no recargar
    let el = document.getElementById('cola-aviso');
    if (!ops.length) { if (el) el.remove(); return; }
    if (!el) {
      el = document.createElement('div'); el.id = 'cola-aviso';
      el.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:14px;z-index:9998;background:#7A4A07;color:#fff;padding:9px 14px;border-radius:22px;font-size:12.5px;font-weight:600;box-shadow:0 6px 20px rgba(0,0,0,.25);display:block;text-align:center;width:max-content;max-width:calc(100% - 24px);line-height:1.35;cursor:pointer';
      el.onclick = () => enviar();
      document.body.appendChild(el);
    }
    const sinRed = typeof navigator !== 'undefined' && navigator.onLine === false;
    el.innerHTML = (sinRed ? '📶 Sin señal · ' : '⏳ ') + '<span>' + ops.length + ' cambio' + (ops.length !== 1 ? 's' : '') + ' guardado' + (ops.length !== 1 ? 's' : '') + ' en el teléfono' + (sinRed ? ': se envían solos al volver la señal' : ' · enviando… (tocá para reintentar)') + '</span>';
  }

  // ── Encolar (lo llaman las funciones de db.js cuando falla la red) ──
  const CAMPOS_ENTREGA = ['estado_entrega', 'entrega_info', 'preparacion', 'eta_entrega', 'fecha_entrega', 'nota_entrega', 'orden_ruta', 'piloto_id'];
  function encolar(tipo, datos) {
    if (!esRepartidor()) return false;
    let op;
    if (tipo === 'doc') {
      const patch = {}; CAMPOS_ENTREGA.forEach((k) => { if (datos.row[k] !== undefined) patch[k] = datos.row[k]; });
      op = { k: 'doc:' + datos.id, tipo, id: datos.id, patch, desc: 'Entrega ' + (datos.desc || datos.id) };
    } else if (tipo === 'evid') op = { k: 'evid:' + datos.row.documento_id, tipo, row: datos.row, desc: 'Firma/foto doc ' + datos.row.documento_id };
    else if (tipo === 'evidp') op = { k: 'evidp:' + datos.row.parada_id, tipo, row: datos.row, desc: 'Firma/foto parada ' + datos.row.parada_id };
    else if (tipo === 'parada') op = { k: 'par:' + datos.id, tipo, id: datos.id, row: datos.row, desc: 'Parada ' + (datos.row.titulo || datos.id) };
    else if (tipo === 'cobroU') op = { k: 'cobroU:' + datos.id, tipo, id: datos.id, row: datos.row, desc: 'Cobro ' + (datos.row.doc_num || datos.id) };
    else if (tipo === 'cobro') op = { k: datos.k, tipo, row: datos.row, desc: 'Cobro ' + (datos.row.doc_num || '') };
    else return false;
    poner(op);
    return true;
  }

  // ── Arranque ──
  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => { pintar(); setTimeout(enviar, 1500); });
    window.addEventListener('offline', () => { pintar(); });
    // Después de cada carga completa de datos: reaplicar y enviar.
    const envolver = () => {
      if (typeof cargarTodo !== 'function' || cargarTodo._conCola) return;
      const original = cargarTodo;
      const nuevo = async function () { const r = await original.apply(this, arguments); try { await aplicarLocal(); } catch (e) {} setTimeout(enviar, 1500); pintar(); return r; };
      nuevo._conCola = true;
      try { cargarTodo = nuevo; } catch (e) {}
      window.cargarTodo = nuevo;
    };
    envolver();
    window.colaEntregas = { encolar, enviar, todas, aplicarLocal, esErrorRed, esRepartidor, pintar };
    window.colaHayPendientes = async () => (await todas()).length > 0;
    setTimeout(() => { pintar(); programar(); }, 3000);
  }
})();
