// Fuzzing con fast-check: miles de entradas al azar contra los validadores que reciben datos de afuera
// (formularios, respaldos importados y respuestas del servidor) y contra el pintado de la página.
// Uso: node tests/fuzz.mjs <url-base> <carpeta-resultados> [corridas]
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }
import fs from 'fs';
import fc from 'fast-check';
import { URL_NUBE } from './nube-falsa.mjs';

const BASE = process.argv[2] || 'http://127.0.0.1:8765/';
const OUT = process.argv[3] || '/tmp/ch-fuzz';
const CORRIDAS = Number(process.argv[4] || 400);
fs.mkdirSync(OUT, { recursive: true });
const resultados = [];
const ok = (nombre, cond, detalle = '') => { resultados.push({ nombre, ok: !!cond, detalle }); console.log((cond ? 'PASA ' : 'FALLA') + ' · ' + nombre + (detalle ? ' · ' + detalle : '')); };

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const ctx = await browser.newContext();
await ctx.route(`${URL_NUBE}/**`, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
const page = await ctx.newPage();
await page.goto(BASE + 'acerca.html');
// módulos del sitio cargados en la página, con la CSP real
await page.evaluate(async () => {
  window.__m = { ...(await import('./js/store.js')), ...(await import('./js/nube.js')), ...(await import('./js/crypto.js')) };
});

// Textos hostiles: control, HTML, comillas, unicode raro, muy largos
const hostil = fc.oneof(
  fc.string({ maxLength: 60 }),
  fc.string({ unit: 'grapheme', maxLength: 80 }),
  fc.constantFrom('<script>alert(1)</script>', '"><img src=x onerror=alert(1)>', 'javascript:alert(1)', '\u0000\u0007 ‮', '=SUM(A1)', '__proto__', 'constructor', 'Ciruela', 'Caramelo', 'catador', 'aprobada', 'g', 'brn', 'x'.repeat(5000)),
);
const valor = fc.oneof(hostil, fc.integer({ min: -1e9, max: 1e9 }), fc.double(), fc.boolean(), fc.constant(null), fc.array(hostil, { maxLength: 12 }), fc.dictionary(hostil, hostil, { maxKeys: 6 }));
const registro = fc.record({
  id: fc.oneof(fc.uuid(), hostil), cafe: fc.oneof(fc.constantFrom('g', 'brn', 'k7m2q9x4p1', 'abc'), hostil), rol: fc.oneof(fc.constantFrom('catador', 'consumidor', 'caficultor'), hostil),
  palabra: valor, recuerdo: valor, analogo: valor, alias: valor, donde: valor, familia: fc.oneof(fc.constantFrom('Dulce', 'Floral', ''), hostil),
  gusto: valor, intensidad: valor, compraria: fc.oneof(fc.constantFrom('Sí', 'No', ''), hostil),
  puntajes: fc.oneof(fc.dictionary(fc.constantFrom('gusto', 'acidez', 'dulzor', 'hack', '__proto__'), valor, { maxKeys: 5 }), valor),
  notas: fc.oneof(fc.array(fc.oneof(fc.constantFrom('Ciruela', 'Cocoa', 'Panela'), hostil), { maxLength: 20 }), valor),
  creada: fc.oneof(fc.date({ noInvalidDate: true }).map((d) => d.toISOString()), hostil), estado: fc.oneof(fc.constantFrom('aprobada', 'pendiente'), hostil),
  nombre: valor, marca: valor,
  sentidos: fc.oneof(fc.dictionary(fc.constantFrom('vista', 'nariz', 'lengua', 'boca', 'oreja', '__proto__'), fc.oneof(fc.array(fc.oneof(hostil, fc.integer()), { maxLength: 30 }), valor), { maxKeys: 5 }), valor),
  defectos: fc.oneof(fc.dictionary(fc.constantFrom('fermentado', 'papa', 'moho', 'hack', '__proto__'), fc.oneof(fc.constantFrom(1, 2, 3, '2', 0, 4, 1.5), valor), { maxKeys: 5 }), valor),
}, { requiredKeys: [] });

/** Corre una propiedad dentro de la página; devuelve el primer contraejemplo o null. */
async function propiedad(nombre, gen, fnTexto) {
  let malo = null;
  try {
    await fc.assert(fc.asyncProperty(gen, async (x) => {
      const r = await page.evaluate(([src, entrada]) => {
        return (0, eval)(src)(window.__m, entrada);
      }, [fnTexto, x]);
      if (r !== true) { malo = { entrada: x, motivo: r }; return false; }
      return true;
    }), { numRuns: CORRIDAS, seed: 20261130 });
  } catch { /* el contraejemplo queda en malo */ }
  ok(nombre, malo === null, malo ? JSON.stringify(malo).slice(0, 300) : `${CORRIDAS} entradas`);
}

const SIN_CONTROL = '/^[^\\u0000-\\u001f\\u007f\\u2028\\u2029]*$/';
await propiedad('limpiarCompartida nunca falla y solo deja datos válidos', registro, `(m, x) => {
  let r; try { r = m.limpiarCompartida(x); } catch (e) { return 'lanzó ' + e.message; }
  if (r === null) return true;
  const ok = /^[0-9a-f-]{36}$/.test(r.id) && /^[a-z0-9]{1,20}$/.test(r.cafe) && m.ROLES.some(([k]) => k === r.rol)
    && r.palabra.length <= 40 && r.recuerdo.length <= 300 && ${SIN_CONTROL}.test(r.palabra + r.recuerdo + r.alias + r.analogo + r.donde)
    && r.notas.length <= 8 && r.notas.every((n) => m.NOTAS_HOJA.includes(n))
    && Object.entries(r.puntajes).every(([k, v]) => m.ATRIBUTOS_CATA.some(([a]) => a === k) && Number.isInteger(v) && v >= 1 && v <= 9)
    && (r.gusto === null || (Number.isInteger(r.gusto) && r.gusto >= 1 && r.gusto <= 9))
    && Object.getPrototypeOf(r.puntajes) === Object.prototype && !Object.hasOwn(r.puntajes, '__proto__')
    && Object.entries(r.sentidos).every(([k, v]) => m.SENTIDOS.some(([s]) => s === k) && Array.isArray(v) && v.length >= 1 && v.length <= 4 && new Set(v).size === v.length
      && v.every((t) => typeof t === 'string' && t.length >= 1 && t.length <= 30 && t === t.toLowerCase() && ${SIN_CONTROL}.test(t)))
    && Object.entries(r.defectos).every(([k, v]) => m.DEFECTOS.some(([d]) => d === k) && [1, 2, 3].includes(v))
    && !Object.hasOwn(r.sentidos, '__proto__') && !Object.hasOwn(r.defectos, '__proto__');
  return ok || 'resultado inválido ' + JSON.stringify(r).slice(0, 200);
}`);
await propiedad('limpiarCafe nunca falla y solo deja cafés válidos', registro, `(m, x) => {
  let r; try { r = m.limpiarCafe(x); } catch (e) { return 'lanzó ' + e.message; }
  if (r === null) return true;
  return (/^[a-z0-9]{6,20}$/.test(r.id) && r.nombre.length >= 1 && r.nombre.length <= 80 && ${SIN_CONTROL}.test(r.nombre + r.marca)) || 'café inválido';
}`);
await propiedad('normalizarExperiencia rechaza con RangeError o deja una experiencia válida', registro, `(m, x) => {
  let r; try { r = m.normalizarExperiencia(x, ['g', 'brn', 'k7m2q9x4p1']); } catch (e) { return e instanceof RangeError || 'lanzó ' + e.name + ': ' + e.message; }
  return (['g', 'brn', 'k7m2q9x4p1'].includes(r.cafe) && m.ROLES.some(([k]) => k === r.rol) && (r.palabra || r.recuerdo || Object.keys(r.puntajes).length > 0)
    && r.notas.every((n) => m.NOTAS_HOJA.includes(n)) && r.palabra.length <= 40 && r.recuerdo.length <= 300) || 'experiencia inválida';
}`);
await propiedad('normalizarBoveda (respaldos importados) rechaza o devuelve una bóveda sana', fc.oneof(valor, fc.record({ perfil: valor, fincas: fc.array(valor, { maxLength: 4 }), lotes: fc.array(valor, { maxLength: 4 }), cafes: fc.array(registro, { maxLength: 4 }), experiencias: fc.array(registro, { maxLength: 6 }) }, { requiredKeys: [] })), `(m, x) => {
  let r; try { r = m.normalizarBoveda(x); } catch (e) { return (e instanceof RangeError || e instanceof TypeError || e instanceof Error) || 'lanzó algo raro'; }
  return (Array.isArray(r.fincas) && Array.isArray(r.lotes) && Array.isArray(r.cafes) && Array.isArray(r.experiencias)
    && ['caficultor', 'experto', 'consumidor'].includes(r.perfil.tipo)
    && r.experiencias.every((e) => r.cafes.some((c) => c.id === e.cafe) || ['g', 'brn', 'pap', 'cat', 'mh', 'br'].includes(e.cafe))) || 'bóveda inválida';
}`);

await propiedad('urlQR solo deja pasar una imagen SVG en data: (nunca javascript:, http: ni HTML suelto)', fc.oneof(fc.string(), fc.constantFrom('<svg/onload=alert(1)>', '<?xml version="1.0"?><svg xmlns="http://www.w3.org/2000/svg"></svg>', 'javascript:alert(1)', 'data:text/html,<script>x</script>', 'https://malo.example/qr.svg'), fc.string().map((t) => '<svg>' + t)), `(m, x) => {
  const r = m.urlQR(x);
  return r === '' || r.startsWith('data:image/svg+xml') || 'devolvió ' + r.slice(0, 60);
}`);
await propiedad('Los códigos de recuperación tienen siempre 20 símbolos válidos y se leen igual con espacios o minúsculas', fc.constant(0), `(m) => {
  const c = m.codigoRecuperacionNuevo();
  const n = m.normalizarCodigo(c), n2 = m.normalizarCodigo(' ' + c.toLowerCase().replaceAll('-', ' ') + ' ');
  return (/^[0-9A-Z]{5}(-[0-9A-Z]{5}){3}$/.test(c) && m.CODIGO_RE.test(n) && n === n2) || 'código raro ' + c;
}`);

// pintado: el servidor devuelve basura al azar y la página no se rompe ni ejecuta nada
const pintado = await browser.newContext();
let respuesta = '[]';
await pintado.route(`${URL_NUBE}/**`, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: new URL(r.request().url()).pathname === '/rest/v1/experiencias_compartidas' || new URL(r.request().url()).pathname === '/rest/v1/cafes_compartidos' ? respuesta : '' }));
const pp = await pintado.newPage();
const errores = [];
pp.on('pageerror', (e) => errores.push(e.message));
await pp.addInitScript(() => { window.__xss = 0; });
const lotes = fc.sample(fc.array(registro, { minLength: 1, maxLength: 25 }), { numRuns: 25, seed: 7 });
let rotas = 0;
for (const [i, lote] of lotes.entries()) {
  respuesta = JSON.stringify(lote.map((x, j) => (j % 3 === 0 ? { ...x, id: crypto.randomUUID(), cafe: 'g', palabra: '<img src=x onerror="window.__xss=1">' } : x)));
  await pp.goto(BASE + `experiencias.html?i=${i}#cafe-g`);
  await pp.waitForSelector('.voz');
  await pp.waitForTimeout(150);
  if ((await pp.evaluate(() => window.__xss)) !== 0 || (await pp.$$('.voz img, #voces script')).length) rotas++;
}
ok('Pintado: 25 respuestas al azar del servidor no rompen la página ni ejecutan HTML', rotas === 0 && errores.length === 0, errores.slice(0, 2).join(' | '));

await browser.close();
fs.writeFileSync(`${OUT}/resultados_fuzz.json`, JSON.stringify(resultados, null, 2));
const fallas = resultados.filter((r) => !r.ok).length;
console.log(`\n${resultados.length - fallas}/${resultados.length} pruebas de fuzzing pasan`);
process.exit(fallas ? 1 : 0);
