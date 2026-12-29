// ============================================================
//  SEFE · realtime.js — SINCRONIZACIÓN EN VIVO
// ============================================================
//  Qué resuelve: antes había que dar F5 para ver lo que hacían
//  los demás. `cargarTodo()` sólo corre al entrar, así que los
//  arrays globales (documentos, clientes, productos…) se quedaban
//  congelados con la foto del momento del login.
//
//  Cómo lo resuelve: se suscribe a los cambios de Postgres por
//  websocket (Supabase Realtime). Cuando llega un cambio:
//      1. parcha el array global que corresponde
//      2. re-renderiza la vista activa, si ese cambio la afecta
//
//  Esto funciona porque cada vista de SEFE es una función pura
//  de "arrays → innerHTML" (renderDocs, renderCobros, …). No hay
//  estado escondido: con el array al día, un re-render basta.
//
//  ── REGLA DE ORO ────────────────────────────────────────────
//  Nunca re-renderizar encima de alguien que está trabajando.
//  Si hay un modal abierto o el cursor está dentro de un campo,
//  los cambios se acumulan y aparece la pastilla de "ver cambios"
//  en lugar de refrescar de golpe. En un sistema contable que los
//  números se muevan solos debajo del cursor es peor que el F5.
//
//  Este archivo es autocontenido: inyecta su propio CSS y su
//  propio HTML. Para integrarlo sólo hace falta:
//      <script src="realtime.js"></script>   (después de db.js)
//      iniciarRealtime()   al entrar
//      detenerRealtime()   al salir
// ============================================================

