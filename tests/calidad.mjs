// Calidad de publicación: accesibilidad (axe-core, WCAG 2.1 AA), enlaces rotos, móvil sin desbordes,
// metadatos para compartir y peso de cada página. Recorre las páginas públicas y las de los tres tipos de cuenta.
// Uso: node tests/calidad.mjs <url-base> <carpeta-resultados>
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }
import fs from 'fs';
import { crearNube } from './nube-falsa.mjs';

const BASE = process.argv[2] || 'http://127.0.0.1:8765/';
const OUT = process.argv[3] || '/tmp/ch-calidad';
fs.mkdirSync(OUT, { recursive: true });
const resultados = [];
const ok = (nombre, cond, detalle = '') => { resultados.push({ nombre, ok: !!cond, detalle }); console.log((cond ? 'PASA ' : 'FALLA') + ' · ' + nombre + (detalle ? ' · ' + detalle : '')); };
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const nube = crearNube();

async function contexto(opciones = {}) {
  // bypassCSP solo para poder inyectar axe; la CSP se prueba aparte en tests/seguridad.mjs
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, bypassCSP: true, ...opciones });
  await nube.conectar(ctx);
  return ctx;
}
async function crearCuenta(page, tipo, usuario) {
  await page.goto(BASE + 'cuenta.html#crear');
  await page.waitForSelector('#cr-tipos input');
  await page.check(`input[name="cr-tipo"][value="${tipo}"]`);
  await page.fill('#cr-nombre', 'Prueba ' + tipo);
  await page.fill('#cr-usuario', usuario);
  await page.fill('#cr-clave', 'CalidadCafe2026Huila');
  await page.fill('#cr-clave2', 'CalidadCafe2026Huila');
  await page.click('#form-crear button[type=submit]');
  await page.waitForSelector('#caja-codigo:not(.hidden)');
  const codigoRec = await page.textContent('#cod-texto');
  await page.check('#cod-listo');
  await Promise.all([page.waitForURL(/panel\.html/), page.click('#cod-seguir')]);
  return codigoRec;
}

