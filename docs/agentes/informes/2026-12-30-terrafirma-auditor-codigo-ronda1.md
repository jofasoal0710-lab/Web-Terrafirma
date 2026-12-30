# Ronda 1 · auditoría de código y verificación de SEG-001 y SEG-002 · 2026-12-30

Autor: `terrafirma-auditor-codigo`. Rama `claude/mejoras-tablero-179863950531618`, árbol limpio en `a103b9e`, sobre la base `397ef68`. No toqué `public/`, `netlify.toml` ni `tools/`; no hice `git push`. Las pruebas propias viven en el scratchpad (temporal, fuera del repo): `/tmp/claude-0/s/294730667767/scratchpad/terrafirma-auditor-codigo/`.

## Resultado en una línea
**SEG-001 y SEG-002 quedan verificados en local** (los repetí con servidor y scripts propios, no con los de dev). Revisé también `11e40a3` y `11e9595` (CSS): sin regresiones. **Un hallazgo nuevo, baja: BUG-003** (`arranque.js` es ahora un punto único de fallo que apaga el configurador, «Mi lista» y el asistente sin avisar). Ningún hallazgo `alta` ni `crítica`; no bloqueo la entrega. La recomendación de dev sobre producción (publicar primero como `Content-Security-Policy-Report-Only`) es coherente con lo que vi; añado matices en §2.5.

| Commit | Qué | Veredicto |
| --- | --- | --- |
| `c43a36e` | SEG-001 · CSP + scripts en línea a archivos | **Bien.** Verificado en local. BUG-003 (baja) como mejora de robustez. Pendiente fuera del código: decisión del usuario sobre la insignia de Netlify (§2.5) |
| `c6113ee` | SEG-002 · `maxlength` | **Bien.** Verificado. Cifras de dev (863 / 840 / 212 / 1075) reproducidas por mi cuenta |
| `11e40a3` | UX-001 · zonas táctiles (CSS) | **Sin regresiones de código.** La verificación de uso real es del probador |
| `11e9595` | BUG-002 · aire bajo el pie (CSS) | **Sin regresiones de código.** `pie-asistente.test.js` en verde |
| `d991702`, `9ca87f8`, `a103b9e` | informe, prueba y tablero | Solo documentación y pruebas; sin cambios en el sitio |

---

## 1. Alcance y método
- `git log --oneline 397ef68..HEAD` (7 commits) y `git diff 397ef68 HEAD --stat`: el sitio cambió solo en `netlify.toml`, `public/index.html`, `public/gracias.html`, `public/css/styles.css`, `public/css/configurador.css`, `public/js/arranque.js` y `public/js/gracias.js` (+ una línea de `DESIGN.md`). **`main.js`, `assistant.js`, `configurador*.js` y `window.TF` no se tocaron.**
- Reglas del proyecto sobre las líneas añadidas (`public/`, `netlify.toml`, `DESIGN.md`): 0 coincidencias con precio/₡/$/neumático/llanta/garantía/descuento. Ningún `innerHTML` nuevo. Los enlaces externos siguen con `rel="noopener"` (`public/index.html:294` y `:383`, `public/js/assistant.js:159`).
- Para comparar «antes y ahora» extraje con `git archive` el `public/` de `397ef68` y el de `HEAD` al scratchpad (solo lectura sobre el repo).

## 2. SEG-001 · Content-Security-Policy → **verificado (en local)**

Valor aplicado (`netlify.toml:17`, bloque `for = "/*"` de `netlify.toml:7`):
```
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
```

