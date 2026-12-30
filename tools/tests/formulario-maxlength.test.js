#!/usr/bin/env node
/* Prueba de SEG-002: los campos del formulario tienen tope de longitud y el tope NO corta lo que rellena el sitio.
   - Topes esperados: nombre 120, correo 254, teléfono 30, vehículo 120, mensaje 3000 (el campo de pregunta del asistente ya traía 200).
   - Peor caso real: las 20 piezas de «Mi lista» (bloque [Mi lista]) + una pregunta del asistente de 200 caracteres + lo que escriba la persona.
   - maxlength solo limita lo que la persona escribe o pega; un valor asignado por JavaScript (la lista, la pregunta) no se recorta, y
     tooLong solo se activa cuando la persona edita. La prueba lo mide en el navegador: nada se corta y el formulario sigue válido.
   Uso:  node tools/tests/formulario-maxlength.test.js   (levanta su propio servidor local; no envía el formulario) */
'use strict';
const { chromium } = require('playwright');
const { iniciar } = require('./servidor-netlify');

const TOPES = { nombre: 120, email: 254, telefono: 30, vehiculo: 120, mensaje: 3000 };
const fallos = [];
const nota = (ok, texto, detalle = '') => { console.log(`${ok ? '  ok  ' : ' FALLA'} ${texto}${detalle ? ` · ${detalle}` : ''}`); if (!ok) fallos.push(texto); };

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

      // 1) los topes están en el HTML
      const topes = await page.evaluate(() => Object.fromEntries(['nombre', 'email', 'telefono', 'vehiculo', 'mensaje'].map((n) => [n, document.querySelector(`form[name="contacto"] [name="${n}"]`).maxLength])));
      for (const [campo, max] of Object.entries(TOPES)) nota(topes[campo] === max, `maxlength de «${campo}» = ${max}`, `real ${topes[campo]}`);
      nota((await page.locator('#as-input').getAttribute('maxlength')) === '200', 'el campo de pregunta del asistente ya limita a 200');

      // 2) los topes funcionan con lo que la persona escribe o pega (se simula un pegado de 3500 caracteres)
      for (const [campo, max] of Object.entries(TOPES)) {
        const loc = page.locator(`form[name="contacto"] [name="${campo}"]`);
        await loc.fill('');
        await loc.focus();
        await page.keyboard.insertText('a'.repeat(3500));
        const largo = (await loc.inputValue()).length;
        nota(largo === max, `pegar 3500 caracteres en «${campo}» deja ${max}`, `quedaron ${largo}`);
        await loc.fill('');
      }
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));   // el botón del asistente aparece al salir del primer pantallazo
      await page.waitForTimeout(400);
      await page.locator('#as-launcher').click();
      await page.locator('#as-input').focus();
      await page.keyboard.insertText('p'.repeat(500));
      nota((await page.locator('#as-input').inputValue()).length === 200, 'pegar 500 caracteres en el asistente deja 200');
      await page.locator('#as-input').fill('');
      await page.locator('.as-close').click();

      // 3) peor caso: las 20 piezas + pregunta de 200 caracteres del asistente
      const esperado = await page.evaluate(() => {
        const todas = window.TF.mods().flatMap(({ cat, items }) => items.map((i) => ({ ...i, cat })));
        const lineas = todas.map((m) => `- ${m.name} (${m.cat})`);
        return { n: todas.length, ids: todas.map((m) => m.id), resumen: lineas.join('\n'), bloque: `[Mi lista]\n${lineas.join('\n')}\n[/Mi lista]` };
      });
      nota(esperado.n === 20, 'el catálogo tiene 20 piezas', String(esperado.n));
      for (const id of esperado.ids) await page.locator(`#mods label.chip:has(input[value="${id}"])`).click();
      nota((await page.evaluate(() => window.TF.count())) === 20, 'las 20 casillas quedaron marcadas');
      await page.locator('#sum-send').click();
      await page.waitForTimeout(700);
      const msg = page.locator('#mensaje');
      const tras = await msg.inputValue();
      nota(tras === esperado.bloque, '«Solicitar cotización» escribe el bloque [Mi lista] COMPLETO (20 piezas, nada recortado)', `${tras.length} caracteres de ${esperado.bloque.length}`);
      nota((await page.locator('#configuracion').inputValue()) === esperado.resumen, 'el campo oculto «configuracion» lleva las 20 piezas completas', `${esperado.resumen.length} caracteres`);

      const pregunta = ('¿Tienen garantía para mi Hilux? ' + 'x'.repeat(200)).slice(0, 200);   // exactamente 200 caracteres (el tope del campo)
      await page.locator('#as-launcher').click();
      await page.locator('#as-input').fill(pregunta);
      await page.locator('#as-form button[type="submit"]').click();
      await page.locator('#as-actions .as-chip', { hasText: 'Enviar mi pregunta al equipo' }).click();
      await page.waitForTimeout(700);
      const conPregunta = await msg.inputValue();
      nota(conPregunta === `${esperado.bloque}\n\nPregunta: ${pregunta}`, '«dejar la pregunta en el formulario» añade la pregunta COMPLETA tras la lista', `${conPregunta.length} caracteres (tope ${TOPES.mensaje})`);
      await page.locator('input[name="nombre"]').fill('Prueba automática');
      await page.locator('input[name="email"]').fill('prueba@example.invalid');
      await page.locator('input[name="vehiculo"]').fill('Defender 110 2015');
      const v2 = await page.evaluate(() => { const f = document.querySelector('form[name="contacto"]'); const m = document.querySelector('#mensaje'); return { formValido: f.checkValidity(), tooLong: m.validity.tooLong }; });
      nota(v2.formValido && !v2.tooLong, 'con lista + pregunta el formulario es VÁLIDO (checkValidity) y el mensaje no es «tooLong»');
      console.log(`  peor caso real: lista de 20 = ${esperado.bloque.length} + 2 + «Pregunta: » y 200 = ${conPregunta.length} de ${TOPES.mensaje}; le quedan ${TOPES.mensaje - conPregunta.length} caracteres a la persona`);

      // 4) la persona sigue pudiendo escribir después (hay margen), y un valor puesto por JS por encima del tope no se recorta
      await msg.focus();
      await page.keyboard.press('Control+End');
      await page.keyboard.insertText(' Gracias, quedo atento.');
      const v3 = await page.evaluate(() => { const m = document.querySelector('#mensaje'); return { largo: m.value.length, tooLong: m.validity.tooLong, valido: document.querySelector('form[name="contacto"]').checkValidity() }; });
      nota(v3.valido && !v3.tooLong, 'la persona puede añadir texto tras la lista y la pregunta; sigue válido', `${v3.largo} caracteres`);
      await page.keyboard.press('Escape');   // cierra el asistente (en escritorio queda abierto y tapa el resumen)
      await page.waitForTimeout(400);
      const estado = () => page.evaluate(() => { const t = document.querySelector('#mensaje'); return { largo: t.value.length, tooLong: t.validity.tooLong, valido: document.querySelector('form[name="contacto"]').checkValidity() }; });
      const conTexto = async (n) => {   // la persona escribe n caracteres y luego pulsa «Solicitar cotización» con las 20 piezas
        await msg.fill('');
        await msg.focus();
        await page.keyboard.insertText('b'.repeat(n));
        await page.locator('#sum-send').evaluate((x) => x.click());   // el botón del resumen puede quedar fuera de pantalla: se activa igual que con un clic
        await page.waitForTimeout(700);
        return msg.inputValue();
      };
      const media = await conTexto(1500);
      nota(media === `${'b'.repeat(1500)}\n\n${esperado.bloque}` && media.length <= TOPES.mensaje, 'una persona que ya escribió 1500 caracteres y añade la lista completa queda por debajo del tope', `${media.length} de ${TOPES.mensaje}`);
      await msg.focus();
      await page.keyboard.press('Control+End');
      await page.keyboard.press('Backspace');   // edición de la persona sobre un mensaje relleno por JS
      const e1 = await estado();
      nota(e1.valido && !e1.tooLong, 'y si la persona edita ese mensaje (borra un carácter) el formulario sigue válido', `${e1.largo} caracteres`);
      const larga = await conTexto(2900);
      const e2 = await estado();
      nota(larga === `${'b'.repeat(2900)}\n\n${esperado.bloque}` && larga.length > TOPES.mensaje, 'extremo: con 2900 caracteres escritos la lista se añade completa aunque pase del tope (maxlength no recorta valores puestos por JS)', `${larga.length} caracteres`);
      nota(e2.valido && !e2.tooLong, 'ese mensaje pasado del tope, puesto por JS, no deja el formulario inválido', `tooLong=${e2.tooLong}`);
      await msg.focus();
      await page.keyboard.press('Control+End');
      await page.keyboard.press('Backspace');
      const e3 = await estado();
      console.log(`  (informativo) en ese caso extremo, si la persona borra un carácter el navegador marca tooLong=${e3.tooLong} (${e3.largo} caracteres) y pide acortar a ${TOPES.mensaje}; hace falta escribir más de ${TOPES.mensaje - esperado.bloque.length - 2} caracteres antes de la lista para llegar ahí`);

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
