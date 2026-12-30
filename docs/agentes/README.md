# Equipo de agentes de Terrafirma

Seis agentes de Claude Code para este repositorio, definidos en `.claude/agents/`, que se reparten el trabajo y **se escriben entre sí**. Todo lo que descubren queda en `TABLERO.md` e `informes/`, para que el trabajo sobreviva a la sesión.

| Agente | Qué hace | ¿Puede editar el código? |
| --- | --- | --- |
| `terrafirma-director` | Reparte el trabajo, hace que se comuniquen, resuelve desacuerdos y te da el resumen | No |
| `terrafirma-dev` | Desarrolla y corrige; prueba en un navegador real antes de entregar | Sí (`public/`, `tools/tests/`) |
| `terrafirma-auditor-codigo` | Busca errores y fallas de seguridad; bloquea entregas con fallas altas; verifica arreglos | No |
| `terrafirma-visual-3d` | Diseño visual, animación y vehículos 3D modificables (three.js) | Sí, solo su zona visual/3D |
| `terrafirma-usuario-probador` | Usa el sitio como un cliente (móvil, teclado, red lenta) y reporta qué falla | No |
| `terrafirma-estratega` | Propone mejoras visuales y de lógica, priorizadas y con evidencia | No |

## Cómo usarlos

**Todo el equipo, coordinado por el director** (recomendado para trabajo grande):
```bash
claude --agent terrafirma-director
```
Luego pídele algo en lenguaje normal: «revisa cómo está el sitio», «mejora el configurador», «prepara una versión para publicar».

**Uno solo**, dentro de una sesión normal de Claude Code: menciónalo (`@terrafirma-probador`… o pídele a Claude «usa el agente terrafirma-auditor-codigo para revisar lo último»). Los agentes nuevos se cargan al **iniciar** la sesión; si los acabas de añadir, reinicia o usa `/agents`.

## Cómo se comunican
- Mensaje directo entre ellos con `SendMessage` (formato: `DE → PARA · ID · qué pasó · evidencia · qué esperas`).
- Siempre queda también una fila en `TABLERO.md` y, si hay detalle, un informe en `informes/`.
- Quien reporta una falla es quien verifica el arreglo; el auditor puede bloquear una entrega con fallas altas; el director decide los desacuerdos y te pregunta lo que solo tú puedes decidir.

Detalle del protocolo: `.claude/skills/terrafirma-equipo/SKILL.md`.

## Herramientas propias del equipo
- `.claude/skills/terrafirma-probador/scripts/explorar.js` — usuario automático (Playwright): personas móvil/escritorio/teclado/lento, flujo de cotización, informes con capturas. Nunca envía el formulario.
- `.claude/skills/terrafirma-auditoria/scripts/revisar.js` — escáner estático de seguridad y calidad; opcionalmente revisa las cabeceras del sitio publicado.
- `.claude/skills/terrafirma-vehiculo-3d/` — cómo meter vehículos reales en 3D (licencias, formato `vehicle.json`, presupuesto, respaldo).

Skills de terceros ya instaladas que usan (`threejs-*`, `gsap-*`, `impeccable`, `emil-design-eng`, `systematic-debugging`…): ver `.claude/skills/README.md`.

## Límites (a propósito)
- Ningún agente hace `git push` ni publica por su cuenta: Netlify despliega cada push a `main`.
- Comprar, encargar o aceptar la licencia de un modelo 3D, textos legales, precios y qué productos se ofrecen son **decisiones tuyas**.
- Los agentes no ven tu conversación: lo que quieras que sepan, pídeselo al director o déjalo en el tablero.