### 2.1 Lo que comprobé yo (y cómo)
| Punto | Resultado | Cómo |
| --- | --- | --- |
| (a) El valor es el que se probó | Sí. Mi lectura de `netlify.toml` con un parser TOML **real** (`python3 tomllib`) da los mismos 8 bloques `[[headers]]` que `leerCabeceras()` de `tools/tests/servidor-netlify.js` (comparación de JSON: IGUAL), y el mismo valor de CSP | `toml-real.json` vs `toml-dev.json` |
| (b) Directivas | `script-src 'self'` sin `'unsafe-inline'`/`'unsafe-eval'`/hashes/comodines. `img-src`, `font-src`, `connect-src`, `frame-src`, `media-src`, `manifest-src`, `worker-src` caen en `default-src 'self'`. No hay `data:`, `blob:`, `fetch`, `XMLHttpRequest`, `WebSocket` ni Workers en `public/js/*.js` ni `data:` en HTML/CSS (grep). Nada innecesariamente laxo salvo `style-src 'unsafe-inline'` (ver 2.3) | lectura + grep |
| (c) Scripts en línea | Resuelto con archivos, no con hash: `public/index.html:30` → `<script src="/js/arranque.js"></script>` y `public/gracias.html:20` → `<script src="/js/gracias.js"></script>`. Quedan solo `<script src>` y el bloque de datos JSON-LD (`index.html:24`, no ejecuta). Ni `index.html`, ni `gracias.html`, ni `404.html` tienen `style=`, `<style>`, `on…=` ni `javascript:` (grep + `estaticas()` de dev). Todo `style` de JS es CSSOM (`style.setProperty`/`style.flex`), que la CSP permite | grep + lectura |
| `arranque.js` síncrono | Sin `defer`/`async`, en el `<head>`. Medí con un `MutationObserver` que `<html>` **ya tenía la clase `js` cuando apareció `<body>`** (escritorio y móvil) | `csp-independiente.js` |
| (d) Cero violaciones | Con **mi propio servidor** (cabeceras del TOML real) y el valor exacto: `/`, `/gracias.html` y `/no-existe` (sirve `404.html`), escritorio 1440×900 y móvil 390×844: **0 eventos `securitypolicyviolation`**, 0 errores de página, 0 peticiones externas; el único mensaje de consola es el 404 del propio documento en `/no-existe`. En `/` además: desplazamiento completo, casilla de «Mi lista», «Solicitar cotización», abrir el asistente y pulsar un chip. Con el servidor y `csp.test.js` de dev: `TODO EN ORDEN · violaciones de CSP en los recorridos: 0` (47 comprobaciones) | `csp-independiente.js`; `node tools/tests/csp.test.js` |
| (e) Prueba negativa | Válida: con CSP el `<script>` en línea y el `onload=` inyectados **no** corren, `eval` y `new Function` lanzan `EvalError`, se registran `script-src-elem` y `script-src-attr`; el **control sin cabecera** sí ejecuta los cuatro (la cabecera es lo único que cambia entre servidor con y sin CSP). Rojo-verde real: serví el `public/` de `397ef68` (con el script en línea) con la CSP nueva y `#configurador` queda `hidden` (la clase `js` no se pone): es justo lo que dev describió | `csp.test.js` (6 comprobaciones negativas) + `csp-antes.js` |
| (f) Directivas finales | `frame-ancestors 'none'`, `form-action 'self'`, `base-uri 'self'`, `object-src 'none'` presentes (coherente con `X-Frame-Options: DENY`) | `netlify.toml:17` |
| (g) La regla `/*` llega a todo | Ningún otro bloque define CSP: los demás solo ponen `Cache-Control`, así que no pisan ni duplican. En el sitio publicado **hoy** (curl, solo lectura) `/gracias.html`, `/404.html` y una ruta inexistente (`/no-existe`, que responde 404) llevan las cabeceras de `/*`, y en `/js/*` se fusionan las de `/*` con el `Cache-Control` del bloque propio. Es decir, la CSP también alcanzará a la página 404 | `curl -D -` a `terrafirma-costarica.netlify.app` |

### 2.2 Fidelidad del servidor de pruebas (`servidor-netlify.js`)
Para **este** `netlify.toml` es fiel (igual que `tomllib`). Límites que conviene saber, sin gravedad: su parser solo entiende `Nombre = "valor"` en una línea; un comentario `#` **al final de una línea de valor** haría que esa cabecera se ignorara en silencio (si le pasara a la CSP, `csp.test.js` fallaría con «no define Content-Security-Policy», así que no pasa inadvertido). Sirve `.js` como `text/javascript` y Netlify (visto en `/js/main.js` del sitio publicado) como `application/javascript; charset=UTF-8`; ambos valen con `nosniff`.

### 2.3 `style-src 'unsafe-inline'`
Repetí los mismos recorridos con `style-src 'self'` a secas: también **0 violaciones** (confirma lo que dijo dev). No es un hallazgo: el costo es inyección de estilos (no de scripts) y dev lo documenta. Razones para dejarlo: un `style=` futuro rompería el diseño sin avisar; y si el usuario elige mantener la insignia de Netlify (opción C de §2.5), el iframe de la insignia trae su propio `<style>` (no probé ese caso sin `'unsafe-inline'`).

### 2.4 Qué NO se sostiene del todo → BUG-003 (baja)
`public/js/arranque.js` es ahora una petición aparte de la que depende el diseño. Si **no carga** (red intermitente, bloqueo de una extensión, un despliegue que no lo incluya: con `X-Content-Type-Options: nosniff` un 404 en HTML tampoco se ejecuta como script), `<html>` queda sin clase `js` y `css/styles.css` oculta con `html:not(.js)` el configurador (`styles.css:192`), «Mi lista» (`:305`), el asistente (`:430`) y las pestañas de kits, **aunque `main.js` sí cargó y `window.TF` existe**. Antes era un script en línea que no podía fallar por separado.

Demostrado (`sin-arranque.js`, servidor sin CSP, `route.abort` sobre `**/js/arranque.js`):
```
arranque.js carga   {"claseJs":true,  "configurador":"visible 1440x792","miLista":"visible 1180x908","asistente":"visible 190x48","tf":"object","tabsKits":"visible 440x206"}  errores de consola: 0
arranque.js FALLA   {"claseJs":false, "configurador":"OCULTO (display:none)","miLista":"OCULTO","asistente":"OCULTO","tf":"object","tabsKits":"OCULTO"}  errores de consola: 1 (net::ERR_FAILED)
```
Probabilidad baja (los despliegues de Netlify son atómicos y el archivo viaja con el HTML); impacto: pérdida silenciosa del flujo de cotización por lista para esa visita (quedan el catálogo y el formulario). Arreglo mínimo (zona de `terrafirma-dev`): primera línea dentro de la función autoejecutada de `public/js/main.js`, antes de `loadSaved()`/`renderAll()`:
```js
document.documentElement.classList.add('js');   // respaldo de js/arranque.js: si ese archivo no cargó, el sitio no debe quedarse sin configurador, lista ni asistente
```
Es idempotente. Y una comprobación en `csp.test.js` (abortar `**/js/arranque.js` y exigir la clase `js` y `#configurador.ready`).

