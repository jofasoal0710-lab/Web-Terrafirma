---
name: terrafirma-vehiculo-3d
description: Cómo llevar vehículos 3D reales (glTF/GLB) y accesorios modificables (color, altura, ruedas, piezas) al configurador de Terrafirma con three.js, sin perder la lista única, el rendimiento ni la licencia. Incluye política de fuentes y licencias, formato del descriptor vehicle.json, presupuesto de peso y plan de integración con respaldo al configurador de imágenes actual.
---

# Vehículos 3D reales y modificables

## Objetivo y estado

El configurador actual (`public/js/configurador.js`) usa **renders de prueba** apilados por capas. Lo que se quiere: **vehículos reales** (Land Rover Defender/Discovery/Range Rover primero) que el cliente pueda **girar, pintar, elevar, cambiar de ruedas y equipar** en 3D en tiempo real. El motor (three.js + glTF) es nuestro trabajo; **el modelo del vehículo real es un insumo con dueño y licencia**, y no se puede inventar ni «sacar» de cualquier sitio.

**Lo que se comprobó en este entorno:** la red solo llega a GitHub y npm; Sketchfab, Poly Pizza, Kenney, Quaternius y threejs.org están bloqueados. En GitHub solo hay con licencia verificable coches no-4x4 (Khronos `CarConcept` y `ToyCar`, CC-BY 4.0; el Ferrari de los ejemplos de three.js). **No hay ningún 4x4 real con licencia libre al alcance.** Por eso el flujo normal es: el usuario consigue o encarga el modelo y lo deja en el repo; nosotros hacemos el resto.

## Política de fuentes (si no cumple, no entra)

| Permitido | No permitido |
| --- | --- |
| CC0; CC-BY (con atribución visible en el sitio); modelo comprado con licencia que cubra uso web comercial; modelo encargado con cesión de derechos; datos CAD facilitados por el fabricante/distribuidor con permiso escrito | Modelos «extraídos» de videojuegos; archivos sin licencia o con «uso personal»; modelos con NC (no comercial) o ND (sin derivados) porque aquí se modifican y se usan comercialmente; cualquier cosa de la que no se pueda mostrar el origen |

- **Marcas:** Land Rover, Defender, Discovery y Range Rover son marcas registradas. Mostrar el vehículo para ilustrar compatibilidad es habitual, pero **no se afirma que Terrafirma Costa Rica sea distribuidor autorizado** (ver `PRODUCT.md`) y el director debe avisar al usuario de que lo confirme con su asesor legal. No es consejo legal.
- Cada modelo lleva `LICENCIA.md` al lado: autor, URL de origen, licencia (nombre y versión), fecha de descarga, qué cambiamos (optimización, nodos renombrados, materiales editados) y la atribución exacta que exige. El escáner `terrafirma-auditoria` bloquea un `.glb` sin ese archivo.
- Lo que sea provisional se rotula como tal en pantalla.

## Cómo recibir un modelo y dejarlo listo

1. Carpeta: `public/models/<id>/` con `<id>.glb`, `vehicle.json`, `LICENCIA.md` (y `thumb.webp`).
2. Inspección: `npx @gltf-transform/cli inspect <archivo>.glb` (npm sí es accesible). Anota triángulos, materiales, texturas, nodos con nombre de ruedas/carrocería/vidrios.
3. Optimización (presupuesto: **≤ 4 MB por vehículo, ≤ 150 000 triángulos, ≤ 2048 px de textura**; el configurador de imágenes de hoy pesa ~125 KB al entrar, así que el 3D se carga **bajo demanda**, no en la primera pantalla):
   `npx @gltf-transform/cli optimize in.glb out.glb --compress meshopt --texture-compress webp --texture-size 2048`
4. Mapear el modelo: crea `vehicle.json` (abajo). Si los nodos no tienen nombres útiles, ábrelo con el visor de prueba y nómbralos con `gltf-transform` o Blender; **no adivines** qué malla es qué.
5. Pruebas: ver «Verificación».

### `vehicle.json`

