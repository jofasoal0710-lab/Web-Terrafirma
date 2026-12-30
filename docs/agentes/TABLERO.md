# Tablero del equipo

Memoria compartida de los agentes (ver `.claude/skills/terrafirma-equipo/SKILL.md`). Lo que no está aquí, no existe.
Estados: `abierto → asignado → en curso → listo para verificar → verificado` (o `descartado` / `bloqueado`). **Verifica quien reportó.**
Severidad: `crítica` · `alta` · `media` · `baja` · `idea`.

## Abiertos

| ID | Título | Severidad | Dueño | Estado | Evidencia / Informe |
| --- | --- | --- | --- | --- | --- |
| SEG-001 | Sin `Content-Security-Policy` (confirmado: ni en `netlify.toml` ni en las cabeceras del sitio en vivo) | media | terrafirma-dev | listo para verificar (verifica terrafirma-auditor-codigo) · **aplicada en el repo, sin publicar; decisión del usuario antes de publicar** | Commit `c43a36e`: CSP `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'` y los dos `<script>` en línea movidos a `public/js/arranque.js` y `gracias.js` (la CSP del informe base rompía el sitio: sin clase `js` desaparecían configurador, lista y asistente). `tools/tests/csp.test.js`: 47 comprobaciones, 0 violaciones, 0 errores, prueba negativa con control. **Efecto en producción:** la insignia «Powered by Netlify» (script en línea dentro de un iframe `srcdoc` que hereda la CSP) dejaría de mostrarse y dejaría un error de consola de Netlify (probado en local con su `hud` real; no verifiqué los términos del plan). Recomendación: publicar primero como `Content-Security-Policy-Report-Only`. `informes/2026-12-30-terrafirma-dev-ronda1.md` |
| UX-001 | Objetivos táctiles de 37–40 px de alto en móvil (cómodo: 44 px; WCAG 2.2 AA exige 24, así que cumple) | baja | terrafirma-visual-3d | listo para verificar (verifica terrafirma-usuario-probador) | Commit `11e40a3`: zonas de 44–46 px (chips, vistas, pista «Ver en…», asistente, menú móvil, Instagram; «Limpiar selección» con caja real de 44) sin cambio visible. 23 controles a 390 y 360 px: 0 fallos con `elementFromPoint` (antes 23). `informes/2026-12-30-terrafirma-visual-3d-ux001.md` §1, §2 y §5 (qué probar) · `img/ux001-*` |
| UX-002 | La insignia «Powered by Netlify» (iframe) recibe el foco del teclado y no se ve dónde está; además tapa una esquina de las tarjetas. Solo existe en producción (plan gratuito) | baja | usuario (plan de Netlify) | abierto | `informes/2026-12-30-base-inicial.md` §6 |
| BUG-002 | En escritorio, al final de la página, el botón fijo «¿Dudas? Pregunta» tapa la mitad izquierda del logo del pie (también tapaba el «© 2026…» a 768, 390 y 360 px) | baja | terrafirma-visual-3d (lo hizo en CSS; dev corrió su prueba) | listo para verificar (verifica quien lo reportó: probador/director) | Commit `11e9595`: relleno inferior del pie `calc(5rem + safe-area)`. Antes solapaba en 5 de 6 tamaños; después 0 (1440, 1280, 1920, 768, 390, 360). `tools/tests/pie-asistente.test.js` de dev (commit `9ca87f8`): falla con `11e40a3`, pasa con `11e9595`. `informes/2026-12-30-terrafirma-visual-3d-ux001.md` §3 |
| SEG-002 | Campos del formulario sin `maxlength` (nombre, email, teléfono, vehículo, mensaje) | baja | terrafirma-dev | listo para verificar (verifica terrafirma-auditor-codigo) | Commit `c6113ee`: 120 / 254 / 30 / 120 / mensaje **3000** (no 2000: peor caso real 1075 con las 20 piezas + pregunta del asistente; con 2000 una persona que escribe ~1000 caracteres y añade la lista queda pasada del tope y, si edita, el navegador bloquea el envío). La lista y la pregunta entran completas y `checkValidity()` sigue verdadero. `tools/tests/formulario-maxlength.test.js` (falla con el HTML anterior). `informes/2026-12-30-terrafirma-dev-ronda1.md` |
| VIS-001 | Falta un vehículo real con licencia: el configurador usa renders de prueba y no hay modelo 4x4 que se pueda usar legalmente al alcance | alta (para la meta 3D) | usuario (decisión de fuente) | bloqueado | `.claude/skills/terrafirma-vehiculo-3d/SKILL.md` |
| MEJ-001 | El formulario muestra y envía siempre la lista real: hoy puede no mostrar ninguna, o llevar una copia desfasada (incluso con piezas ya quitadas), y no lleva el tipo de vehículo elegido | media | terrafirma-dev | abierto | `informes/2026-12-30-terrafirma-estratega-mejoras.md` §3 · captura `img/estratega-escritorio-05-formulario-por-menu.png` |
| MEJ-002 | Móvil: «Cotizar (n)» siempre visible en la cabecera y primera pieza sin scroll (hoy el CTA queda tapado a scrollY 295 y el 1.er botón «Añadir» está 231 px bajo el borde) | media | terrafirma-visual-3d (con terrafirma-dev) | abierto | `informes/2026-12-30-terrafirma-estratega-mejoras.md` §3 · `img/estratega-movil-04-tres-piezas.png` |
| MEJ-003 | Canal directo: WhatsApp y «correo o teléfono» (`CONTACT` vacío; el correo es obligatorio) | media | usuario (datos y decisión) → terrafirma-dev | abierto | `informes/2026-12-30-terrafirma-estratega-mejoras.md` §3 |
| MEJ-004 | Asistente: llantas/neumáticos sin derivar al equipo (contra PRODUCT.md), «stock» no cae en «sin dato», respuestas de gama sin botón «preguntar al equipo» | media | terrafirma-dev | abierto | `informes/2026-12-30-terrafirma-estratega-mejoras.md` §3 |
| MEJ-005 | Medir sin rastreadores: `origen` y `piezas` dentro del formulario y decidir si hay analítica sin cookies | idea | terrafirma-dev (alcance: usuario) | abierto | `informes/2026-12-30-terrafirma-estratega-mejoras.md` §3 |
| MEJ-006 | Prueba social y vehículo real: fotos reales de Musmanni's (activa Proyectos) y fuente de un modelo real (relacionado con VIS-001) | media | usuario → terrafirma-dev / terrafirma-visual-3d | bloqueado | `informes/2026-12-30-terrafirma-estratega-mejoras.md` §4 |
| MEJ-007 | «Vaciar lista» borra sin confirmar ni «Deshacer» (a 8 px de «Solicitar cotización») | baja | terrafirma-visual-3d + terrafirma-dev | abierto | `informes/2026-12-30-terrafirma-estratega-mejoras.md` §4 |
| MEJ-008 | Vehículo real de la persona (marca, modelo y año en texto libre) que precarga el formulario | idea | terrafirma-dev + terrafirma-visual-3d | abierto | `informes/2026-12-30-terrafirma-estratega-mejoras.md` §4 |
| MEJ-009 | Página de 10,6 pantallazos en móvil con selección triple de piezas; decidir con datos de MEJ-005 | idea | usuario (decisión) | abierto | `informes/2026-12-30-terrafirma-estratega-mejoras.md` §4 |
| MEJ-010 | Página de gracias: mostrar lo recibido y un siguiente paso, sin prometer plazos | idea | terrafirma-dev | abierto | `informes/2026-12-30-terrafirma-estratega-mejoras.md` §4 |
| MEJ-011 | SEO local y dominio propio (JSON-LD solo `Organization`; canonical y sitemap en netlify.app) | idea | usuario (datos y dominio) | bloqueado | `informes/2026-12-30-terrafirma-estratega-mejoras.md` §4 |