const visitadas = new Map(); // ruta → [páginas que la enlazan]
async function revisar(page, ruta, etiqueta) {
  await page.goto(BASE + ruta);
  await page.waitForSelector('.top .nav');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(250);
  await page.evaluate(AXE);
  const r = await page.evaluate(async () => {
    const res = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }, resultTypes: ['violations'] });
    return res.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id} (${v.nodes.length}): ${v.nodes[0].target.join(' ')}`);
  });
  ok(`Accesibilidad WCAG 2.1 AA · ${etiqueta}`, r.length === 0, r.slice(0, 3).join(' | '));
  for (const href of await page.$$eval('a[href]', (as) => as.map((a) => a.getAttribute('href')))) {
    if (/^(https?:|mailto:)/.test(href)) continue;
    const archivo = href.split('#')[0].split('?')[0] || ruta.split('#')[0];
    if (!visitadas.has(archivo)) visitadas.set(archivo, []);
    visitadas.get(archivo).push(ruta);
  }
}

// ----- páginas públicas
const pub = await contexto();
const pp = await pub.newPage();
for (const p of ['index.html', 'taza.html', 'experiencias.html', 'experiencias.html#cafe-g', 'experiencias.html#cafe-k7m2q9x4p1', 'evidencia.html', 'instrumentos.html', 'acerca.html', 'cuenta.html', 'privacidad.html', '404.html', 'admin.html']) await revisar(pp, p, p);

// ----- las tres cuentas
for (const tipo of ['caficultor', 'experto', 'consumidor']) {
  const ctx = await contexto();
  const page = await ctx.newPage();
  await crearCuenta(page, tipo, `calidad.${tipo}`);
  if (tipo === 'caficultor') {
    await page.click('#btn-ejemplo');
    await page.waitForSelector('#tabla-lotes tbody a');
  }
  const paginas = tipo === 'caficultor'
    ? ['panel.html', 'fincas.html', 'lotes.html', 'prediccion.html', 'rueda.html', 'recomendaciones.html', 'ajustes.html', 'experiencias.html#cafe-brn']
    : ['panel.html', 'experiencias.html#cafe-g', 'ajustes.html'];
  for (const p of paginas) await revisar(page, p, `${tipo} · ${p}`);
  if (tipo === 'caficultor') {
    await page.goto(BASE + 'lotes.html');
    await page.waitForSelector('a[href^="lote.html#lote-"]');
    const href = await page.$eval('a[href^="lote.html#lote-"]', (a) => a.getAttribute('href'));
    await revisar(page, href, 'caficultor · lote');
  }
  await ctx.close();
}

// ----- enlaces internos: todo archivo enlazado existe
const rotos = [];
for (const [archivo, desde] of visitadas) {
  const r = await pp.request.get(BASE + archivo);
  if (r.status() !== 200) rotos.push(`${archivo} (${r.status()}) desde ${desde[0]}`);
}
ok(`Enlaces internos: ${visitadas.size} destinos, ninguno roto`, rotos.length === 0, rotos.join(' | '));
for (const extra of ['robots.txt', 'sitemap.xml', 'img/icono.svg', 'css/app.css']) {
  const r = await pp.request.get(BASE + extra);
  ok(`Existe ${extra}`, r.status() === 200);
}
const mapa = await (await pp.request.get(BASE + 'sitemap.xml')).text();
ok('El mapa del sitio lista las páginas públicas y no la de administración', mapa.includes('experiencias.html') && mapa.includes('privacidad.html') && !mapa.includes('admin'));

// ----- metadatos para compartir y título único
const titulos = new Set();
let sinMeta = [];
for (const f of fs.readdirSync(new URL('..', import.meta.url)).filter((x) => x.endsWith('.html'))) {
  const html = fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  const t = html.match(/<title>([^<]+)<\/title>/)?.[1];
  titulos.add(t);
  if (!/property="og:title"/.test(html) || !/name="description"/.test(html) || !/lang="es"/.test(html)) sinMeta.push(f);
}
ok('Todas las páginas tienen idioma, descripción y metadatos para compartir', sinMeta.length === 0, sinMeta.join(', '));
ok('Cada página tiene un título distinto', titulos.size === fs.readdirSync(new URL('..', import.meta.url)).filter((x) => x.endsWith('.html')).length);

// ----- móvil: sin desbordes en las páginas nuevas
const movil = await contexto({ viewport: { width: 360, height: 780 }, isMobile: true });
const pm = await movil.newPage();
for (const p of ['privacidad.html', 'admin.html', 'cuenta.html#crear', 'experiencias.html#cafe-k7m2q9x4p1', '404.html']) {
  await pm.goto(BASE + p);
  await pm.waitForSelector('.top .nav');
  await pm.waitForTimeout(200);
  const ancho = await pm.evaluate(() => document.documentElement.scrollWidth);
  ok(`Móvil 360 px sin desborde · ${p}`, ancho <= 360, `scrollWidth=${ancho}`);
}
await pm.goto(BASE + 'experiencias.html#cafe-k7m2q9x4p1');
await pm.screenshot({ path: `${OUT}/movil_cafe_comunidad.png`, fullPage: true });

// ----- peso: lo que descarga cada página
const pesos = [];
for (const p of ['index.html', 'experiencias.html', 'evidencia.html']) {
  const ctx = await browser.newContext();
  await nube.conectar(ctx);
  const pg = await ctx.newPage();
  let bytes = 0;
  pg.on('response', async (r) => { if (r.url().startsWith(BASE)) { try { bytes += (await r.body()).length; } catch { /* nada */ } } });
  await pg.goto(BASE + p);
  await pg.waitForLoadState('networkidle');
  pesos.push([p, Math.round(bytes / 1024)]);
  await ctx.close();
}
ok('Peso por página por debajo de 1,5 MB (sin comprimir)', pesos.every(([, kb]) => kb < 1536), pesos.map(([p, kb]) => `${p} ${kb} KB`).join(', '));

await browser.close();
fs.writeFileSync(`${OUT}/resultados_calidad.json`, JSON.stringify(resultados, null, 2));
const fallas = resultados.filter((r) => !r.ok).length;
console.log(`\n${resultados.length - fallas}/${resultados.length} pruebas de calidad pasan`);
process.exit(fallas ? 1 : 0);
