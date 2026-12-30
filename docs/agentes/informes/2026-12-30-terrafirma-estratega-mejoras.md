# Informe del estratega · primeras mejoras (ronda 1) · 2026-12-30

Autor: `terrafirma-estratega`. **Solo propuesta**: no toqué `public/`, `netlify.toml` ni `tools/`. Las filas `MEJ-001…011` están en `docs/agentes/TABLERO.md`. Nadie debe implementar nada de esto hasta que el director y el usuario prioricen.

Etiquetas de honestidad: **[D]** dato que vi o medí yo · **[I]** inferencia mía · **[O]** opinión mía. Todo «impacto esperado» es [I]: el sitio no tiene analítica, así que no existe una línea base de conversión (ver MEJ-005).

## 0. Cómo se obtuvo

- Sitio local en el puerto 8775 (árbol de trabajo de la rama `claude/mejoras-tablero-179863950531618`, que ya tenía CSS sin commit de `terrafirma-visual-3d` por UX-001) y sitio publicado `https://terrafirma-costarica.netlify.app/` (solo GET). Las medidas de maquetación móvil que uso salen **idénticas** en ambos (§2), así que no dependen de ese CSS a medias.
- Playwright (Chromium) a 390×844 con toque y a 1440×900. Recorrí: primer pantallazo, tarjetas, añadir 3 piezas, «Cotizar», formulario, pestaña «Mi lista», sin JavaScript, el asistente con 22 preguntas y los tres caminos que llevan al formulario. El formulario **nunca se envió** (POST interceptado).
- `explorar.js` (móvil y escritorio, semilla 21, flujo `cotizar`): sin errores de consola ni de red propios. Solo avisó de Instagram (bloqueado en esta red, esperado) y de `a.brand` «tapado» en móvil, el mismo patrón que el tablero ya tiene como falso positivo; **no lo investigué**.
- Código leído: `public/index.html`, `js/main.js`, `js/assistant.js`, `js/configurador.js`, `js/configurador-data.js`, `gracias.html`, `404.html`, `netlify.toml`, `sitemap.xml`, `robots.txt`. `PRODUCT.md`, `DESIGN.md`, el tablero y el informe base.
- Inspiración (con moderación): `terrafirma4x4.com` abrió con WebFetch; de otros sitios 4x4 solo vi resultados de búsqueda, no los revisé a fondo.
- Capturas en `docs/agentes/informes/img/estratega-*.png`.

## 1. Resumen: «hazlas primero»

Ordenadas por impacto/esfuerzo. Todas respetan las reglas del producto (sin precios, sin neumáticos, garantía solo del fabricante, nada inventado, lista única); lo que necesita una decisión o un dato del usuario está marcado.

| # | ID | Qué | Plano | Esfuerzo | Dueño | Depende del usuario |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | MEJ-001 | El formulario muestra y envía **siempre la lista real** (hoy puede enviar una lista desfasada o no mostrar ninguna) | Lógica | S–M | terrafirma-dev | No |
| 2 | MEJ-002 | Móvil: «Cotizar (n)» siempre a mano y la primera pieza sin hacer scroll | Visual + lógica | M | terrafirma-visual-3d con terrafirma-dev | No |
| 3 | MEJ-003 | Un canal directo: WhatsApp y «correo **o** teléfono» | Negocio + lógica | S tras el dato | usuario → dev | **Sí** (datos y decisión) |
| 4 | MEJ-004 | Asistente: lagunas probadas (llantas/neumáticos, disponibilidad, falta de salida al equipo) | Lógica | S | terrafirma-dev | Texto de neumáticos |
| 5 | MEJ-005 | Medir sin rastreadores: «origen» dentro del formulario y decidir si hay analítica | Lógica / medición | S (a) · M (b) | terrafirma-dev | **Sí** (privacidad) |

El resto (MEJ-006…011) está en §4. Lo descartado, con motivo, en §5.

## 2. Mediciones (todas [D], móvil 390×844 salvo que diga otra cosa)