## Verificados / cerrados

| ID | Título | Cierre |
| --- | --- | --- |
| BUG-001 | El sitio publicado respondía 404 | 2026-12-30: el usuario lo restableció. Verificado por quien lo reportó: `/`, `/gracias.html`, `/favicon.svg`, `/sitemap.xml` y `/js/configurador.js` responden 200; el flujo de cotización pasa en móvil, escritorio y teclado sin errores de consola. **La causa no se llegó a conocer.** |

## Descartados (con motivo)

| ID | Título | Motivo |
| --- | --- | --- |
| — | Foco tras «Cotizar» no llega a Nombre (móvil) | Falso positivo del explorador en una versión anterior; con la misma semilla ya no ocurre. |
| — | Logo del encabezado «tapado» por una imagen (red lenta) | No se reproduce: el logo responde al toque en todas las posiciones de scroll probadas. |
| — | «Volver arriba» (logo del pie) tapado por una imagen, en móvil | Probable falso positivo: el explorador deja el elemento bajo el encabezado fijo; a 390×844 el logo responde al toque. Revisar si reaparece. |
| — | `innerHTML` en `configurador.js:16` | La plantilla solo interpola `${IMG}` (constante); los otros dos son SVG fijos. |

## Convenciones de IDs
`SEG-` seguridad · `BUG-` error de funcionamiento · `UX-` fricción de uso · `VIS-` visual/3D · `MEJ-` mejora propuesta · `DEV-` tarea de desarrollo. Siguiente libre: SEG-003 · BUG-003 · UX-003 · VIS-002 · MEJ-012 · DEV-001.
