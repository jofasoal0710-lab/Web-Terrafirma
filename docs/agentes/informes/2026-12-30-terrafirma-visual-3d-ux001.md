# UX-001 y BUG-002 · zonas táctiles y pie · 2026-12-30

Autor: `terrafirma-visual-3d`. Rama `claude/mejoras-tablero-179863950531618`, sobre `397ef68`. Sin `git push`.

## Resultado en una línea
Todos los controles que medían 36–40 px de alto pasan a una **zona táctil de 44 px o más** sin cambio visible, y el botón fijo del asistente deja de tapar el pie.

| Commit | Hallazgo | Archivos |
| --- | --- | --- |
| `11e40a3` «Táctil: zonas de toque de 44 px o más…» | UX-001 | `public/css/styles.css`, `public/css/configurador.css`, `DESIGN.md` (una línea) |
| `11e9595` «Pie: aire abajo para que el botón fijo del asistente no tape el logo ni el texto» | BUG-002 | `public/css/styles.css` (una regla, `.site-footer`) |

## 1. Qué se hizo (UX-001)
Técnica: un `::after` invisible (`position: absolute; inset: …`) amplía la zona que recibe el toque; el aspecto no cambia. Dos detalles que costaron una vuelta de pruebas y conviene no olvidar:
- `inset` se cuenta **desde el borde del relleno**, no desde el borde exterior: con borde de 1 px, `-3px` solo saca 2 px. Mi primera versión daba 42 px por eso.
- Donde el botón se encoge al pulsar (`:active { transform: scale(.97) }`), la zona se encoge también: un toque a ±22 px del centro caía fuera mientras estaba pulsado. Por eso esas zonas llevan 1 px de margen por lado (46 px nominales).

| Control (archivo) | Antes (caja) | Después (zona de toque) | Cómo |
| --- | --- | --- | --- |
| Chips de categoría `.chip` (configurador.css) | 40 alto | 46 alto | `::after inset -4px 0`, cabe en el relleno de la fila (10/8 px) |
| Botones de vista `.vw` «Frente/Lado/Atrás» | 54/45/47 × 40 | 55/47/50 × 46 | `::after inset -3px -1px` + `min-width: 44px` (a 360 px «Lado» no baja de 44 de ancho) |
| Pista «Ver en …» `.hint-btn` | 40 alto | 46 alto | `::after inset -4px 0` |
| Flechas de carrusel `.arrow` (solo ratón) | 44×40 | 44×46 | `::after inset -4px 0` |
| «Limpiar selección» `.link-btn` (styles.css) | 110×36,5 | **caja real 110×44** | `min-height: 44px` + márgenes `calc(.9rem - 3.72px) 0 -3.72px`: el texto y la columna quedan donde estaban (capturas idénticas píxel a píxel) |
| Chips del asistente `.as-chip` | 40 alto | 46 alto | `::after inset -4px 0`; hueco entre filas 6,4 px, zonas de 3 px por lado: no se tocan |
| «Solicitar cotización» del menú móvil `.nav .btn-sm` | 358×40 | 46 alto | `::after inset -4px 0` (no estaba en el hallazgo; mismo patrón) |
| Enlaces sueltos de Instagram (contacto y pie) | 112×20 y 165×18 | 46 alto | `::after inset -14px -4px` (no estaba en el hallazgo; no hay otro enlace a menos de 14 px) |

Ya cumplían (medidos, sin tocar): pestañas del configurador 52 px, muestras de color 48, «Quitar» de la lista 44, botones «Añadir» 44, botón de vehículo 44, cerrar del asistente 44, hamburguesa 44, botón del asistente 48/52, visor de fotos 48, filtros `.pick` 44, campos del formulario 48.

## 2. Cómo se comprobó (390×844 y 360×740, toque real, DPR 2)
Herramienta propia en el scratchpad (no entra al repo): `zonas.js`. Para cada control: se centra en pantalla, se comprueba con `elementFromPoint` que el control recibe el punto a ±22 px del centro (arriba, abajo, izquierda, derecha) y se hace un `touchscreen.tap` en el borde superior e inferior verificando el **efecto** (vista cambiada, chip pulsado, lista vaciada, mensaje enviado, navegación a `#contacto`). Los enlaces de Instagram solo con `elementFromPoint` (no se pulsan).

| | Resultado |
| --- | --- |
| 390×844 con el CSS nuevo | 23 controles, **0 fallos** |
| 360×740 con el CSS nuevo | 23 controles, **0 fallos** |
| Control negativo: mismo guion con el CSS de antes (`397ef68`) | **23 fallos** (todas las zonas de 40 px, 36,5 y 20/18 px) |
| Solapes entre zonas vecinas (`solapes.js`, caja de cada `::after` contra todos los controles tocables, en 9 estados: pestañas, resumen, pie, asistente, menú) | 0 solapes reales a 390×844 y 1440×900; a 360×740 solo cruces con el encabezado fijo cuando Playwright deja el escenario bajo él (el encabezado va encima, es lo normal) |
| Desbordamiento horizontal | ninguno (390, 360, 1440) |
| Escritorio 1440×900 (`desk.js`): flechas, chips, vistas | zonas correctas, sin errores de consola |
| Capturas antes/después, píxel a píxel (PIL) | móvil 390 y 360: resumen, asistente y pie **idénticos (0 px)**; configurador: máx. 4/255 en la sombra del texto de ayuda (ruido de rasterizado); escritorio: idénticas, salvo 1 px en «Tu lista» del resumen pegajoso que aparece al azar con el mismo CSS (misma captura repetida 5 veces: 3 iguales y 2 con el desplazamiento; no es del cambio) |
| `explorar.js` (semilla 5, flujo cotizar) | teclado: 0 anomalías, 86 pasos; escritorio: solo «pestaña nueva» (enlace de Instagram, bloqueado en esta red); móvil: solo «a.brand Volver arriba tapado», que **ya salía con el CSS de antes** (falso positivo conocido del tablero, el explorador deja el pie bajo el encabezado fijo). Ya no sale «Limpiar selección mide 110×37» |
| `revisar.js` | solo avisos conocidos (`maxlength`, `innerHTML` constante, terceros); nada nuevo por CSS |

