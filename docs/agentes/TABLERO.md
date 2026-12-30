# Tablero del equipo

Memoria compartida de los agentes (ver `.claude/skills/terrafirma-equipo/SKILL.md`). Lo que no está aquí, no existe.
Estados: `abierto → asignado → en curso → listo para verificar → verificado` (o `descartado` / `bloqueado`). **Verifica quien reportó.**
Severidad: `crítica` · `alta` · `media` · `baja` · `idea`.

## Abiertos

| ID | Título | Severidad | Dueño | Estado | Evidencia / Informe |
| --- | --- | --- | --- | --- | --- |
| SEG-001 | Sin `Content-Security-Policy` (confirmado: ni en `netlify.toml` ni en las cabeceras del sitio en vivo) | media | terrafirma-dev | abierto | `informes/2026-12-30-base-inicial.md` §2 |
| UX-001 | Objetivos táctiles de 37–40 px de alto en móvil (cómodo: 44 px; WCAG 2.2 AA exige 24, así que cumple) | baja | terrafirma-visual-3d | abierto | `informes/2026-12-30-base-inicial.md` §3 |
| UX-002 | La insignia «Powered by Netlify» (iframe) recibe el foco del teclado y no se ve dónde está; además tapa una esquina de las tarjetas. Solo existe en producción (plan gratuito) | baja | usuario (plan de Netlify) | abierto | `informes/2026-12-30-base-inicial.md` §6 |
| BUG-002 | En escritorio, al final de la página, el botón fijo «¿Dudas? Pregunta» tapa la mitad izquierda del logo del pie | baja | terrafirma-dev / visual-3d | abierto | `informes/2026-12-30-base-inicial.md` §4 |
| SEG-002 | Campos del formulario sin `maxlength` (nombre, email, teléfono, vehículo, mensaje) | baja | terrafirma-dev | abierto | `informes/2026-12-30-base-inicial.md` §5 |
| VIS-001 | Falta un vehículo real con licencia: el configurador usa renders de prueba y no hay modelo 4x4 que se pueda usar legalmente al alcance | alta (para la meta 3D) | usuario (decisión de fuente) | bloqueado | `.claude/skills/terrafirma-vehiculo-3d/SKILL.md` |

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
`SEG-` seguridad · `BUG-` error de funcionamiento · `UX-` fricción de uso · `VIS-` visual/3D · `MEJ-` mejora propuesta · `DEV-` tarea de desarrollo. Siguiente libre: SEG-003 · BUG-003 · UX-003 · VIS-002 · MEJ-001 · DEV-001.