| Qué | Valor | Nota |
| --- | --- | --- |
| Alto de la página | 8.955 px = 10,6 pantallazos | Publicado y local iguales. Secciones: hero 1,3 · accesorios 1,9 · kits 1,2 · instalación 1,8 · «Arma tu lista» 2,5 · contacto 1,5 · pie 0,3 |
| Primer pantallazo | h1 y párrafo (y 93–308), fila «Configura tu 4x4 / Cotizar» (y 324–389), escenario (y 389–718), vehículo de 193 px de alto, pestañas (y 719–793), chips de categoría asomando | Las tarjetas de piezas no se ven |
| Primera tarjeta de pieza | y 855–1090; su botón «Añadir a mi lista» en y 1031–1075 | **231 px bajo el borde** de la pantalla (844) |
| Carrusel de piezas | 4.702 px de ancho para 390 de ventana; 20 tarjetas de 235 px de alto | ≈12 pantallazos de deslizamiento, 1,5 tarjetas por vista |
| «Cotizar» del configurador a scrollY 295 | y 39–83 bajo una cabecera fija de 73 px | 34 de sus 44 px tapados |
| Cabecera fija en móvil | logo + hamburguesa; «Solicitar cotización» del sitio vive dentro del menú (ancho 0 fuera del menú) | |
| Formulario tras «Cotizar» (3 piezas) | llega con «Nombre» enfocado; el mensaje (con la lista) queda en y 1012 y el botón de envío en y 1170 | La lista elegida no se ve al llegar |
| Campos obligatorios | Nombre, Correo, Vehículo (el mensaje solo si la lista está vacía) | Teléfono y «Uso principal» opcionales |
| Escritorio 1440×900 | «Solicitar cotización» aparece **dos veces** en el primer pantallazo (cabecera x 1145 y configurador x 1252) | |
| Carga local (sin límite) | carga 123 ms · configurador listo 194 ms · LCP 180 ms · 15 peticiones · 399 KB sin comprimir | |
| Carga local con red lenta (1,6 Mbps, 150 ms) y CPU 4× | FCP 1,09 s · LCP 2,30 s · configurador listo 2,63 s · vehículo visible 2,73 s | |
| Publicado (desde este entorno, vía proxy) | carga 1,65 s · LCP 1,59 s · 17 peticiones · 312 KB con brotli · CLS 0 | La latencia del proxy no es la de un teléfono en Costa Rica |
| Sin JavaScript | el contenido se lee, el formulario funciona y el hueco del configurador mide 0 px (no deja un agujero) | `estratega-movil-07-sin-js.png` |
| Analítica en el código | ninguna (búsqueda de gtag/analytics/plausible/pixel/etc. en `public/`: sin resultados) | |

Veredicto de rendimiento [D+O]: la carga ya es buena; **no es una prioridad** (§5).

## 3. Propuestas «hazlas primero»

### MEJ-001 · El formulario muestra y envía siempre la lista real

**Problema [D].** Hay tres comportamientos distintos según por dónde se llegue al formulario:
1. Por el menú («Solicitar cotización», `index.html:50`) o por «Agenda tu instalación» (`index.html:235`), que son anclas a `#contacto`: el mensaje queda vacío y su texto dice «Ya incluimos tu lista» (`main.js:242`), pero **no hay nada en pantalla que muestre la lista**. Captura `estratega-escritorio-05-formulario-por-menu.png`: dos piezas elegidas y ninguna visible en el formulario.
2. Por `TF.request` (botón del configurador, de «Mi lista» y del asistente, `main.js:272-276`): se escribe un bloque `[Mi lista]` en el mensaje, pero es **una copia que no se actualiza**. Medido: con 2 piezas en el bloque, tras añadir una tercera el mensaje sigue con 2 y el campo oculto `configuracion` (`main.js:238`) tiene 3, de modo que el envío lleva dos listas distintas. Y tras «Vaciar lista» el bloque con las 2 piezas ya quitadas **sigue en el mensaje**: el formulario pasa la validación en cuanto se llenan los obligatorios y el taller recibe una lista que la persona descartó.
3. El tipo de vehículo que la persona eligió en el configurador (se guarda en `tf-config`) no viaja: «Pick-up» elegido, ausente del envío (`/pick/i` sin coincidencias en `configuracion` ni mensaje).

