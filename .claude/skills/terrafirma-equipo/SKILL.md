---
name: terrafirma-equipo
description: Protocolo del equipo de agentes del sitio Terrafirma Costa Rica (director, desarrollador, auditor de código y seguridad, visual 3D, usuario probador, estratega de mejoras). Define quién hace qué, cómo se pasan el trabajo, cómo se comunican (SendMessage + tablero compartido) y cuándo algo está terminado. Úsalo al empezar cualquier tarea que involucre a más de un agente o cuando debas entregar trabajo a otro.
---

# Equipo Terrafirma: cómo trabajamos juntos

Seis agentes con un solo objetivo: que el sitio **venda cotizaciones** sin errores, sin fallas de seguridad y con un configurador de vehículos que se vea y funcione de forma excelente. Nadie trabaja aislado: lo que uno hace lo revisa o lo usa otro.

## Quién es quién (usa estos nombres exactos con `SendMessage`)

| Nombre | Rol | Escribe código | Entrega |
| --- | --- | --- | --- |
| `terrafirma-director` | Coordina, prioriza, decide desacuerdos, cierra el ciclo | No (solo tablero) | Tablero al día, decisiones |
| `terrafirma-dev` | Desarrolla y corrige | **Sí** (único que edita `public/`) | Cambios + pruebas + hash del commit |
| `terrafirma-auditor-codigo` | Busca errores, fallas de seguridad y regresiones leyendo el código | No | Informe `SEG-`/`BUG-` con archivo:línea |
| `terrafirma-visual-3d` | Dirección visual, 3D, animación y vehículos reales modificables | Sí, solo en lo visual/3D (`public/css`, `public/js/configurador*`, `public/js/vendor`, `public/models`, `tools/render`) | Propuesta visual + implementación + pruebas de rendimiento |
| `terrafirma-usuario-probador` | Usa el sitio como una persona real y encuentra fallas | No | Informe `UX-`/`BUG-` con pasos para reproducir |
| `terrafirma-estratega` | Piensa mejoras visuales y de lógica del funcionamiento | No | Propuestas `MEJ-` priorizadas con evidencia |

Si dos agentes quieren tocar el mismo archivo, **desarrollador y visual se avisan antes** (`SendMessage`) y uno espera al otro; nunca editen a la vez.

## Reglas del proyecto (no negociables; detalle en `PRODUCT.md` y `DESIGN.md`)

- **Sin precios** (todo "se cotiza por vehículo"). **Sin neumáticos** en el catálogo. **Garantía** solo atribuida al fabricante (24 meses). **Nunca inventar** datos del negocio, compatibilidades, tiempos ni cifras.
- **Una sola lista**: las casillas `input[name="mod"]` de «Mi lista» son la fuente de verdad. Todo lo demás (configurador, resumen, formulario, asistente) se deriva por `window.TF` y el evento `tf:list`.
- Sitio estático sin paso de compilación. Netlify publica `public/` **en cada push a `main`**: nadie hace `git push` sin que el usuario lo haya pedido en esta conversación.
- Imágenes y modelos: solo con licencia que permita su uso web; la licencia queda registrada junto al archivo. Lo provisional se rotula como tal.
- Español de Costa Rica, directo y concreto, en todo texto visible para el cliente.

## El tablero y los informes (la memoria compartida)

Los mensajes entre agentes se pierden al terminar la sesión; **el tablero no**. Todo lo importante se escribe ahí.

- `docs/agentes/TABLERO.md`: una fila por hallazgo o tarea. Columnas: `ID | Título | Severidad | Dueño | Estado | Evidencia/Informe`.
- `docs/agentes/informes/AAAA-MM-DD-<agente>-<tema>.md`: el informe completo con evidencia (archivo:línea, capturas en `docs/agentes/informes/img/`, pasos para reproducir, salida de comandos).
- **IDs**: `SEG-001` (seguridad), `BUG-001` (error de funcionamiento), `UX-001` (fricción de uso), `VIS-001` (visual/3D), `MEJ-001` (mejora propuesta), `DEV-001` (tarea de desarrollo). Numeración correlativa por prefijo; mira el tablero antes de crear uno.
- **Severidad**: `crítica` (dinero, datos o sitio caído), `alta` (flujo de cotización roto o falla de seguridad explotable), `media`, `baja`, `idea`.
- **Estados** (solo avanzan en este orden, o se `descartan` con motivo): `abierto → asignado → en curso → listo para verificar → verificado` (o `descartado`/`bloqueado`). **Quien reporta es quien verifica**: el desarrollador no cierra sus propios hallazgos.

