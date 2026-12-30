---
name: terrafirma-probador
description: Cómo probar el sitio de Terrafirma como un usuario real (móvil, escritorio, teclado, conexión lenta, texto grande, movimiento reducido): explorador automático con Playwright que toca, escribe cosas raras, gira el dispositivo y reporta fallas con pasos para reproducirlas. Úsalo para auditorías de uso, pruebas de regresión visual/funcional y verificar arreglos.
---

# Probar el sitio como lo haría una persona

## 1. Levantar el sitio

```bash
python3 -m http.server 8765 --directory public &     # anota el PID para detenerlo al terminar (kill <PID>)
```
Para el sitio publicado usa `https://terrafirma-costarica.netlify.app` (el explorador **nunca envía el formulario**: intercepta todo `POST`).

## 2. Ejecutar el explorador

```bash
node .claude/skills/terrafirma-probador/scripts/explorar.js \
  --url http://localhost:8765 --persona movil --flujo cotizar --pasos 80 --semilla 7 \
  --salida <carpeta-de-trabajo>/probe-movil
```

- **Personas**: `escritorio`, `portatil` (1280×720), `movil` (390×844 táctil), `movil-chico` (320×568), `tablet`, `teclado` (solo Tab/Enter/Esc/flechas: revisa que el foco se vea y no se pierda), `lento` (red lenta + CPU 4× más lenta), `movimiento-reducido`, `texto-grande` (200 %).
- `--flujo cotizar` hace primero el camino de un cliente: añade 4 piezas desde el configurador, pulsa «Solicitar cotización» y comprueba que la lista llegó al formulario y que el foco está en Nombre. Después sigue con el recorrido aleatorio.
- `--semilla` repite el mismo recorrido: usa la misma para **verificar un arreglo**, otra distinta para **buscar más fallas**. Corre al menos 3 semillas por persona clave.
- Salida: `informe.md`, `informe.json`, `anomalia-NN.png`, `final.png`. Cada anomalía trae los últimos pasos para reproducirla.
- Qué detecta: errores de consola y de JavaScript, peticiones fallidas o HTTP ≥ 400, desborde horizontal, controles tapados por otro elemento, objetivos táctiles pequeños, foco invisible/fuera de pantalla/atrapado, pestañas nuevas sin `rel=noopener`, XSS por texto escrito, diálogos inesperados, navegaciones a otro sitio, pasos lentos (> 3 s), LCP y CLS.

## 3. Lo que el explorador NO reemplaza (hazlo tú, a mano, con capturas)

El explorador encuentra fallas mecánicas. Una persona además **se confunde**. Después de correrlo, usa el sitio con intención, como cada una de estas personas, y anota dónde dudaste:

1. **Dueño de un Defender, en el celular, con prisa**: quiere ver su camioneta equipada y pedir precio. ¿Entiende que no hay precios? ¿Encuentra cómo cotizar en menos de 30 s?
2. **Comprador con una Hilux que no sabe qué necesita**: usa el asistente y los kits. ¿Las respuestas lo guían o lo dejan perdido?
3. **Persona que se equivoca**: añade y quita piezas, cambia de vehículo con piezas ya puestas, recarga, vuelve atrás, deja el formulario a medias, escribe el teléfono con espacios o guiones.
4. **Persona con teclado o lector de pantalla**: ¿se puede armar la lista y pedir cotización sin ratón? ¿Lo que cambia se anuncia?
5. **Conexión mala (3G) o teléfono modesto**: ¿qué ve mientras carga? ¿Se puede usar antes de que termine?
6. **Sin WebGL / sin JavaScript / navegador viejo**: ¿hay alternativa usable?

Verifica a mano cada anomalía de tipo `tapado` antes de reportarla: el explorador puede equivocarse con menús y diálogos abiertos.

## 4. Cómo reportar

Un informe en `docs/agentes/informes/AAAA-MM-DD-usuario-probador-<tema>.md` y una fila por hallazgo en `docs/agentes/TABLERO.md` (IDs `BUG-`/`UX-`, ver `terrafirma-equipo`). Cada hallazgo:

- **Título corto** y severidad (`alta` si impide cotizar o perder la lista; `media` si confunde o falla en un dispositivo; `baja` si es de pulido).
- **Dónde lo viste**: URL, dispositivo/persona, navegador.
- **Pasos para reproducir** numerados y exactos (copia los del informe del explorador).
- **Esperado vs. obtenido**, con captura.
- **Quién debe actuarlo** y a quién avisaste con `SendMessage`.

Al terminar, **detén el servidor** que levantaste (por su PID) y no dejes procesos ni archivos temporales dentro del repo.