**Idea concreta.**
- Un bloque de solo lectura «Tu solicitud» encima del botón de envío con las piezas de la lista, derivado de las mismas casillas (se redibuja con `tf:list`), y un enlace «Editar mi lista» que lleva al configurador. Con esto da igual por dónde se llegó.
- Dejar de escribir `[Mi lista]` dentro del textarea (`writeSelectionToMessage`, `main.js:260-271`): el mensaje vuelve a ser texto libre. Lo que viaja con la lista es `configuracion`, que ya existe en el HTML.
- Añadir a `configuracion` una línea de contexto **solo si la persona lo eligió expresamente**: «Tipo de vehículo en el configurador: Pick-up». El vehículo por defecto (SUV) no se envía si nunca lo tocó: sería afirmar algo que no eligió. Aclarar que son siluetas de prueba (tipo de carrocería, no modelo).

**Beneficio esperado [I].** La persona ve lo que va a enviar (confianza justo antes de dar sus datos) y el taller recibe una sola lista coherente, con menos mensajes de aclaración.

**Cómo se verifica.** Prueba Playwright (para `tools/tests/`): (a) 2 piezas + menú → el resumen visible tiene 2 filas; (b) añadir 1 → 3 filas sin pulsar nada; (c) vaciar → el resumen desaparece y el mensaje no contiene `[Mi lista]`; (d) `configuracion` = filas visibles; (e) vehículo por defecto no se envía, vehículo elegido sí. En producción: revisar las primeras 10 solicitudes en Netlify (lista presente y coherente con el mensaje).

**Esfuerzo** S–M. **Riesgo** bajo-medio: Netlify Forms lee los campos del HTML estático al desplegar, así que cualquier campo oculto nuevo debe declararse en `index.html` [I, comportamiento conocido de Netlify; confirmar al desplegar]; mantener «una sola lista» (derivar, no duplicar estado); no anunciar dos veces en la región `aria-live`.
**A quién le toca:** `terrafirma-dev` (`index.html`, `main.js`). Auditor revisa; probador repite los tres caminos.
**Reglas:** cumple.

---

### MEJ-002 · Móvil: «Cotizar (n)» siempre a mano y la primera pieza sin scroll

**Problema [D].**
- La cabecera fija móvil solo tiene logo y hamburguesa; el «Solicitar cotización» del sitio está dentro del menú.
- El «Cotizar» del configurador está en la franja superior del configurador y queda **tapado por la cabecera fija** justo en la posición donde se ven a la vez el vehículo y las tarjetas (scrollY 295: 34 de 44 px tapados). Captura `estratega-movil-04-tres-piezas.png`: tres piezas elegidas, insignia «3» en «Mi lista» y ningún botón de cotizar visible. Para pedir hay que subir, abrir el menú o abrir la pestaña «Mi lista» (2 toques).
- En el primer pantallazo el botón de la primera tarjeta está 231 px bajo el borde (§2): el visitante lee «Elige piezas abajo» y no ve ninguna pieza, solo la fila de chips.
- Los chips y las tarjetas obligan a ≈12 deslizamientos para recorrer las 20 piezas, con 1,5 tarjetas por vista.
- PRODUCT.md dice que suelen entrar desde el teléfono (dato del producto; no lo medí).

