#!/usr/bin/env node
/* Revisión estática de seguridad y calidad del sitio (sin dependencias). Es el PRIMER filtro del auditor:
   señala dónde mirar, no emite veredictos. Cada coincidencia hay que leerla en su contexto y confirmarla.

   Uso:  node revisar.js [--raiz <carpeta del repo>] [--url https://terrafirma-costarica.netlify.app] [--json]
   Sale con código 1 si hay hallazgos de nivel ALTA (para usarlo como puerta antes de publicar). */
'use strict';
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > -1 && process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : d; };
const RAIZ = path.resolve(arg('raiz', process.cwd()));
const PUB = path.join(RAIZ, 'public');
const URL_ = arg('url', '');
const JSON_ = process.argv.includes('--json');
const hallazgos = [];
const add = (nivel, tipo, donde, msg) => hallazgos.push({ nivel, tipo, donde, msg });

const recorre = (dir, out = []) => { for (const f of fs.readdirSync(dir, { withFileTypes: true })) { if (f.name === 'node_modules' || f.name.startsWith('.')) continue; const p = path.join(dir, f.name); f.isDirectory() ? recorre(p, out) : out.push(p); } return out; };
if (!fs.existsSync(PUB)) { console.error('No encuentro ' + PUB + ' (usa --raiz)'); process.exit(2); }
const archivos = recorre(PUB);
const rel = (p) => path.relative(RAIZ, p);
const texto = (p) => fs.readFileSync(p, 'utf8');
const lineas = (p) => texto(p).split('\n');