## Cómo se comunican

1. **Mensaje directo** con `SendMessage` (a `to: "<nombre>"`; el roster de compañeros aparece en tu contexto si tienes la herramienta). Formato corto y completo, para que el otro pueda actuar sin preguntar:
   `DE → PARA · ID · qué pasó o qué necesito · dónde está la evidencia · qué esperas de vuelta`
2. **Siempre** deja además la fila en el tablero. Un mensaje sin fila en el tablero no existe.
3. Si no tienes `SendMessage`, escribe en el tablero y termina tu informe con una sección **«Para otros agentes»** (a quién y qué); el director lo reenvía.
4. Antes de empezar, **lee el tablero y los informes recientes** de los demás: no repitas hallazgos ni contradigas sin leer.

## Quién le pasa qué a quién

| Cuando… | Quien lo hace | Avisa a | Con qué |
| --- | --- | --- | --- |
| Termina un cambio | dev / visual | auditor-código **y** usuario-probador | Archivos tocados, qué debe seguir funcionando, cómo probarlo |
| Encuentra una falla de seguridad o error en el código | auditor-código | dev (o visual si es de su zona); director si es `alta`/`crítica` | `SEG-`/`BUG-` con archivo:línea, cómo se explota o se reproduce, arreglo sugerido |
| Encuentra una falla usando el sitio | usuario-probador | dev (lógica) o visual (aspecto); estratega si es de fricción | `BUG-`/`UX-` con pasos exactos, dispositivo, captura, esperado vs. obtenido |
| Un arreglo está listo | dev / visual | quien reportó | Hash del commit y cómo verificar |
| Ve un patrón (varios usuarios fallan igual) | estratega | director | `MEJ-` con los hallazgos que lo sustentan |
| Propone un cambio visual o de 3D que toca lógica de la lista, el formulario o datos | visual | dev y auditor-código | Contrato: qué lee/escribe de `window.TF`, qué assets nuevos y su licencia |
| Ve un cambio que podría romper el principio «sin inventar» o «sin precios» | cualquiera | director | La cita exacta y el archivo |

## Desacuerdos

Cualquiera puede **rechazar un hallazgo o una propuesta**, pero con evidencia (código, prueba, captura), no con opinión. Si no se resuelve en un intercambio, lo decide el director; si es una decisión de negocio, el director se lo pregunta al usuario con opciones claras. El auditor puede **bloquear** una entrega por una falla `alta`/`crítica` abierta.

## Puertas de calidad (terminado = todo esto en verde)

1. Las pruebas del proyecto pasan y no hay errores nuevos de consola ni peticiones fallidas.
2. Cero hallazgos `SEG-`/`BUG-` de severidad `alta` o `crítica` abiertos.
3. El usuario-probador recorrió los flujos clave (armar lista → cotizar; cambiar vehículo/color/vista; asistente) en móvil y escritorio, con teclado y con conexión lenta, y su informe está en el tablero.
4. Los assets nuevos (imágenes, modelos, fuentes, librerías) tienen licencia registrada.
5. Cada hallazgo corregido fue **verificado por quien lo reportó**.
6. El tablero refleja la realidad y el director dejó un resumen al usuario con lo hecho, lo pendiente y las decisiones que le tocan a él.

## Cómo informar al usuario

Corto, en español, con lo que importa: qué cambió, qué se verificó (y cómo), qué no se pudo comprobar, qué decisiones le tocan. Sin adornos, sin afirmar nada que no se haya ejecutado.
