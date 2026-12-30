#!/usr/bin/env node
/* Prueba de BUG-002: al final de la página, el botón fijo del asistente (#as-launcher) no debe tapar el logo del pie
   («Volver arriba»). Mide en 1440×900, 1280×720 y 390×844: (1) los rectángulos no se cruzan, (2) elementFromPoint sobre una
   rejilla de puntos del logo devuelve siempre el logo, (3) un clic real en su mitad izquierda sube a #inicio y NO abre el asistente.
   Uso:  node tools/tests/pie-asistente.test.js   (levanta su propio servidor local; no necesita nada más) */
'use strict';
const { chromium } = require('playwright');
const { iniciar } = require('./servidor-netlify');

const PERFILES = [
  ['escritorio 1440×900', { viewport: { width: 1440, height: 900 } }],
  ['portátil 1280×720', { viewport: { width: 1280, height: 720 } }],
  ['móvil 390×844', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }],
];
const fallos = [];
const nota = (ok, texto, detalle = '') => { console.log(`${ok ? '  ok  ' : ' FALLA'} ${texto}${detalle ? ` · ${detalle}` : ''}`); if (!ok) fallos.push(texto); };

(async () => {
  const srv = await iniciar();
  const browser = await chromium.launch();
  try {
    for (const [nombre, ctxOpts] of PERFILES) {
      console.log(`\n[${nombre}]`);
      const ctx = await browser.newContext({ ...ctxOpts, serviceWorkers: 'block' });
      const page = await ctx.newPage();
      await page.goto(`${srv.url}/`, { waitUntil: 'load' });
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await page.waitForTimeout(600);   // el botón aparece al salir del primer pantallazo
      const m = await page.evaluate(() => {
        const r = (e) => { const b = e.getBoundingClientRect(); return { x0: b.left, y0: b.top, x1: b.right, y1: b.bottom }; };
        const lanz = document.querySelector('#as-launcher');
        const logo = document.querySelector('.site-footer .brand');
        const visible = getComputedStyle(lanz).visibility !== 'hidden' && lanz.getBoundingClientRect().width > 0 && !document.querySelector('#assistant').classList.contains('away');
        // rejilla de 7×3 puntos dentro del logo (no en los bordes)
        const b = logo.getBoundingClientRect();
        const cubiertos = [];
        for (let i = 0; i < 7; i += 1) for (let j = 0; j < 3; j += 1) {
          const x = b.left + (b.width * (i + 0.5)) / 7; const y = b.top + (b.height * (j + 0.5)) / 3;
          const el = document.elementFromPoint(x, y);
          if (!el || !logo.contains(el)) cubiertos.push(`(${Math.round(x)},${Math.round(y)}) → ${el ? (el.id ? `#${el.id}` : el.tagName.toLowerCase()) : 'nada'}`);
        }
        return { lanz: r(lanz), logo: r(logo), visible, cubiertos, y: Math.round(scrollY), max: Math.round(document.documentElement.scrollHeight - innerHeight) };
      });
      const cruza = m.lanz.x0 < m.logo.x1 && m.logo.x0 < m.lanz.x1 && m.lanz.y0 < m.logo.y1 && m.logo.y0 < m.lanz.y1;
      const f = (b) => `x ${Math.round(b.x0)}–${Math.round(b.x1)}, y ${Math.round(b.y0)}–${Math.round(b.y1)}`;
      nota(m.y >= m.max - 2, 'la página está desplazada hasta el final', `scrollY ${m.y} de ${m.max}`);
      nota(m.visible, 'el botón del asistente sigue visible y fijo (no se movió ni se quitó)', `#as-launcher ${f(m.lanz)}`);
      nota(!cruza, 'el botón y el logo del pie no se cruzan', `logo ${f(m.logo)}`);
      nota(m.cubiertos.length === 0, 'ningún punto del logo queda debajo de otro elemento', m.cubiertos.join('; '));
      // clic (o toque) real en la mitad izquierda del logo
      const b = m.logo;
      const x = b.x0 + (b.x1 - b.x0) * 0.25; const y = (b.y0 + b.y1) / 2;
      if (ctxOpts.hasTouch) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
      await page.waitForTimeout(900);
      const despues = await page.evaluate(() => ({ abierto: document.querySelector('#as-launcher').getAttribute('aria-expanded'), hash: location.hash, y: Math.round(scrollY) }));
      nota(despues.abierto === 'false', 'el clic en la mitad izquierda del logo NO abre el asistente', `aria-expanded=${despues.abierto}`);
      nota(despues.hash === '#inicio' && despues.y < m.y - 200, 'el clic vuelve arriba (#inicio)', `hash=${despues.hash}, scrollY ${m.y} → ${despues.y}`);
      await ctx.close();
    }
  } finally {
    await browser.close();
    await srv.cerrar();
  }
  console.log(`\n${fallos.length ? `FALLÓ: ${fallos.length} comprobación(es)` : 'TODO EN ORDEN'}`);
  process.exit(fallos.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