(function () {
  'use strict';

  // ============================================================
  //  1. QUÉ TABLA AFECTA A QUÉ VISTA
  // ============================================================
  //  `arr`       → devuelve el array global a parchar
  //  `map`       → convierte la fila de la base (snake_case) al
  //                objeto de la app (camelCase). Son los MISMOS
  //                mapeadores de db.js, para que no puedan divergir.
  //  `conservar` → campos que el evento NO trae y hay que rescatar
  //                del objeto local (ej: los abonos viven en otra
  //                tabla, no vienen dentro del documento).
  //  `vistas`    → qué vistas hay que re-renderizar si esto cambia.
  //
  //  Ojo con dos ausencias deliberadas en `vistas`:
  //    · 'reportes'    — un reporte es una foto de un momento; que
  //                      se recalcule solo mientras lo estás leyendo
  //                      es desconcertante. Se refresca al re-entrar.
  //    · 'nuevacompra' — es un formulario a medio llenar.
  // ============================================================
  const TABLAS = {

    // ── Documentos y su dinero ──────────────────────────────
    documentos: {
      arr: () => documentos,
      map: (f) => mapDocumentoFromDB(f, []),
      conservar: ['abonos'],
      // Identidad para reconocer la copia local sin id: hora de creación
      // (ms que pone el navegador) MÁS el cliente. Antes era solo `creada`:
      // si dos vendedores creaban un pedido en el mismo milisegundo, el
      // sync los confundía y una copia adoptaba el id del otro pedido →
      // al editar/facturar se sobrescribía la fila equivocada. Pidiendo
      // que también coincida el cliente, dos pedidos distintos ya no se
      // pueden confundir (sin romper el adoptar la propia copia, que sí
      // comparte hora y cliente con su fila real).
      identidad: ['creada', 'clienteId'],
      vistas: ['documentos', 'cobros', 'panel', 'despachos', 'misentregas', 'clientedet'],
    },
    // Los abonos NO son un array de primer nivel: viven dentro de
    // cada documento. Por eso van con `anidado` en vez de `arr`.
    abonos: {
      anidado: {
        padres: () => documentos,
        fk: 'documento_id',
        lista: 'abonos',
        map: (f) => mapAbonoFromDB(f),
        idLocal: '_id',
        identidad: ['registradoEl', 'monto'],
      },
      vistas: ['documentos', 'cobros', 'panel', 'clientedet', 'talonarios'],
    },

    // ── Catálogos ───────────────────────────────────────────
    clientes: {
      arr: () => clientes,
      map: mapClienteFromDB,
      vistas: ['clientes', 'clientedet', 'panel', 'cobros', 'pedido'],
    },
    productos: {
      arr: () => productos,
      map: mapProductoFromDB,
      vistas: ['inventario', 'panel', 'pedido'],
    },
    proveedores: {
      arr: () => proveedores,
      map: mapProveedorFromDB,
      vistas: ['proveedores', 'proveedordet', 'compras'],
    },
    categorias: {
      arr: () => categorias,
      map: mapCategoriaFromDB,
      idCampo: 'nombre', // esta tabla se identifica por nombre, no por id
      vistas: ['inventario'],
    },

    // ── Compras y pagos a proveedor ─────────────────────────
    compras: {
      arr: () => compras,
      map: (f) => mapCompraFromDB(f, []),
      conservar: ['abonos'],
      // Identidad para reconocer la copia local todavía sin confirmar (su id
      // es un correlativo del navegador, no sirve para comparar). Proveedor +
      // total + fecha: lo que fija el navegador al crearla.
      identidad: ['proveedorId', 'total', 'fecha'],
      vistas: ['compras', 'porpagar', 'panel', 'proveedordet'],
    },
    pagos_proveedor: {
      anidado: {
        padres: () => compras,
        fk: 'compra_id',
        lista: 'abonos',
        map: (f) => mapPagoProveedorFromDB(f),
        idLocal: '_id',
        identidad: ['registradoEl', 'monto'],
      },
      vistas: ['compras', 'porpagar', 'panel', 'proveedordet'],
    },

    // ── Cobros en ruta ──────────────────────────────────────
    cobros_ruta: {
      arr: () => cobrosRuta,
      map: mapCobroRutaFromDB,
      vistas: ['cobros', 'panel', 'despachos', 'cuadre', 'misentregas'],
    },

    // ── Bancos ──────────────────────────────────────────────
    cuentas_banco: {
      arr: () => cuentasBanco,
      map: mapCuentaBancoFromDB,
      vistas: ['bancos'],
    },
    movimientos_banco: {
      arr: () => movimientosBanco,
      map: mapMovimientoBancoFromDB,
      identidad: ['registradoEl', 'monto', 'cuentaId'],
      vistas: ['bancos', 'panel'],
    },

    // ── Talonarios de recibos ───────────────────────────────
    talonarios: {
      arr: () => talonarios,
      map: mapTalonarioFromDB,
      vistas: ['talonarios'],
    },
    recibos_anulados: {
      arr: () => recibosAnulados,
      map: mapReciboAnuladoFromDB,
      vistas: ['talonarios'],
    },

    // ── Módulos varios ──────────────────────────────────────
    recordatorios: {
      arr: () => recordatorios,
      map: mapRecordatorioFromDB,
      identidad: ['creado'],
      vistas: ['recordatorios', 'panel'],
    },
    cotizaciones: {
      arr: () => cotizaciones,
      map: mapCotizacionFromDB,
      identidad: ['creada', 'clienteId'],
      vistas: ['cotizaciones', 'panel'],
    },
    usuarios: {
      arr: () => usuarios,
      map: mapUsuarioFromDB,
      vistas: ['usuarios'],
    },
    vendedores: {
      arr: () => vendedores,
      // La app guarda la fila tal cual viene de la base.
      map: (f) => ({ id: f.id, nombre: f.nombre, activo: f.activo, creado: f.creado, empresa: f.empresa }),
      identidad: ['nombre', 'empresa'],
      vistas: ['usuarios', 'clientes', 'panel'],
    },

    // ── Despachos: paradas manuales de ruta ─────────────────
    //  Si logística agrega o mueve una parada, al piloto le aparece en
    //  Mis entregas y en su dashboard sin recargar.
    paradas_ruta: {
      arr: () => paradasRuta,
      map: mapParadaRutaFromDB,
      conservar: ['eta'],              // la hora estimada se calcula en el navegador
      identidad: ['titulo', 'pilotoId', 'creadaPor'],
      vistas: ['despachos', 'misentregas', 'panel', 'cuadre', 'evidencias'],
    },

    // ── Despachos: qué panel lleva cada piloto cada día ──────
    vehiculos_ruta: {
      arr: () => vehiculosRuta,
      map: mapVehiculoRutaFromDB,
      identidad: ['fecha', 'pilotoId'],
      vistas: ['despachos', 'misentregas', 'panel', 'cuadre', 'controles'],
    },

    // ── Tablas que no viven en un array normal (manejo propio) ──
    //  `propio(evento)` aplica el cambio y devuelve true si hay que redibujar.
    cuadres_ruta: {
      // Los cuadres cerrados se leen a pedido por día: se marca para releer.
      propio: () => {
        try { if (typeof _cuadresCargados !== 'undefined') _cuadresCargados = null; } catch (e) {}
        try { if (typeof _ppCuadre !== 'undefined') _ppCuadre = null; } catch (e) {}
        return true;
      },
      vistas: ['cuadre', 'panel'],
    },
    cuadre_notas: {
      // Notas del cuadre: se releen; si alguien está escribiendo la nota
      // general, no se redibuja (para no quitarle lo que escribe).
      propio: () => {
        try { if (typeof _cuadresCargados !== 'undefined') _cuadresCargados = null; } catch (e) {}
        const a = document.activeElement;
        return !(a && (a.id === 'cq-nota' || a.id === 'cqn-txt'));
      },
      vistas: ['cuadre'],
    },
    pedidos_web: {
      // Pedidos de la tienda en línea: se parcha la lista del módulo (si ya
      // se cargó) y se actualiza el contador del menú.
      propio: (ev) => {
        try {
          if (typeof _twPedidos !== 'undefined' && Array.isArray(_twPedidos)) {
            const id = (ev.new && ev.new.id) || (ev.old && ev.old.id);
            const i = _twPedidos.findIndex((x) => x.id === id);
            if (ev.eventType === 'DELETE') { if (i >= 0) _twPedidos.splice(i, 1); }
            else if (i >= 0) _twPedidos[i] = ev.new;
            else _twPedidos.unshift(ev.new);
          }
        } catch (e) {}
        try { if (typeof _twContarNuevos === 'function') _twContarNuevos(); } catch (e) {}
        return true;
      },
      vistas: ['tiendaweb'],
    },
    ajustes: {
      propio: (ev) => {
        if (typeof ajustes === 'undefined' || !ajustes) return false;
        const fila = ev.new && ev.new.clave ? ev.new : null;
        if (ev.eventType === 'DELETE') { if (ev.old && ev.old.clave) delete ajustes[ev.old.clave]; return true; }
        if (!fila) return false;
        let v = fila.valor; if (typeof v === 'string') { try { v = JSON.parse(v); } catch (e) {} }
        if (JSON.stringify(ajustes[fila.clave]) === JSON.stringify(v)) return false; // eco propio
        ajustes[fila.clave] = v;
        return true;
      },
      vistas: ['panel', 'plancompras', 'tiendaweb'],
    },
    roles: {
      // Un permiso cambiado en Usuarios → Permisos se aplica al instante
      // en las pantallas abiertas (menú incluido), sin cerrar sesión.
      propio: (ev) => {
        if (!ev.new || typeof aplicarFilaRol !== 'function') return false;
        aplicarFilaRol(ev.new);
        try { if (typeof aplicarPermisosUI === 'function') aplicarPermisosUI(); } catch (e) {}
        return true;
      },
      vistas: ['usuarios'],
    },

    // ── Auditoría ───────────────────────────────────────────
    //  Cada acción del sistema escribe acá, así que es la tabla
    //  más ruidosa. Aun así el costo es bajo: sólo re-renderiza
    //  si alguien tiene la vista de Auditoría abierta.
    auditoria: {
      arr: () => auditLog,
      map: mapAuditoriaFromDB,
      idCampo: 'seq',
      alFrente: true, // auditLog va del más nuevo al más viejo
      vistas: ['auditoria'],
    },
  };

  // Vista → función que la dibuja. Es el mismo mapa que usa go().
  const RENDERS = {
    panel: 'renderPanel',
    pedido: 'render',
    cotizaciones: 'renderCotizaciones',
    documentos: 'renderDocs',
    cobros: 'renderCobros',
    clientes: 'renderCli',
    clientedet: 'renderCliDet',
    recordatorios: 'renderRecordatorios',
    inventario: 'renderProd',
    compras: 'renderCompras',
    porpagar: 'renderPorPagar',
    bancos: 'renderBancos',
    proveedores: 'renderProveedores',
    proveedordet: 'renderProveedorDet',
    talonarios: 'renderTalonarios',
    usuarios: 'renderUsuarios',
    auditoria: 'renderAuditoria',
    despachos: 'renderDespachos',
    misentregas: 'renderMisEntregas',
    evidencias: 'renderEvidencias',
    cuadre: 'renderCuadre',
    plancompras: 'renderPlanCompras',
    facturassat: 'renderFacturasSAT',
    tiendaweb: 'renderTiendaWeb',
  };

  // ============================================================
  //  2. ESTADO INTERNO
  // ============================================================
  let canal = null;              // el canal de Supabase Realtime
  let activo = false;            // ¿está corriendo la sincronización?
  let estadoConexion = 'off';    // off | conectando | vivo | caido
  let huboCaida = false;         // ¿se perdió la conexión en algún momento?
  let resincronizando = false;   // candado para no resincronizar dos veces
  let vistasPendientes = new Set();
  let cambiosPendientes = 0;
  let temporizador = null;
  let reintento = null;
  let intentos = 0;
  let estableTimer = null;       // resetea el backoff solo si la conexión se mantiene
  let vigilante = null;
  let vigilanteAuth = null;      // escucha la renovación del token (RLS)
  let temporizadorResync = null; // espera a que la conexión se estabilice
  let ultimoResync = 0;          // para no recargar más de una vez por minuto

  // ============================================================
  //  3. HELPERS
  // ============================================================

  // ¿Qué vista está abierta ahora? (#v-documentos → 'documentos')
  function vistaActiva() {
    const el = document.querySelector('.view.active');
    return el ? el.id.replace(/^v-/, '') : null;
  }

  // Editores que viven DENTRO de una vista, no como modal.
  //
  // El de cotizaciones es el caso: "Nueva cotización" no es una
  // ventana aparte, es una sección de la misma pantalla que se
  // muestra y se esconde. Y lo PRIMERO que hace renderCotizaciones()
  // es esconderla — así que redibujar mientras alguien está armando
  // una cotización se la cierra y le borra todo lo cargado.
  //
  // Como no son modales, el chequeo de '.overlay.show' no los ve.
  // Si aparecen más pantallas con esta forma, se agregan acá.
  const EDITORES_EN_VISTA = ['cot-editor'];

  function hayEditorAbierto() {
    return EDITORES_EN_VISTA.some((id) => {
      const el = document.getElementById(id);
      if (!el || (el.style && el.style.display === 'none')) return false;
      // offsetParent vacío = escondido, él o alguno de sus padres.
      // Se usa != a propósito: si el entorno no sabe contestar
      // (undefined), se asume que NO hay editor abierto. Ante la duda
      // conviene redibujar de más y no dejar la pantalla congelada.
      return el.offsetParent != null;
    });
  }

  // ¿Podemos re-renderizar sin arruinarle el trabajo a alguien?
  // Devuelve el motivo del bloqueo, o null si hay vía libre.
  function motivoBloqueo() {
    // 1. Pestaña en segundo plano: no gastamos render, acumulamos.
    if (document.hidden) return 'oculta';
    // 2. Modal abierto (los dos tipos que usa SEFE).
    if (document.querySelector('.overlay.show, .doc-overlay.show')) return 'modal';
    // 3. Editor abierto dentro de la propia vista.
    if (hayEditorAbierto()) return 'editor';
    // 4. Cursor dentro de un campo: nadie escribe y ve cómo se le borra.
    const el = document.activeElement;
    if (el && /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && el.type !== 'hidden' && !el.readOnly) {
      return 'foco';
    }
    return null;
  }

  // Compara sólo las llaves que produce el mapeador. Sirve para
  // detectar el ECO: cuando vos guardás algo, Postgres te devuelve
  // tu propio cambio por el websocket. Si lo que llega es idéntico
  // a lo que ya tenemos, no hay nada que redibujar.
  function esIgual(local, nuevo) {
    if (!local) return false;
    for (const k in nuevo) {
      if (JSON.stringify(local[k]) !== JSON.stringify(nuevo[k])) return false;
    }
    return true;
  }

  // ¿Esta fila local todavía NO se guardó en la base?
  //
  // Cuando registrás algo, la app lo muestra al instante con una copia
  // local que aún no tiene id: el id se lo pone la base y llega después.
  // Los documentos usan un id negativo provisorio (-Date.now()); las
  // filas hijas (abonos, pagos) directamente no tienen _id todavía.
  function sinGuardar(fila, campoId) {
    const v = fila[campoId];
    // Sin id (null), con id provisorio negativo, O marcada `_nuevo` (todavía
    // no confirmó el guardado). Esto último cubre las copias con id temporal
    // POSITIVO, como las compras (id = correlativo del navegador).
    return v == null || (typeof v === 'number' && v < 0) || (fila && fila._nuevo === true);
  }

  // ¿Esta fila local es la MISMA que la que acaba de llegar de la base?
  //
  // Sirve para el caso que rompía: el aviso del websocket puede llegar
  // ANTES que la respuesta del guardado. En ese instante la copia local
  // no tiene id, así que buscarla por id no la encuentra y se agregaba
  // de nuevo — el registro aparecía duplicado, pero sólo en la pantalla
  // de quien lo creó.
  //
  // Se comparan campos que genera el propio navegador al crear el
  // registro (una marca de tiempo con milisegundos, el monto), así que
  // reconocen la copia sin depender de a qué hora llegó cada mensaje.
  function esElMismo(local, nuevo, campos) {
    if (!campos || !campos.length) return false;
    for (const c of campos) {
      if (nuevo[c] == null || local[c] == null) return false;
      if (!_mismoValor(local[c], nuevo[c])) return false;
    }
    return true;
  }
  // Compara el valor de un campo de identidad. Igual por texto, O — si ambos
  // son fechas/timestamps — por el MISMO instante. La base devuelve el
  // timestamp con distinto formato/precisión que el ISO del navegador
  // (ej. '...123Z' vs '...123456+00:00'), y compararlo como texto fallaba,
  // así que no reconocía la copia local y el registro se DUPLICABA hasta
  // recargar. Para un monto u otro número, el texto ya coincide (ambos
  // vienen mapeados como número) y no entra al parseo de fecha.
  function _mismoValor(a, b) {
    if (String(a) === String(b)) return true;
    const ta = Date.parse(a), tb = Date.parse(b);
    if (!isNaN(ta) && !isNaN(tb)) return ta === tb;
    return false;
  }

  // Busca la copia local sin guardar que corresponde a lo que llegó.
  function buscarCopiaLocal(lista, obj, campoId, identidad) {
    if (!identidad) return -1;
    return lista.findIndex((x) => sinGuardar(x, campoId) && esElMismo(x, obj, identidad));
  }

  // Igual que esIgual(), pero sin mirar el id.
  //
  // Cuando adoptamos una copia local, lo único que cambia es que ahora
  // tiene el id que le puso la base. En pantalla no cambió nada — y
  // redibujar de gusto tiene costo: en cotizaciones, por ejemplo,
  // cierra el editor abierto.
  function esIgualSalvoId(local, nuevo, campoId) {
    if (!local) return false;
    for (const k in nuevo) {
      if (k === campoId) continue;
      if (JSON.stringify(local[k]) !== JSON.stringify(nuevo[k])) return false;
    }
    return true;
  }

  // ============================================================
  //  4. APLICAR UN CAMBIO AL ESTADO LOCAL
  // ============================================================
  //  Devuelven true sólo si el estado realmente cambió, para no
  //  redibujar de gusto.

  // Tablas normales (un array de primer nivel).
  function aplicarPlano(cfg, evento) {
    const arr = cfg.arr();
    if (!Array.isArray(arr)) return false; // la app aún no arrancó
    const idCampo = cfg.idCampo || 'id';

    if (evento.eventType === 'DELETE') {
      // OJO: en un DELETE, Postgres sólo manda la llave primaria.
      const id = evento.old ? evento.old[idCampo] : null;
      if (id == null) return false;
      const i = arr.findIndex((x) => x[idCampo] === id);
      if (i < 0) return false;
      arr.splice(i, 1);
      return true;
    }

    const fila = evento.new;
    if (!fila || fila[idCampo] == null) return false;
    const obj = cfg.map(fila);
    const i = arr.findIndex((x) => x[idCampo] === fila[idCampo]);

    if (i < 0) {
      // Antes de darla por nueva: ¿es la copia local que acabamos de
      // crear y todavía no tenía id? Si es así se adopta, NO se agrega
      // de nuevo. Sin esto, quien registra algo lo ve duplicado en su
      // pantalla mientras los demás lo ven bien.
      const j = buscarCopiaLocal(arr, obj, idCampo, cfg.identidad);
      if (j >= 0) {
        (cfg.conservar || []).forEach((k) => { obj[k] = arr[j][k]; });
        // Si lo único que cambió fue el id, en pantalla no hay nada
        // nuevo: se adopta pero NO se pide redibujar.
        const soloElId = esIgualSalvoId(arr[j], obj, idCampo);
        arr.splice(j, 1, obj);
        return !soloElId;
      }
      // Fila nueva de verdad. `alFrente` es para auditLog, que va al revés.
      if (cfg.alFrente) arr.unshift(obj);
      else arr.push(obj);
      return true;
    }

    // Rescatar lo que el evento no trae (ej: los abonos del documento).
    (cfg.conservar || []).forEach((k) => { obj[k] = arr[i][k]; });
    if (esIgual(arr[i], obj)) return false; // eco de un cambio propio
    arr.splice(i, 1, obj);
    return true;
  }

  // Tablas hijas (abonos dentro de documentos, pagos dentro de compras).
  function aplicarAnidado(cfg, evento) {
    const padres = cfg.padres();
    if (!Array.isArray(padres)) return false;
    const fila = evento.eventType === 'DELETE' ? evento.old : evento.new;
    if (!fila || fila.id == null) return false;

    // Buscar el padre por la llave foránea…
    let padre = fila[cfg.fk] != null ? padres.find((p) => p.id === fila[cfg.fk]) : null;
    // …y si el DELETE no la trajo (Postgres manda sólo la PK),
    // buscar al padre que tenga a este hijo en su lista.
    if (!padre) {
      padre = padres.find((p) => (p[cfg.lista] || []).some((x) => x[cfg.idLocal] === fila.id));
    }
    if (!padre) return false;

    if (!Array.isArray(padre[cfg.lista])) padre[cfg.lista] = [];
    const lista = padre[cfg.lista];
    const i = lista.findIndex((x) => x[cfg.idLocal] === fila.id);

    if (evento.eventType === 'DELETE') {
      if (i < 0) return false;
      lista.splice(i, 1);
      return true;
    }
    const obj = cfg.map(fila);
    if (i < 0) {
      // Igual que en las tablas normales: puede ser la copia local que
      // se creó recién y todavía no tenía _id. Este es el caso que hacía
      // aparecer los pagos a proveedor duplicados.
      const j = buscarCopiaLocal(lista, obj, cfg.idLocal, cfg.identidad);
      if (j >= 0) {
        const soloElId = esIgualSalvoId(lista[j], obj, cfg.idLocal);
        lista.splice(j, 1, obj);
        return !soloElId;
      }
      lista.push(obj);
      return true;
    }
    if (esIgual(lista[i], obj)) return false;
    lista.splice(i, 1, obj);
    return true;
  }

  // Punto de entrada de todo evento que llega por el websocket.
  function alCambio(tabla, evento) {
    const cfg = TABLAS[tabla];
    if (!cfg) return;
    let cambio = false;
    try {
      cambio = cfg.propio ? cfg.propio(evento) : (cfg.anidado ? aplicarAnidado(cfg.anidado, evento) : aplicarPlano(cfg, evento));
    } catch (e) {
      console.error('[realtime] error aplicando cambio de ' + tabla, e);
      return;
    }
    if (!cambio) return;
    cfg.vistas.forEach((v) => vistasPendientes.add(v));
    cambiosPendientes++;
    programarRefresco();
  }

  // ============================================================
  //  5. REFRESCO DE PANTALLA
  // ============================================================

  // Agrupamos los cambios que llegan juntos (guardar un documento
  // dispara varios eventos) y redibujamos una sola vez.
  function programarRefresco() {
    clearTimeout(temporizador);
    temporizador = setTimeout(intentarRefrescar, 400);
  }

  function intentarRefrescar() {
    if (!cambiosPendientes) return;
    if (motivoBloqueo()) { mostrarPastilla(); return; } // esperamos a que se libere
    refrescarYa();
  }

  function refrescarYa() {
    const v = vistaActiva();
    if (v && vistasPendientes.has(v)) {
      const fn = RENDERS[v];
      if (fn && typeof window[fn] === 'function') {
        try { window[fn](); }
        catch (e) { console.error('[realtime] falló ' + fn + '()', e); }
      }
    }
    vistasPendientes.clear();
    cambiosPendientes = 0;
    ocultarPastilla();
  }

  // ============================================================
  //  6. INTERFAZ — pastilla de cambios + indicador de conexión
  // ============================================================

  function montarUI() {
    if (document.getElementById('rt-estilos')) return;

    const css = document.createElement('style');
    css.id = 'rt-estilos';
    css.textContent = `
      .rt-pastilla{position:fixed;top:78px;left:50%;transform:translateX(-50%) translateY(-14px);
        display:none;align-items:center;gap:9px;background:var(--green);color:#fff;
        padding:9px 15px;border-radius:22px;box-shadow:var(--shadow-lg);font-size:12.5px;
        font-weight:600;cursor:pointer;z-index:150;opacity:0;
        transition:opacity .25s,transform .25s cubic-bezier(.2,.85,.3,1)}
      .rt-pastilla.show{display:flex;opacity:1;transform:translateX(-50%) translateY(0)}
      .rt-pastilla:hover{background:var(--green-700)}
      .rt-pastilla svg{width:14px;height:14px;stroke:currentColor;stroke-width:2.2;fill:none}
      .rt-pastilla .rt-n{background:var(--lime);color:var(--green);border-radius:11px;
        padding:1px 7px;font-size:11px;font-weight:700}
      .rt-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0;
        background:var(--muted-2);transition:background .3s}
      .rt-dot.vivo{background:var(--ok)}
      .rt-dot.conectando{background:var(--warn);animation:rt-late 1.4s infinite}
      .rt-dot.caido{background:var(--danger)}
      @keyframes rt-late{0%,100%{opacity:1}50%{opacity:.25}}
      .rt-conn{display:inline-flex;align-items:center;gap:6px;font-size:11px;
        font-weight:600;color:var(--muted)}
      /* En pantalla chica se esconde sólo el TEXTO ("En vivo"), nunca el
         puntito. Antes acá decía '.rt-conn span', que agarraba los dos
         y dejaba al celular sin ningún indicador de conexión. */
      @media(max-width:600px){.rt-conn #rt-conn-txt{display:none}.rt-pastilla{top:64px}}
    `;
    document.head.appendChild(css);

    // Pastilla "hay cambios nuevos"
    const p = document.createElement('button');
    p.className = 'rt-pastilla';
    p.id = 'rt-pastilla';
    p.onclick = refrescarYa;
    document.body.appendChild(p);

    // Puntito de conexión, junto al badge de rol en la barra de arriba
    const badge = document.getElementById('role-badge');
    if (badge && badge.parentNode && !document.getElementById('rt-conn')) {
      const c = document.createElement('div');
      c.className = 'rt-conn';
      c.id = 'rt-conn';
      c.innerHTML = '<span class="rt-dot" id="rt-dot"></span><span id="rt-conn-txt"></span>';
      badge.parentNode.insertBefore(c, badge);
    }
  }

  function mostrarPastilla() {
    const p = document.getElementById('rt-pastilla');
    if (!p || !cambiosPendientes) return;
    const n = cambiosPendientes;
    p.innerHTML =
      '<svg viewBox="0 0 24 24"><path d="M21 2v6h-6"/><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/>' +
      '<path d="M3 22v-6h6"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/></svg>' +
      '<span>' + (n === 1 ? 'Hay un cambio nuevo' : 'Hay cambios nuevos') + '</span>' +
      '<span class="rt-n">' + (n > 99 ? '99+' : n) + '</span>';
    p.classList.add('show');
  }

  function ocultarPastilla() {
    const p = document.getElementById('rt-pastilla');
    if (p) p.classList.remove('show');
  }

  // Pintado del indicador con "anti-parpadeo": el estado interno (estadoConexion)
  // siempre es exacto, pero el TEXTO/color visible no baja a "Conectando…/Sin
  // conexión" por cortes breves. Si la conexión flapea (cae y vuelve en pocos
  // segundos), el indicador se queda en "En vivo" y no titila. Solo muestra el
  // corte si se mantiene caído más de unos segundos.
  let _visEstado = 'off';
  let _visTimer = null;
  const _GRACIA_VIS = 6000;   // cuánto esperar antes de mostrar un corte
  function _pintarVisual(estado) {
    const dot = document.getElementById('rt-dot');
    const txt = document.getElementById('rt-conn-txt');
    if (!dot) return;
    dot.className = 'rt-dot ' + (estado === 'off' ? '' : estado);
    const etiquetas = { vivo: 'En vivo', conectando: 'Conectando…', caido: 'Sin conexión', off: '' };
    if (txt) txt.textContent = etiquetas[estado] || '';
    _visEstado = estado;
  }
  function pintarConexion(estado) {
    estadoConexion = estado;                 // estado interno: siempre exacto
    clearTimeout(_visTimer); _visTimer = null;
    // Subir a "En vivo" (o apagar) es inmediato.
    if (estado === 'vivo' || estado === 'off') { _pintarVisual(estado); return; }
    // Bajar desde "En vivo": esperar la gracia. Si vuelve a "vivo" antes, no se
    // muestra el corte (sin parpadeo). Si ya no estaba en vivo, mostrar normal.
    if (_visEstado === 'vivo') {
      _visTimer = setTimeout(() => { _visTimer = null; if (estadoConexion !== 'vivo') _pintarVisual(estadoConexion); }, _GRACIA_VIS);
    } else {
      _pintarVisual(estado);
    }
  }

  // ============================================================
  //  7. RESINCRONIZACIÓN
  // ============================================================
  //  ── POR QUÉ NO SE RECARGA EN CADA RECONEXIÓN ────────────────
  //  resincronizar() baja las 18 tablas COMPLETAS, incluida toda la
  //  auditoría. Es caro.
  //
  //  Si la conexión está inestable y reconecta tres veces en veinte
  //  segundos, eso serían tres descargas completas seguidas — y esa
  //  carga es justamente lo que provoca el siguiente corte. Se
  //  retroalimenta y el sistema se arrastra.
  //
  //  Por eso: se espera a que la conexión se quede QUIETA unos
  //  segundos, y no se recarga más de una vez por minuto. Si sigue
  //  inestable, se deja para cuando se calme.
  const ESPERA_RESYNC = 4000;        // que la conexión se estabilice
  const MINIMO_ENTRE_RESYNC = 60000; // no más de una recarga por minuto

  function programarResincronizacion() {
    clearTimeout(temporizadorResync);
    temporizadorResync = setTimeout(() => {
      temporizadorResync = null;
      if (!activo) return;
      // ¿Volvió a caerse mientras esperábamos? Que se estabilice primero.
      if (estadoConexion !== 'vivo') { huboCaida = true; return; }
      const desde = Date.now() - ultimoResync;
      if (ultimoResync && desde < MINIMO_ENTRE_RESYNC) {
        console.log('[realtime] recarga omitida: ya hubo una hace ' + Math.round(desde / 1000) + 's');
        return;
      }
      ultimoResync = Date.now();
      resincronizar('reconexión');
    }, ESPERA_RESYNC);
  }

  //  Si el websocket se cae (wifi, laptop dormida, túnel), los
  //  eventos de ese hueco se pierden PARA SIEMPRE — no hay forma
  //  de pedirlos después. Así que al volver, recargamos todo.
  //  Con los volúmenes actuales sale más barato que llevar un
  //  registro de "qué me perdí".
  async function resincronizar(motivo) {
    if (resincronizando || typeof cargarTodo !== 'function') return;
    // NO recargar encima de alguien que está trabajando: una cotización abierta,
    // un recordatorio/seguimiento en un modal, o el cursor dentro de un campo.
    // Recargar cierra el formulario y le borra lo que estaba haciendo. Si hay
    // trabajo en curso, esperamos y reintentamos hasta que quede libre.
    // ('oculta' = pestaña en segundo plano; ahí sí conviene recargar.)
    const bloqueo = motivoBloqueo();
    if (bloqueo && bloqueo !== 'oculta') {
      console.log('[realtime] resync diferido: ' + bloqueo);
      clearTimeout(temporizadorResync);
      temporizadorResync = setTimeout(() => {
        temporizadorResync = null;
        if (activo && estadoConexion === 'vivo') resincronizar('reintento');
      }, 5000);
      return;
    }
    resincronizando = true;
    console.log('[realtime] resincronizando (' + motivo + ')');
    try {
      const ok = await cargarTodo();
      if (ok) {
        recalcularCorrelativos();
        const v = vistaActiva();
        const fn = v && RENDERS[v];
        if (fn && typeof window[fn] === 'function') {
          try { window[fn](); } catch (e) { console.error('[realtime] render tras resync', e); }
        }
        vistasPendientes.clear();
        cambiosPendientes = 0;
        ocultarPastilla();
      }
    } catch (e) {
      console.error('[realtime] falló la resincronización', e);
    } finally {
      resincronizando = false;
    }
  }

  // Los contadores de correlativos se calculan en el cliente con
  // max(id)+1, así que después de recargar hay que recalcularlos.
  //
  // NOTA: esto es un parche, no la solución. Calcular correlativos
  // en el navegador significa que dos personas creando un pedido a
  // la vez pueden sacar el MISMO número. La solución de verdad es
  // una secuencia de Postgres. Queda pendiente.
  function recalcularCorrelativos() {
    const max = (a, campo) => (Array.isArray(a) ? a.reduce((m, x) => Math.max(m, x[campo] || 0), 0) : 0) + 1;
    try { cliN = max(clientes, 'id'); } catch (e) {}
    try { prodN = max(productos, 'id'); } catch (e) {}
    try { corr = max(documentos, 'numero'); } catch (e) {}
    try { cotN = max(cotizaciones, 'numero'); } catch (e) {}
    try { compN = max(compras, 'id'); } catch (e) {}
    try { usrN = max(usuarios, 'id'); } catch (e) {}
    try { pilN = max(pilotos, 'id'); } catch (e) {}
    try { vendN = max(vendedores, 'id'); } catch (e) {}
    try { cobroRutaN = max(cobrosRuta, 'id'); } catch (e) {}
    try { provN = max(proveedores, 'id'); } catch (e) {}
  }

  // ============================================================
  //  8. CONEXIÓN
  // ============================================================

  function conectar() {
    if (typeof sb === 'undefined' || !sb.channel) {
      console.warn('[realtime] Supabase no está disponible');
      return;
    }
    desconectarCanal();
    pintarConexion('conectando');

    // Pasarle al websocket la credencial de la sesión ANTES de
    // suscribirse.
    //
    // Con RLS activo el servidor tiene que saber quién sos para
    // decidir qué cambios puede mandarte. Si el websocket sale sin
    // credencial, para la base es un visitante anónimo — que desde
    // hoy no tiene permiso para nada — así que rechaza la suscripción,
    // se reintenta, vuelve a fallar, y el indicador queda parpadeando
    // entre "En vivo" y "Conectando…" sin parar.
    ponerCredencial().then(() => {
      if (!activo) return;

      // Un solo canal con todas las suscripciones: más liviano que
      // abrir un canal por tabla.
      canal = sb.channel('sefe-live');
      Object.keys(TABLAS).forEach((tabla) => {
        canal.on('postgres_changes', { event: '*', schema: 'public', table: tabla },
          (payload) => alCambio(tabla, payload));
      });

      canal.subscribe((estado) => {
        if (estado === 'SUBSCRIBED') {
          pintarConexion('vivo');
          // Solo resetear el contador de reintentos si la conexión se MANTIENE
          // estable un rato. Si vuelve a caerse antes, el backoff sigue creciendo
          // (2s, 4s, 8s…) en vez de martillar cada 2s (que es lo que parpadeaba).
          clearTimeout(estableTimer);
          estableTimer = setTimeout(() => { if (estadoConexion === 'vivo') intentos = 0; }, 12000);
          if (huboCaida) { huboCaida = false; programarResincronizacion(); }
        } else if (estado === 'CHANNEL_ERROR' || estado === 'TIMED_OUT' || estado === 'CLOSED') {
          if (!activo) return;
          clearTimeout(estableTimer);
          huboCaida = true;
          pintarConexion('caido');
          reconectarConEspera();
        }
      });
    });
  }

  // Le entrega al websocket el token de la sesión actual.
  function ponerCredencial() {
    try {
      if (typeof sb === 'undefined' || !sb.auth || !sb.auth.getSession) return Promise.resolve();
      return sb.auth.getSession().then(({ data }) => {
        const token = data && data.session && data.session.access_token;
        if (token && sb.realtime && sb.realtime.setAuth) {
          try { sb.realtime.setAuth(token); } catch (e) {}
        }
      }).catch(() => {});
    } catch (e) { return Promise.resolve(); }
  }

  // Reintento con espera creciente: 2s, 4s, 8s… hasta 30s.
  function reconectarConEspera() {
    if (!activo || reintento) return;
    const espera = Math.min(2000 * Math.pow(2, intentos), 30000);
    intentos++;
    reintento = setTimeout(() => { reintento = null; if (activo) conectar(); }, espera);
  }

  function desconectarCanal() {
    if (canal) {
      try { sb.removeChannel(canal); } catch (e) {}
      canal = null;
    }
  }

  // ============================================================
  //  9. ARRANQUE Y PARADA
  // ============================================================

  // Con RLS activo, el websocket manda el token de la sesión para
  // saber qué filas te puede entregar. Ese token vence cada tanto y
  // se renueva solo — pero si no le avisamos a Realtime, se queda con
  // el viejo y DEJA DE RECIBIR EN SILENCIO, que es el peor modo de
  // fallar: todo se ve bien y los datos están viejos.
  function seguirElToken() {
    if (typeof sb === 'undefined' || !sb.auth || !sb.auth.onAuthStateChange) return;
    try {
      const { data } = sb.auth.onAuthStateChange((evento, sesion) => {
        if (!activo) return;
        if (evento === 'TOKEN_REFRESHED' || evento === 'SIGNED_IN') {
          try { sb.realtime.setAuth(sesion && sesion.access_token); } catch (e) {}
        }
      });
      vigilanteAuth = data && data.subscription ? data.subscription : null;
    } catch (e) { /* si la versión de supabase-js no lo soporta, ella sola se encarga */ }
  }

  function iniciarRealtime() {
    if (activo) return;
    activo = true;
    montarUI();
    seguirElToken();
    conectar();

    // Reintenta el refresco pendiente cuando se libera el bloqueo
    // (se cerró el modal, se salió del campo). Barato y sin sorpresas.
    clearInterval(vigilante);
    vigilante = setInterval(() => {
      if (cambiosPendientes && !motivoBloqueo()) refrescarYa();
    }, 1200);

    window.addEventListener('online', alVolverInternet);
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    console.log('[realtime] sincronización en vivo activada');
  }

  function detenerRealtime() {
    activo = false;
    desconectarCanal();
    if (vigilanteAuth) { try { vigilanteAuth.unsubscribe(); } catch (e) {} vigilanteAuth = null; }
    clearTimeout(temporizadorResync);
    temporizadorResync = null;
    clearTimeout(estableTimer);
    clearInterval(vigilante);
    clearTimeout(temporizador);
    clearTimeout(reintento);
    reintento = null;
    vistasPendientes.clear();
    cambiosPendientes = 0;
    ocultarPastilla();
    pintarConexion('off');
    window.removeEventListener('online', alVolverInternet);
    document.removeEventListener('visibilitychange', alCambiarVisibilidad);
  }

  function alVolverInternet() {
    if (!activo) return;
    huboCaida = true;
    intentos = 0;
    conectar();
  }

  // Al volver a la pestaña: si el canal no está vivo, reconectar.
  // Si sí lo está pero se acumularon cambios, mostrarlos.
  function alCambiarVisibilidad() {
    if (!activo || document.hidden) return;
    if (estadoConexion !== 'vivo') { intentos = 0; conectar(); }
    else if (cambiosPendientes && !motivoBloqueo()) refrescarYa();
  }

  // ============================================================
  //  10. API PÚBLICA
  // ============================================================
  window.iniciarRealtime = iniciarRealtime;
  window.detenerRealtime = detenerRealtime;
  window.resincronizarRealtime = resincronizar;
  // Para diagnosticar desde la consola del navegador:
  window._realtime = {
    estado: () => ({ activo, conexion: estadoConexion, pendientes: cambiosPendientes,
                     vistas: [...vistasPendientes], bloqueo: motivoBloqueo(),
                     reintentos: intentos, recargaPendiente: !!temporizadorResync,
                     segundosDesdeUltimaRecarga: ultimoResync ? Math.round((Date.now()-ultimoResync)/1000) : null }),
    tablas: () => Object.keys(TABLAS),
  };
})();