### 2.5 Efecto en producción (insignia de Netlify): lo que dice el informe de dev, contrastado
El informe de dev (`2026-12-30-terrafirma-dev-ronda1.md`, «Efecto en producción») **es coherente** con lo que ejecuté:
- Sitio en vivo (descargado hoy): Netlify añade `<script async src="/.netlify/scripts/hud?variant=public" … data-account-tier="free">`. Está al final del documento, **después de `</html>`** (dev dice «antes de `</body>`»; sin consecuencias: el navegador lo mete en `<body>`). También inserta un comentario HTML al inicio.
- `hud.js` (36 372 bytes, descargado a una carpeta aparte y servido solo a un Chromium sin red): construye la insignia como iframe `srcdoc` con `<script>` en línea (dos `<script>` en el texto).
- Con mi servidor y el `hud` real, sobre el valor exacto del TOML (`hud-prueba2.js`):

| Escenario | Iframe de la insignia | Consola |
| --- | --- | --- |
| Sin CSP (control) | `clip-path: path("M 3 3 H 188 V 51 H 3 Z")` → se ve | vacía |
| CSP aplicada | `clip-path: path("M 0 0 Z")` → **no se ve** | `error: Executing inline script violates … 'script-src 'self'' … hash 'sha256-BkKP2XO6WOEc3kXO…'` (evento `script-src-elem`, `enforce`, en el iframe) |
| `Content-Security-Policy-Report-Only` (mismo valor) | se ve | mensaje de nivel `info` con el mismo texto (evento con disposición `report`) |

Valoración de la recomendación de dev («primero Report-Only»): **sí es razonable**, con estos matices que no estaban en su informe:
1. En Report-Only los avisos salen **solo en la consola del navegador de quien visita** (nivel «Info»); no hay `report-to`/`report-uri`, así que nadie los recibe. Sirve para que el dueño abra el sitio publicado una vez con las herramientas del navegador y mire; no es un monitoreo.
2. Mientras esté en Report-Only la CSP **no protege** (no bloquea). Con SEG-001 en `media` y sin ningún sumidero explotable hoy (los tres `innerHTML` son constantes) es un costo aceptable; hay que acordarse de cambiar el nombre de la cabecera después.
3. **La opción C de dev (permitir el hash del script de la insignia) está incompleta.** Probé la CSP con `script-src 'self' 'sha256-BkKP2XO6WOEc3kXOiLr2ZoY83hamalKjPY9xBcbXVuw='`: la insignia vuelve a verse, pero el iframe trae un `<form action="https://app.netlify.com/start" method="get" target="_blank">` y hereda `form-action 'self'`; al enviarlo, Chromium lo bloquea: `Sending form data to 'https://app.netlify.com/start?prompt=…' violates … form-action`. Haría falta además `form-action 'self' https://app.netlify.com` (y el hash cambia cuando Netlify cambie el script, como dijo dev).
4. Sospecha, **no verificada**: la vista previa de despliegue que Netlify crea por pull request usa el mismo `netlify.toml`, así que puede servir para ver el efecto sin tocar producción; esas vistas pueden inyectar scripts distintos (p. ej. el panel de colaboradores) que no pude reproducir.
5. Sigo sin verificar si ocultar la insignia choca con los términos del plan gratuito (decisión del usuario).

## 3. SEG-002 · `maxlength` → **verificado**
`public/index.html:304–328`: nombre 120, correo 254, teléfono 30, vehículo 120, mensaje 3000; el asistente ya traía 200 (`:352`). El campo trampa `bot-field` queda sin tope (a propósito; el escáner lo sigue marcando `BAJA`, es un falso positivo: un bot no obedece `maxlength` y además `maxlength` no es un control del servidor).

- **Cifras reproducidas por mi cuenta** (evaluando `MODS` de `public/js/main.js` con `node`): 20 piezas, línea más larga 62 caracteres; resumen (`configuracion`) 840; bloque `[Mi lista]…[/Mi lista]` 863; `\n\nPregunta: ` + 200 = 212; **peor caso de un solo uso 863 + 212 = 1075**; con 10 preguntas repetidas 2983 (< 3000). Las preguntas que llegan a `askTeam` son el texto del campo del asistente (≤ 200, `assistant.js:247–259`) o preguntas fijas cortas (`:166`). Cada «Solicitar cotización» **reemplaza** el bloque, no lo acumula (`main.js:262–271`).
- **`node tools/tests/formulario-maxlength.test.js`**: escritorio y móvil, todo en verde.
- **Mi propia prueba** (`maxlength-independiente.js`, servidor propio, teclado real salvo donde se dice, escritorio y móvil):
  - un nombre de 120 caracteres escrito a mano entra completo (se corta al 121); vehículo igual; teléfono corta a 30 y un teléfono real con dos números y barra (26 caracteres) cabe; **un correo válido de exactamente 254 caracteres** (local de 64 + dos etiquetas de 63 + final) se escribe completo y `validity.valid` es verdadero;
  - con las 20 casillas marcadas con clics reales y «Solicitar cotización»: 20 líneas `- ` en el mensaje (863 caracteres) y 20 en `configuracion` (840); **`form.checkValidity()` es verdadero** y `tooLong` es falso (`invalid: []`);
  - **`maxlength` no recorta lo que pone JS**: `#mensaje.value = 'x'.repeat(5000)` queda en 5000, `tooLong=false`, `checkValidity()=true`. Si la persona borra un carácter de ese valor largo, pasa a `tooLong=true` (4999) y el navegador pediría acortar: es el caso documentado de dev (solo se llega escribiendo más de 2135 caracteres antes de añadir la lista);
  - pegar 3100 caracteres en el mensaje deja 3000 y válido; sin errores de consola ni de página.