**Idea concreta.**
1. Cabecera fija: mostrar «Cotizar (n)» junto a la hamburguesa cuando n ≥ 1 (en escritorio, añadir la cuenta al botón «Solicitar cotización» existente y quitar el duplicado del configurador). Va **arriba** porque abajo ya viven el asistente (izquierda) y, en producción, la insignia de Netlify (derecha); una barra inferior chocaría con ambos.
2. En móvil, quitar la fila «Configura tu 4x4 / Cotizar» del configurador (repite el titular de arriba y su botón pasa a la cabecera): −65 px. Acortar el párrafo del hero a 2 líneas: ≈ −55 px.
3. Meta medible: el botón de la primera tarjeta entero dentro de 390×844 al cargar. Faltan 231 px; 1 y 2 dan ≈120; el resto exige tarjetas compactas en móvil (nombre + botón, la razón al tocar) o un escenario algo más bajo (hoy el vehículo mide 193 px dentro de 329). **Cómo se logra lo decide `terrafirma-visual-3d`**; la meta es el criterio.

**Beneficio esperado [I].** Menos gestos entre «añadí piezas» y «pedir»; se ve que la herramienta se usa sin buscarla.

**Cómo se verifica.** Playwright a 390×844 y 320×568: con n ≥ 1 hay un botón «Cotizar» visible y de ≥ 44 px en scrollY 0, 295, 2000 y 5000; el botón de la 1.ª tarjeta dentro del viewport sin scroll; sin solape con logo ni hamburguesa; `explorar.js --persona movil-chico`. En producción, si se decide analítica (MEJ-005): del primer «añadir» a «Cotizar».

**Esfuerzo** M. **Riesgo:** cabecera apretada a 320 px; cambia la jerarquía del hero (actualizar `DESIGN.md` en la misma entrega); el contador sale de `TF.count()` y `tf:list`, sin lista nueva.
**A quién le toca:** `terrafirma-visual-3d` (CSS, cabecera del configurador) con `terrafirma-dev` (marcado de la cabecera en `index.html` y contador en `main.js`); se avisan antes de editar, como manda el protocolo.
**Reglas:** cumple.

---

### MEJ-003 · Un canal directo: WhatsApp y «correo o teléfono»

**Problema [D].**
- `CONTACT` está vacío (`main.js:54`): no se dibuja ningún botón de WhatsApp (`main.js:210-213`), el asistente responde «no tengo la dirección / el horario» y a «quiero hablar con una persona» solo ofrece el formulario e Instagram (probado).
- El formulario exige correo (`index.html:307`) y deja el teléfono como opcional (`:312`).
- PRODUCT.md (líneas 24 y 40) lo lista como pendiente de recibir.
- El sitio del fabricante tampoco tiene flujo de cotización: solo página de contacto, teléfono y correo (WebFetch a `terrafirma4x4.com`).

**Inferencia [I], sin medir.** En Costa Rica una consulta de accesorios e instalación suele cerrarse por WhatsApp. Varias tiendas 4x4 ofrecen cotización rápida con un especialista por chat o teléfono (resultados de búsqueda, enlaces al final).

**Idea concreta.**
1. Pedir al dueño el WhatsApp (y, si quiere, teléfono, dirección y horario). Con solo `CONTACT.whatsapp` el código **ya** muestra «Escribir por WhatsApp» en dos lugares con la lista escrita (`main.js:206-213`) y el asistente lo ofrece.
2. Decisión de negocio: cambiar el formulario a «correo o teléfono, al menos uno» (hoy el correo es obligatorio).

**Beneficio esperado [I].** Más solicitudes completas porque cada persona elige su canal, y la lista llega escrita al WhatsApp.

**Cómo se verifica.** Antes de publicar: con un número de prueba en `CONTACT.whatsapp`, el enlace lleva `wa.me/<número>?text=` con las piezas y el formulario acepta teléfono sin correo. En producción: conversaciones de WhatsApp Business que empiezan con «Hola, quiero cotizar estos accesorios» (mensaje fijo, `main.js:207`) y proporción de solicitudes del formulario con teléfono.

**Esfuerzo** S una vez llegue el dato. **Riesgo:** prometer atención que no existe (no mostrar horario ni tiempos de respuesta sin confirmar). **A quién le toca:** usuario (dato y decisión) → `terrafirma-dev`.
**Reglas:** exige datos reales; no se inventa ninguno.

