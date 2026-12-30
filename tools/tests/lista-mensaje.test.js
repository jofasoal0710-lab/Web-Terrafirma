#!/usr/bin/env node
/* Prueba de BUG-004: el bloque [Mi lista] que «Solicitar cotización» escribe en el mensaje no puede quedar desfasado.
   Con el bloque ya escrito, cualquier cambio de la lista (añadir, quitar, «Limpiar selección», «Vaciar lista», un kit, el asistente)
   debe actualizarlo, y con la lista vacía debe quitarlo; el texto que la persona escribió alrededor se conserva y lo que viaja
   en el campo oculto `configuracion` coincide siempre con lo que se ve en el mensaje.
   Uso:  node tools/tests/lista-mensaje.test.js   (levanta su propio servidor local; no envía el formulario) */
'use strict';
const { chromium } = require('playwright');
const { iniciar } = require('./servidor-netlify');

const fallos = [];
const nota = (ok, texto, detalle = '') => { console.log(`${ok ? '  ok  ' : ' FALLA'} ${texto}${detalle ? ` · ${detalle}` : ''}`); if (!ok) fallos.push(texto); };
const lineasDe = (t) => { const m = t.match(/\[Mi lista\]\n?([\s\S]*?)\n?\[\/Mi lista\]/); return m ? m[1].split('\n').filter(Boolean) : null; };