- Rojo-verde: `public/index.html` de `397ef68` tiene 1 `maxlength` (el del asistente), el de `HEAD` tiene 6.
- Lo que SEG-002 no es: `maxlength` es una mejora de usabilidad y de higiene del lado del cliente. Quien haga un `POST` directo al formulario lo salta. No verifiqué los límites propios de Netlify Forms.

## 4. UX-001 y BUG-002 · revisión de código (CSS)
Leí `git show 11e40a3 11e9595` completo. Hallazgos de la revisión: **ninguno**.

- **`.foot p a` no alcanza al logo del pie.** El logo es `a.brand` (`index.html:376`), hijo directo de `.foot`; `.foot p a` solo coincide con el enlace de Instagram dentro de `<p>` (`:383`). La regla `.info dd a, .foot p a` (`styles.css:97–98`) solo afecta a los dos enlaces de Instagram.
- **`position: relative` añadido a `.chip`, `.vw`, `.hint-btn`, `.arrow`, `.as-chip`, `.nav .btn-sm`, `.info dd a`, `.foot p a`:** ninguno tiene hijos con `position: absolute` (grep de reglas descendientes: los únicos `position: absolute` del CSS del configurador son `.sr-only`, `.bg`, `.tag`, `.stagebar`, `.hint`, `.vehicles`, `.paint`, `.layer`, `.pin*`, `.badge` y `.sw svg`, que no cuelgan de esos controles; el `.chip input {position:absolute}` de `styles.css:255` es del `label.chip` global, que **no** cambió; el `.chip` del configurador vive en su Shadow DOM con su propio CSS).
- **`.link-btn`** (`styles.css:91`): medí caja y texto antes y ahora a 1440 y 390: el texto de «Limpiar selección» queda en la **misma posición** (485,13 px a 1440 / 457,2 px a 390, antes y después), la caja pasa de 36,55 a 44 px y `elementFromPoint` devuelve `#sum-clear` en todos los puntos de la caja (incluida la franja de −3,72 px de margen que podría haber perdido ante `.fineprint`).
- **Los `::after` no solapan ni tapan controles vecinos.** Escaneo propio (`toques-independiente.js`): para **cada control interactivo visible** (737–788 por tamaño), una rejilla de 5×3 puntos de su caja con `elementFromPoint` atravesando el Shadow DOM; cuenta como «robo» que otro control sin relación de contención reciba el punto. 5 tamaños (1440×900, 1280×720, 768×1024, 390×844, 360×740), 8–9 estados (inicial, pestañas Vehículo/Color/Kits/Mi lista del configurador, lista con piezas, asistente abierto, asistente con respuesta, menú móvil), sobre `397ef68` y sobre `HEAD`. Descartando lo que es una superposición legítima (el panel del asistente o el menú móvil cubriendo la página): **AHORA 0 robos** en los cinco tamaños (dentro del asistente, `.as-chip`, `#as-input` y `.as-close` entre sí: 0). **ANTES** a 1440 y 1280 salía `a.brand <- button#as-launcher` en todos los estados: es BUG-002, y ya no sale.
- **Cada tipo de `::after`, con su propia prueba:** `.chip`, `.vw`, `.arrow` (escritorio), `.as-chip`, `.nav .btn-sm` (en el menú móvil), `.info dd a`, `.foot p a`, `.link-btn` entran en el escaneo anterior (instancias visibles: 8, 3, 2, 6, 1, 1, 1, 1 a 1440; el menú móvil a 390). **`.hint-btn`** no aparece por defecto: lo provoqué (vista «Lado» + pieza «barras» → «Ver en Frente») y repetí el escaneo a 1440, 390 y 360: 0 robos; su `::after` mide 111×46 y hereda `pointer-events: auto` (el `.hint` padre tiene `none`, el botón lo reactiva y el pseudo lo hereda).
- **Zona táctil efectiva a 390×844** (`extension.js`: alto y ancho que realmente reciben el toque en el eje del centro de cada control): controles con menos de 44 px, excluyendo enlaces dentro de texto: **21 antes → 4 ahora**. Los 4 que quedan (`a.skip` fuera de pantalla hasta recibir foco, `#sum-clear`, pestaña «Mi lista» y «Completar kit») dan 0 o un valor anómalo por mi método (los medí en un estado donde el panel del asistente los cubre) y son **idénticos antes y ahora**: no son regresión; para «Limpiar selección» lo medí aparte y da 44. No puedo afirmar la frase «≥ 44 px en todo el sitio» de `DESIGN.md` para los otros tres; es documentación, no código.
- **`prefers-reduced-motion`**: el diff de CSS no contiene ninguna ocurrencia de `prefers-reduced-motion` (0 líneas): no cambia.
- **BUG-002** (`styles.css:292`): `.site-footer { padding: 2rem 0 calc(5rem + env(safe-area-inset-bottom, 0px)) }`. `node tools/tests/pie-asistente.test.js` en verde a 1440×900, 1280×720 y 390×844 (logo y 776–820 frente a botón y 836–884 a 1440; el clic en la mitad izquierda del logo sube a `#inicio` y no abre el asistente). Efecto lateral esperado y documentado: la página crece 48 px abajo.
- La verificación de uso real (toque con dedos reales, aspecto) de UX-001 y BUG-002 es de quien los reportó; yo aporto el código.

