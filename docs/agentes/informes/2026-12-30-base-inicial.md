# Línea base inicial · 2026-12-30

Sobre `main` en `c1307fd` (el configurador de imágenes ya integrado). Hecho al instalar el equipo, **con las herramientas del propio equipo**, para sembrar el tablero solo con lo comprobado. No es una auditoría completa: ningún agente la ha corrido todavía.

Cómo se obtuvo: sitio servido localmente (`python3 -m http.server`), `explorar.js` con las personas `movil`, `escritorio`, `teclado` y `lento` (semillas 3, 5, 11, 2; flujo `cotizar`), `revisar.js --url https://terrafirma-costarica.netlify.app`, y comprobaciones puntuales con Playwright.

## 1. BUG-001 · el sitio publicado responde 404 (crítica)
- `curl` a `https://terrafirma-costarica.netlify.app/`, `/gracias.html` y `/favicon.svg` desde este entorno: **HTTP 404**, `server: Netlify`, cuerpo «Not Found - Request ID: …» (la página por defecto de Netlify para un sitio inexistente). Solo `strict-transport-security` se envía.
- Hace unas sesiones el sitio respondía y pasaban 278 comprobaciones en vivo. El último commit es `c1307fd` (12-nov-2026), así que no es una falla del código del repositorio.
- **Causas posibles** (no se pudo distinguir desde aquí): sitio borrado o renombrado en Netlify, dominio `.netlify.app` cambiado, sitio pausado por cuota o cuenta, o despliegue desconectado del repositorio. El API de GitHub de este entorno no expone despliegues ni hooks (`deployments` devuelve 0 y `hooks` está bloqueado), así que tampoco se vio desde ahí.
- **Qué hace falta del usuario:** abrir la URL en su navegador y mirar el panel de Netlify (estado del sitio, nombre, último despliegue). Si el sitio cambió de nombre, hay que actualizar las referencias (`canonical`, `og:url`, `sitemap`, README).

## 2. SEG-001 · sin Content-Security-Policy (media)
- `netlify.toml` define `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy` y `Permissions-Policy`, pero **no** `Content-Security-Policy` (leído en el archivo).
- Riesgo: si alguna vez entra un XSS o un script de terceros, nada lo frena. Hoy el código revisado no mezcla datos del usuario en `innerHTML` (ver descartados en el tablero), así que el riesgo actual es bajo; la CSP es defensa en profundidad.
- Sugerencia (**a probar con el sitio antes de publicar**, una CSP mala rompe páginas): `default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'self'`. El estilo en línea (`style=`) y el posible `blob:` de un visor 3D hay que revisarlos. Antes de aplicarla, comprobar con el explorador que no haya violaciones en consola.
- Las cabeceras del sitio publicado **no se pudieron comprobar** (ver BUG-001).

## 3. UX-001 · objetivos táctiles pequeños en móvil (baja)
Medidos a 390×844 con toque real: «Limpiar selección» 110×37 px; chips de categoría («Protección», «Suspensión», «Iluminación», «Todas») 40 px de alto; botón de vista «Lado» 45×40; chip del asistente «¿Dónde se instalan?» 152×40. Cumple WCAG 2.2 AA (mínimo 24 px) pero queda por debajo de los 44 px recomendados para un dedo; en un taller o con guantes, importa más. Calibración honesta: el explorador avisa por debajo de 40 px, no de 44, para no inundar el tablero con valores límite.

## 4. BUG-002 · el botón del asistente tapa el logo del pie (baja)
A 1440×900, al llegar al final de la página: el botón fijo `#as-launcher` ocupa x 16–206, y 836–884 y el enlace «Volver arriba» del logo del pie ocupa x 130–246, y 824–868. Un clic en la mitad izquierda del logo abre el asistente en lugar de volver arriba. No se repite en móvil (390 px).

## 5. SEG-002 · campos sin `maxlength` (baja)
`public/index.html` líneas ~304–328: `nombre`, `email`, `telefono`, `vehiculo` y `mensaje` no limitan la longitud. Netlify Forms impone sus propios límites, pero conviene acotarlos (p. ej. 120/254/30/120/2000) para evitar mensajes enormes y mejorar la experiencia.

## 6. UX-002 · insignia de Netlify (baja, solo en producción)
Con la persona `teclado` contra el sitio publicado: el foco cae en `iframe#nl-badge-frame` («Powered by Netlify») y no se ve dónde está. La insignia la inyecta Netlify en el plan gratuito, no está en el código del repositorio; quitarla depende del plan. No se puede arreglar desde `public/` sin un truco poco fiable.

## Actualización: el sitio volvió (BUG-001 verificado)
El usuario avisó de que Netlify estaba arriba. Comprobado el mismo día: `/`, `/gracias.html`, `/favicon.svg`, `/sitemap.xml` y `/js/configurador.js` → HTTP 200. Cabeceras en vivo: `x-content-type-options`, `x-frame-options: DENY`, `referrer-policy`, `permissions-policy` y HSTS presentes; **no** hay `content-security-policy` (SEG-001 confirmado en producción). `explorar.js` contra el sitio publicado (móvil, escritorio y teclado, semilla 5, `--flujo cotizar`): sin errores de consola; carga 0,6–1,3 s; configurador listo en menos de 1,4 s. No se envió el formulario.

## Lo que funcionó bien (no romper)
- Tras añadir 4 piezas y pulsar «Solicitar cotización», la lista llega al mensaje del formulario con el formato `[Mi lista]` y el foco queda en Nombre (escritorio y móvil, misma semilla).
- Recorrido solo con teclado (94 pasos, semilla 2): sin foco perdido ni fuera de pantalla, sin trampas.
- Sin errores de consola ni peticiones fallidas en ninguna corrida local; carga local 115–170 ms, CLS ≤ 0,0006. Con red lenta y CPU 4× más lenta: página lista en ~3 s, configurador listo en ~3,1 s.
- Sin secretos ni manejadores en línea; todos los `target="_blank"` llevan `noopener`.

## Para otros agentes
- **director:** BUG-001 va primero y es del usuario; sin sitio publicado no se puede verificar nada «en vivo».
- **terrafirma-dev:** SEG-001 (probar y proponer la CSP), SEG-002, BUG-002 (con `terrafirma-visual-3d`: mover el botón o dar margen al pie).
- **terrafirma-visual-3d:** UX-001 (zonas táctiles de chips y botones secundarios); VIS-001 sigue bloqueado hasta que haya un modelo licenciado.
- **terrafirma-estratega:** primera tarea sugerida: priorizar con el usuario cuando el sitio vuelva a estar en línea; el flujo de cotización funciona y es la base.
