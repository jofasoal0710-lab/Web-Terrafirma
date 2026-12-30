# Pruebas del sitio

Pruebas repetibles que corren en el navegador real (Playwright, ya instalado en el entorno: `require('playwright')`) contra una copia local de `public/`. No son parte del sitio: no se publican y no hay que instalar nada. Corren desde la raíz del repositorio. Salen con código 0 si todo pasa y 1 si algo falla, y nunca envían nada fuera de esta máquina.

| Prueba | Cómo correrla | Qué comprueba |
| --- | --- | --- |
| `csp.test.js` | `node tools/tests/csp.test.js` | SEG-001. Sirve `public/` con las cabeceras **reales** de `netlify.toml` (la Content-Security-Policy que se publicará) y recorre el sitio en escritorio y móvil exigiendo cero violaciones de CSP, de consola, de página y peticiones fallidas: configurador, catálogo, kits, «Solicitar cotización», asistente, formulario (solo al servidor local simulado), `/gracias.html`, 404 y el visor de fotos. Incluye la prueba negativa (la CSP bloquea un `<script>` en línea, un manejador en línea y `eval`) con su control sin CSP, y una revisión estática de que el HTML no tiene `<script>` ni manejadores en línea. Si añades un `<script>` en línea al HTML, falla aquí con el archivo y la línea: ponlo en un archivo de `public/js/`. |
| `servidor-netlify.js` | `node tools/tests/servidor-netlify.js --puerto 8771` | El servidor que usan las pruebas: sirve `public/` y aplica las cabeceras de `netlify.toml`. Sirve también para pasarle el explorador: `node .claude/skills/terrafirma-probador/scripts/explorar.js --url http://127.0.0.1:8771 --persona movil --flujo cotizar`. Opciones: `--csp "<valor>"` (probar otra política), `--sin-csp`, `--hud archivo.js` (imita la insignia de Netlify; ver abajo). |

## Lo que estas pruebas no pueden ver

- **Lo que Netlify inyecta en producción.** En el plan gratuito Netlify añade al final de cada página un `<script src="/.netlify/scripts/hud">` que crea la insignia «Powered by Netlify» en un iframe `srcdoc` con un `<script>` en línea propio. Ese iframe hereda la CSP de la página, así que con `script-src 'self'` ese script queda bloqueado: la insignia deja de mostrarse y la consola registra un error por página que viene de Netlify, no del sitio. Se comprobó en local sirviendo el `hud` descargado del sitio publicado (`node tools/tests/csp.test.js --hud <archivo>` o `servidor-netlify.js --hud <archivo>`); el archivo no se guarda en el repositorio. Detalle y decisión pendiente en `docs/agentes/informes/2026-12-30-terrafirma-dev-ronda1.md`.
- Cualquier otra cosa que Netlify añada a las respuestas en producción (vistas previas de despliegue, etc.).