## 5. Regresiones generales
| Comprobación | Resultado |
| --- | --- |
| `node tools/tests/csp.test.js` | `TODO EN ORDEN · violaciones de CSP en los recorridos: 0` (también por separado `--solo escritorio` y `--solo movil`) |
| `node tools/tests/formulario-maxlength.test.js` | `TODO EN ORDEN` |
| `node tools/tests/pie-asistente.test.js` | `TODO EN ORDEN` (3 tamaños, 6 comprobaciones cada uno) |
| `node .claude/skills/terrafirma-auditoria/scripts/revisar.js` | `ALTA 0 · MEDIA 0 · BAJA 4 · INFO 3` (base: la CSP salía como media y había 6 campos sin `maxlength`; quedan los 3 `innerHTML` constantes —`configurador.js:16, 360, 440`— y el honeypot). Con `--url` del sitio publicado: `MEDIA 1` = «no envía content-security-policy», esperado porque lo publicado aún no tiene este cambio. El sitio publicado responde 200 en `/` |
| `explorar.js` sobre `servidor-netlify.js` con la CSP real, `--flujo cotizar`: móvil (semilla 3), escritorio (5), teclado (11), lento (2) | móvil 1 anomalía, escritorio 1 (las dos: el explorador pulsó el enlace de Instagram y abrió pestaña nueva, bloqueada en esta red), teclado 0, lento 8 (recargas de 3,6–3,9 s con red simulada y dos «tapado» de logo que ya están descartados en el tablero). Ninguna menciona la CSP; no hay violaciones. Son las mismas cifras que dio dev |
| Cambios en `main.js`/`assistant.js`/`configurador*.js` | ninguno: la lista única y `window.TF` están intactos |

## 6. Hallazgos nuevos
```
BUG-003 · baja · public/js/arranque.js (+ public/index.html:30, public/css/styles.css:192, 305, 430)
Qué: el diseño depende de una petición nueva; si arranque.js no carga, el configurador, «Mi lista», el asistente y las pestañas de kits quedan ocultos aunque main.js funcione
Cómo se reproduce: bloquear/abortar la petición de /js/arranque.js (en Playwright: ctx.route('**/js/arranque.js', r => r.abort())) y cargar /: html sin clase js, los cuatro bloques en display:none, window.TF existe
Impacto: pérdida silenciosa del flujo de cotización por lista en esa visita (probabilidad baja; antes era un script en línea que no fallaba por separado)
Arreglo mínimo: añadir al inicio de la función de main.js: document.documentElement.classList.add('js');  y una comprobación en tools/tests/csp.test.js
Estado: confirmado
```
Nada más que merezca ID. Descartado tras mirar: el honeypot sin `maxlength` (falso positivo del escáner), el parser TOML de pruebas (fiel para este archivo), `style-src 'unsafe-inline'` (documentado, no explotable hoy), el orden de la etiqueta de la insignia respecto a `</body>` (sin consecuencia).

## 7. Qué NO pude comprobar
- La consola del **sitio publicado** con la CSP (no está publicada) ni las vistas previas de despliegue; qué más inyecta Netlify en producción además del `hud`.
- Que Netlify aplique el valor tal cual: lo inferí del comportamiento de hoy (`/*` fusionado y aplicado a 404), no de un despliegue con CSP.
- Los términos del plan gratuito sobre la insignia.
- El envío real del formulario (nunca se envía): `form-action 'self'` con la respuesta real de Netlify Forms a un `POST`; los límites de tamaño de Netlify Forms.
- Navegadores distintos de Chromium (CSP, `maxlength`/`tooLong`, `inset` de los `::after`).
- La medición de rendimiento de dev (FCP 1136 ms con archivo vs 1132 ms en línea): no la repetí.
- Aspecto y toque con dedos reales, lectores de pantalla (probador).

## 8. Mensajes
Enviados: uno a `terrafirma-usuario-probador` (BUG-003 y el resultado del escaneo de solapes, útiles para sus pruebas). Recibidos: ninguno. A `terrafirma-dev` no le escribí directamente: ya terminó su turno; BUG-003 le llega por el tablero y por «Para otros agentes».

## 9. Para otros agentes
- **`terrafirma-dev`**: BUG-003 (una línea en `main.js` + un caso en `csp.test.js`). Al documentar la opción C de la insignia, añadir que también hace falta `form-action 'self' https://app.netlify.com` (§2.5, punto 3) y que Report-Only no genera reportes fuera de la consola del visitante. Cuando quede, me avisa y lo verifico (repito `sin-arranque.js`).
- **`terrafirma-director`**: SEG-001 y SEG-002 están verificados en local; **publicar sigue siendo decisión del usuario** (A bloquear y perder la insignia, B Report-Only primero —mi recomendación coincide con la de dev—, C hash más `form-action`, D no aplicar). Sin hallazgos `alta`/`crítica`: no bloqueo. Pasar SEG-001/SEG-002 a la tabla de cerrados cuando lo decida.
- **`terrafirma-usuario-probador`**: para UX-001 y BUG-002 el código no muestra regresiones (§4); lo que falta es lo suyo: toque real y aspecto. Si prueba conexión mala, `arranque.js` fallando reproduce BUG-003.
- **`terrafirma-visual-3d`**: sin cambios pedidos. Si quiere afirmar «≥ 44 px en todo el sitio» en `DESIGN.md`, conviene medirlo en los 4 controles que mi método no pudo medir (§4).

