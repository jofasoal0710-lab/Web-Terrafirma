# Ronda 1 · terrafirma-dev · 2026-12-30

Rama `claude/mejoras-tablero-179863950531618`. Sin `git push` ni pull request. Las pruebas están en `tools/tests/` (ver su `README.md`).

## SEG-001 · Content-Security-Policy

### Qué se comprobó antes de tocar nada
- `public/index.html:30` y `public/gracias.html:20` tenían un `<script>` **en línea** que hace algo real: `document.documentElement.classList.add('js')` y `localStorage.removeItem('tf-lista')`.
- **La CSP sugerida en el informe base rompe el sitio** (prueba roja, con el HTML de antes y esa política): `script-src 'self'` bloquea el script de `index.html:30` (`script-src-elem · inline · línea 30`), `<html>` se queda sin la clase `js` y `css/styles.css` oculta con `html:not(.js)` el configurador (`.cfg`), «Mi lista» (`.builder`) y el asistente (`.assistant`): la página queda sin configurador, sin lista y sin asistente, y **sin ningún aviso visible**. En `gracias.html` la lista guardada no se borra.
- `<script type="application/ld+json">` (index.html:24) es un bloque de datos: no se ejecuta y no genera violación (comprobado en el navegador).
- No hay `style=` ni `<style>` en el HTML ni en el marcado que arma el JS; los `style.setProperty`/`style.cssText` son CSSOM, que la CSP permite. No hay `data:`, `blob:`, `fetch`, `XMLHttpRequest` ni `WebSocket`. Tipografías, imágenes y `mask-image` (por CSSOM) son del mismo origen.
- Instagram y wa.me son `<a>` (navegación): la CSP no los gobierna. El formulario publica a `/gracias.html` (mismo origen).

### Decisión: archivos externos, no hash
Las dos opciones eran un hash `'sha256-…'` por script o mover cada script a un archivo de `public/js/`. Se eligió **mover** (`public/js/arranque.js`, sin `defer` y en el mismo punto del `<head>`; y `public/js/gracias.js`) por dos razones con evidencia:
1. **Fallo silencioso del hash.** Si alguien edita el script en línea (un espacio basta), el hash deja de coincidir y se pierde el configurador, la lista y el asistente (ver arriba) sin que nada avise; en este repositorio no hay CI que corra pruebas antes de publicar. Con archivos, editar el script no rompe la política.
2. **No cuesta tiempo en la conexión real.** Medí el primer pintado (FCP, 12 cargas en frío por variante, móvil 390×844): con **HTTP/2** (lo que sirve Netlify: `HTTP/2 200` en las cabeceras del sitio publicado) en línea 1132 ms vs archivo 1136 ms con red lenta (RTT 150 ms, 1,6 Mbit/s, CPU 4×), y 216 vs 208 ms con red rápida. Con HTTP/1.1 local sí hubo +148 ms (1004 → 1152 ms): es el costo de abrir otra conexión, y no aplica a HTTP/2. Limitación: es un servidor local con latencia simulada, no el sitio publicado.

### Política aplicada (`netlify.toml`, bloque `for = "/*"`)
```
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
```
- `default-src 'self'` cubre imágenes, tipografías, conexiones, manifiestos y marcos. No hace falta `data:` ni `blob:` (no se usan).
- `script-src 'self'`: **sin** `'unsafe-inline'` ni `'unsafe-eval'` y sin hashes.
- `style-src ... 'unsafe-inline'`: hoy **no hace falta** (la misma prueba completa con `style-src 'self'` a secas también dio cero violaciones), pero se deja por robustez: un `style=` futuro rompería el diseño sin avisar. Riesgo que se acepta: inyección de estilos, no de scripts. Si se prefiere lo más estricto, quitar `'unsafe-inline'` es seguro hoy.
- `frame-ancestors 'none'` va con el `X-Frame-Options: DENY` que ya había. `form-action 'self'`, `base-uri 'self'` y `object-src 'none'` completan el conjunto.

