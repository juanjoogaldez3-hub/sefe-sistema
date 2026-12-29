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
    if (ruta === '/api/sat/estado') return j({ empresas: ['SEFE', 'LAML'].map(empresa => ({ empresa, conectada: false, ...estado[empresa] })) });
    if (ruta === '/api/sat/conectar' && d.clave === 'mala') { estado.SEFE = { estado: 'rechazada', mensaje: 'La SAT no aceptó el ingreso: <b>x</b>' }; return j({ ok: false, tipo: 'rechazada', error: estado.SEFE.mensaje }); }
    if (ruta === '/api/sat/probar') return j({ ok: false, entro: true, tipo: 'cambio', error: 'No se encontró <b>la consulta</b>', detalle: { paso: 'menu', enlaces: ['</textarea><i>'] } });
    if (/conectar|importar/.test(ruta)) { estado.SEFE = { conectada: true, estado: 'conectada', usuario: '•••678', ultimoOk: '2026-12-29T03:00:00Z' }; return j({ ok: true, total: 2, desde: '2026-11-29', hasta: '2026-12-29' }); }
    return j({ error: 'no' }, 404);
  });
  await p.goto('http://localhost:' + srv.address().port + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(10000);
  await p.evaluate(() => {
    window._aud = []; logAudit = (a, d) => window._aud.push(a + ' ' + d);
    const filas = [
      { id: 2, uuid: 'B', serie: '4179E18C', numero: '547636729', fecha: '2026-12-20', nit_emisor: '99', nombre_emisor: 'Papelera <i>Uno</i>', moneda: 'GTQ', total: 1500.5, anulada: false },
      { id: 1, uuid: 'A', serie: '997F4BF8', numero: '2516666008', fecha: '2026-12-18', nit_emisor: '88', nombre_emisor: 'Gasolinera Dos', moneda: 'GTQ', total: 300, anulada: true }];
    const q = { select: () => q, eq: (k, v) => { q.e = v; return q; }, order: () => q, limit: () => q, then: a => Promise.resolve({ data: q.e === 'SEFE' ? filas : [] }).then(a) };
    sb.from = () => q;
    sb.auth.getSession = async () => ({ data: { session: { access_token: 'tok' } } });
    currentRole = 'admin'; currentUser = 'Prueba'; empresaActiva = 'SEFE';
    document.querySelectorAll('.login,#login,#login-screen').forEach(x => { x.style.display = 'none'; });
    document.getElementById('app-layout').style.display = '';
    aplicarPermisosUI(); go('facturassat');
  });
  await p.waitForSelector('#sat-tabla table');
  const txt = () => p.innerText('#sat-body');
  ok('muestra las 2 empresas y las facturas', /SEFE/.test(await txt()) && /LAML/.test(await txt()) && /4179E18C-547636729/.test(await txt()) && /ANULADA/.test(await txt()));
  ok('el nombre del proveedor no se interpreta como HTML', /Papelera <i>Uno<\/i>/.test(await txt()));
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
  ok('la auditoría no lleva la clave', await p.evaluate(() => window._aud.length === 1 && !/buena|1234567/.test(window._aud[0])));
  await p.click('#sat-body button:has-text("Importar de SAT")'); await p.waitForTimeout(500);
  ok('importar llama al servidor', pedidos.some(x => x.ruta.endsWith('/importar') && x.d.empresa === 'SEFE'));
  await p.click('text=Hacer una prueba'); await p.fill('#sat-usuario', '7654321'); await p.fill('#sat-clave', 'ajena'); await p.click('#m-save'); await p.waitForTimeout(500);
  ok('la prueba dice que entró y da el detalle', /aceptó la contraseña/.test(await txt()) && /"paso":"menu"/.test(await p.inputValue('#sat-detalle')) && /<\/textarea>/.test(await p.inputValue('#sat-detalle')), await txt());
  ok('la prueba no deja la clave ni va a la auditoría', await p.evaluate(() => document.getElementById('sat-clave').value === '' && !window._aud.some(x => /7654321|ajena/.test(x))));
  if (FOTO) { await p.waitForTimeout(4600); await p.screenshot({ path: FOTO }); }
  await p.evaluate(() => { currentRole = 'contabilidad'; renderFacturasSAT(); });
  ok('contabilidad no puede poner contraseñas', !/Hacer una prueba|Conectar SAT|Cambiar contraseña|Desconectar/.test(await txt()));
  ok('ventas no entra al módulo', await p.evaluate(() => { currentRole = 'ventas'; return !tienePermiso('facturassat'); }));
  ok('sin errores de JavaScript', !errs.filter(e => !/supabase is not defined/.test(e)).length, errs);
  await b.close(); srv.close();
  console.log(fallos ? `\n✗ ${fallos} de ${n} fallaron\n` : `\n✓ TODO BIEN — ${n} pruebas pasaron\n`);
  process.exit(fallos ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