## 10. Segunda vuelta · verificación de BUG-003 y revisión del parche NO aplicado de BUG-004

Sobre `a63525d` (cuarto cambio de dev: `public/js/main.js` +4 líneas; desde mi commit `94ce148` es el único cambio en `public/` y `netlify.toml`) y `f7beeeb` (solo `docs/`). Rama sin cambios de código míos; mis pruebas viven en el scratchpad.

### 10.1 BUG-003 → **verificado**
| Comprobación | Resultado |
| --- | --- |
| Mi guion (`sin-arranque2.js`, servidor propio con las cabeceras REALES de `netlify.toml`, CSP incluida), escritorio 1440×900 y móvil 390×844, con `arranque.js` cargando y con la petición abortada (`route.abort`) | Con el archivo y sin él: `<html class="js reveal-ready">` (una sola vez `js`), configurador visible (1440×792 / 390×780), «Mi lista» visible (1180×908 / 358×1796), asistente visible (190×48 / 52×52), pestañas de kits visibles. Las medidas con `arranque.js` abortado son **idénticas** a las normales |
| Uso real con `arranque.js` abortado | Se marca una casilla, «Solicitar cotización» escribe `[Mi lista]` en el mensaje y el asistente abre (`aria-expanded=true`), en los dos tamaños |
| Violaciones de CSP | 0 en los cuatro casos. La única línea de consola con `arranque.js` abortado es la propia petición abortada (`net::ERR_FAILED`) |
| Rojo | El mismo guion sobre el `main.js` anterior (sin respaldo): `#configurador` queda `hidden` y `waitForSelector('#configurador.ready')` agota el tiempo; es el síntoma de BUG-003 |
| `node tools/tests/csp.test.js` | `TODO EN ORDEN`, **53** comprobaciones en verde (47 + el caso `sinArranque` en escritorio y móvil), 0 violaciones de CSP |
| Otras pruebas del repo | `formulario-maxlength.test.js` y `pie-asistente.test.js`: `TODO EN ORDEN` |

Efectos secundarios del respaldo (`main.js:10`): es `classList.add('js')`, idempotente (la clase no se duplica: `className` = `js reveal-ready` con y sin `arranque.js`). Nada en `public/js/` observa la clase de `<html>` (grep: ningún `MutationObserver`, `attributeFilter` ni lectura de `documentElement.className`). Bajo la CSP real no genera violaciones. La línea corre al principio de `main.js` (con `defer`), así que en el caso de fallo hay un primer pintado sin la clase y luego aparece el configurador; es el comportamiento degradado esperado de un respaldo. La prueba nueva `sinArranque` es válida: reproduce la condición (abortar `**/js/arranque.js`) y exige visibilidad con medidas ≠ 0 y la clase `js`.

### 10.2 Parche de BUG-004 (`docs/agentes/propuestas/bug-004-lista-mensaje/main.js.patch`) · NO aplicado ni tocado en el repo
Lo apliqué solo a una copia de `public/` en el scratchpad (`patch -p1`, limpio) y lo corrí con las cabeceras reales:
- **Rojo-verde de mi propio invariante** («si el mensaje trae el bloque `[Mi lista]`, sus líneas son las de `configuracion`; con la lista vacía no queda ningún marcador»), con 80 cambios aleatorios (añadir, quitar, `TF.clear`, `TF.add`, «Solicitar cotización») en escritorio y móvil: **sin parche 70 violaciones de 80** (el bloque se queda atrás); **con parche 0 de 80**.
- Las pruebas del propio repo corridas contra la copia parcheada: `lista-mensaje.test.js` (la de dev) 42 en verde; `formulario-maxlength.test.js`, `pie-asistente.test.js` y `csp.test.js` (53) en verde.

Mis cuatro criterios:
| Criterio | Cumple | Evidencia |
| --- | --- | --- |
| Una sola fuente de la lista | **Sí** | `syncMessageBlock(list)` recibe la misma `list = selected()` que escribe `configField.value` en `renderAll`; no hay estado nuevo. El bloque es una copia derivada que solo se mantiene si ya estaba escrito; la fuente sigue siendo las casillas `input[name="mod"]` |
| Tocar solo entre los marcadores | **Sí, con una salvedad menor** | Con lista no vacía el texto de antes y de después queda **byte a byte** igual (probé espacios finales, líneas en blanco y sangría). Con la lista vacía quita el bloque y además **colapsa los espacios en blanco pegados a los marcadores**: `"Hola   \n\n\n[Mi lista]…[/Mi lista]\n   \n    Gracias (con sangría)"` queda `"Hola\n\nGracias (con sangría)"` (se pierde la sangría de la primera línea posterior). Es solo espacio en blanco, no texto; lo señalo por exactitud |
| Sin bloque con lista vacía | **Sí** | Con 0 piezas el mensaje no conserva marcadores; si la persona no escribió nada propio queda `''` y `message.required` (que depende de `list.length === 0`) vuelve a exigirlo: el formulario deja de ser válido. Cubierto por la prueba de dev y por mi invariante |
| Mensaje ≤ 3000 | **Igual que hoy, no peor en el caso normal** | Peor caso de un solo uso: 20 piezas + pregunta de 200 = **1075**; «Solicitar cotización» repetido no duplica el bloque; `checkValidity()` verdadero. El extremo que ya existía sigue: con 2500 caracteres escritos + 1 pieza (2568), añadir las otras 19 sube el mensaje a **3365** (`tooLong=false`: `maxlength` no recorta lo que pone JS); si la persona borra después un carácter, el navegador pide acortar. Antes pasaba solo al pulsar de nuevo «Solicitar cotización»; con el parche pasa **automáticamente al añadir piezas**. Requiere haber escrito más de ~2135 caracteres. No lo considero motivo para rechazar el parche |

