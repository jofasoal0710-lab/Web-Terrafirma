#!/usr/bin/env node
/* Prueba de la Content-Security-Policy (SEG-001): sirve public/ con las cabeceras REALES de netlify.toml y recorre el sitio
   en escritorio (1440×900) y móvil (390×844) exigiendo CERO violaciones de CSP, errores de consola, errores de página,
   peticiones fallidas ni peticiones fuera de 127.0.0.1. Incluye una prueba NEGATIVA (la CSP bloquea un <script> en línea, un
   manejador en línea y eval) con su control sin CSP, para demostrar que la cabecera estaba activa.
   Uso:  node tools/tests/csp.test.js [--csp "<valor>"] [--hud archivo.js] [--solo escritorio|movil]
   No envía nada fuera de esta máquina: todo POST se atiende en el servidor local simulado y se bloquea cualquier otro host. */
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { iniciar, leerCabeceras, RAIZ } = require('./servidor-netlify');

const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > -1 ? process.argv[i + 1] : undefined; };
const PERFILES = {
  escritorio: { viewport: { width: 1440, height: 900 } },
  movil: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
};
const SOLO = arg('solo');
const fallos = [];
const nota = (ok, texto, detalle = '') => { console.log(`${ok ? '  ok  ' : ' FALLA'} ${texto}${detalle ? ` · ${detalle}` : ''}`); if (!ok) fallos.push(`${texto}${detalle ? ` · ${detalle}` : ''}`); };