---

### MEJ-004 · Asistente: lagunas probadas

**Problema [D].** Probé 22 preguntas. Salieron bien: precio, «¿cuánto cuesta el winch?», SINPE, descuento, saludo, dónde queda el taller, horario, recomendación para un Defender 110 (abre el recomendador), instalación, contacto. Fallan o se quedan cortas estas:

| Pregunta | Qué responde | Problema |
| --- | --- | --- |
| «¿Venden llantas?» · «necesito llantas todo terreno» | Lista de categorías + «Ver accesorios / Armar mi lista» | PRODUCT.md:26 manda **derivar la consulta de neumáticos al equipo**; aquí no hay ni aviso ni salida al equipo |
| «neumáticos para mi Defender» | Respuesta de compatibilidad Land Rover | Suena a «sí»; `neumatic` no está en ninguna clave |
| «¿Tienen stock de winch?» | Lista de categorías | Empate de puntaje (5 contra 5) que gana el primero de `INTENTS` (comparación estricta en `assistant.js:242`); debía ganar «sin dato» |
| «¿tienen toldo de techo?» · «frenos» | Lista de categorías, con «si buscas algo así, pregúntanos» | Dice «pregúntanos» pero sin un botón para hacerlo (`next` de `productos`, `assistant.js:59`, no incluye `teamAsk()`) |
| «¿Instalan en un día?» | Respuesta genérica de instalación | Ignora que no hay dato de duración; no hay clave para «en un día» |

**Idea concreta.**
- Intención nueva `neumáticos` (`neumatic`, `llanta`) con respuesta del estilo: «Los neumáticos no están en este sitio y no tengo ese dato. Puedo dejar tu pregunta escrita para que el equipo te responda», con `teamAsk()`. Sin afirmar «no vendemos» (PRODUCT.md no lo confirma). Cuidar la excepción «llanta de repuesto»: existe el soporte `repu` y debe seguir respondiendo como accesorio.
- Desempate: las claves de «sin dato» (stock, disponibilidad, plazo, en un día) ganan cuando coinciden.
- Añadir `teamAsk()` a las respuestas de gama y de instalación.
- Una prueba de regresión con una tabla pregunta → intención esperada (el asistente es una IIFE, se prueba con Playwright como hice aquí).

**Beneficio esperado [I].** Menos respuestas evasivas o engañosas. Y cada pregunta sin respuesta que se envía al equipo llega como línea «Pregunta: …» en una solicitud: es una señal propia, sin rastreadores, para decidir qué `INTENTS` añadir cuando el cliente confirme datos.

**Cómo se verifica.** La tabla anterior como prueba automática (las 22 preguntas, intención esperada) y revisión del probador. **Esfuerzo** S. **Riesgo:** bajo; los textos nuevos no pueden afirmar nada del negocio. **A quién le toca:** `terrafirma-dev` (`assistant.js`); el usuario aprueba la redacción de neumáticos (§7).
**Reglas:** refuerza «sin neumáticos» y «nunca inventa».

---

### MEJ-005 · Medir sin rastreadores

**Problema [D].** No hay analítica en el sitio; sin una línea base ninguna mejora puede demostrar que funcionó, y el equipo solo cuenta con lo que cae en Netlify Forms.

**Idea concreta.**
- **(a) Sin terceros.** Campos ocultos declarados en el HTML estático que viajan **dentro de la solicitud que la persona decide enviar**: `origen` (menú, configurador, kit, asistente, catálogo; el último camino que la llevó al formulario) y `piezas` (cuántas). Con eso se responde «¿de dónde salen las solicitudes?» y «¿qué proporción trae lista?» sin cookies ni scripts externos. Requiere ajustar la frase de privacidad del formulario (hoy «solo para responder esta solicitud»): redacción = decisión del usuario.
- **(b) Embudo de visitas**, solo si el usuario lo decide: un contador sin cookies (Netlify Analytics, de pago, o uno autoalojado/sin cookies). Eventos mínimos y sin datos personales: primera pieza añadida → «Cotizar» → formulario enviado.

