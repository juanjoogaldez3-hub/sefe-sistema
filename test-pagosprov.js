// ============================================================
//  SEFE · test-pagosprov.js — REPORTE "PAGOS A PROVEEDORES"
// ============================================================
//  Cómo se corre:   node test-pagosprov.js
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
    const a = (id, fecha, monto, o) => ({ _id: id, fecha, monto, metodo: 'Transferencia', referencia: 'R' + id, noRecibo: 'PAGO COMPRA', registradoPor: 'Wendy', registradoEl: '2026-12-21T14:00:00Z', anulado: false, esCierre: false, cuentaBancoId: 4, ...o });
    const c = (id, prov, abonos, o) => ({ id, proveedorId: prov, proveedorNombre: prov === 1 ? 'Papelera <i>Uno</i>' : 'Plásticos Dos', items: [], total: 1000, fecha: '2026-10-05', facturada: true, docProv: 'AAAAAAAA-' + id, abonos, empresa: 'SEFE', ...o });
    proveedores = [{ id: 1, nombre: 'Papelera', empresa: 'SEFE' }, { id: 2, nombre: 'Plásticos Dos', empresa: 'SEFE' }];
    cuentasBanco = [{ id: 4, nombre: 'BI Monetaria', empresa: 'SEFE', activa: true }];
    compras = [
      c(10, 1, [a(1, '2026-12-01', 100.25), a(2, '2026-12-31', 50), a(3, '2026-11-30', 7), a(4, '2027-01-01', 7), a(5, '2026-12-10', 999, { anulado: true })]),
      c(11, 2, [a(6, '2026-12-15', 200, { metodo: 'Cheque', cuentaBancoId: null, noRecibo: '—' }), a(7, '2026-12-15', 888, { esCierre: true })]),
      c(12, 2, [a(8, '2026-12-15', 777)], { anulado: true }),
      c(13, 1, [a(9, '2026-12-15', 666)], { empresa: 'LAML' })];
    currentRole = 'admin'; currentUser = 'Prueba'; empresaActiva = 'SEFE';
    document.querySelectorAll('.login,#login,#login-screen').forEach(x => { x.style.display = 'none'; });
    document.getElementById('app-layout').style.display = '';
    aplicarPermisosUI(); go('reportes');
    document.getElementById('rep-desde').value = '2026-12-01'; document.getElementById('rep-hasta').value = '2026-12-31';
  });
  await p.click('#rep-types [data-r="pagosprov"]');
  const datos = () => p.evaluate(() => repLastData), txt = () => p.innerText('#rep-body');
  let d = await datos();
  ok('solo pagos reales del período, por fecha del pago y del más nuevo al más viejo', JSON.stringify(d.map(x => x.Monto)) === '[50,200,100.25]', d);
  ok('no entran anulados, cierres, compras anuladas ni otra empresa', !d.some(x => [999, 888, 777, 666].includes(x.Monto)));
  ok('el total es exacto', /Total: Q ?350\.25/.test(await txt()), await txt());
  ok('trae factura, compra, cuenta, referencia y quién registró', d[0].Factura === 'AAAAAAAA-10' && /^CMP-0*10$/.test(d[0].CMP) && d[0].Cuenta === 'BI Monetaria' && d[0].Referencia === 'R2' && d[0]['Registrado por'] === 'Wendy', d[0]);
  ok('el nombre no se interpreta como HTML', /Papelera <i>Uno<\/i>/.test(await txt()));
  if (FOTO) await p.screenshot({ path: FOTO, fullPage: true });
  ok('la tabla cabe en la compu', await p.evaluate(() => { const t = document.querySelector('#rep-body table'); return t.getBoundingClientRect().right <= t.closest('.panel').getBoundingClientRect().right + 1; }));
  await p.setViewportSize({ width: 390, height: 800 }); await p.evaluate(() => renderReportes()); await p.waitForTimeout(400);
  ok('en el celular no se sale de la pantalla', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  if (FOTO) await (await p.$('#rep-body')).screenshot({ path: FOTO.replace('.png', '-cel.png') });
  await p.setViewportSize({ width: 1280, height: 900 });
  await p.evaluate(() => { setRepFiltro('proveedor', '2'); });
  d = await datos(); ok('filtra por proveedor', d.length === 1 && d[0].Monto === 200, d);
  await p.evaluate(() => { setRepFiltro('proveedor', ''); setRepFiltro('metodoRec', 'Transferencia'); });
  d = await datos(); ok('filtra por método', d.length === 2 && d.every(x => x['Método'] === 'Transferencia'), d);
  await p.evaluate(() => { setRepFiltro('metodoRec', ''); setRepFiltro('proveedor', '1'); compras = []; renderReportes(); });
  ok('sin pagos: lo dice', /Sin pagos en el período/.test(await txt()));
  ok('respeta el permiso del rol', await p.evaluate(() => { ROLES.ventas.views = ['reportes', 'rep_resumen']; ROLES.contabilidad.views = ['reportes', 'rep_pagosprov']; currentRole = 'ventas'; const v = puedeVerReporte('pagosprov'); currentRole = 'contabilidad'; return !v && puedeVerReporte('pagosprov'); }));
  ok('sin errores de JavaScript', !errs.filter(e => !/supabase is not defined/.test(e)).length, errs);
  await b.close(); srv.close();
  console.log(fallos ? `\n✗ ${fallos} de ${n} fallaron\n` : `\n✓ TODO BIEN — ${n} pruebas pasaron\n`);
  process.exit(fallos ? 1 : 0);
})();
