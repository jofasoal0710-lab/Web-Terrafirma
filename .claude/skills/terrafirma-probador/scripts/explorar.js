#!/usr/bin/env node
/* Explorador de usuario: usa el sitio como una persona (clics/toques reales, teclado, textos raros, scroll, rotación)
   y anota todo lo que falla, con los pasos exactos para reproducirlo.

   Uso:   node explorar.js --url http://localhost:8765 --persona movil --pasos 80 --semilla 7 --salida ./salida [--flujo cotizar]
   Personas: escritorio | portatil | movil | movil-chico | tablet | teclado | lento | movimiento-reducido | texto-grande
   Requiere Playwright (ya instalado en el entorno: require('playwright')). No envía el formulario: intercepta todo POST.
   Seguro contra el sitio publicado: solo navega y hace clic, jamás envía datos reales. */
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > -1 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : d; };
const URL_ = arg('url', 'http://localhost:8765').replace(/\/$/, '');
const PERSONA = arg('persona', 'escritorio');
const PASOS = parseInt(arg('pasos', '60'), 10);
const SEMILLA = parseInt(arg('semilla', '1'), 10);
const SALIDA = path.resolve(arg('salida', './salida-probador'));
const FLUJO = arg('flujo', '');
fs.mkdirSync(SALIDA, { recursive: true });