Otros puntos leídos en el parche: `MARK_START`/`MARK_END`/`listBlock` quedan definidos antes del primer `renderAll` (que se invoca al final del IIFE, sin zona muerta); el bloque solo se reescribe si cambió (no mueve el cursor); si la persona borra o altera un marcador, la sincronización se detiene (no reescribe a ciegas); un segundo bloque pegado por la persona no se toca (como ya ocurría con «Solicitar cotización»). No resuelve la rama D del probador (llegar al formulario por el menú con piezas: el mensaje está vacío y la lista no se ve, aunque viaja en `configuracion`) ni BUG-005; dev ya lo dice.

**Veredicto del parche: cumple mis criterios** (una salvedad de espacios en blanco y el extremo de 3000 que ya existía). Mi sugerencia, no obligatoria: en la rama de lista vacía no colapsar espacios (`head`/`tail` sin `replace`) o limitarlo a los saltos de línea, para tocar estrictamente solo entre los marcadores.

### 10.3 Qué no pude comprobar en esta vuelta
Navegadores distintos de Chromium; la restauración de formularios por «Atrás» o recarga (BUG-005) con el parche; el sitio publicado (sigue sin este cambio).

## 11. Tercera vuelta · revisión de BUG-004 ya aplicado (`56c7fa8`)

Revisé `git show 56c7fa8` (`public/js/main.js:229–258`, `:292–299`, `tools/tests/lista-mensaje.test.js`, README). Árbol de `public/` sin cambios míos; todo lo que sigue corrió sobre el código commiteado (cabeceras reales de `netlify.toml`, CSP incluida) o sobre copias en el scratchpad.

### 11.1 Veredicto
**BUG-004 queda bien resuelto en el uso normal.** Un solo hallazgo nuevo, `baja` (BUG-006, marcadores editados a mano). Nada que bloquee. La verificación de BUG-004 como tal la hace el probador (quien lo reportó); esto es la revisión de código.

### 11.2 Pruebas (sobre `56c7fa8`)
| Comprobación | Resultado |
| --- | --- |
| `lista-mensaje.test.js` (la de dev) | TODO EN ORDEN, 46 |
| `csp.test.js` | TODO EN ORDEN, 53, 0 violaciones de CSP |
| `formulario-maxlength.test.js` | TODO EN ORDEN, 48 |
| `pie-asistente.test.js` | TODO EN ORDEN, 18 |
| Invariante aleatorio mío sobre el código final (`fuzz004-final.js`): 400 operaciones por tamaño (escritorio 1440 y móvil 390) entre añadir, quitar, `TF.clear`, «Limpiar selección», «Solicitar cotización», texto de la persona antes y después, pregunta del asistente | 150 pasos con bloque presente y lista no vacía y 19 vaciados con bloque, por tamaño. **0 violaciones** de: (I1) el bloque del mensaje es igual a `configuracion` y con lista vacía no queda ningún marcador; (I2) con lista no vacía el texto fuera del bloque queda intacto; (I3) al vaciar se conserva el texto de la persona (todo lo que no es el bloque ni espacio); (I4) lista vacía y mensaje vacío ⇒ formulario inválido, y la sincronización nunca deja el mensaje en `tooLong`. 0 errores de consola y 0 violaciones de CSP. (La semilla es fija: es la misma secuencia en los dos tamaños) |

### 11.3 Una sola fuente y ausencia de bucle
- **Una sola fuente de la lista:** `syncMessageBlock(list)` recibe la misma `list = selected()` que escribe `configField.value` en `renderAll` (`main.js:268–270`); no hay estado nuevo. El bloque es una copia derivada que solo se mantiene si la persona ya lo tenía escrito; con la lista vacía se quita.
- **Sin bucle con `tf:list`:** `syncMessageBlock` solo asigna `message.value` (no dispara `input`; nadie escucha `input` del mensaje: grep) y no llama a `renderAll`; `tf:list` se emite una sola vez al final de `renderAll` (`main.js:283`) y el configurador solo lee (`pull()` usa `TF.ids()`, `configurador.js:161`). Medido en el fuzz: un cambio de lista = un `tf:list`, en 800 operaciones.
- **Cursor:** `if (next !== text) message.value = next` evita reasignar si nada cambió. Medido: sin bloque en el mensaje el cursor no se mueve (4 → 4). **Con el bloque presente y cambiando, el cursor salta al final (4 → 99) si el foco estaba en el mensaje.** En la práctica no ocurre: la lista cambia desde otros controles (casillas, configurador, asistente) y el foco ya salió del mensaje. Observación, no hallazgo. (Asignar `.value` también borra el historial de deshacer del campo.)

### 11.4 Casos borde del recorte de `\n\n` con la lista vacía (lo que la prueba de dev no cubre)
Medidos con `bordes004.js` (la lista pasa de 1 pieza a 0 con `TF.clear`; «esperado» es lo que yo consideraría ideal):

