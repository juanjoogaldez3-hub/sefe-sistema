// ============================================================
//  SEFE · test-dividir.js — PANTALLA DIVIDIDA
// ============================================================
//  Cómo se corre:   node test-dividir.js
//  Necesita Playwright + Chromium. No toca la base: datos simulados.
// ============================================================
const http = require('http'), fs = require('fs'), path = require('path');
const RAIZ = __dirname, FOTO = process.env.FOTO || '';
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
const { chromium } = require('playwright');
let fallos = 0, n = 0;
const ok = (t, c, e) => { n++; if (!c) fallos++; console.log((c ? '  ✓ ' : '  ✗ ') + t + (c ? '' : '  → ' + JSON.stringify(e))); };
// Entra al sistema sin base: lo mismo que haría el inicio de sesión.
const entrar = () => {
  proveedores = []; compras = []; documentos = []; cotizaciones = [];
  clientes = [...Array(40)].map((_, i) => ({ id: i + 1, codigo: 'C' + i, nombre: 'Cliente ' + (i + 1), nit: 'CF', activo: true, empresa: 'SEFE', direcciones: [], contactos: [] }));
  cuentasBanco = [{ id: 4, nombre: 'BI Monetaria', moneda: 'GTQ', empresa: 'SEFE', activo: true }];
  movimientosBanco = [...Array(30)].map((_, i) => ({ id: i + 1, fecha: '2026-12-10', monto: 100 + i, categoria: 'otro', tipo: 'salida', origen: 'manual', cuentaId: 4, poliza: i + 1, concepto: 'Concepto ' + i, empresa: 'SEFE' }));
  currentRole = 'admin'; currentUser = 'Prueba'; empresaActiva = 'SEFE';
  document.querySelectorAll('#login-screen,#sefe-loader').forEach(x => { x.style.display = 'none'; });
  document.getElementById('app-layout').style.display = 'flex';
  aplicarPermisosUI(); entrarVistaInicial();
};
const listo = f => f.waitForFunction(() => typeof entrarVistaInicial === 'function' && document.readyState === 'complete', null, { timeout: 30000 });
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(RAIZ, decodeURIComponent(q.url.split('?')[0]).replace(/^\/+/, '') || 'index.html'); if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
  await new Promise(r => srv.listen(0, r));
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 1500, height: 860 }, timezoneId: 'America/Guatemala' })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/supabase\.co|googleapis|gstatic|openrouteservice|onrender/, r => r.abort());
  await p.goto('http://localhost:' + srv.address().port + '/index.html', { waitUntil: 'domcontentloaded' });
  await listo(p); await p.waitForTimeout(1200); await p.evaluate(entrar);
  await p.evaluate(() => { sessionStorage.setItem('sesion', 'x'); go('clientes'); window._marca = 1; });
  await p.waitForTimeout(300);
  await p.evaluate(() => { const i = document.querySelector('#v-clientes input'); i.value = 'Cliente 1'; i.dispatchEvent(new Event('input', { bubbles: true })); window.scrollTo(0, 150); });
  const y = await p.evaluate(() => scrollY);
  await p.click('#btn-dividir');
  ok('se divide a la mitad y ofrece los módulos', await p.evaluate(() => Math.abs(document.getElementById('lado2').offsetWidth - innerWidth / 2) < 2 && document.querySelectorAll('.ld-elegir button').length > 10));
  ok('el lado izquierdo no se recarga ni pierde la búsqueda ni el lugar', await p.evaluate(y => window._marca === 1 && document.querySelector('#v-clientes input').value === 'Cliente 1' && Math.abs(document.getElementById('app-layout').scrollTop - y) < 60, y));
  ok('el encabezado izquierdo queda completo', await p.evaluate(() => { const r = document.querySelector('.topbar').getBoundingClientRect(); return r.top === 0 && r.height === 64 && scrollY === 0; }));
  ok('y sigue arriba al bajar hasta el final', await p.evaluate(() => { const a = document.getElementById('app-layout'), s = a.scrollTop; const l = document.createElement('div'); l.style.height = '3000px'; document.querySelector('.content').appendChild(l); a.scrollTop = 99999; const r = document.querySelector('.topbar').getBoundingClientRect(), b = a.scrollTop; l.remove(); a.scrollTop = s; return b > 300 && r.top === 0; }));
  if (FOTO) await p.screenshot({ path: FOTO.replace('.png', '-elegir.png') });
  await p.click('.ld-elegir button[data-v="bancos"]');
  await p.waitForSelector('#lado2 iframe');
  let f = p.frame({ name: 'sefe-lado2' });
  await f.waitForURL(/lado=2/); await listo(f); await f.waitForTimeout(1200); await f.evaluate(entrar); await f.waitForTimeout(300);
  ok('el derecho comparte la sesión y abre el módulo elegido', await f.evaluate(() => sessionStorage.getItem('sesion') === 'x' && document.querySelector('.view.active').id === 'v-bancos'));
  ok('cada lado con su módulo', await p.evaluate(() => document.querySelector('.view.active').id === 'v-clientes'));
  ok('el derecho no se puede volver a dividir ni cerrar sesión', await f.evaluate(() => typeof dividirPantalla === 'undefined' && [...document.querySelectorAll('#btn-dividir,[onclick*="logout"]')].every(x => getComputedStyle(x).display === 'none')));
  ok('los borradores van aparte', await p.evaluate(() => _borradorKey('SEFE')) !== await f.evaluate(() => _borradorKey('SEFE')));
  ok('no se recarga solo por versión nueva', await p.evaluate(() => _estaTrabajando()) === 'dividida' && await f.evaluate(() => _estaTrabajando()) === 'dividida');
  if (FOTO) await p.screenshot({ path: FOTO });
  await f.evaluate(() => go('proveedores')); await p.waitForTimeout(200);
  ok('si navegás a la derecha, el selector lo sigue', await p.inputValue('#ld-sel') === 'proveedores');
  await p.selectOption('#ld-sel', 'inventario'); await p.waitForTimeout(300);
  ok('el selector cambia el módulo sin recargar', await f.evaluate(() => currentRole === 'admin' && document.querySelector('.view.active').id === 'v-inventario'));
  // El menú pasa a cajón en los dos lados
  await f.evaluate(() => toggleNav(true)); await p.waitForTimeout(350);
  ok('derecha: el cajón trae los grupos y el buscador', await f.evaluate(() => [...document.querySelectorAll('.nav-grp-h')].some(x => x.offsetParent) && !!document.querySelector('.nav-buscar').offsetParent));
  if (FOTO) await p.screenshot({ path: FOTO.replace('.png', '-menu2.png') });
  await f.evaluate(() => toggleNav(false));
  await p.click('#nav-toggle'); await p.waitForTimeout(350);
  ok('izquierda: el menú se abre como cajón', await p.evaluate(() => { const r = document.querySelector('.sidebar').getBoundingClientRect(); return r.left === 0 && r.width >= 250; }));
  if (FOTO) await p.screenshot({ path: FOTO.replace('.png', '-menu.png') });
  await p.evaluate(() => toggleNav(false)); await p.waitForTimeout(350);
  // Mover la división
  const caja = async () => p.evaluate(() => document.getElementById('lado2').offsetWidth);
  await p.mouse.move(750, 300); await p.mouse.down(); await p.mouse.move(950, 300, { steps: 5 }); await p.mouse.up();
  ok('la división se mueve con el mouse', Math.abs(await caja() - 550) < 8, await caja());
  await p.mouse.move(950, 300); await p.mouse.down(); await p.mouse.move(1490, 300, { steps: 5 }); await p.mouse.up();
  ok('y no deja que un lado desaparezca', await caja() >= 380, await caja());
  ok('nada queda debajo del otro lado', await p.evaluate(() => { const l = document.getElementById('app-layout').getBoundingClientRect(), d = document.getElementById('lado2').getBoundingClientRect(); return l.right <= d.left + 1; }));
  await p.evaluate(() => openMod('Ventana', '<input id="x1" value="dato">', () => {})); await p.waitForTimeout(350);
  ok('una ventana del lado izquierdo no tapa el derecho ni queda cortada', await p.evaluate(() => { const m = document.querySelector('#ov .modal').getBoundingClientRect(), d = document.getElementById('lado2').getBoundingClientRect(); return m.right <= d.left && m.left >= 0; }));
  await f.evaluate(() => openMod('Otra', '<input value="medias">', () => {}));
  let dlg = ''; p.once('dialog', d => { dlg = d.message(); d.dismiss(); });
  await p.click('#ld-cerrar'); await p.waitForTimeout(200);
  ok('si hay algo a medias a la derecha, pregunta antes de cerrar', /sin guardar/.test(dlg) && await p.evaluate(() => !!document.getElementById('lado2')), dlg);
  p.once('dialog', d => d.accept());
  await p.click('#ld-cerrar'); await p.waitForTimeout(200);
  ok('al cerrar, el izquierdo sigue igual, con su ventana abierta', await p.evaluate(() => !document.getElementById('lado2') && !document.documentElement.classList.contains('dividida') && window._marca === 1 && document.getElementById('x1').value === 'dato' && document.getElementById('app-layout').offsetWidth === document.documentElement.clientWidth));
  await p.evaluate(() => { closeMod(); dividirPantalla('bancos'); });
  await p.evaluate(async () => { try { await logout(); } catch (e) {} });
  ok('cerrar sesión quita el segundo lado', await p.evaluate(() => !document.getElementById('lado2')));
  await p.setViewportSize({ width: 390, height: 800 });
  ok('en el celular no aparece el botón', await p.evaluate(() => getComputedStyle(document.getElementById('btn-dividir')).display === 'none'));
  ok('sin errores de JavaScript', !errs.filter(e => !/supabase is not defined|sb is not defined/.test(e)).length, errs);
  await b.close(); srv.close();
  console.log(fallos ? `\n✗ ${fallos} de ${n} fallaron\n` : `\n✓ TODO BIEN — ${n} pruebas pasaron\n`);
  process.exit(fallos ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