```json
{
  "id": "defender-110",
  "nombre": "Land Rover Defender 110",
  "licencia": "LICENCIA.md",
  "pintura": { "materiales": ["Body_Paint"], "defecto": "#2a5fd6" },
  "ruedas": { "nodos": ["Wheel_FL", "Wheel_FR", "Wheel_RL", "Wheel_RR"], "radio_m": 0.38 },
  "carroceria": { "nodos": ["Body", "Glass", "Interior"], "sube_con_elevacion": true },
  "elevacion_m": 0.05,
  "montajes": {
    "winch": { "pos": [0, 0.45, 2.15], "normal": [0, 0, 1] },
    "snorkel": { "pos": [0.78, 1.35, 1.1], "normal": [1, 0, 0] },
    "rack": { "pos": [0, 2.02, -0.2], "normal": [0, 1, 0] }
  },
  "camaras": { "frente": [0, 1.4, 6], "lado": [6, 1.4, 0], "atras": [0, 1.4, -6] }
}
```
Los ids de `montajes` son los de `MODS` en `public/js/main.js` (`winch`, `snork`, `rack`, `led`, `rock`, …). Una pieza sin montaje definido simplemente no se muestra en 3D (sigue en la lista).

## Qué se puede modificar en 3D (y cómo)

| Cambio | Técnica |
| --- | --- |
| Color de pintura | `material.color` (y `clearcoat` si el material es `MeshPhysicalMaterial`) sobre los materiales de `pintura.materiales`; 8 colores de `COLORS` en `configurador.js` |
| Elevación | Subir `carroceria.nodos` `elevacion_m` con animación corta; las ruedas se quedan; las piezas montadas en la carrocería suben con ella (hijos de ese nodo) |
| Ruedas / rines | Reemplazar o escalar mallas de `ruedas.nodos`; sin inventar medidas: solo lo que el catálogo ofrece (los neumáticos **no** se ofrecen: solo rines) |
| Accesorios | Un `.glb` pequeño por pieza (licenciado igual que el vehículo) o geometría simple procedural **rotulada como provisional**, anclado en `montajes[id]` |
| Vistas | Cámara orbital con límites (`OrbitControls`), atajos frente/lado/atrás, auto-rotación solo si no hay `prefers-reduced-motion` |

## Integración con el sitio (reglas)

- **La lista no se toca.** El 3D solo **lee** `TF.ids()` y **escribe** con `TF.toggle(id, true)` y `TF.request()`; reacciona al evento `tf:list`. Nada de estado paralelo de «piezas elegidas».
- Se carga **bajo demanda**: botón «Ver en 3D» en el configurador (o al quedar inactivo y con WebGL disponible, nunca bloqueando la primera pantalla). `import()` dinámico de un módulo propio.
- **three.js autoalojado** en `public/js/vendor/three/` (descárgalo de npm: `npm pack three@<versión>`), con su `LICENSE` y la versión fijada; nada de CDN. Decodificadores (meshopt, draco) también locales.
- **Respaldo obligatorio**: sin WebGL, con `prefers-reduced-data`, si el modelo no carga o hay error → se queda el configurador de imágenes actual, sin mensaje de error feo. Hay que probarlo.
- Accesibilidad: el canvas lleva `role="img"` con descripción, los controles (color, vista, elevación) son botones reales con teclado; los cambios se anuncian en la región `aria-live` existente. Con `prefers-reduced-motion`: sin auto-rotación ni animaciones largas.
- Rendimiento: `renderer.setPixelRatio(Math.min(devicePixelRatio, 2))`, render **solo cuando algo cambia** (`render on demand`), liberar con `dispose()` geometrías/materiales/texturas al cambiar de vehículo, pausar fuera de pantalla (`IntersectionObserver`). Meta: ≥ 30 fps en un móvil de gama media y menos de 1 s de bloqueo al abrir.
- Skills de apoyo (ya instalados): `threejs-fundamentals`, `threejs-loaders`, `threejs-materials`, `threejs-lighting`, `threejs-animation`, `threejs-interaction`, `threejs-asset-pipeline`, `threejs-performance`, `gsap-core`/`gsap-timeline` para coreografía de la UI.

## Verificación (antes de pasarlo a auditor y probador)

- Chromium headless con WebGL por software: `chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })`. Capturas de cada vista y cada modificación; sin errores de consola.
- Probar los tres respaldos (sin WebGL, modelo 404, `reducedMotion`).
- Medir peso transferido y tiempo de apertura; comparar con el presupuesto.
- Que el escáner (`revisar.js`) no marque licencias ni pesos.
- Pasarle al usuario-probador el contrato: qué cambió, cómo se abre, qué esperar.

## Si todavía no hay modelo real

No inventes uno ni pongas un coche cualquiera. Con lo que sí está licenciado (p. ej. Khronos `CarConcept`, CC-BY 4.0) se puede construir y **probar el motor** en una página de desarrollo fuera de `public/` o claramente marcada, para que cuando llegue el modelo real solo haya que describirlo en `vehicle.json`. Dilo así al usuario: motor listo, falta el modelo.