const PERSONAS = {
  escritorio: { ctx: { viewport: { width: 1440, height: 900 } } },
  portatil: { ctx: { viewport: { width: 1280, height: 720 } } },
  movil: { ctx: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, tactil: true },
  'movil-chico': { ctx: { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, tactil: true },
  tablet: { ctx: { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, tactil: true },
  teclado: { ctx: { viewport: { width: 1280, height: 800 } }, soloTeclado: true },
  lento: { ctx: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, tactil: true, lento: true },
  'movimiento-reducido': { ctx: { viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' } },
  'texto-grande': { ctx: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, tactil: true, textoGrande: true },
};
const P = PERSONAS[PERSONA];
if (!P) { console.error('Persona desconocida. Opciones: ' + Object.keys(PERSONAS).join(', ')); process.exit(2); }

// generador pseudoaleatorio con semilla: la misma semilla repite el mismo recorrido
let s = SEMILLA >>> 0;
const rnd = () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];

const TEXTOS = ['', 'a', 'Juan Pérez', 'Ñandú Ñ'.repeat(40), '😀🚙🔥', '<img src=x onerror="window.__xss=1">', '<script>window.__xss=2</script>', "'; DROP TABLE users;--", '   ', 'x'.repeat(3000), '-1', '9'.repeat(40), 'correo@sin-arroba', 'a@b.co', '\u202Eoculto', 'línea 1\nlínea 2'];

/* ---------- utilidades dentro de la página (atraviesan Shadow DOM abierto) ---------- */
const EN_PAGINA = () => {
  const SEL = 'a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=tab],[role=radio],[role=checkbox],[role=link],[tabindex]:not([tabindex="-1"])';
  const deepAll = () => { const out = []; const walk = (r) => { r.querySelectorAll(SEL).forEach((e) => out.push(e)); r.querySelectorAll('*').forEach((e) => { if (e.shadowRoot) walk(e.shadowRoot); }); }; walk(document); return out; };
  const deepAt = (x, y) => { let el = document.elementFromPoint(x, y); while (el && el.shadowRoot) { const i = el.shadowRoot.elementFromPoint(x, y); if (!i || i === el) break; el = i; } return el; };
  const hostOf = (n) => (n.parentNode && n.parentNode.host) || n.parentNode;
  const dentro = (a, b) => { for (let n = a; n; n = hostOf(n)) if (n === b) return true; return false; };
  const desc = (e) => { const t = (e.getAttribute('aria-label') || e.innerText || e.value || e.getAttribute('alt') || e.getAttribute('title') || '').replace(/\s+/g, ' ').trim().slice(0, 40); const nm = e.getAttribute('name') ? `[name=${e.getAttribute('name')}]` : ''; return `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${e.classList && e.classList.length ? '.' + [...e.classList].slice(0, 2).join('.') : ''}${nm}${t ? ' «' + t + '»' : ''}`; };
  const visible = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05 && cs.pointerEvents !== 'none' && !e.disabled; };
  window.__ex = { deepAll, deepAt, dentro, desc, visible };
};

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...P.ctx, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const anomalias = []; const pasos = []; const vistos = new Set();
  let ultimoPaso = 0;
  const nota = (tipo, msg, extra = {}) => {
    const clave = tipo + '|' + msg.slice(0, 120);
    if (vistos.has(clave)) return; vistos.add(clave);
    const n = anomalias.length + 1; const img = `anomalia-${String(n).padStart(2, '0')}.png`;
    anomalias.push({ n, tipo, msg, paso: ultimoPaso, repro: pasos.slice(-8), captura: img, ...extra });
    page.screenshot({ path: path.join(SALIDA, img) }).catch(() => {});
  };

  // el formulario nunca se envía de verdad
  await page.route('**/*', (route) => (route.request().method() === 'POST' ? route.fulfill({ status: 200, contentType: 'text/html', body: '<h1>simulado</h1>' }) : route.continue()));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) nota('consola', `${m.type()}: ${m.text()}`.slice(0, 300)); });
  page.on('pageerror', (e) => nota('error-js', e.message.slice(0, 300)));
  page.on('requestfailed', (r) => { if (!/favicon/.test(r.url())) nota('red', `falló ${r.method()} ${r.url().slice(0, 140)} (${(r.failure() || {}).errorText || ''})`); });
  page.on('response', (r) => { if (r.status() >= 400 && new URL(r.url()).origin === new URL(URL_).origin) nota('red', `HTTP ${r.status()} ${r.url().slice(0, 140)}`); });
  page.on('dialog', (d) => { nota('dialogo', `apareció un ${d.type()}: «${d.message().slice(0, 80)}»`); d.dismiss().catch(() => {}); });
  ctx.on('page', async (p) => { if (p !== page) { await p.waitForTimeout(400).catch(() => {}); const u = p.url(); nota('pestaña-nueva', /^chrome-error/.test(u) ? 'un enlace abrió una pestaña nueva (enlace externo; en esta red de pruebas está bloqueado)' : `se abrió una pestaña nueva: ${u.slice(0, 100)}`); await p.close().catch(() => {}); } });

  if (P.lento) {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 300, downloadThroughput: 200 * 1024, uploadThroughput: 94 * 1024 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
  await page.addInitScript(() => { window.__lcp = 0; try { new PerformanceObserver((l) => { const e = l.getEntries(); window.__lcp = e[e.length - 1].startTime; }).observe({ type: 'largest-contentful-paint', buffered: true }); } catch (e) { /* */ } window.__cls = 0; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); } catch (e) { /* */ } });

  const t0 = Date.now();
  await page.goto(URL_ + '/', { waitUntil: 'load', timeout: 60000 });
  const tCarga = Date.now() - t0;
  let tConf = null;
  try { await page.waitForFunction(() => { const c = document.querySelector('#configurador'); return c && (c.classList.contains('ready') || c.hidden); }, null, { timeout: 20000 }); tConf = Date.now() - t0; } catch (e) { nota('lento', 'el configurador no estuvo listo en 20 s'); }
  if (P.textoGrande) await page.addStyleTag({ content: 'html{font-size:200% !important}' });
  await page.evaluate(EN_PAGINA);
  await page.waitForTimeout(600);

  const paso = (t) => { ultimoPaso++; pasos.push(`${ultimoPaso}. ${t}`); };
  const sinDesborde = async () => {
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (ov > 1) nota('desborde', `la página se desborda ${ov}px en horizontal (hay que desplazarla de lado)`);
  };
  const elegir = async () => page.evaluate(() => {
    const t = window.__ex; const todos = t.deepAll().filter(t.visible); window.__cand = todos;
    return todos.map((e, i) => { const r = e.getBoundingClientRect(); return { i, d: t.desc(e), tag: e.tagName.toLowerCase(), tipo: e.type || '', w: Math.round(r.width), h: Math.round(r.height), href: e.getAttribute('href') || '', blank: e.target === '_blank', rel: e.rel || '' }; });
  });
  const centro = (i) => page.evaluate((i) => { const e = window.__cand[i]; if (!e) return null; e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); const r = e.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; const t = window.__ex; if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return { x, y, ok: true, fuera: true }; const hit = t.deepAt(x, y); const enDialogo = (() => { for (let n = hit; n; n = (n.parentNode && n.parentNode.host) || n.parentNode) if (n.getAttribute && (n.getAttribute('role') === 'dialog' || n.getAttribute('aria-modal') || n.id === 'menu' || n.tagName === 'NAV')) return true; return false; })(); return { x, y, ok: !!hit && (t.dentro(hit, e) || t.dentro(e, hit)), enDialogo, tapa: hit && !t.dentro(hit, e) ? t.desc(hit) : '' }; }, i);
  const foco = () => page.evaluate(() => { let a = document.activeElement; while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; if (!a || a === document.body) return null; const cs = getComputedStyle(a); const r = a.getBoundingClientRect(); return { d: window.__ex.desc(a), anillo: (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || (cs.boxShadow && cs.boxShadow !== 'none'), visible: r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth, w: r.width, h: r.height }; });

  /* ---------- flujo guiado: lo que haría un cliente que quiere cotizar ---------- */
  if (FLUJO === 'cotizar') {
    paso('abrir la página y mirar el configurador');
    const marcas = ['Snorkel', 'Winch', 'Estribos', 'Barra LED'];
    for (const m of marcas) {
      const items = await elegir(); const it = items.find((x) => x.tag === 'button' && /Añadir a mi lista/i.test(x.d) && x.i >= 0);
      if (!it) { nota('flujo', `no encuentro un botón «Añadir a mi lista» para ${m}`); break; }
      const c = await centro(it.i); paso(`añadir una pieza: ${it.d}`);
      if (c && !c.ok) nota('tapado', `el botón ${it.d} está tapado por ${c.tapa || 'otro elemento'}`);
      if (c) { if (P.tactil) await page.touchscreen.tap(c.x, c.y); else await page.mouse.click(c.x, c.y); }
      await page.waitForTimeout(250);
    }
    const n = await page.evaluate(() => (window.TF ? window.TF.count() : -1));
    if (n < 3) nota('flujo', `tras añadir 4 piezas la lista tiene ${n}`);
    const items = await elegir(); const cta = items.find((x) => x.d.includes('#head-cta')) || items.find((x) => /Solicitar cotización|Cotizar/i.test(x.d));
    if (cta) { const c = await centro(cta.i); paso(`pulsar ${cta.d}`); if (P.tactil) await page.touchscreen.tap(c.x, c.y); else await page.mouse.click(c.x, c.y); await page.waitForTimeout(900); }
    else nota('flujo', 'no encuentro el botón «Solicitar cotización» visible');
    const msg = await page.evaluate(() => (document.querySelector('#mensaje') || {}).value || '');
    if (!/\[Mi lista\]/.test(msg)) nota('flujo', 'al pedir cotización el formulario no recibió la lista en el mensaje');
    const foc = await foco(); if (!foc || !/nombre/i.test(foc.d)) nota('flujo', `tras «Cotizar» el foco no está en el campo Nombre (está en ${foc ? foc.d : 'nada'})`);
    await sinDesborde();
  }

  /* ---------- persona de teclado: recorrer con Tab y verificar el foco ---------- */
  if (P.soloTeclado) {
    let previo = ''; let repetidos = 0; let perdidos = 0; const vistosFoco = new Set();
    for (let k = 0; k < Math.max(PASOS, 60); k++) {
      await page.keyboard.press('Tab'); paso('tecla Tab');
      let f = null;   // el navegador desplaza hasta el foco con scroll suave: se espera a que llegue (hasta 3 s)
      for (let w = 0; w < 15; w++) { await page.waitForTimeout(P.ctx.reducedMotion ? 60 : 200); f = await foco(); if (!f || f.visible) break; }
      if (!f) { perdidos++; if (perdidos >= 2) nota('foco', 'el foco se pierde: dos Tab seguidos sin ningún elemento enfocado'); continue; }
      perdidos = 0;
      if (!f.anillo) nota('foco', `no se ve dónde está el foco en ${f.d}`);
      if (!f.visible) nota('foco', `el foco está fuera de la pantalla en ${f.d}`);
      repetidos = f.d === previo ? repetidos + 1 : 0; previo = f.d;
      if (repetidos >= 3) { nota('foco', `trampa de foco: Tab no avanza desde ${f.d}`); await page.keyboard.press('Escape'); }
      vistosFoco.add(f.d);
      if (rnd() < 0.15) { const t = pick(['Enter', 'Space', 'ArrowRight', 'ArrowDown', 'Escape']); await page.keyboard.press(t); paso(`tecla ${t} sobre ${f.d}`); await page.waitForTimeout(120); }
      await sinDesborde();
    }
    pasos.push(`(se recorrieron ${vistosFoco.size} elementos distintos con Tab)`);
  } else {
    /* ---------- recorrido aleatorio ---------- */
    const pocos = new Set();
    for (let k = 0; k < PASOS; k++) {
      const antes = page.url();
      const t = Date.now();
      const r = rnd();
      try {
        if (r < 0.70) {
          const items = await elegir(); if (!items.length) { nota('vacio', 'no hay ningún elemento interactivo visible'); break; }
          const it = pick(items); const c = await centro(it.i); if (!c) continue;
          if (P.tactil && (it.h < 40 || it.w < 40) && it.tag !== 'a' && !pocos.has(it.d)) { pocos.add(it.d); nota('objetivo-pequeño', `${it.d} mide ${it.w}×${it.h}px (para el dedo conviene ≥ 40 px; WCAG 2.2 exige al menos 24)`); }
          if (c.fuera) continue;   // enlaces de salto y similares: fuera de pantalla a propósito
          if (!c.ok) { if (!c.enDialogo) nota('tapado', `${it.d} no se puede tocar: lo tapa ${c.tapa || 'otro elemento'}`); continue; }
          if (['text', 'email', 'tel', 'search', 'url', 'number', 'password'].includes(it.tipo) || it.tag === 'textarea') {
            const v = pick(TEXTOS); paso(`escribir ${JSON.stringify(v.slice(0, 30))}${v.length > 30 ? '…' : ''} en ${it.d}`);
            await page.mouse.click(c.x, c.y); await page.keyboard.press('Control+A'); if (v) await page.keyboard.insertText(v); else await page.keyboard.press('Delete');
            if (rnd() < 0.3) { await page.keyboard.press('Enter'); await page.waitForTimeout(200); }
          } else if (it.tag === 'select') {
            paso(`elegir una opción en ${it.d}`);
            await page.evaluate((i) => { const e = window.__cand[i]; if (e.options.length) { e.selectedIndex = Math.floor(Math.random() * e.options.length); e.dispatchEvent(new Event('change', { bubbles: true })); } }, it.i);
          } else {
            paso(`${P.tactil ? 'tocar' : 'hacer clic en'} ${it.d}`);
            if (P.tactil) await page.touchscreen.tap(c.x, c.y); else await page.mouse.click(c.x, c.y);
          }
          if (it.tag === 'a' && it.href && /^https?:/.test(it.href) && it.blank && !/noopener/.test(it.rel)) nota('seguridad', `el enlace ${it.d} abre pestaña nueva sin rel="noopener" (${it.href.slice(0, 60)})`);
        } else if (r < 0.80) { const d = pick([400, 900, -500, -1200, 3000]); paso(`desplazar ${d}px`); await page.mouse.wheel(0, d); }
        else if (r < 0.90) { const key = pick(['Escape', 'Tab', 'Enter', 'ArrowRight', 'ArrowLeft', 'ArrowDown', 'Home', 'End']); paso(`pulsar ${key}`); await page.keyboard.press(key); }
        else if (r < 0.95 && P.tactil) { const w = P.ctx.viewport.width, h = P.ctx.viewport.height; paso(`girar el dispositivo (${h}×${w})`); await page.setViewportSize({ width: h, height: w }); await page.waitForTimeout(300); await sinDesborde(); await page.setViewportSize({ width: w, height: h }); }
        else { paso('recargar la página'); await page.reload({ waitUntil: 'load' }); await page.evaluate(EN_PAGINA); }
        await page.waitForTimeout(120);
        if (page.url().replace(/#.*/, '') !== antes.replace(/#.*/, '')) {
          if (new URL(page.url()).origin !== new URL(URL_).origin) nota('enlace-externo', `un clic llevó a otro sitio: ${page.url().slice(0, 100)}`);
          else nota('navegacion', `un clic cambió de página: ${page.url()}`);
          await page.goto(URL_ + '/', { waitUntil: 'load' }).catch(() => {}); await page.evaluate(EN_PAGINA);
        }
        if (!(await page.evaluate(() => !!window.__ex))) await page.evaluate(EN_PAGINA);
        await sinDesborde();
        if (Date.now() - t > 3000) nota('lento', `el paso «${pasos[pasos.length - 1]}» tardó ${Date.now() - t} ms`);
      } catch (e) { nota('herramienta', `el paso ${ultimoPaso} falló: ${String(e.message).split('\n')[0].slice(0, 160)}`); try { await page.evaluate(EN_PAGINA); } catch (x) { /* */ } }
    }
    const xss = await page.evaluate(() => window.__xss).catch(() => undefined);
    if (xss) nota('seguridad', 'un texto escrito por el usuario se ejecutó como código (XSS)');
  }

  /* ---------- cierre ---------- */
  const met = await page.evaluate(() => ({ lcp: Math.round(window.__lcp), cls: +window.__cls.toFixed(4), vehiculos: !!document.querySelector('#configurador') && !!document.querySelector('#configurador').shadowRoot })).catch(() => ({}));
  await page.screenshot({ path: path.join(SALIDA, 'final.png'), fullPage: false }).catch(() => {});
  await browser.close();
  const rep = { url: URL_, persona: PERSONA, pasos: ultimoPaso, semilla: SEMILLA, tiempos: { cargaMs: tCarga, configuradorListoMs: tConf }, metricas: met, anomalias };
  fs.writeFileSync(path.join(SALIDA, 'informe.json'), JSON.stringify(rep, null, 2));
  const md = [`# Informe del usuario probador · ${PERSONA}`, '', `- Sitio: ${URL_}`, `- Pasos: ${ultimoPaso} (semilla ${SEMILLA}: mismo número = mismo recorrido)`, `- Carga: ${tCarga} ms · configurador listo: ${tConf === null ? 'no' : tConf + ' ms'} · LCP ${met.lcp || '?'} ms · CLS ${met.cls ?? '?'}`, `- Anomalías: ${anomalias.length}`, ''];
  anomalias.forEach((a) => { md.push(`## ${a.n}. [${a.tipo}] ${a.msg}`, `Paso ${a.paso}. Captura: ${a.captura}`, 'Para reproducir:', ...a.repro.map((r) => `- ${r}`), ''); });
  fs.writeFileSync(path.join(SALIDA, 'informe.md'), md.join('\n'));
  console.log(md.join('\n'));
  process.exit(0);
})().catch((e) => { console.error('Falló el explorador:', e); process.exit(1); });