(async () => {
  const srv = await iniciar();
  const browser = await chromium.launch();
  try {
    for (const [nombre, opts] of [['escritorio 1440×900', { viewport: { width: 1440, height: 900 } }], ['móvil 390×844', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
      console.log(`\n[${nombre}]`);
      const ctx = await browser.newContext({ ...opts, serviceWorkers: 'block' });
      await ctx.route((u) => !['127.0.0.1', 'localhost'].includes(u.hostname), (r) => r.abort());
      const page = await ctx.newPage();
      const errores = [];
      page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });
      page.on('pageerror', (e) => errores.push(String(e)));
      await page.goto(`${srv.url}/`, { waitUntil: 'load' });
      await page.waitForSelector('#configurador.ready');

      const msg = page.locator('#mensaje');
      const chip = (id) => page.locator(`#mods label.chip:has(input[value="${id}"])`);
      const estado = () => page.evaluate(() => ({ mensaje: document.querySelector('#mensaje').value, config: document.querySelector('#configuracion').value, valido: document.querySelector('form[name="contacto"]').checkValidity(), requerido: document.querySelector('#mensaje').required }));
      const igual = async (texto) => {   // lo que se ve en el bloque == lo que viaja en `configuracion`
        const e = await estado();
        const enMensaje = lineasDe(e.mensaje);
        nota(JSON.stringify(enMensaje) === JSON.stringify(e.config.split('\n').filter(Boolean)), texto, `mensaje ${JSON.stringify(enMensaje)} · configuracion ${JSON.stringify(e.config.split('\n').filter(Boolean))}`);
        return e;
      };

      // 0) sin pulsar «Solicitar cotización» el mensaje no se toca (comportamiento anterior)
      await page.locator('#cotizador').scrollIntoViewIfNeeded();
      await chip('rack').click();
      await chip('led').click();
      nota((await estado()).mensaje === '', 'sin pulsar «Solicitar cotización» el mensaje sigue vacío');

      // la persona escribe algo antes de pedir la cotización
      await msg.fill('Hola, es para mi Defender 110.');
      await page.locator('#sum-send').click();
      await page.waitForTimeout(700);
      let e = await igual('tras «Solicitar cotización» el bloque del mensaje coincide con configuracion (2 piezas)');
      nota(e.mensaje.startsWith('Hola, es para mi Defender 110.\n\n[Mi lista]'), 'el texto de la persona se conserva antes del bloque');

      // A) añadir una pieza más sin volver a pulsar nada
      await chip('winch').click();
      e = await igual('A · al añadir una pieza el bloque se actualiza (3 piezas)');
      nota(lineasDe(e.mensaje).length === 3, 'A · el bloque trae 3 filas', String(lineasDe(e.mensaje).length));

      // B) quitar una pieza desmarcando su casilla
      await chip('rack').click();
      e = await igual('B · al quitar una pieza el bloque se actualiza (2 piezas)');
      nota(!e.mensaje.includes('Portaequipajes'), 'B · la pieza quitada ya no aparece en el mensaje');

      // la persona escribe también después del bloque
      await msg.focus();
      await page.keyboard.press('Control+End');
      await page.keyboard.insertText('\n\nGracias, quedo atento.');
      await chip('trab').click();
      e = await igual('añadir otra pieza con texto escrito antes y después del bloque actualiza solo el bloque');
      nota(e.mensaje.startsWith('Hola, es para mi Defender 110.\n\n[Mi lista]') && e.mensaje.endsWith('[/Mi lista]\n\nGracias, quedo atento.'), 'el texto de la persona antes y después del bloque queda intacto');

      // C) «Limpiar selección»: el bloque desaparece y el texto de la persona se conserva
      await page.locator('#sum-clear').click();
      e = await estado();
      nota(!e.mensaje.includes('[Mi lista]') && !e.mensaje.includes('[/Mi lista]'), 'C · con la lista vacía el mensaje ya no trae el bloque');
      nota(e.mensaje === 'Hola, es para mi Defender 110.\n\nGracias, quedo atento.', 'C · el texto de la persona se conserva, sin saltos de línea de más', JSON.stringify(e.mensaje));
      nota(e.config === '', 'C · configuracion queda vacía');

      // C') con la lista vacía y sin texto propio el formulario vuelve a pedir el mensaje
      await msg.fill('');
      await chip('led').click();
      await page.locator('#sum-send').click();
      await page.waitForTimeout(700);
      await igual('con una sola pieza el bloque coincide con configuracion');
      await page.locator('#sum-clear').click();
      await page.locator('input[name="nombre"]').fill('Prueba automática');
      await page.locator('input[name="email"]').fill('prueba@example.invalid');
      await page.locator('input[name="vehiculo"]').fill('Defender 110 2015');
      e = await estado();
      nota(e.mensaje === '' && e.requerido && !e.valido, 'C · con 0 piezas y sin texto el mensaje queda vacío y el formulario NO es válido (no se puede enviar una lista descartada)', `mensaje=${JSON.stringify(e.mensaje)} required=${e.requerido} valido=${e.valido}`);

      // E) con 0 piezas, el botón «Cotizar» del configurador tampoco deja un bloque
      await page.locator('#configurador #head-cta').click();
      await page.waitForTimeout(700);
      e = await estado();
      nota(!e.mensaje.includes('[Mi lista]'), 'E · con 0 piezas «Cotizar» del configurador no escribe ni deja un bloque');

      // los espacios y las líneas en blanco de la persona alrededor del bloque no se tocan; al vaciar solo se quita la línea en blanco que lo separaba
      await page.evaluate(() => window.TF.add(['led'], true));
      await msg.fill('Hola   \n\n[Mi lista]\n- texto viejo\n[/Mi lista]\n\n   con sangría\n\n\nfin');
      await chip('trab').click();
      e = await estado();
      nota(e.mensaje === `Hola   \n\n[Mi lista]\n${e.config}\n[/Mi lista]\n\n   con sangría\n\n\nfin`, 'con espacios y líneas en blanco de la persona alrededor, el bloque se reescribe y lo de afuera queda byte a byte', JSON.stringify(e.mensaje.slice(0, 20)) + '…');
      await page.locator('#sum-clear').click();
      e = await estado();
      nota(e.mensaje === 'Hola   \n\n   con sangría\n\n\nfin', 'al vaciar la lista solo se quita el bloque y la línea en blanco que lo separaba (la sangría y los espacios de la persona quedan)', JSON.stringify(e.mensaje));

      // otros caminos que cambian la lista: kit del sitio, asistente y «Vaciar lista» del configurador
      await page.evaluate(() => window.TF.add(['skid', 'rock'], true));
      await page.locator('#sum-send').evaluate((b) => b.click());
      await page.waitForTimeout(700);
      await page.evaluate(() => window.TF.add(['faros'], true));
      await igual('al añadir por TF.add (kits, asistente, configurador) el bloque se actualiza (3 piezas)');
      await page.evaluate(() => window.TF.toggle('skid', true));
      await igual('al quitar por TF.toggle (configurador) el bloque se actualiza (2 piezas)');
      await page.evaluate(() => window.TF.clear(true));
      e = await estado();
      nota(!e.mensaje.includes('[Mi lista]') && e.config === '', 'al vaciar por TF.clear (configurador) el bloque desaparece');

      // el asistente sigue dejando su pregunta tras el bloque, y el bloque sigue actualizándose
      await page.evaluate(() => window.TF.add(['winch'], true));
      await page.locator('#sum-send').evaluate((b) => b.click());
      await page.waitForTimeout(600);
      await page.evaluate(() => window.TF.askTeam('¿Sirve para mi Hilux?'));
      await page.evaluate(() => window.TF.add(['led'], true));
      e = await igual('con la pregunta del asistente escrita, el bloque sigue actualizándose');
      nota(e.mensaje.endsWith('[/Mi lista]\n\nPregunta: ¿Sirve para mi Hilux?'), 'la pregunta del asistente queda tras el bloque', JSON.stringify(e.mensaje.slice(-60)));

      nota(errores.length === 0, 'sin errores de consola ni de página', errores.join(' | '));
      await ctx.close();
    }
  } finally {
    await browser.close();
    await srv.cerrar();
  }
  console.log(`\n${fallos.length ? `FALLÓ: ${fallos.length} comprobación(es)` : 'TODO EN ORDEN'}`);
  process.exit(fallos.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