/* ---------- 1. Sumideros peligrosos en JavaScript ---------- */
const SUMIDEROS = [
  [/\.(innerHTML|outerHTML)\s*\+?=/, 'innerHTML/outerHTML'],
  [/insertAdjacentHTML\s*\(/, 'insertAdjacentHTML'],
  [/document\.write(ln)?\s*\(/, 'document.write'],
  [/\beval\s*\(/, 'eval'],
  [/new\s+Function\s*\(/, 'new Function'],
  [/set(Timeout|Interval)\s*\(\s*['"`]/, 'setTimeout/Interval con texto'],
  [/javascript:/i, 'URL javascript:'],
  [/postMessage\s*\(/, 'postMessage'],
  [/\.createContextualFragment\s*\(/, 'createContextualFragment'],
  [/location(\.href)?\s*=\s*[^=]/, 'redirección por asignación a location'],
];
for (const f of archivos.filter((p) => /\.(js|html)$/.test(p) && !/\/vendor\//.test(p))) {
  const L = lineas(f);
  L.forEach((linea, i) => {
    for (const [re, nombre] of SUMIDEROS) {
      if (!re.test(linea)) continue;
      // ¿lo que se asigna es constante? Para plantillas de varias líneas se mira hasta el cierre de la plantilla.
      let bloque = linea;
      if (/`\s*;?\s*$/.test(linea) === false && (linea.match(/`/g) || []).length === 1) { for (let k = i + 1; k < Math.min(L.length, i + 200); k++) { bloque += '\n' + L[k]; if (L[k].includes('`')) break; } }
      const interpola = /\$\{/.test(bloque) || /\+\s*[a-zA-Z_(]/.test(linea.split(/=/).slice(1).join('=')) || (/\(\s*[a-zA-Z_]/.test(linea) && /insertAdjacentHTML|document\.write|eval|Function/.test(nombre));
      add(interpola ? 'MEDIA' : 'BAJA', 'sumidero', `${rel(f)}:${i + 1}`, `${nombre}${interpola ? ': mezcla datos variables, comprueba que el origen sea propio o esté escapado' : ': contenido constante (verifica que siga siéndolo)'} · ${linea.trim().slice(0, 110)}`);
    }
  });
}

/* ---------- 2. HTML: manejadores en línea, enlaces, scripts y formularios ---------- */
for (const f of archivos.filter((p) => /\.html$/.test(p))) {
  const t = texto(f);
  const dondeLinea = (idx) => t.slice(0, idx).split('\n').length;
  for (const m of t.matchAll(/<[a-z][^>]*\son[a-z]+\s*=/gi)) add('MEDIA', 'html', `${rel(f)}:${dondeLinea(m.index)}`, 'manejador de evento en línea (impide una CSP estricta): ' + m[0].slice(0, 80));
  for (const m of t.matchAll(/<a\b[^>]*target\s*=\s*["']_blank["'][^>]*>/gi)) if (!/rel\s*=\s*["'][^"']*noopener/i.test(m[0])) add('MEDIA', 'html', `${rel(f)}:${dondeLinea(m.index)}`, 'target="_blank" sin rel="noopener": ' + m[0].slice(0, 90));
  for (const m of t.matchAll(/<script\b[^>]*\ssrc\s*=\s*["'](https?:)?\/\/[^"']+["'][^>]*>/gi)) add(/integrity=/.test(m[0]) ? 'BAJA' : 'MEDIA', 'terceros', `${rel(f)}:${dondeLinea(m.index)}`, 'script externo' + (/integrity=/.test(m[0]) ? ' (con SRI)' : ' SIN integrity/SRI') + ': ' + m[0].slice(0, 100));
  for (const m of t.matchAll(/<(link|img|iframe|form)\b[^>]*\s(href|src|action)\s*=\s*["']http:\/\/[^"']+/gi)) add('ALTA', 'contenido-mixto', `${rel(f)}:${dondeLinea(m.index)}`, 'recurso por http:// en una página https: ' + m[0].slice(0, 100));
  for (const m of t.matchAll(/<iframe\b[^>]*>/gi)) if (!/sandbox/.test(m[0])) add('MEDIA', 'html', `${rel(f)}:${dondeLinea(m.index)}`, 'iframe sin sandbox: ' + m[0].slice(0, 90));
  for (const m of t.matchAll(/<form\b[^>]*>/gi)) {
    const bloque = t.slice(m.index, t.indexOf('</form>', m.index));
    if (/data-netlify/.test(m[0]) && !/netlify-honeypot/.test(m[0])) add('MEDIA', 'formulario', `${rel(f)}:${dondeLinea(m.index)}`, 'formulario Netlify sin honeypot antispam');
    if (/method\s*=\s*["']get["']/i.test(m[0])) add('MEDIA', 'formulario', `${rel(f)}:${dondeLinea(m.index)}`, 'formulario con GET: los datos quedarían en la URL');
    for (const i of bloque.matchAll(/<(input|textarea)\b[^>]*>/gi)) if (!/type\s*=\s*["'](hidden|checkbox|radio|submit|button)["']/i.test(i[0]) && !/maxlength/i.test(i[0])) add('BAJA', 'formulario', `${rel(f)}:${dondeLinea(m.index + bloque.indexOf(i[0]))}`, 'campo de texto sin maxlength: ' + i[0].slice(0, 80));
  }
  const dominios = new Set([...t.matchAll(/(?:href|src)\s*=\s*["']https?:\/\/([^/"']+)/gi)].map((m) => m[1]));
  dominios.forEach((d) => add('INFO', 'terceros', rel(f), 'carga o enlaza a ' + d));
}

/* ---------- 3. Secretos ---------- */
const SECRETOS = [[/AKIA[0-9A-Z]{16}/, 'clave AWS'], [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, 'clave privada'], [/gh[pousr]_[A-Za-z0-9]{30,}/, 'token de GitHub'], [/xox[baprs]-[A-Za-z0-9-]{10,}/, 'token de Slack'], [/AIza[0-9A-Za-z_-]{35}/, 'clave de Google'], [/sk-[A-Za-z0-9]{32,}/, 'clave tipo sk-'], [/(api[_-]?key|secret|token|passw(or)?d)\s*[:=]\s*["'][A-Za-z0-9_\-/+=]{16,}["']/i, 'credencial asignada']];
for (const f of archivos.filter((p) => /\.(js|html|css|json|toml|md|txt|svg|xml)$/.test(p))) lineas(f).forEach((l, i) => SECRETOS.forEach(([re, n]) => { if (re.test(l)) add('ALTA', 'secreto', `${rel(f)}:${i + 1}`, `posible ${n}: ${l.trim().slice(0, 60)}…`); }));
for (const f of ['.env', '.env.local']) if (fs.existsSync(path.join(RAIZ, f))) add('ALTA', 'secreto', f, 'archivo de entorno en el repositorio (comprueba que esté en .gitignore y no versionado)');

/* ---------- 4. Cabeceras configuradas (netlify.toml) ---------- */
const toml = path.join(RAIZ, 'netlify.toml');
const CAB = [['Content-Security-Policy', 'ALTA', 'sin CSP: un XSS o un script inyectado no tiene freno'], ['X-Content-Type-Options', 'MEDIA', 'sin nosniff'], ['X-Frame-Options', 'MEDIA', 'sin protección contra clickjacking (o usa frame-ancestors en la CSP)'], ['Referrer-Policy', 'BAJA', 'sin política de referrer'], ['Permissions-Policy', 'BAJA', 'sin Permissions-Policy']];
if (fs.existsSync(toml)) { const t = texto(toml); for (const [h, n, m] of CAB) if (!new RegExp(h, 'i').test(t)) add(n === 'ALTA' ? 'MEDIA' : n, 'cabeceras', 'netlify.toml', `falta ${h}: ${m}`); } else add('MEDIA', 'cabeceras', 'netlify.toml', 'no existe netlify.toml');

/* ---------- 5. Activos: licencias y peso ---------- */
for (const f of archivos.filter((p) => /\.(glb|gltf|obj|fbx|usdz)$/i.test(p))) {
  const dir = path.dirname(f);
  const hay = fs.readdirSync(dir).some((n) => /^(licen[cs]e|licencia|credits?|creditos|attribution)/i.test(n));
  if (!hay) add('ALTA', 'licencia', rel(f), 'modelo 3D sin archivo de licencia/atribución en su carpeta (LICENCIA.md con autor, origen, licencia y fecha)');
}
for (const f of archivos) { const kb = fs.statSync(f).size / 1024; if (/\.(glb|gltf)$/i.test(f) && kb > 4096) add('MEDIA', 'peso', rel(f), `modelo de ${Math.round(kb / 1024 * 10) / 10} MB (presupuesto: 4 MB por vehículo)`); else if (/\.(png|jpe?g|webp|mp4|woff2?)$/i.test(f) && kb > 1536) add('BAJA', 'peso', rel(f), `archivo de ${Math.round(kb)} KB`); }

/* ---------- 6. Almacenamiento del navegador ---------- */
const claves = new Set();
for (const f of archivos.filter((p) => /\.js$/.test(p))) for (const m of texto(f).matchAll(/(local|session)Storage\.(set|get|remove)Item\(\s*([A-Za-z_]+|['"][^'"]+['"])/g)) claves.add(`${m[1]}Storage:${m[3].replace(/['"]/g, '')}`);
if (claves.size) add('INFO', 'datos-locales', 'public/js', 'claves en el navegador: ' + [...claves].join(', ') + ' (comprueba que no guarden datos personales)');

/* ---------- 7. Cabeceras reales del sitio publicado ---------- */
const pedir = (u) => new Promise((ok) => { const c = u.startsWith('https') ? https : http; const r = c.get(u, { headers: { 'user-agent': 'revisar.js' }, timeout: 15000 }, (res) => { res.resume(); ok({ s: res.statusCode, h: res.headers }); }); r.on('error', (e) => ok({ e: e.message })); r.on('timeout', () => { r.destroy(); ok({ e: 'tiempo agotado' }); }); });
(async () => {
  if (URL_) {
    const base = URL_.replace(/\/$/, '');
    for (const [ruta, esperadas] of [['/', ['content-security-policy', 'x-content-type-options', 'x-frame-options', 'referrer-policy', 'permissions-policy', 'strict-transport-security']]]) {
      const r = await pedir(base + ruta);
      if (r.e) { add('MEDIA', 'sitio', base + ruta, 'no se pudo consultar: ' + r.e); continue; }
      if (r.s !== 200) { add('ALTA', 'sitio-caido', base + ruta, `el sitio publicado responde HTTP ${r.s}${r.s === 404 ? ' (en Netlify un 404 en todas las rutas suele significar que ese sitio ya no existe con ese nombre: se borró, se renombró o se cambió el dominio)' : ''}`); continue; }
      for (const h of esperadas) if (!r.h[h]) add(h === 'content-security-policy' ? 'MEDIA' : 'BAJA', 'cabeceras-en-vivo', base + ruta, `el sitio publicado no envía ${h}`);
    }
    for (const ruta of ['/.env', '/.git/config', '/netlify.toml', '/package.json']) { const r = await pedir(base + ruta); if (r.s === 200 && !/text\/html/.test(r.h['content-type'] || '')) add('ALTA', 'exposicion', base + ruta, 'archivo sensible accesible públicamente'); }
  }
  /* ---------- salida ---------- */
  const orden = { ALTA: 0, MEDIA: 1, BAJA: 2, INFO: 3 };
  hallazgos.sort((a, b) => orden[a.nivel] - orden[b.nivel]);
  if (JSON_) console.log(JSON.stringify(hallazgos, null, 2));
  else {
    const cuenta = (n) => hallazgos.filter((h) => h.nivel === n).length;
    console.log(`# Revisión estática · ${hallazgos.length} señales (ALTA ${cuenta('ALTA')} · MEDIA ${cuenta('MEDIA')} · BAJA ${cuenta('BAJA')} · INFO ${cuenta('INFO')})\n`);
    console.log('Son pistas, no veredictos: lee cada una en su contexto antes de reportarla.\n');
    for (const h of hallazgos) console.log(`- [${h.nivel}] (${h.tipo}) ${h.donde} — ${h.msg}`);
  }
  process.exit(hallazgos.some((h) => h.nivel === 'ALTA') ? 1 : 0);
})();