**Beneficio esperado [I].** Pasar de opinión a evidencia para decidir MEJ-002, MEJ-009 y futuras rondas.

**Cómo se verifica.** (a) La prueba comprueba que los campos existen en el HTML estático, se rellenan y no contienen nada personal; en producción, las solicitudes traen `origen` y `piezas`. (b) Solo si se decide: que no cargue nada de terceros sin aviso.

**Esfuerzo** S (a) · M (b). **Riesgo:** privacidad (por eso es decisión del usuario). **A quién le toca:** `terrafirma-dev`; el usuario decide el alcance.
**Reglas:** sin rastreadores de terceros sin aviso ni decisión del usuario.

## 4. El resto (sin detallar; todas son `idea` salvo MEJ-006)

- **MEJ-006 · Prueba social y vehículo real (la mayor palanca de confianza [O]).** [D] Lo único real del sitio es el logo de Musmanni's; `PROJECTS` está vacío (`main.js:61`) y la sección Proyectos permanece oculta; el hero usa un render de prueba rotulado «Imagen provisional» y a 390 px el vehículo azul se lee como un autobús [O]; Land Rover no tiene presencia visual en el primer pantallazo, solo una palabra en el párrafo, y no se puede mostrar un Defender sin un recurso real (PRODUCT.md:30). Pedir 6–10 fotos reales de instalaciones (con permiso de quien aparece); la galería, los filtros y el visor ya existen y el visor ofrece «Añadir estos accesorios a mi lista» (`main.js:402-410`). Modelo real = VIS-001. Interino barato [O]: que el color por defecto del vehículo de prueba no sea azul saturado (`configurador.js:168`). Dueño: usuario → `terrafirma-dev` (`PROJECTS`) y `terrafirma-visual-3d` (color). Estado `bloqueado`.
- **MEJ-007 · «Vaciar lista» sin deshacer.** [D] En «Mi lista» del configurador, «Vaciar lista» queda a 8 px de «Solicitar cotización» y un toque vació 5 piezas sin confirmar (la lista también se borra de `localStorage`). Ofrecer «Deshacer» durante unos segundos (mejor que confirmar), también en «Limpiar selección» del resumen. S. `terrafirma-visual-3d` (`configurador.js`) + `terrafirma-dev` (`TF.clear`/restaurar).
- **MEJ-008 · Vehículo real de la persona.** Dejar escribir marca, modelo y año en la pestaña «Vehículo» (texto libre, sin afirmar compatibilidad) y precargar el campo «Vehículo» del formulario, que hoy se escribe aparte. Inspiración [I]: varias tiendas 4x4 empiezan por el vehículo (resultados de búsqueda). M. `terrafirma-dev` y `terrafirma-visual-3d`.
- **MEJ-009 · Página larga y selección triple.** [D] 10,6 pantallazos en móvil; las 20 piezas se eligen en tres sitios (hero, «Kits», «Arma tu lista») y los kits en dos. [O] Se podría plegar «Arma tu lista» (2,5 pantallazos) en móvil dejando el resumen; las casillas siguen en el DOM como fuente de verdad. **Sin datos de uso no hay base para decidir**: esperar a MEJ-005. M.
- **MEJ-010 · Página de gracias.** [D] `gracias.html` es un texto fijo: no repite qué se envió ni qué sigue, y vacía `tf-lista`. Mostrar «Recibimos tu solicitud con N piezas» y un enlace a Instagram, sin prometer plazos. S. `terrafirma-dev`.
- **MEJ-011 · SEO local y dominio.** [D] El JSON-LD es solo `Organization` (`index.html:24`); `canonical`, `og:url` y sitemap apuntan a `*.netlify.app` y el `lastmod` es 2026-11-07. Con dirección, horario y dominio propio: `LocalBusiness`/`AutomotiveBusiness`, perfil de Google Business y actualizar canonical/og/sitemap. Bloqueado por datos del usuario.

