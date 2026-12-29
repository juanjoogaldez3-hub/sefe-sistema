// ============================================================
//  SEFE · test-gastos.js — REPORTE "GASTOS Y PÓLIZAS"
// ============================================================
//  Cómo se corre:   node test-gastos.js
//  Necesita Playwright + Chromium. No toca la base: datos simulados.
// ============================================================
const http = require('http'), fs = require('fs'), path = require('path');
const RAIZ = __dirname, FOTO = process.env.FOTO || '';
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
const { chromium } = require('playwright');
let fallos = 0, n = 0;
const ok = (t, c, e) => { n++; if (!c) fallos++; console.log((c ? '  ✓ ' : '  ✗ ') + t + (c ? '' : '  → ' + JSON.stringify(e))); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(RAIZ, decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '') || 'index.html'); if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1280, height: 900 }, timezoneId: 'America/Guatemala' })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/supabase\.co|googleapis|gstatic|openrouteservice|onrender/, r => r.abort());
  await p.goto('http://localhost:' + srv.address().port + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => typeof renderReportes === 'function' && typeof REP_TIPOS !== 'undefined' && document.readyState === 'complete', null, { timeout: 30000 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => {
    const m = (id, fecha, monto, categoria, o) => ({ id, fecha, monto, categoria, tipo: 'salida', origen: 'manual', cuentaId: 4, poliza: id, concepto: 'Concepto ' + id, beneficiario: 'Benef <i>' + id + '</i>', referencia: 'R' + id, registradoPor: 'Wendy', anulado: false, empresa: 'SEFE', ...o });
    cuentasBanco = [{ id: 4, nombre: 'BI Monetaria', numero: '2880000001', moneda: 'GTQ', empresa: 'SEFE', activo: true }, { id: 5, nombre: 'BAC', moneda: 'GTQ', empresa: 'SEFE', activo: true }];
    proveedores = []; compras = [{ id: 10, proveedorId: 1, proveedorNombre: 'Papelera', items: [], total: 100, fecha: '2026-10-05', docProv: 'AAAAAAAA-1', abonos: [], empresa: 'SEFE' }];
    movimientosBanco = [
      m(1, '2026-12-01', 100.25, 'proveedor', { origen: 'pago_proveedor', origenId: 10, beneficiario: null }), m(2, '2026-12-31', 50, 'combustible'), m(3, '2026-12-15', 200, 'planilla', { cuentaId: 5 }), m(4, '2026-12-15', 1000, 'transferencia'),
      m(5, '2026-11-30', 7, 'otro'), m(6, '2027-01-01', 7, 'otro'), m(7, '2026-12-10', 999, 'otro', { anulado: true }), m(8, '2026-12-10', 888, 'cobro', { tipo: 'entrada', poliza: null }), m(9, '2026-12-10', 777, 'otro', { empresa: 'LAML' }), m(10, '2026-12-10', 666, 'transferencia', { poliza: null })];
    currentRole = 'admin'; currentUser = 'Prueba'; empresaActiva = 'SEFE';
    document.querySelectorAll('.login,#login,#login-screen').forEach(x => { x.style.display = 'none'; });
    document.getElementById('app-layout').style.display = '';
    aplicarPermisosUI(); go('reportes');
    document.getElementById('rep-desde').value = '2026-12-01'; document.getElementById('rep-hasta').value = '2026-12-31';
  });
  await p.click('#rep-types [data-r="gastos"]');
  const datos = () => p.evaluate(() => repLastData), txt = () => p.innerText('#rep-body');
  let d = await datos();
  ok('todo lo que tiene póliza en el período, del más nuevo al más viejo', JSON.stringify(d.map(x => x.Monto)) === '[50,1000,200,100.25]', d);
  ok('no entran anuladas, entradas, otra empresa ni salidas sin póliza', !d.some(x => [999, 888, 777, 666].includes(x.Monto)));
  await p.waitForTimeout(1200);
  ok('total, sin traslados y traslados', /Q ?1,350\.25/.test(await txt()) && /Q ?350\.25/.test(await txt()) && /Total: Q ?1,350\.25/.test(await txt()), await txt());
  ok('el pago a proveedor trae proveedor y factura', d[3].Beneficiario === 'Papelera' && d[3].Factura === 'AAAAAAAA-1', d[3]);
  ok('la columna Póliza trae la referencia, no el correlativo, también en el Excel', d[3]['Póliza'] === 'R1' && !('Referencia' in d[3]) && !/POL-0/.test(await txt()), d[3]);
  await p.evaluate(() => { window._ab = []; window._pc = polizaChequeUI; polizaChequeUI = window.polizaChequeUI = id => window._ab.push(id); });
  await p.click('#rep-body a:text-is("R2")');
  ok('al tocar la referencia se abre esa póliza', await p.evaluate(() => { const r = window._ab.join() === '2'; polizaChequeUI = window.polizaChequeUI = window._pc; return r; }));
  ok('debajo de la cuenta sale su número, también en el Excel', /BI Monetaria\s*\n\s*2880000001/.test(await txt()) && d[3].Cuenta === 'BI Monetaria (2880000001)', d[3]);
  ok('el beneficiario no se interpreta como HTML', /Benef <i>2<\/i>/.test(await txt()));
  if (FOTO) await p.screenshot({ path: FOTO, fullPage: true });
  ok('las tablas caben en la compu', await p.evaluate(() => [...document.querySelectorAll('#rep-body table')].every(t => t.getBoundingClientRect().right <= t.closest('.panel').getBoundingClientRect().right + 1)));
  await p.setViewportSize({ width: 390, height: 800 }); await p.evaluate(() => renderReportes()); await p.waitForTimeout(400);
  ok('en el celular no se sale de la pantalla', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await p.setViewportSize({ width: 1280, height: 900 });
  await p.evaluate(() => setRepFiltro('categoria', 'planilla'));
  d = await datos(); ok('filtra por categoría', d.length === 1 && d[0].Monto === 200, d);
  await p.evaluate(() => { setRepFiltro('categoria', ''); setRepFiltro('cuentaBanco', '5'); });
  d = await datos(); ok('filtra por cuenta', d.length === 1 && d[0].Cuenta === 'BAC', d);
  await p.evaluate(() => { setRepFiltro('cuentaBanco', ''); cuentasBanco[1].moneda = 'USD'; renderReportes(); });
  d = await datos(); ok('dólares aparte: no se suman con quetzales', /Total: Q ?1,150\.25/.test(await txt()) && /Pólizas en dólares/i.test(await txt()) && d.find(x => x['En dólares'] === 200).Monto === '', await txt());
  await p.evaluate(() => { movimientosBanco = []; renderReportes(); });
  ok('sin pólizas: lo dice', /Sin pólizas en el período/.test(await txt()));
  ok('trae sueldos: solo con permiso expreso', await p.evaluate(() => { const v = (rol, views) => { ROLES[rol].views = views; currentRole = rol; return puedeVerReporte('gastos'); }; return !v('ventas', ['reportes']) && !v('ventas', ['reportes', 'rep_pagosprov']) && v('contabilidad', ['reportes', 'rep_gastos']); }));
  ok('sin errores de JavaScript', !errs.filter(e => !/supabase is not defined/.test(e)).length, errs);
  await b.close(); srv.close();
  console.log(fallos ? `\n✗ ${fallos} de ${n} fallaron\n` : `\n✓ TODO BIEN — ${n} pruebas pasaron\n`);
  process.exit(fallos ? 1 : 0);
})();