Capturas (`docs/agentes/informes/img/`): `ux001-antes-*` y `ux001-despues-*` (móvil 390 y escritorio 1440: configurador, resumen, asistente, pie) y `ux001-zonas-movil390-1-configurador.png` / `-2-asistente.png` (las zonas ampliadas en verde, para ver que no se pisan).

Limitaciones (no se pudo comprobar): ningún dispositivo real (iOS Safari, Android Chrome); solo Chromium con emulación táctil. El `touchscreen.tap` de Chromium tiene «ajuste táctil» que perdona toques cercanos, así que **el efecto por sí solo no distingue** el antes del después: lo que lo distingue es `elementFromPoint` (23 fallos → 0). Con guantes o dedos grandes en un teléfono real, lo dirá el probador.

## 3. BUG-002 · el asistente tapa el pie
Medido con `getBoundingClientRect` y `elementFromPoint` al final de la página:

| Tamaño | Antes (`#as-launcher` vs pie) | Después |
| --- | --- | --- |
| 1440×900 | tapa el logo x 130–246, y 824–868; la mitad izquierda del logo no recibe el toque | sin solape; el logo recibe el toque |
| 1280×720 | ídem (logo x 50–166) | sin solape |
| 1920×1080 | solapa la caja del logo pero no su mitad izquierda | sin solape |
| 768×1024, 390×844, 360×740 | **tapa el texto «© 2026 Terrafirma Costa Rica…»** (esto no estaba en el hallazgo) | sin solape |

Arreglo: `.site-footer { padding: 2rem 0 calc(5rem + env(safe-area-inset-bottom, 0px)); }`. La página es 48 px más larga; no se mueve ni se quita el asistente. `terrafirma-dev` corrió su prueba `tools/tests/pie-asistente.test.js`: falla con `11e40a3` y pasa con `11e9595` (1440×900, 1280×720 y 390×844), con el mismo criterio.

## 4. Qué debe revisar el auditor (`terrafirma-auditor-codigo`)
- `git show 11e40a3 11e9595`: solo CSS (más una línea de `DESIGN.md`). Sin JS, sin HTML, sin librerías ni assets nuevos (no hay licencias que registrar).
- Los selectores `.info dd a, .foot p a` y `.nav .btn-sm` siguen usándose solo donde deben: el `::after` de `.foot p a` no afecta al logo (`.foot .brand` no es un `p a`).
- `position: relative` añadido a `.chip`, `.vw`, `.hint-btn`, `.arrow`, `.as-chip`: no hay hijos absolutos que dependieran del contenedor anterior.
- `prefers-reduced-motion`: sin cambios; los `::after` no animan.

## 5. Qué debe probar el usuario-probador (`terrafirma-usuario-probador`)
Contra el sitio **local**, con `Chromium` o, mejor, un teléfono real si lo hay:
1. 390×844 (y 360×740): en «Piezas» pulsar chips de categoría y el borde de arriba/abajo de cada uno (a 2–3 px por fuera del dibujo); cambiar de vista con «Frente / Lado / Atrás» tocando por encima y por debajo del botón. Esperado: reacciona igual que tocando el centro, y nada más cambia de sitio ni de tamaño.
2. Añadir 2–3 piezas, ir a «Arma tu lista» y tocar «Limpiar selección» (también por arriba y abajo del texto): vacía la lista. El resumen debe verse igual que antes.
3. Abrir el asistente y tocar los chips de pregunta en sus bordes: cada toque abre una sola pregunta (nunca dos), también entre filas.
4. Abrir el menú (hamburguesa) y tocar «Solicitar cotización» por arriba y abajo: va a «Contacto».
5. Al final de la página (móvil, 768 y escritorio 1440×900 y 1280×720): el botón «¿Dudas? Pregunta» ya no tapa el logo ni el «© 2026…»; tocar la mitad izquierda del logo sube a la cabecera.
6. Teclado y foco: el anillo de foco sigue donde estaba (no debe verse el recuadro de la zona ampliada).
7. Escritorio 1440×900: aspecto idéntico (solo el pie tiene 48 px más de aire abajo).
Si un toque «se equivoca» de control en alguna fila de chips, anótalo con dispositivo y posición.

## Para otros agentes
- **director / auditoría de skills:** `explorar.js` mide cajas (`getBoundingClientRect`) y avisa por debajo de 40 px; no ve las zonas ampliadas con `::after`. Para verificar zonas táctiles hay que usar `elementFromPoint`. El guion que usé (`zonas.js`) está en el scratchpad de esta sesión, fuera del repo: si se quiere conservar como prueba, le toca a `tools/tests/` (zona del desarrollador); decide el director.
- **terrafirma-dev:** nada pendiente; el CSS queda libre desde `11e9595`.
- **MEJ-002 / MEJ-007 (estratega):** me tocan a mí, pero no eran de esta ronda; no se han tocado.
