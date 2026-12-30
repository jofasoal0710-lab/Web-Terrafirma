#!/usr/bin/env node
/* Servidor local de pruebas que imita a Netlify: sirve public/ y aplica las cabeceras de netlify.toml
   (así una prueba ve el VALOR EXACTO que se publicará, p. ej. la Content-Security-Policy).
   Sin dependencias. Uso como módulo: const { iniciar } = require('./servidor-netlify');
   Uso suelto:  node tools/tests/servidor-netlify.js [--puerto 8771] [--csp "<valor>"] [--sin-csp] [--hud archivo.js]
     --csp       sustituye el valor de Content-Security-Policy (para probar variantes)
     --sin-csp   quita la cabecera (prueba de control)
     --hud       sirve ese archivo en /.netlify/scripts/hud e inserta su <script> antes de </body>, como hace Netlify en el plan
                 gratuito (insignia «Powered by Netlify»). El archivo se baja a mano del sitio publicado; no se guarda en el repo. */
'use strict';
const fs = require('fs');
const http = require('http');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8',
};

/* Lee los bloques [[headers]] de netlify.toml (solo `for` y las líneas «Nombre = "valor"» de [headers.values]). */
function leerCabeceras(toml = path.join(RAIZ, 'netlify.toml')) {
  const bloques = [];
  let actual = null;
  let enValores = false;
  for (const cruda of fs.readFileSync(toml, 'utf8').split(/\r?\n/)) {
    const linea = cruda.trim();
    if (linea === '[[headers]]') { actual = { para: '', valores: {} }; bloques.push(actual); enValores = false; continue; }
    if (linea === '[headers.values]') { enValores = true; continue; }
    if (linea.startsWith('[')) { actual = null; enValores = false; continue; }
    if (!actual || !linea || linea.startsWith('#')) continue;
    const m = linea.match(/^([A-Za-z0-9_-]+)\s*=\s*"((?:[^"\\]|\\.)*)"\s*$/);
    if (!m) continue;
    const valor = m[2].replace(/\\(["\\])/g, '$1');
    if (enValores) actual.valores[m[1]] = valor; else if (m[1] === 'for') actual.para = valor;
  }
  return bloques;
}
const aplica = (patron, ruta) => (patron.endsWith('/*') ? ruta.startsWith(patron.slice(0, -1)) : patron === ruta);

function iniciar({ puerto = 0, csp, hud } = {}) {
  const bloques = leerCabeceras();
  const hudJs = hud ? fs.readFileSync(hud) : null;
  const HUD_TAG = '<script async src="/.netlify/scripts/hud?variant=public" data-nf-variant="public" data-app-host="app.netlify.com" data-account-tier="free"></script>';
  const pagina = (res, estado, archivo, ruta, metodo) => {
    const cab = {};
    bloques.filter((b) => aplica(b.para, ruta)).forEach((b) => Object.assign(cab, b.valores));
    if (csp === '') delete cab['Content-Security-Policy'];
    else if (csp !== undefined) cab['Content-Security-Policy'] = csp;
    let cuerpo = fs.readFileSync(archivo);
    const ext = path.extname(archivo);
    if (hudJs && ext === '.html') cuerpo = Buffer.from(cuerpo.toString('utf8').replace('</body>', `${HUD_TAG}\n</body>`));
    res.writeHead(estado, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Content-Length': cuerpo.length, ...cab });
    res.end(metodo === 'HEAD' ? undefined : cuerpo);
  };
  const servidor = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    let ruta = decodeURIComponent(url.pathname);
    if (hudJs && ruta === '/.netlify/scripts/hud') {
      res.writeHead(200, { 'Content-Type': MIME['.js'], 'Content-Length': hudJs.length });
      res.end(hudJs);
      return;
    }
    if (ruta.endsWith('/')) ruta += 'index.html';
    const archivo = path.join(RAIZ, 'public', ruta);
    if (!archivo.startsWith(path.join(RAIZ, 'public') + path.sep)) { res.writeHead(403); res.end(); return; }
    // El formulario de Netlify responde a un POST con la página de «gracias»; aquí lo imitamos (las pruebas NO deben enviar el formulario)
    if (req.method === 'POST') { pagina(res, 200, path.join(RAIZ, 'public', 'gracias.html'), '/gracias.html', 'GET'); return; }
    if (fs.existsSync(archivo) && fs.statSync(archivo).isFile()) pagina(res, 200, archivo, ruta, req.method);
    else pagina(res, 404, path.join(RAIZ, 'public', '404.html'), ruta, req.method);
  });
  return new Promise((resolve) => servidor.listen(puerto, '127.0.0.1', () => {
    const { port } = servidor.address();
    resolve({ url: `http://127.0.0.1:${port}`, puerto: port, cerrar: () => new Promise((ok) => servidor.close(ok)) });
  }));
}

module.exports = { iniciar, leerCabeceras, RAIZ };

if (require.main === module) {
  const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > -1 ? process.argv[i + 1] : undefined; };
  iniciar({
    puerto: Number(arg('puerto') || 8771),
    csp: process.argv.includes('--sin-csp') ? '' : arg('csp'),
    hud: arg('hud'),
  }).then((s) => console.log(`Sirviendo public/ con las cabeceras de netlify.toml en ${s.url} (Ctrl+C para detener)`));
}