Notas menores sin fila propia: el botón del asistente tapa el inicio de la etiqueta «Vehículo (marca, modelo, año)» y el borde de un chip en móvil (`estratega-movil-08-…` y `-09-…`; misma familia que BUG-002, conviene resolverlo en la misma regla de CSS); en escritorio el CTA duplicado se resuelve dentro de MEJ-002.

## 5. Descartado, con motivo

- **Optimizar peso o carga:** LCP 1,6 s en vivo, 312 KB con brotli, CLS 0, configurador listo en <3 s con red lenta y CPU 4× [D]. No es el cuello de botella.
- **Mostrar precios o un «desde»:** choca con la regla del producto.
- **Asistente con IA generativa:** PRODUCT.md exige función de Netlify, clave, límites y revisión de privacidad; no ahora.
- **Chat en vivo o reCAPTCHA de terceros:** añaden terceros y privacidad; el honeypot de Netlify basta por ahora.
- **Pasar el configurador a WebGL:** decisión del equipo visual con VIS-001; no es una mejora de embudo.
- **Barra de cotizar fija abajo en móvil:** colisiona con el botón del asistente (izquierda) y la insignia de Netlify (derecha, en producción); por eso MEJ-002 propone la cabecera.

## 6. Lo que funciona bien (no tocar)

- **El camino ya es corto [D]:** en móvil, un deslizamiento hasta las tarjetas, un toque por pieza, 2 toques hasta «Solicitar», 3 campos obligatorios y enviar. Lo que mejoran las propuestas son los puntos donde se pierde o se confunde la lista.
- **Lista única y persistencia:** casillas = fuente de verdad, se recuerda en el navegador, insignia y `aria-live`.
- **Resiliencia:** sin JavaScript el contenido se lee y el formulario sirve; el hueco del configurador no queda.
- **El asistente no inventa:** precio, SINPE, descuento, dirección y horario derivan al equipo.
- **Formulario:** honeypot, `autocomplete` y un ejemplo de vehículo que empieza por Land Rover.

## 7. Lo que no pude comprobar

- **Conversión y comportamiento reales:** no hay analítica; todo «beneficio esperado» es inferencia.
- **iOS Safari:** el foco programático tras «Cotizar» (`main.js:275`, `setTimeout` de 500 ms) puede no abrir el teclado o abrirlo tapando el formulario; solo tengo Chromium.
- **Tiempos de carga en un teléfono en Costa Rica:** el publicado lo medí desde un entorno con proxy.
- **Envío real del formulario y Netlify Forms:** nunca se envía; la afirmación sobre campos ocultos nuevos es conocimiento de Netlify, no verificado aquí.
- **Lectores de pantalla** (NVDA, VoiceOver): no los usé. No hice una auditoría de accesibilidad completa (no es mi encargo).
- **Otros sitios 4x4:** solo `terrafirma4x4.com` abrió; el resto, resultados de búsqueda sin revisión a fondo.

## Para otros agentes

No envié mensajes (el director no está activo y `terrafirma-dev` y `terrafirma-visual-3d` están en SEG-001/SEG-002/BUG-002/UX-001): las `MEJ-` les tocan en una ronda posterior.
- **terrafirma-dev:** MEJ-001 (formulario con lista real), MEJ-004 (asistente), MEJ-005(a) (`origen` y `piezas`), MEJ-003 y MEJ-010 cuando el usuario responda; con visual-3d: MEJ-002, MEJ-007, MEJ-008.
- **terrafirma-visual-3d:** MEJ-002 (cabecera, hero móvil, tarjetas compactas), MEJ-007 y el color por defecto de MEJ-006; BUG-002 comparte regla con las notas del §4.
- **terrafirma-auditor-codigo:** al llegar MEJ-001, comprobar que el campo oculto nuevo está en el HTML estático, que no hay `innerHTML` con datos de la persona y que `configuracion` no crece sin límite (SEG-002).
- **terrafirma-usuario-probador:** repetir los tres caminos al formulario (menú, botón del configurador, «Agenda tu instalación») con lista de 0, 2 y 5 piezas, y el flujo «Vaciar» → formulario; en 390×844 y 320×568, con la cabecera nueva. Mirar de nuevo el `a.brand` «tapado» del explorador (semilla 21, móvil).
- **terrafirma-director:** decidir con el usuario el orden; los puntos del usuario están abajo.