/* ---------- comprobaciones estáticas (sin navegador) ---------- */
function estaticas() {
  console.log('\n[estático] netlify.toml y HTML');
  const csp = (leerCabeceras().find((b) => b.para === '/*') || { valores: {} }).valores['Content-Security-Policy'];
  nota(Boolean(csp), 'netlify.toml define Content-Security-Policy para /*');
  if (csp) {
    const dir = Object.fromEntries(csp.split(';').map((d) => d.trim()).filter(Boolean).map((d) => { const [n, ...v] = d.split(/\s+/); return [n, v]; }));
    const scripts = dir['script-src'] || dir['default-src'] || [];
    nota(!scripts.includes("'unsafe-inline'") && !scripts.includes("'unsafe-eval'"), "script-src sin 'unsafe-inline' ni 'unsafe-eval'", scripts.join(' '));
    nota((dir['object-src'] || []).join() === "'none'", "object-src 'none'");
    nota((dir['frame-ancestors'] || []).join() === "'none'", "frame-ancestors 'none' (coherente con X-Frame-Options: DENY)");
    nota((dir['base-uri'] || []).join() === "'self'", "base-uri 'self'");
    nota((dir['form-action'] || []).join() === "'self'", "form-action 'self'");
  }
  // Un <script> en línea (salvo bloques de datos) o un manejador en línea (onclick=…) romperían la CSP: que falle aquí, con nombre y línea.
  for (const f of fs.readdirSync(path.join(RAIZ, 'public')).filter((x) => x.endsWith('.html'))) {
    const html = fs.readFileSync(path.join(RAIZ, 'public', f), 'utf8');
    const lineas = html.split('\n');
    const malos = [];
    lineas.forEach((l, i) => {
      for (const m of l.matchAll(/<script\b([^>]*)>/gi)) if (!/\bsrc=/.test(m[1]) && !/type=["']application\/(ld\+)?json["']/.test(m[1])) malos.push(`${f}:${i + 1} <script> en línea`);
      for (const m of l.matchAll(/\son[a-z]+=["']/gi)) malos.push(`${f}:${i + 1} manejador en línea (${m[0].trim()})`);
      if (/href=["']javascript:/i.test(l)) malos.push(`${f}:${i + 1} enlace javascript:`);
    });
    nota(!malos.length, `public/${f}: sin scripts ni manejadores en línea`, malos.join('; '));
  }
}

/* ---------- navegador ---------- */
async function abrir(browser, base, perfil, etiqueta, { esperar404 = false } = {}) {
  const ctx = await browser.newContext({ ...PERFILES[perfil], serviceWorkers: 'block', locale: 'es-CR' });
  // la prueba no debe poder hablar con nadie fuera de esta máquina
  await ctx.route((u) => !['127.0.0.1', 'localhost'].includes(u.hostname), (r) => { problemas.push(`[${etiqueta}] petición externa bloqueada: ${r.request().url()}`); r.abort(); });
  await ctx.addInitScript(() => {
    const guardar = (e) => { try { (window.top.__csp = window.top.__csp || []).push({ dir: e.effectiveDirective, bloqueado: e.blockedURI, archivo: e.sourceFile, linea: e.lineNumber, marco: window === window.top ? 'principal' : 'iframe' }); } catch (x) { /* marco de otro origen */ } };
    document.addEventListener('securitypolicyviolation', guardar, true);
  });
  const page = await ctx.newPage();
  const problemas = [];
  page.on('console', (m) => { if (esperar404 && /status of 404/.test(m.text())) return; if (['error', 'warning'].includes(m.type())) problemas.push(`[${etiqueta}] consola ${m.type()}: ${m.text().slice(0, 300)}`); });
  page.on('pageerror', (e) => problemas.push(`[${etiqueta}] error de página: ${String(e).slice(0, 300)}`));
  page.on('requestfailed', (r) => { if (!/net::ERR_ABORTED/.test(r.failure().errorText) || !/\.(webp|png)$/.test(r.url())) problemas.push(`[${etiqueta}] petición fallida: ${r.url()} ${r.failure().errorText}`); });
  page.on('response', (r) => { if (r.status() >= 400 && !(esperar404 && r.request().resourceType() === 'document')) problemas.push(`[${etiqueta}] respuesta ${r.status()}: ${r.url()}`); });
  return { ctx, page, problemas, violaciones: () => page.evaluate(() => window.__csp || []) };
}

async function paso(titulo, fn) {
  try { await fn(); nota(true, titulo); } catch (e) { nota(false, titulo, String(e.message || e).split('\n')[0]); }
}

async function recorrido(browser, base, perfil) {
  console.log(`\n[${perfil}] recorrido con la CSP activa`);
  const { ctx, page, problemas, violaciones } = await abrir(browser, base, perfil, perfil);
  const t = perfil === 'movil';
  const cfg = (sel) => page.locator(`#configurador ${sel}`);
  const pulsar = (loc) => (t ? loc.tap() : loc.click());

  await paso('carga de / y el configurador queda listo', async () => {
    const r = await page.goto(`${base}/`, { waitUntil: 'load' });
    if (!/default-src|script-src/.test(r.headers()['content-security-policy'] || '')) throw new Error('la respuesta de / no trae Content-Security-Policy');
    await page.waitForSelector('#configurador.ready', { timeout: 8000 });
    if (!(await page.evaluate(() => document.documentElement.classList.contains('js')))) throw new Error('falta la clase js en <html> (el script de arranque no corrió)');
  });
  await paso('configurador: cambiar de vehículo, color y vista', async () => {
    await pulsar(cfg('#veh-btn'));
    await pulsar(cfg('#car-vehiculos .card[data-v="pickup"] .add'));
    await pulsar(cfg('#tab-color'));
    await pulsar(cfg('.sw[data-c="rojo"]'));
    for (const v of ['lado', 'atras', 'frente']) await pulsar(cfg(`.vw[data-w="${v}"]`));
    await page.waitForTimeout(300);
    if (!(await page.evaluate(() => document.querySelector('#configurador').shadowRoot.querySelector('#app').style.getPropertyValue('--paint')))) throw new Error('el color no llegó al estilo (CSSOM)');
  });
  await paso('configurador: añadir y quitar piezas (incluye kit de elevación) y usar los filtros', async () => {
    await pulsar(cfg('#tab-piezas'));
    await pulsar(cfg('#chips .chip:has-text("Iluminación")'));
    await pulsar(cfg('#chips .chip:has-text("Todas")'));
    for (const id of ['led', 'winch', 'elev', 'rock', 'snork', 'rines']) await pulsar(cfg(`#car-piezas .card[data-id="${id}"] .add`));
    await pulsar(cfg('#car-piezas .card[data-id="winch"] .add'));   // quitar
    await page.waitForTimeout(400);
    const n = await page.evaluate(() => window.TF.count());
    if (n !== 5) throw new Error(`se esperaban 5 piezas en la lista y hay ${n}`);
    await pulsar(cfg('#tab-kits'));
    await pulsar(cfg('#car-kits .card[data-kit="0"] .add'));
    await pulsar(cfg('#tab-lista'));
    await page.waitForTimeout(300);
  });
  await paso('catálogo, kits y casillas de «Mi lista»', async () => {
    await page.locator('#catalog').scrollIntoViewIfNeeded();
    if (!t) await page.locator('#catalog > div').nth(2).hover();
    await page.locator('#kits').scrollIntoViewIfNeeded();
    for (const id of ['tab-overland', 'tab-expedicion', 'tab-trocha']) await pulsar(page.locator(`#${id}`));
    await pulsar(page.locator('.panel:not([hidden]) [data-add-kit]'));
    await page.locator('#cotizador').scrollIntoViewIfNeeded();
    await page.locator('label.chip:has(input[value="trab"])').click();
    await page.waitForTimeout(200);
  });
  await paso('«Solicitar cotización»: la lista llega al mensaje', async () => {
    await pulsar(page.locator('#sum-send'));
    await page.waitForTimeout(700);
    const m = await page.locator('#mensaje').inputValue();
    if (!m.includes('[Mi lista]') || !m.includes('[/Mi lista]')) throw new Error('el mensaje no trae el bloque [Mi lista]');
    const c = await page.locator('#configuracion').inputValue();
    if (!c.includes('(')) throw new Error('el campo configuracion quedó vacío');
  });
  await paso('asistente: abrir, chips, pregunta escrita y «dejar la pregunta en el formulario»', async () => {
    await pulsar(page.locator('#as-launcher'));
    await pulsar(page.locator('#as-actions .as-chip', { hasText: '¿Cómo pido una cotización?' }));
    await page.locator('#as-input').fill('¿Tienen garantía para mi Hilux 2018?');
    await page.locator('#as-form button[type="submit"]').click();
    await pulsar(page.locator('#as-actions .as-chip', { hasText: 'Enviar mi pregunta al equipo' }));
    await page.waitForTimeout(700);
    if (!(await page.locator('#mensaje').inputValue()).includes('Pregunta: ¿Tienen garantía')) throw new Error('la pregunta no llegó al mensaje');
  });
  await paso('formulario: se llena y se envía SOLO al servidor local simulado; la página de gracias borra la lista guardada', async () => {
    await page.locator('input[name="nombre"]').fill('Prueba automática');
    await page.locator('input[name="email"]').fill('prueba@example.invalid');
    await page.locator('input[name="vehiculo"]').fill('Defender 110 2015');
    await Promise.all([page.waitForURL('**/gracias.html'), page.locator('form[name="contacto"] button[type="submit"]').click()]);
    await page.waitForLoadState('load');
    const guardada = await page.evaluate(() => localStorage.getItem('tf-lista'));
    if (guardada !== null) throw new Error(`tf-lista sigue guardada: ${guardada} (el script de gracias no corrió)`);
  });
  const v1 = await violaciones();
  await ctx.close();
  return { problemas, violaciones: v1 };
}

/* gracias.html y 404 con una lista guardada de antemano */
async function paginasSueltas(browser, base, perfil) {
  console.log(`\n[${perfil}] /gracias.html y página 404`);
  const { ctx, page, problemas, violaciones } = await abrir(browser, base, perfil, `${perfil}/sueltas`, { esperar404: true });
  await paso('/gracias.html borra tf-lista (script externo bajo la CSP)', async () => {
    await page.goto(`${base}/`, { waitUntil: 'load' });
    await page.evaluate(() => localStorage.setItem('tf-lista', '["winch"]'));
    await page.goto(`${base}/gracias.html`, { waitUntil: 'load' });
    if ((await page.evaluate(() => localStorage.getItem('tf-lista'))) !== null) throw new Error('tf-lista no se borró');
  });
  await paso('página 404 se ve sin violaciones', async () => {
    const r = await page.goto(`${base}/no-existe`, { waitUntil: 'load' });
    if (r.status() !== 404) throw new Error(`estado ${r.status()}`);
  });
  const v = await violaciones();
  await ctx.close();
  return { problemas, violaciones: v };
}

/* El catálogo de fotos (filtros + visor) está oculto mientras PROJECTS esté vacío en main.js: para ejercitar su código bajo la CSP,
   la prueba sirve main.js con dos proyectos de ejemplo (imágenes que ya existen). El archivo del repo no se toca. */
async function galeria(browser, base, perfil) {
  console.log(`\n[${perfil}] catálogo de fotos: filtros y visor (PROJECTS de ejemplo inyectado en memoria)`);
  const { ctx, page, problemas, violaciones } = await abrir(browser, base, perfil, `${perfil}/galeria`);
  await ctx.route('**/js/main.js', async (r) => {
    const resp = await r.fetch();
    const cuerpo = (await resp.text()).replace('const PROJECTS = [];', `const PROJECTS = [
      { img: '/images/configurador/frente/suv/base.webp', alt: 'SUV de prueba', size: 'wide', tags: ['overland'], vehicle: 'SUV de prueba', items: ['rack', 'led'] },
      { img: '/images/configurador/lado/pickup/base.webp', alt: 'Pick-up de prueba', tags: ['proteccion'], vehicle: 'Pick-up de prueba', items: ['skid'] }];`);
    await r.fulfill({ response: resp, body: cuerpo });
  });
  await paso('filtros, visor, siguiente/anterior, «Añadir estos accesorios» y cerrar', async () => {
    await page.goto(`${base}/`, { waitUntil: 'load' });
    await page.locator('#proyectos').scrollIntoViewIfNeeded();
    await page.locator('#gallery-filters [data-tag="proteccion"]').click();
    await page.locator('#gallery-filters [data-tag="todos"]').click();
    await page.locator('#gallery .shot').first().click();
    await page.waitForSelector('#lightbox[open]');
    await page.locator('#lightbox .lb-next').click();
    await page.locator('#lightbox .lb-prev').click();
    await page.locator('#lb-add').click();
    await page.keyboard.press('Escape');
    if (await page.locator('#lightbox[open]').count()) throw new Error('el visor no se cerró');
    await page.waitForTimeout(300);
  });
  const v = await violaciones();
  await ctx.close();
  return { problemas, violaciones: v };
}

/* BUG-003: arranque.js es un archivo aparte; si no carga, main.js pone la clase «js» y el sitio no pierde configurador, lista ni asistente. */
async function sinArranque(browser, base, perfil) {
  console.log(`\n[${perfil}] js/arranque.js no carga (respaldo en main.js)`);
  const { ctx, page, problemas, violaciones } = await abrir(browser, base, perfil, `${perfil}/sin-arranque`);
  await ctx.route('**/js/arranque.js', (r) => r.abort());
  await paso('sin arranque.js el configurador, «Mi lista» y el asistente siguen visibles', async () => {
    await page.goto(`${base}/`, { waitUntil: 'load' });
    await page.waitForSelector('#configurador.ready', { timeout: 8000 });
    const vis = await page.evaluate(() => ['#configurador', '#cotizador .builder', '#as-launcher'].map((q) => { const e = document.querySelector(q); const r = e.getBoundingClientRect(); return `${q} ${Math.round(r.width)}x${Math.round(r.height)}`; }));
    if (vis.some((v) => / 0x|x0$/.test(v))) throw new Error(`algo quedó oculto: ${vis.join(', ')}`);
    if (!(await page.evaluate(() => document.documentElement.classList.contains('js')))) throw new Error('falta la clase js');
  });
  const v = await violaciones();
  await ctx.close();
  // la petición abortada a propósito no cuenta como fallo
  return { problemas: problemas.filter((x) => !/arranque\.js|net::ERR_FAILED/.test(x)), violaciones: v };
}

/* Prueba negativa: con la CSP un script en línea NO corre; sin CSP (control) sí corre. */
async function negativa(browser, base, baseSinCsp) {
  console.log('\n[negativa] la CSP bloquea lo que debe y el control sin CSP no');
  const inyectar = () => {
    const s = document.createElement('script'); s.textContent = 'window.__neg = "ejecuto"'; document.head.append(s);
    const d = document.createElement('div'); d.innerHTML = '<img src="/favicon.svg" onload="window.__neg2 = \'ejecuto\'" onerror="window.__neg2 = \'ejecuto\'">'; document.body.append(d);
    const x = document.createElement('script'); x.src = 'http://127.0.0.2:9/ajeno.js'; document.head.append(x);
    const e = document.createElement('script'); e.src = '/js/__prueba-eval.js'; document.head.append(e);   // archivo del mismo origen (permitido): su eval() sí pasa por la CSP
  };
  const probar = async (b) => {
    const { ctx, page, violaciones } = await abrir(browser, b, 'escritorio', 'negativa');
    await ctx.route('**/js/__prueba-eval.js', (r) => r.fulfill({ contentType: 'text/javascript', body: "try { window.__ev = String(eval('1+1')); } catch (e) { window.__ev = 'bloqueado: ' + e.name; } try { window.__fn = String(new Function('return 3')()); } catch (e) { window.__fn = 'bloqueado: ' + e.name; }" }));
    await page.goto(`${b}/`, { waitUntil: 'load' });
    await page.evaluate(inyectar);
    await page.waitForTimeout(500);
    const r = { ev: await page.evaluate(() => `eval=${window.__ev} · new Function=${window.__fn}`), neg: await page.evaluate(() => window.__neg), neg2: await page.evaluate(() => window.__neg2), v: await violaciones() };
    await ctx.close();
    return r;
  };
  const con = await probar(base);
  nota(con.neg === undefined, 'con CSP: el <script> en línea inyectado NO se ejecutó', `window.__neg = ${con.neg}`);
  nota(con.neg2 === undefined, 'con CSP: el manejador en línea inyectado NO se ejecutó', `window.__neg2 = ${con.neg2}`);
  nota(/eval=bloqueado: EvalError · new Function=bloqueado: EvalError/.test(con.ev), 'con CSP: eval() y new Function() están bloqueados', con.ev);
  const dirs = con.v.map((x) => x.dir);
  nota(dirs.includes('script-src-elem'), 'con CSP: se registró la violación script-src-elem (script en línea y script de otro origen)', dirs.join(','));
  nota(dirs.includes('script-src-attr'), 'con CSP: se registró la violación script-src-attr (manejador en línea)');
  const sin = await probar(baseSinCsp);
  nota(sin.neg === 'ejecuto' && sin.neg2 === 'ejecuto' && sin.ev === 'eval=2 · new Function=3', 'control sin CSP: todo SÍ se ejecuta (la cabecera era lo único que lo frenaba)', `neg=${sin.neg} neg2=${sin.neg2} ${sin.ev}`);
}

(async () => {
  estaticas();
  const csp = arg('csp');
  const hud = arg('hud');
  const srv = await iniciar({ csp, hud });
  const srvSin = await iniciar({ csp: '', hud });
  const browser = await chromium.launch();
  let total = 0;
  try {
    for (const perfil of Object.keys(PERFILES).filter((p) => !SOLO || p === SOLO)) {
      for (const f of [recorrido, paginasSueltas, galeria, sinArranque]) {
        const { problemas, violaciones } = await f(browser, srv.url, perfil);
        total += violaciones.length;
        nota(violaciones.length === 0, `${perfil}/${f.name}: cero violaciones de CSP`, violaciones.map((v) => `${v.dir} ${v.bloqueado} (${v.marco})`).join('; '));
        nota(problemas.length === 0, `${perfil}/${f.name}: sin errores de consola, de página ni peticiones fallidas`, problemas.join(' | '));
      }
    }
    await negativa(browser, srv.url, srvSin.url);
  } finally {
    await browser.close();
    await srv.cerrar();
    await srvSin.cerrar();
  }
  console.log(`\n${fallos.length ? `FALLÓ: ${fallos.length} comprobación(es)` : 'TODO EN ORDEN'} · violaciones de CSP en los recorridos: ${total}`);
  process.exit(fallos.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