### Pruebas (`node tools/tests/csp.test.js`, 47 comprobaciones, salida 0)
Sirve `public/` con las cabeceras **reales** de `netlify.toml` y, en escritorio 1440×900 y móvil 390×844, recorre: `/` (configurador: vehículo, color, las tres vistas, 6 piezas añadidas con el kit de elevación y una quitada, filtros, kit, pestaña «Mi lista»), catálogo, kits (las tres pestañas y «Añadir a mi lista»), casillas, «Solicitar cotización» (el bloque `[Mi lista]` llega al mensaje y `configuracion` no queda vacío), asistente (abrir, chip, pregunta escrita, «Enviar mi pregunta al equipo»), formulario (se llena y se envía **solo al servidor local simulado**; cualquier otro host se bloquea y cuenta como fallo), `/gracias.html` (borra `tf-lista`), `404.html`, y el visor de fotos con filtros (con un `PROJECTS` de ejemplo inyectado en memoria, porque en el repo está vacío y esa sección está oculta). Resultado: **0 violaciones de CSP**, 0 errores de consola o de página, 0 peticiones fallidas. Además la revisión estática exige que ningún `.html` tenga `<script>` ni manejadores en línea.
- **Prueba negativa**: con la cabecera, un `<script>` en línea inyectado y un `onload=` inyectado **no se ejecutan** y `eval`/`new Function` lanzan `EvalError` (violaciones `script-src-elem`, `script-src-attr` y `script-src`); en el **control** sin cabecera, los cuatro se ejecutan. (`eval` se prueba desde un archivo del mismo origen porque `page.evaluate` de Playwright no pasa por la política de `eval`.)
- `explorar.js` contra el sitio servido con la CSP (`servidor-netlify.js --puerto 8771`): personas móvil (semilla 3), escritorio (5), teclado (11), lento (2), `--flujo cotizar`: ninguna mención de CSP ni error de consola. Anomalías: móvil 2 (objetivo táctil de «Limpiar selección», que es UX-001 y se corrigió en otro commit después de esta corrida; enlace externo que abre pestaña, que es el clic a Instagram del explorador), escritorio 1 (ídem Instagram), teclado 0, lento 8 (recargas de 3,4–4,0 s con la red lenta y dos «tapado» del logo, ya descartados en el tablero). Con el HEAD anterior sin CSP, la persona `lento` da las mismas 8 anomalías. La carga de `lento` pasó de ~2995 a ~3198 ms (+~200 ms) en este servidor HTTP/1.1; es el mismo efecto HTTP/1.1 de arriba.
- `revisar.js`: ALTA 0 · MEDIA 0 · BAJA 9 (3 `innerHTML` de contenido constante, 6 campos sin `maxlength`: SEG-002) · INFO 3.

### Efecto en producción que NO es del sitio y que le toca decidir al usuario
En el sitio publicado Netlify inserta antes de `</body>` (diff del HTML en vivo contra `public/index.html`): `<script async src="/.netlify/scripts/hud?variant=public" data-account-tier="free">`. Ese script (mismo origen, así que `script-src 'self'` lo deja correr) construye la insignia «Powered by Netlify» como un iframe `srcdoc` **con un `<script>` en línea propio**, y un `srcdoc` hereda la CSP de la página. Probado en local sirviendo el `hud` real bajado del sitio publicado (`servidor-netlify.js --hud`):
- sin CSP: el iframe queda con `clip-path: path("M 3 3 H 188 V 51 H 3 Z")` y la insignia se ve;
- con la CSP aplicada: el script del iframe se bloquea (`script-src-elem inline` en el iframe) y el iframe se queda con `clip-path: path("M 0 0 Z")`: **la insignia no se muestra**, y la consola registra un error por página que viene de Netlify. El iframe sigue siendo alcanzable con Tab (paso 73 de la persona teclado, igual que con la insignia visible: UX-002).
- Es un efecto lateral de la política, no un propósito. El comentario del propio `hud.js` dice que en el plan gratuito la insignia «es parte del plan». **No verifiqué si suprimirla choca con los términos del plan de Netlify.** Opciones para el usuario: (A) publicar la CSP tal cual (la insignia desaparece y queda un error de consola de Netlify); (B) antes de publicar, cambiar el nombre de la cabecera a `Content-Security-Policy-Report-Only` (solo registra, no bloquea: la insignia sigue y el usuario ve en la consola qué se rompería), y pasar a la versión que bloquea cuando lo revise; (C) permitir la insignia con el hash de su script (`sha256-BkKP2XO6WOEc3kXOiLr2ZoY83hamalKjPY9xBcbXVuw=` hoy; Netlify lo cambia cuando quiera y la insignia volvería a apagarse sin aviso, así que es frágil); (D) dejar de aplicar la CSP. **Recomendación del desarrollador: B primero** (un cambio de una palabra en `netlify.toml`), revisar la consola del sitio publicado, y luego decidir A o C.

### Qué no se pudo probar
- La consola del **sitio publicado** con la CSP: nada de lo que Netlify añade en producción existe en local salvo lo que reproduje con el `hud` descargado (insignia). Vistas previas de despliegue, panel de colaboradores u otros scripts de Netlify no se probaron.
- Navegadores distintos de Chromium (Playwright usa Chromium).
- La medición de rendimiento es local con red simulada, no contra Netlify.