## Decisiones del usuario

1. **WhatsApp (y teléfono, dirección, horario):** ¿los entregas? ¿Aceptas «correo o teléfono, al menos uno» en el formulario? (MEJ-003, MEJ-011). Sin esto, el sitio sigue sin un canal directo.
2. **Fotos reales de instalaciones** (6–10, con permiso de quien aparece) y la **fuente de un modelo real** (VIS-001): es la mayor palanca de confianza [O] y lo único que da presencia visual a Land Rover. Sin esto, el hero seguirá con un render de prueba. (MEJ-006)
3. **Analítica y privacidad:** ¿ninguna?, ¿solo `origen` y `piezas` dentro del formulario?, ¿un contador sin cookies? Y la frase de privacidad del formulario si se añade `origen`. (MEJ-005)
4. **Texto del asistente sobre neumáticos:** propuesta «Los neumáticos no están en este sitio y no tengo ese dato. Puedo dejar tu pregunta escrita para que el equipo te responda». Tú confirmas si es lo que quieres decir. (MEJ-004)
5. **Dominio propio** y datos para el SEO local. (MEJ-011)
6. **Acortar la página en móvil** (MEJ-009): opinión mía; mejor decidirla con datos de MEJ-005.

## Fuentes consultadas

- Sitio del fabricante, `https://terrafirma4x4.com/` (WebFetch: sin selector de vehículo ni flujo de cotización; búsqueda rápida por tipo; «Find Stockist»).
- Resultados de búsqueda sobre tiendas 4x4 con selector de vehículo y cotización rápida: [Ironman 4x4](https://ironman4x4.com.au), [TJM](https://www.tjm.com.au/deals), [Eagle 4x4](https://eagle4x4.com/pages/4x4-accessories-for-you), [ExtremeTerrain](https://www.extremeterrain.com/?vehicletype=Tacoma), [CARiD](https://www.carid.com/off-road-world.html). Solo vi el resumen del buscador; patrones citados como inferencia, sin copiar contenido.

## Confirmaciones posteriores (de otros agentes, después de entregar este informe)

- **MEJ-001** (de `terrafirma-usuario-probador`, `informes/2026-12-30-terrafirma-usuario-probador-ronda1.md` §5.2): reprodujo las ramas 1 y 2 en escritorio 1440 y móvil 390 (2 veces cada una), sin enviar el formulario. Rama 1: por el menú o «Agenda tu instalación», mensaje vacío, `configuracion` con 2 piezas y ninguna visible. Rama 2: tras «Cotizar» con 2 piezas y añadir una, mensaje con 2 filas y `configuracion` con 3; tras «Limpiar selección» el bloque queda con las 2 piezas y `form.checkValidity()` es true. Lo registró como **BUG-004** para que dev lo corrija; MEJ-001 sigue siendo la propuesta completa. La rama 3 (el vehículo elegido no viaja) sigue sin probarla nadie, solo leída en el código (y mi medición de `/pick/i`).
- **MEJ-002** (mismo origen, datos suyos): solo con teclado hay 20 Tab hasta el primer «Añadir» de las piezas y 14 Shift+Tab para volver al «Solicitar cotización» del configurador, que queda antes de las piezas en el orden. En móvil horizontal (844×390) el primer pantallazo es solo el titular, sin vehículo. Refuerza que el CTA y el hero necesitan otra jerarquía.
- El `a.brand` «tapado» del explorador (semilla 21, móvil) sigue siendo falso positivo: el logo recibe el toque (clic desde scrollY 3000 sube a la cabecera, sin abrir el asistente).
