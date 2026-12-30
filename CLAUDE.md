# Terrafirma Costa Rica · guía para Claude

Sitio estático (HTML/CSS/JS sin build) de accesorios 4x4 en `public/`; Netlify publica `main`. Lee `README.md`, `PRODUCT.md` y `DESIGN.md` antes de cambiar nada visible.

## Reglas del proyecto (no se rompen)
- **Sin precios** («se cotiza por vehículo»), **sin neumáticos**, garantía solo atribuida al fabricante, **nunca inventar** datos del negocio.
- **Una sola lista**: las casillas `input[name="mod"]`; el resto se deriva por `window.TF` y el evento `tf:list`.
- **No hagas `git push` ni publiques** salvo que el usuario lo pida en la conversación: cada push a `main` despliega.
- Imágenes, modelos 3D y librerías de terceros: solo con licencia verificable, registrada junto al archivo.
- Español de Costa Rica en todo texto para el cliente.

## Equipo de agentes
Hay seis agentes en `.claude/agents/` (director, dev, auditor de código, visual 3D, usuario-probador, estratega) y un protocolo para que se comuniquen en `.claude/skills/terrafirma-equipo/SKILL.md`. Para trabajo que toque varias áreas, delega en `terrafirma-director` o sigue ese protocolo; el estado vive en `docs/agentes/TABLERO.md`. Guía de uso: `docs/agentes/README.md`.

## Comprobar antes de decir «listo»
Sirve `public/` (`python3 -m http.server 8765 --directory public`), prueba en un navegador real (Playwright está instalado) y corre `node .claude/skills/terrafirma-probador/scripts/explorar.js` y `node .claude/skills/terrafirma-auditoria/scripts/revisar.js`. Detén los servidores que levantaste.