| Texto antes de vaciar | Queda | |
| --- | --- | --- |
| solo el bloque | `""` | bien |
| `Hola\n\n[B]` | `Hola` | bien |
| `Hola\n\n[B]\n\nGracias` | `Hola\n\nGracias` | bien |
| `[B]\n\nGracias` (bloque al inicio) | `Gracias` | bien |
| `[B]\n\n` (bloque al final con salto) | `""` | bien |
| `Hola\n\n[B]\n\nPregunta: ¿Sirve?` (asistente) | `Hola\n\nPregunta: ¿Sirve?` | bien |
| `Hola\n[B]\n\nGracias` | `Hola\nGracias` | bien |
| `Hola\n[B]\nGracias` (saltos simples a los dos lados) | `Hola\n\nGracias` | **aparece una línea en blanco que no existía** (cosmético) |
| `Hola\n\n[B]\nGracias` (un solo `\n` después) | `Hola\n\n\nGracias` | **línea en blanco de más** (cosmético) |
| `Hola\n\n[B]\n\n\nfin` | `Hola\n\n\nfin` | conserva las dos líneas en blanco de después: es lo que la persona escribió (solo se quitó el separador) |
| `   \n\n[B]` (solo espacios antes) | `   ` | el mensaje queda con espacios y `required` no lo detecta (los espacios cuentan como contenido); es el mismo comportamiento que si la persona los hubiera escrito |

Causa de las dos líneas en blanco de más: la rama solo recorta si lo que sigue empieza por `\n\n` (`main.js:250`); con un `\n` simple tras el bloque no recorta nada y queda la línea en blanco que había antes. Solo se ve en el mensaje, no cambia ningún dato. Sin salvedad de fondo. (Los saltos `\r\n` no son un caso: el `value` de un `<textarea>` ya los normaliza a `\n`.)

### 11.5 BUG-006 · baja · `public/js/main.js:240–242` y `:295–298`
```
BUG-006 · baja · public/js/main.js:240-242 (syncMessageBlock) y :295-298 (writeSelectionToMessage)
Qué: la búsqueda del bloque toma el PRIMER «[Mi lista]» y el PRIMER «[/Mi lista]» del mensaje. Si la persona borra a mano uno de los dos marcadores:
  a) sin «[/Mi lista]»: «Solicitar cotización» añade un segundo bloque y el siguiente cambio de la lista reescribe desde el primer marcador hasta el último y SE TRAGA EL TEXTO que la persona escribió entre ambos;
  b) sin «[Mi lista]»: el primer «[/Mi lista]» queda antes del siguiente «[Mi lista]» (end <= start), la sincronización no actúa nunca más (bloque desfasado otra vez) y cada «Solicitar cotización» añade otro bloque más.
Cómo se reproduce (Playwright, sin enviar nada, sobre 56c7fa8):
  a) lista de 1 pieza; «Solicitar cotización»; en el mensaje borrar la línea «[/Mi lista]» y escribir «MI NOTA IMPORTANTE» debajo; «Solicitar cotización» otra vez (añade un segundo bloque); añadir una pieza. Resultado: el mensaje queda solo con el bloque actualizado y «MI NOTA IMPORTANTE» desaparece
  b) lista de 1 pieza; «Solicitar cotización»; borrar «[Mi lista]»; «Solicitar cotización» tres veces; añadir una pieza. Resultado: 3 marcadores de inicio y el último bloque con 1 línea mientras configuracion tiene 2
Impacto: pérdida de un texto de la persona o bloque desfasado, solo si edita los marcadores a mano (poco probable). La pérdida (a) ya existía al pulsar «Solicitar cotización» por tercera vez; con BUG-004 se dispara sola con cualquier cambio de la lista. No toca datos fuera del mensaje.
Arreglo mínimo (dev; lo probé en una copia del scratchpad): buscar el ÚLTIMO bloque completo y compartir la búsqueda entre las dos funciones:
  const findBlock = (text) => {
    const start = text.lastIndexOf(MARK_START);
    const end = start === -1 ? -1 : text.indexOf(MARK_END, start + MARK_START.length);
    return end === -1 ? null : { start, after: end + MARK_END.length };
  };
  // syncMessageBlock: const blk = findBlock(text); if (!blk) return; const { start, after } = blk;
  // writeSelectionToMessage: const blk = findBlock(text); message.value = blk ? text.slice(0, blk.start) + block + text.slice(blk.after) : (text ? `${text}\n\n` : '') + block;
  Con ese cambio: (a) la nota se conserva y (b) queda un solo bloque y coincide con configuracion. lista-mensaje (46), formulario-maxlength (48), pie-asistente (18) y csp (53) siguen en verde en la copia.
Estado: confirmado
```
Casos que mi arreglo NO cubre (y nadie pidió): dos bloques completos pegados por la persona (se actualiza uno, el otro queda como lo escribió) y un marcador inicial suelto escrito después de un bloque completo. Sin impacto en el uso normal.

### 11.6 Qué no pude comprobar
Navegadores distintos de Chromium; el comportamiento con la restauración de formularios al volver con «Atrás» (BUG-005); el sitio publicado. Un aviso del proxy del entorno sobre `instagram.com` apareció una vez durante mis pruebas: las pruebas del repo, corridas una a una, no lo reproducen (hay otra sesión con Playwright y otro servidor local en el entorno).
