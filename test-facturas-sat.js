// ============================================================
//  SEFE · test-facturas-sat.js — PANTALLA "FACTURAS SAT"
// ============================================================
//  Cómo se corre:   node test-facturas-sat.js
//  Necesita Playwright + Chromium. No toca la base ni la SAT: simula ambas.
// ============================================================
const http = require('http'), fs = require('fs'), path = require('path');
const RAIZ = __dirname, FOTO = process.env.FOTO || '';
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
const { chromium } = require('playwright');
let fallos = 0, n = 0;
const ok = (t, c, e) => { n++; if (!c) fallos++; console.log((c ? '  ✓ ' : '  ✗ ') + t + (c ? '' : '  → ' + JSON.stringify(e))); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(RAIZ, decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '') || 'index.html'); if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: FOTO ? 2 : 1 })).newPage();
  const errs = [], pedidos = []; p.on('pageerror', e => errs.push(e.message));
  let estado = { SEFE: {}, LAML: {} };
  await p.route(/supabase\.co|googleapis|gstatic|openrouteservice/, r => r.abort());
  await p.route(/onrender\.com/, async r => {
    const q = r.request(), ruta = new URL(q.url()).pathname, cab = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cab });
    const d = q.postDataJSON && q.postData() ? q.postDataJSON() : null; pedidos.push({ ruta, d, auth: q.headers().authorization });
    const j = (x, status = 200) => r.fulfill({ status, headers: cab, contentType: 'application/json', body: JSON.stringify(x) });
    if (ruta === '/api/sat/estado') return j({ automatica: true, empresas: ['SEFE', 'LAML'].map(empresa => ({ empresa, conectada: false, ...estado[empresa] })) });
    if (ruta === '/api/sat/conectar' && d.clave === 'mala') { estado.SEFE = { estado: 'rechazada', mensaje: 'La SAT no aceptó el ingreso: <b>x</b>' }; return j({ ok: false, tipo: 'rechazada', error: estado.SEFE.mensaje }); }
    if (ruta === '/api/sat/detalle') return j(d.id === 2 ? { ok: true, detalle: { items: [{ linea: 1, cantidad: 2, unidad: 'CJ', descripcion: 'Papel <i>x</i>', precio: 750.25, descuento: 0, total: 1500.5 }] } } : { ok: false, tipo: 'detalle', error: 'La SAT no entregó <b>el detalle</b>' });
    if (/conectar|importar/.test(ruta)) { estado.SEFE = { conectada: true, estado: 'conectada', usuario: '•••678', ultimoOk: '2026-12-29T03:00:00Z' }; return j({ ok: true, total: 2, desde: '2026-11-29', hasta: '2026-12-29' }); }
    return j({ error: 'no' }, 404);
  });
  await p.goto('http://localhost:' + srv.address().port + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(10000);
  await p.evaluate(() => {
    window._aud = []; logAudit = (a, d) => window._aud.push(a + ' ' + d);
    const fac = (id, serie, numero, fecha, nit_emisor, nombre_emisor, total, o) => ({ id, serie, numero, fecha, nit_emisor, nombre_emisor, moneda: 'GTQ', total, anulada: false, tipo_dte: 'FACT', iva: '10.5', grupo: null, compra_id: null, ...o });
    const filas = [
      fac(2, '4179E18C', '547636729', '2026-12-20', '99', 'Papelera <i>Uno</i>', 1500.5),
      fac(1, '997F4BF8', '2516666008', '2026-12-18', '88', 'Gasolinera Dos', 300, { anulada: true }),
      fac(3, 'AAAAAAA3', '333', '2026-12-17', '99', 'Papelera <i>Uno</i>', 200),
      fac(4, 'AAAAAAA4', '444', '2026-12-16', '77', 'Seguros "Tres"', 50),
      fac(5, 'AAAAAAA5', '555', '2026-12-15', '99', 'Papelera <i>Uno</i>', 900)];
    window._esc = [];
    const c = (id, o) => ({ id, proveedorId: 41, proveedorNombre: 'Papelera <i>Uno</i>', items: [], total: 0, fecha: '2026-12-17T18:00:00Z', estadoRecepcion: 'recibida', facturada: true, docProv: '', abonos: [], empresa: 'SEFE', ...o });
    proveedores = [{ id: 41, nombre: 'Papelera', diasCredito: 30, empresa: 'SEFE' }]; movimientosBanco = []; cuentasBanco = [];
    compras = [c(901, { total: 1400.5, docProv: '4179e18c-547636729' }), c(902, { total: 200, facturada: false }), c(903, { total: 7, docProv: 'CCCCCCCC-1', empresa: 'LAML' })];
    sb.from = tabla => { const q = { select: () => q, eq: (k, v) => { q[k] = v; return q; }, order: () => q, limit: () => q,
      upsert: (d, o) => { window._esc.push(['upsert', tabla, d, o]); return q; }, update: d => { q._u = ['update', tabla, d]; window._esc.push(q._u); return q; }, in: (k, v) => { q._in = v; if (q._u) q._u.push(v); return q; },
      then: a => Promise.resolve({ data: q._in ? q._in.map(id => ({ id })) : tabla === 'sat_facturas' && (q.empresa === 'SEFE' || q.id) ? filas : [] }).then(a) }; return q; };
    sb.auth.getSession = async () => ({ data: { session: { access_token: 'tok' } } });
    currentRole = 'admin'; currentUser = 'Prueba'; empresaActiva = 'SEFE';
    document.querySelectorAll('.login,#login,#login-screen').forEach(x => { x.style.display = 'none'; });
    document.getElementById('app-layout').style.display = '';
    aplicarPermisosUI(); go('facturassat');
  });
  await p.waitForSelector('#sat-tabla table');
  const txt = () => p.innerText('#sat-body');
  ok('muestra las 2 empresas y las facturas', /SEFE/.test(await txt()) && /LAML/.test(await txt()) && /4179E18C-547636729/.test(await txt()));
  ok('el nombre del proveedor no se interpreta como HTML', /Papelera <i>Uno<\/i>/.test(await txt()));
  ok('por revisar: monto distinto, falta y sin clasificar', /Por revisar \(4\)/.test(await txt()) && /Monto distinto/.test(await txt()) && /−Q ?100\.00/.test(await txt()) && /Falta registrar/.test(await txt()) && /Sin clasificar/.test(await txt()), await txt());
  await p.evaluate(() => { const f = _satFacturas.filas.find(z => z.id === 2); f.uuid = '4179E18C-20A4-4C69-A000-000000000001'; f.nit_receptor = '555'; f.crudo = { fechaEmision: '2026-12-20T14:35:00', totalIva: '160.77', impuestoPetroleo: 12.5, impuestoTabaco: 0, nombreReceptor: 'Mi <b>Empresa</b>', nombreCertificador: 'Certi, S.A.', nombreEstablecimiento: 'Sucursal Sur' }; compras[0].items = [{ nombre: 'Servilleta <u>x</u>', cantidad: 3 }]; });
  await p.click('tr:has-text("4179E18C") >> text=Ver'); await p.waitForSelector('#ov.show');
  const det = await p.innerText('#m-body');
  ok('ver factura: datos, IVA y otros impuestos', /Factura/.test(det) && /14:35/.test(det) && /Q ?160\.77/.test(det) && /petróleo/.test(det) && !/Tabaco/.test(det) && /Sucursal Sur/.test(det) && /Vigente/.test(det), det);
  await p.click('#sat-traer'); await p.waitForFunction(() => !document.getElementById('sat-traer'));
  const pr = await p.innerText('#sat-productos');
  ok('traer detalle: muestra lo que cobró el proveedor', /Papel <i>x<\/i>/.test(pr) && /2 CJ × Q ?750\.25/.test(pr) && /Q ?1,500\.50/.test(pr) && pedidos.some(x => x.ruta === '/api/sat/detalle' && x.d.id === 2), pr);
  if (FOTO) await (await p.$('#m-body')).screenshot({ path: FOTO.replace('.png', '-det.png') });
  ok('ver factura: la compara con la compra y sus productos', /Monto distinto/.test(det) && /3 × Servilleta <u>x<\/u>/.test(det) && /Mi <b>Empresa<\/b>/.test(det), det);
  ok('ver factura: enlace oficial de la SAT con monto exacto', await p.evaluate(() => { const u = new URL(document.querySelector('#m-body a[target=_blank]').href); return u.host === 'felpub.c.sat.gob.gt' && u.searchParams.get('monto') === '1500.50' && u.searchParams.get('receptor') === '555' && u.searchParams.get('emisor') === '99'; }));
  ok('ver factura: es solo lectura', await p.evaluate(() => getComputedStyle(document.getElementById('m-save')).display === 'none' && !window._esc.length));
  if (FOTO) { await p.waitForTimeout(500); await p.screenshot({ path: FOTO.replace('.png', '-ver.png') }); }
  await p.evaluate(() => closeMod());
  await p.click('text=Registrar en CMP-');
  ok('registrar: abre la factura de la compra con número y fecha de la SAT', await p.inputValue('#fp-doc') === 'AAAAAAA3-333' && await p.inputValue('#fp-fecha') === '2026-12-17');
  await p.evaluate(() => closeMod());
  await p.selectOption('tr:has-text("AAAAAAA4") select', 'gasto:seguros'); await p.waitForTimeout(200);
  ok('clasificar guarda el grupo del proveedor y lo saca de pendientes', /Por revisar \(3\)/.test(await txt()) && /Gastos \(1\)/.test(await txt()) && await p.evaluate(() => { const e = window._esc[0]; return e[1] === 'sat_proveedores' && e[2].nit === '77' && e[2].grupo === 'gasto' && e[2].categoria === 'seguros' && e[2].empresa === 'SEFE'; }), await txt());
  await p.click('tr:has-text("AAAAAAA5") button:has-text("Vincular")');
  await p.selectOption('#sat-compra', '901'); await p.click('#m-save'); await p.waitForTimeout(200);
  ok('vincular solo cambia el vínculo de la factura', await p.evaluate(() => { const e = window._esc[1]; return e[1] === 'sat_facturas' && JSON.stringify(e[2]) === '{"compra_id":901}' && !compras.some(c => c.docProv === 'AAAAAAA5-555'); }));
  await p.evaluate(() => { _satFacturas.filas.find(f => f.id === 5).compra_id = null; _satRefrescar(); });
  await p.click('tr:has-text("AAAAAAA5") button:has-text("Crear compra")');
  ok('crear compra: llena proveedor y fecha, sin guardar nada', await p.inputValue('#co-prov') === '41' && await p.inputValue('#co-fecha') === '2026-12-15' && await p.evaluate(() => compras.length === 3));
  await p.evaluate(() => go('facturassat')); await p.waitForSelector('#sat-tabla table');
  await p.evaluate(() => { _satGrupos['77'] = 'gasto'; _satCats['77'] = 'seguros'; window._esc.length = 0; satVer(5); });
  await p.click('#sat-traer'); await p.waitForFunction(() => /no entregó/.test(document.getElementById('sat-traer-msg').textContent));
  ok('si la SAT no lo entrega: lo dice y deja reintentar', await p.evaluate(() => /<b>el detalle/.test(document.getElementById('sat-traer-msg').textContent) && !document.getElementById('sat-traer').disabled));
  await p.waitForSelector('#m-body select'); await p.selectOption('#m-body select', 'gasto:oficina'); await p.waitForTimeout(200); await p.evaluate(() => closeMod());
  ok('una sola factura: cambia esa y no el proveedor', await p.evaluate(() => { const e = window._esc; return e.length === 1 && e[0][1] === 'sat_facturas' && JSON.stringify(e[0][2]) === '{"grupo":"gasto","categoria":"oficina"}' && _satFila(5).categoria === 'oficina' && _satFila(3).grupo !== 'gasto'; }));
  await p.click('button:has-text("Gastos (")');
  ok('gastos: resumen por categoría con su total', /Seguros\s*Q ?50\.00\s*1 factura · 5%/.test(await txt()) && /Insumos de oficina\s*Q ?900\.00\s*1 factura · 95%/.test(await txt()) && /Total en gastos: Q ?950\.00/.test(await txt()), await txt());
  if (FOTO) { await p.waitForTimeout(4600); await (await p.$('#sat-tabla')).screenshot({ path: FOTO.replace('.png', '-gastos.png') }); }
  await p.click('#sat-tabla button[aria-pressed]:has-text("Seguros")');
  ok('tocar una categoría filtra la tabla y el Excel', await p.evaluate(() => { const x = _satFilasExcel(); return x.length === 1 && x[0]['Categoría'] === 'Seguros' && document.querySelectorAll('#sat-tabla tbody tr').length === 1; }));
  await p.evaluate(() => { satCat('seguros'); cuentasBanco = [{ id: 1, moneda: 'GTQ' }, { id: 2, moneda: 'USD' }]; const m = (id, o) => ({ id, tipo: 'salida', origen: 'manual', cuentaId: 1, empresa: 'SEFE', fecha: '2026-12-18', categoria: 'viaticos', concepto: 'PAGO <b>VARIOS</b>', ...o });
    movimientosBanco = [m(71, { monto: 1000, beneficiario: 'Ana' }), m(72, { monto: 950, categoria: 'planilla', concepto: 'SUELDO' }), m(73, { monto: 950, cuentaId: 2, concepto: 'EN DOLARES' }), m(74, { monto: 50, concepto: 'JUSTO' }), m(75, { monto: 950, empresa: 'LAML', concepto: 'DE LAML' })]; window._esc.length = 0; satTab('gastos'); });
  ok('gastos: dice cuál tiene posible pago y cuál no', /Posible pago \(1\)/.test(await txt()) && /Sin pago identificado \(1\)/.test(await txt()), await txt());
  for (const i of [0, 1]) await p.locator('#sat-tabla tbody input[type=checkbox]').nth(i).check();
  ok('marcadas: muestra cuánto suman', /2 facturas · Q ?950\.00/.test(await p.innerText('#sat-barra')));
  if (FOTO) await (await p.$('#sat-tabla')).screenshot({ path: FOTO.replace('.png', '-pagos.png') });
  await p.click('#sat-barra >> text=Unir a un pago'); await p.waitForSelector('#sat-mov');
  const ops = await p.innerText('#sat-mov');
  ok('elegir pago: sin sueldos ni pagos de la otra empresa', !/SUELDO|LAML/.test(ops) && /PAGO <b>VARIOS<\/b>/.test(ops) && /USD 950\.00/.test(ops), ops);
  await p.selectOption('#sat-mov', '73');
  ok('un pago en dólares no se compara', /otra moneda/.test(await p.innerText('#sat-mov-info')));
  await p.selectOption('#sat-mov', '71');
  ok('dice cuánto falta por justificar', /Faltan Q ?50\.00/.test(await p.innerText('#sat-mov-info')));
  if (FOTO) await (await p.$('#ov.show .modal, #ov.show > div')).screenshot({ path: FOTO.replace('.png', '-unir.png') });
  await p.click('#m-save'); await p.waitForTimeout(400);
  ok('une las dos al mismo pago y no toca el banco', await p.evaluate(() => window._esc.length === 1 && window._esc[0][1] === 'sat_facturas' && JSON.stringify(window._esc[0][2]) === '{"mov_id":71}' && window._esc[0][3].length === 2 && _satDatos().filas.filter(x => x.pagoEstado === 'pagado').length === 2 && movimientosBanco.length === 5) && /Pagado \(2\)/.test(await txt()), await txt());
  await p.click('#sat-tabla >> text=Quitar del pago >> nth=0'); await p.waitForTimeout(300);
  ok('se puede quitar', /Pagado \(1\)/.test(await txt()));
  await p.click('#sat-tabla button[aria-pressed]:has-text("Pagado (1)")');
  ok('el filtro por pago deja solo esas, también en el Excel', await p.evaluate(() => { const x = _satFilasExcel(); return x.length === 1 && x[0].Estado === 'Pagado'; }));
  await p.evaluate(() => { satPago(''); _satFacturas.filas.forEach(f => { f.mov_id = null; }); cuentasBanco = [{ id: 1, nombre: 'Banco Q', moneda: 'GTQ', empresa: 'SEFE' }, { id: 2, nombre: 'Banco USD', moneda: 'USD', empresa: 'SEFE' }, { id: 3, nombre: 'Banco LAML', moneda: 'GTQ', empresa: 'LAML' }]; movimientosBanco = movimientosBanco.filter(m => m.id !== 74); window._pol = 0; polizaChequePDF = () => { window._pol++; }; window._guardar = guardarMovimientoBanco; guardarMovimientoBanco = async m => { await new Promise(r => setTimeout(r, 80)); if (!window._falla) { delete m._nuevo; m.id = 900; } }; _satRefrescar(); });
  for (const i of [0, 1]) await p.locator('#sat-tabla tbody input[type=checkbox]').nth(i).check();
  await p.click('#sat-barra >> text=Registrar pago'); await p.waitForSelector('#sp-monto');
  const cta = await p.innerText('#sp-cuenta');
  ok('registrar pago: monto lleno y solo cuentas en quetzales de la empresa', await p.inputValue('#sp-monto') === '950.00' && /Banco Q/.test(cta) && !/USD|LAML/.test(cta), cta);
  ok('no ofrece sueldos ni préstamos como categoría', !/Planilla|préstamo/.test(await p.innerText('#sp-cat')));
  const movs = () => p.evaluate(() => movimientosBanco.length), antes = await movs();
  await p.click('#m-save'); await p.waitForTimeout(150);
  ok('sin cuenta no registra nada', await movs() === antes);
  await p.selectOption('#sp-cuenta', '1'); await p.fill('#sp-benef', 'Ana'); await p.fill('#sp-monto', '1000');
  ok('avisa si ya hay una salida por ese monto', /Ya hay una salida por ese monto/.test(await p.innerText('#sp-info')) && /Q ?50\.00 más/.test(await p.innerText('#sp-info')));
  if (FOTO) await (await p.$('#ov.show .modal, #ov.show > div')).screenshot({ path: FOTO.replace('.png', '-pagar.png') });
  await p.click('#m-save'); await p.waitForTimeout(150);
  ok('y no la duplica sin confirmar', await movs() === antes);
  await p.fill('#sp-monto', '950'); await p.evaluate(() => { window._falla = true; });
  await p.click('#m-save'); await p.waitForTimeout(300);
  ok('si no se guarda, no queda un pago fantasma ni facturas pagadas', await movs() === antes && /Pagado \(0\)/.test(await txt()));
  await p.evaluate(() => { window._falla = false; window._pol = 0; window._esc.length = 0; });
  await p.evaluate(() => { const b = document.getElementById('m-save'); b.click(); b.click(); }); await p.waitForTimeout(500);
  const pg = await p.evaluate(() => ({ m: movimientosBanco.filter(m => m.id === 900), e: window._esc, pol: window._pol }));
  ok('crea UNA salida con póliza y une las dos facturas', pg.m.length === 1 && pg.m[0].tipo === 'salida' && pg.m[0].monto === 950 && pg.m[0].poliza > 0 && pg.m[0].beneficiario === 'Ana' && pg.m[0].empresa === 'SEFE' && pg.pol === 1 && pg.e.length === 1 && pg.e[0][2].mov_id === 900 && /Pagado \(2\)/.test(await txt()), pg);
  await p.evaluate(() => { guardarMovimientoBanco = window._guardar; });
  ok('sin permiso de Bancos no puede unir', await p.evaluate(() => { satPago(''); const o = tienePermiso; tienePermiso = v => v !== 'bancos' && o(v); _satRefrescar(); const h = document.getElementById('sat-tabla').innerHTML; tienePermiso = o; return !/satUnir|satMarcar|satPagar/.test(h) && /Pagado/.test(h); }));
  await p.evaluate(async () => { _satFacturas.filas.forEach(f => { f.mov_id = null; }); movimientosBanco = []; await satSoloEsta(5, ''); satTab('revisar'); });
  ok('igual que el proveedor: la factura vuelve a seguirlo', await p.evaluate(() => _satFila(5).f.grupo === null && _satFila(5).estado === 'falta'));
  ok('Excel: filas con el estado y sin HTML', await p.evaluate(() => { const x = _satFilasExcel()[0]; return x.IVA === 10.5 && x.Estado === 'Monto distinto' && !/<a|&lt;/.test(x.Detalle); }));
  await p.click('button:has-text("Todas (")');
  const cabe = () => p.evaluate(() => { const t = document.querySelector('#sat-tabla table').getBoundingClientRect(), c = document.getElementById('sat-tabla').getBoundingClientRect(); return t.right <= c.right + 1 && document.documentElement.scrollWidth <= innerWidth + 1; });
  ok('la tabla cabe en la compu', await cabe());
  if (FOTO) { await p.waitForTimeout(4600); await p.screenshot({ path: FOTO.replace('.png', '-cruce.png'), fullPage: true }); }
  await p.setViewportSize({ width: 390, height: 800 }); await p.waitForTimeout(400);
  ok('en el celular sale como tarjetas y cabe', await cabe() && await p.evaluate(() => { const t = document.querySelector('#sat-tabla table'); return t.classList.contains('cards') && t.scrollWidth <= t.clientWidth + 1; }));
  if (FOTO) await (await p.$('#sat-tabla')).screenshot({ path: FOTO.replace('.png', '-cel.png') });
  await p.setViewportSize({ width: 1280, height: 800 }); await p.waitForTimeout(400);
  await p.fill('#sat-busca', 'gasol');
  ok('el buscador filtra', !/Papelera/.test(await txt()) && /Gasolinera/.test(await txt()));
  await p.fill('#sat-busca', '');
  const conectar = async clave => { await p.click('#sat-body button:has-text("Conectar SAT") >> nth=0'); await p.fill('#sat-usuario', '1234567-8'); await p.fill('#sat-clave', clave); await p.click('#m-save'); await p.waitForTimeout(500); };
  await conectar('mala');
  ok('clave rechazada: muestra el motivo, sin interpretar HTML', /no aceptó el ingreso: <b>x<\/b>/.test(await txt()), await txt());
  ok('la clave no queda en la pantalla', await p.evaluate(() => !document.getElementById('sat-clave') || document.getElementById('sat-clave').value === ''));
  await conectar('buena');
  ok('conecta y lo muestra', /Conectada/.test(await txt()) && /•••678/.test(await txt()), await txt());
  ok('manda la sesión y la empresa', pedidos.some(x => x.ruta.endsWith('/conectar') && x.d.empresa === 'SEFE' && x.auth === 'Bearer tok'));
  ok('la auditoría no lleva la clave', await p.evaluate(() => window._aud.some(x => /^SAT conectada/.test(x)) && !window._aud.some(x => /buena|1234567/.test(x))));
  ok('dice los horarios solo en la conectada', (await p.evaluate(() => (document.getElementById('sat-body').textContent.match(/Se lee sola/g) || []).length)) === 1);
  await p.click('#sat-body button:has-text("Importar de SAT")'); await p.waitForTimeout(500);
  ok('importar llama al servidor', pedidos.some(x => x.ruta.endsWith('/importar') && x.d.empresa === 'SEFE'));
  ok('ya no está el recuadro de prueba', !/Hacer una prueba|Probar el ingreso/.test(await txt()));
  if (FOTO) { await p.waitForTimeout(4600); await p.screenshot({ path: FOTO }); }
  await p.evaluate(() => { currentRole = 'contabilidad'; renderFacturasSAT(); });
  ok('contabilidad no ve "Crear compra" (su rol no la tiene) pero sí Vincular', await p.evaluate(() => { satTab('todas'); const x = document.getElementById('sat-tabla').textContent; return !/Crear compra/.test(x) && /Vincular/.test(x); }));
  ok('contabilidad no puede poner contraseñas', !/Hacer una prueba|Conectar SAT|Cambiar contraseña|Desconectar/.test(await txt()));
  ok('ventas no entra al módulo', await p.evaluate(() => { currentRole = 'ventas'; return !tienePermiso('facturassat'); }));
  ok('sin errores de JavaScript', !errs.filter(e => !/supabase is not defined/.test(e)).length, errs);
  await b.close(); srv.close();
  console.log(fallos ? `\n✗ ${fallos} de ${n} fallaron\n` : `\n✓ TODO BIEN — ${n} pruebas pasaron\n`);
  process.exit(fallos ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
