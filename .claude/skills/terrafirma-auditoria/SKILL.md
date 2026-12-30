---
name: terrafirma-auditoria
description: Cómo auditar el código del sitio de Terrafirma buscando errores, regresiones y fallas de seguridad (XSS, inyección de HTML, cabeceras, secretos, formularios, terceros, licencias de assets). Incluye un escáner estático propio y la lista de verificación del proyecto. Úsalo antes de dar por buena cualquier entrega de código, assets o librerías.
---

# Auditar el sitio: método y lista de verificación

**Regla de oro: un hallazgo sin evidencia no existe.** Cada uno lleva `archivo:línea`, cómo se explota o se reproduce y el arreglo mínimo. No se reportan cosas «que podrían» ser un problema sin demostrar la ruta. Se distingue entre *confirmado* (lo ejecutaste o lo trazaste de la entrada al efecto) y *sospecha* (dices qué falta para confirmarlo).

## 1. Primer filtro: el escáner propio

```bash
node .claude/skills/terrafirma-auditoria/scripts/revisar.js --url https://terrafirma-costarica.netlify.app
```
Busca sumideros peligrosos (`innerHTML`, `eval`, `new Function`, `document.write`…), manejadores en línea, `target=_blank` sin `noopener`, scripts de terceros sin SRI, contenido mixto, formularios sin honeypot o sin `maxlength`, secretos, cabeceras ausentes (en `netlify.toml` y en el sitio publicado), modelos 3D sin licencia, archivos pesados y claves de `localStorage`. Sale con código 1 si hay algo `ALTA`. **Son pistas**: lee cada coincidencia en contexto y descarta las falsas (por ejemplo `innerHTML` con una constante).

Si el escáner dice que el sitio publicado no responde 200, eso es un hallazgo `alta` por sí solo: avisa al director **de inmediato**.

## 2. Qué mirar a mano (en este proyecto)

- **Texto del usuario → DOM**. Dónde entra texto del cliente: formulario (`nombre`, `email`, `telefono`, `vehiculo`, `mensaje`), el asistente (`#as-input`), `localStorage` (`tf-lista`, `tf-config`). Traza cada uno hasta donde se muestra: debe ir con `textContent`/`createElement`, nunca por `innerHTML`.
- **Lo que se escribe en `localStorage`** se lee de vuelta: ¿se valida? Un valor manipulado (ids que no existen, JSON roto, números enormes) no debe romper la página ni inyectar HTML. Pruébalo: `localStorage.setItem('tf-lista','<img src=x onerror=alert(1)>')` y `'[\"__proto__\"]'`.
- **`window.TF` y el evento `tf:list`** son una API interna: ¿acepta ids arbitrarios? ¿Qué pasa con `TF.toggle('no-existe')`?
- **Shadow DOM del configurador**: `mode: 'open'`; confirma que nada sensible vive ahí y que su CSS/JS no carga recursos de terceros.
- **Formulario** (Netlify Forms): honeypot `bot-field`, campos ocultos (`configuracion`, `form-name`), `action`, límites de longitud, que el mensaje de «Mi lista» no filtre datos que el usuario no escribió, que no haya `GET` con datos personales.
- **Cabeceras** (`netlify.toml`): CSP (hoy falta; propón una que funcione con el sitio: `default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'` y revisa si hace falta `blob:` para modelos 3D o `worker-src` para decodificadores), `X-Content-Type-Options`, `X-Frame-Options`/`frame-ancestors`, `Referrer-Policy`, `Permissions-Policy`. Antes de proponer una CSP **pruébala** con el sitio real y el explorador (`terrafirma-probador`): una CSP mal puesta rompe el sitio.
- **Terceros y librerías**: cada librería (three.js, gsap…) debe servirse desde el propio sitio (`public/js/vendor/…`) con su licencia y versión fijada; nada cargado desde CDN sin SRI. Anota versión y si tiene avisos de seguridad conocidos (npm `audit` si hay `package.json`).
- **Enlaces externos** (Instagram, WhatsApp): `rel="noopener noreferrer"`, sin datos personales en la URL salvo el texto del mensaje de WhatsApp que el usuario ve y envía.
- **Archivos expuestos**: `/.env`, `/.git/`, `netlify.toml`, mapas de código fuente con rutas internas.
- **Licencias de assets**: cada `.glb`, textura, fuente o imagen que no sea propia, con autor, origen, licencia, fecha y cambios (`LICENCIA.md` en su carpeta). Sin licencia verificable, **no entra**.
- **Principios del proyecto** (son requisitos, no gustos): sin precios, sin neumáticos, garantía solo atribuida al fabricante, nada inventado. Si un texto nuevo afirma algo que no está en `PRODUCT.md`, es un hallazgo.

## 3. Errores de funcionamiento (no solo seguridad)

- Estado inconsistente entre las vistas de la lista (casillas, resumen, configurador, formulario, asistente).
- Condiciones de carrera al cargar (el configurador listo antes que `window.TF`, `tf:list` perdido).
- Fugas: listeners que se acumulan al abrir/cerrar el asistente o al cambiar de vehículo/vista; imágenes o texturas 3D que no se liberan (`dispose()`).
- Rutas de error: imagen o modelo que no carga, `localStorage` bloqueado (modo privado), sin WebGL, `prefers-reduced-motion`, sin JavaScript.
- Accesibilidad que es función: nombre accesible, foco, anuncios `aria-live`, contraste ≥ 4,5:1.

## 4. Cómo reportar

En `docs/agentes/informes/AAAA-MM-DD-auditor-codigo-<tema>.md` y una fila por hallazgo en `docs/agentes/TABLERO.md` (`SEG-`/`BUG-`, ver `terrafirma-equipo`):

```
SEG-003 · media · public/js/main.js:212
Qué: el id leído de localStorage se usa como selector sin validar
Cómo se explota/reproduce: <pasos o código exacto>
Impacto: <qué consigue un atacante o qué se rompe, para quién>
Arreglo mínimo: <cambio concreto>
Estado: confirmado | sospecha (falta: …)
```

Luego `SendMessage` al dueño del código (dev o visual) y, si es `alta`/`crítica`, al director. **Tú verificas el arreglo** cuando te avisen: vuelve a ejecutar la prueba que lo demostró y deja el resultado en el tablero. Usa los skills instalados cuando ayuden (`securitymaxxing:audit`, `owasp-security-audit:security-audit`, `finecomb:finecomb`, `qa-bug-hunter:hunt`); si no están disponibles en esta sesión, esta lista basta.
