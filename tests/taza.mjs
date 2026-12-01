// Pruebas de «Su taza»: predicciones para quien toma café.
// Uso: node tests/taza.mjs <url-base> <carpeta-resultados>
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }
import fs from 'fs';
import { crearNube } from './nube-falsa.mjs';

const BASE = process.argv[2] || 'http://127.0.0.1:8765/';
const OUT = process.argv[3] || '/tmp/ch-taza';
fs.mkdirSync(OUT, { recursive: true });
const resultados = [];
const ok = (nombre, cond, detalle = '') => { resultados.push({ nombre, ok: !!cond, detalle }); console.log((cond ? 'PASA ' : 'FALLA') + ' · ' + nombre + (detalle ? ' · ' + detalle : '')); };

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const nube = crearNube(); await nube.conectar(ctx);
const page = await ctx.newPage();
const errores = [];
page.on('pageerror', (e) => errores.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errores.push(m.text()); });

await page.goto(BASE + 'taza.html');
await page.waitForSelector('#t-barras .bar');

// ---------- el modelo, probado directo con los módulos del sitio ----------
const m = await page.evaluate(async () => {
  const t = await import('./js/taza.js');
  const { ATRIBUTOS_PANEL, CAFES_PANEL } = await import('./js/experiencias-panel.js');
  const err = CAFES_PANEL.map((c) => Math.abs(t.gustoPanel(ATRIBUTOS_PANEL[c.id]) - ATRIBUTOS_PANEL[c.id].gusto));
  // una persona a la que le gusta el amargor: califica alto los cafés amargos
  const amante = [
    { puntajes: { dulzor: 3, amargor: 8, aroma: 6, cuerpo: 6, gusto: 9 } },
    { puntajes: { dulzor: 6, amargor: 2, aroma: 6, cuerpo: 5, gusto: 3 } },
    { puntajes: { dulzor: 4, amargor: 7, aroma: 5, cuerpo: 6, gusto: 8 } },
    { puntajes: { dulzor: 7, amargor: 3, aroma: 6, cuerpo: 4, gusto: 4 } },
  ];
  const pers = t.modeloPersonal(amante);
  const dos = t.modeloPersonal(amante.slice(0, 2));
  const pocas = t.modeloPersonal([{ puntajes: { dulzor: 3, amargor: 8, aroma: 6, cuerpo: 6, gusto: 9 } }, { puntajes: { dulzor: 6, amargor: 2, gusto: 3 } }, { puntajes: { amargor: 7, gusto: 8 } }]);
  const sabra = t.aQueSabra({ variedad: 'Geisha', proceso: 'Natural', tueste: 'Claro' });
  const tostado = t.aQueSabra({ variedad: 'Castillo', proceso: 'Lavado (convencional)', tueste: 'Oscuro' });
  return {
    eamPanel: err.reduce((a, b) => a + b, 0) / err.length,
    maxErr: Math.max(...err),
    persAmargor: pers.pesos.amargor, panelAmargor: t.MODELO_GUSTO.amargor, persListo: pers.listo, dosListo: dos.listo,
    pocasListo: pocas.listo, pocasFinito: pocas.listo && Object.values(pocas.pesos).every(Number.isFinite),
    gustoAmargo: t.gustoPersonal({ dulzor: 3, amargor: 8, aroma: 6, cuerpo: 6 }, pers), gustoDulce: t.gustoPersonal({ dulzor: 7, amargor: 2, aroma: 6, cuerpo: 6 }, pers),
    panelAmargo: t.gustoPanel({ dulzor: 3, amargor: 8, aroma: 6, cuerpo: 6 }), panelDulce: t.gustoPanel({ dulzor: 7, amargor: 2, aroma: 6, cuerpo: 6 }),
    acotado: t.gustoPanel({ dulzor: 99, amargor: -50, aroma: 99, cuerpo: 99 }),
    hostil: t.gustoPanel({ dulzor: '<b>', amargor: null, aroma: undefined, cuerpo: 'NaN' }),
    geishaRef: sabra.ref.id, geishaFrutal: t.ejeMundo(sabra.vals).suyo, tostadoFrutal: t.ejeMundo(tostado.vals).suyo,
    mezclaDulce: t.mezclaSonido(sabra.vals, 'dulce'), mezclaAmargo: t.mezclaSonido(sabra.vals, 'amargo'), mezclaGeisha: t.mezclaSonido(sabra.vals), mezclaTostado: t.mezclaSonido(tostado.vals),
    fuentes: Object.values(t.FUENTES).every((f) => /^https:\/\/doi\.org\/10\./.test(f.url)),
  };
});
ok('Modelo del panel: reproduce el gusto medio de los seis cafés (error medio < 0,25)', m.eamPanel < 0.25 && m.maxErr < 0.45, `EAM ${m.eamPanel.toFixed(2)}, máx ${m.maxErr.toFixed(2)}`);
ok('Modelo personal: necesita al menos 3 catas', m.persListo && !m.dosListo);
ok('Modelo personal: a quien le gusta el amargor, el amargor deja de restar tanto', m.persAmargor > m.panelAmargor, `${m.persAmargor.toFixed(2)} frente a ${m.panelAmargor}`);
ok('Modelo personal: ordena distinto que el panel (prefiere el café amargo)', m.gustoAmargo > m.gustoDulce && m.panelDulce > m.panelAmargo, `usted ${m.gustoAmargo.toFixed(1)} vs ${m.gustoDulce.toFixed(1)}; panel ${m.panelAmargo.toFixed(1)} vs ${m.panelDulce.toFixed(1)}`);
ok('Modelo personal: con catas incompletas sigue dando números finitos', m.pocasListo && m.pocasFinito);
ok('Predicción acotada entre 1 y 9 aunque lleguen valores absurdos o texto', m.acotado <= 9 && m.acotado >= 1 && Number.isFinite(m.hostil) && m.hostil >= 1 && m.hostil <= 9);
ok('¿A qué sabrá?: un Geisha natural se parece al Geisha del panel', m.geishaRef === 'G', m.geishaRef);
ok('Frente al mundo: un Geisha natural claro queda más frutal que un Castillo lavado oscuro', m.geishaFrutal > m.tostadoFrutal, `${m.geishaFrutal.toFixed(2)} > ${m.tostadoFrutal.toFixed(2)}`);
ok('Sonido: los modos fijan agudo o grave y el perfil frutal suena más agudo que el tostado', m.mezclaDulce === 1 && m.mezclaAmargo === 0 && m.mezclaGeisha > m.mezclaTostado, `${m.mezclaGeisha.toFixed(2)} > ${m.mezclaTostado.toFixed(2)}`);
ok('Cada fuente citada enlaza a su DOI', m.fuentes);

// ---------- la página ----------
ok('Página: muestra las 8 familias, notas y el café del panel más parecido', (await page.$$('#t-barras .bar')).length === 8 && (await page.$$('#t-notas .fam')).length === 3 && (await page.textContent('#t-parecido')).includes('Se parece sobre todo a'));
ok('Página: predice el gusto para el panel y pide catas para la predicción personal', /\d,\d \/ 9/.test(await page.textContent('#t-gusto-panel')) && (await page.textContent('#t-cifras')).includes('cate 3'));
ok('Página: ordena los seis cafés del panel', (await page.$$('#t-ranking tbody tr')).length === 6);
await page.selectOption('#t-origen', 'G');
ok('Página: al elegir un café del panel usa su perfil medido y oculta la etiqueta', await page.isHidden('#t-etiqueta') && (await page.textContent('#t-nota-modelo')).includes('Perfil medido') && (await page.textContent('#t-barras')).includes('%'));
await page.selectOption('#t-origen', 'etiqueta');
await page.selectOption('#t-taza', 'azul'); await page.selectOption('#t-lugar', 'ruidoso'); await page.selectOption('#t-temp', 'tibio');
const servir = await page.textContent('#t-servir');
ok('Cómo servirlo: responde a la taza, el ruido y la temperatura, con su fuente', servir.includes('taza azul') && servir.includes('85 dB') && servir.includes('Tibio') && (await page.$$('#t-servir a[href^="https://doi.org/"]')).length >= 4);
await page.selectOption('#t-tueste', 'Claro');
ok('Cómo servirlo: el tueste claro trae la nota de la cetona de frambuesa', (await page.textContent('#t-servir')).includes('frambuesa'));
ok('Frente al mundo: dibuja los seis cafés de Pitalito y el suyo', (await page.$$('#t-mundo circle.pan')).length === 6 && (await page.$$('#t-mundo circle.suyo')).length === 1);
ok('Frente al mundo: cita el léxico mundial que empezó con 13 cafés de Pitalito', (await page.textContent('#t-mundo-texto')).includes('13 cafés de Pitalito'));
await page.click('#t-son-acorde');
await page.waitForFunction(() => document.querySelector('#t-son-estado').textContent.includes('Sonando'));
ok('Paisaje sonoro: suena al pulsar y se puede detener', !(await page.isDisabled('#t-son-parar')));
await page.click('#t-son-parar');
ok('Paisaje sonoro: se detiene', await page.isDisabled('#t-son-parar') && (await page.textContent('#t-son-estado')).includes('Detenido'));
await page.screenshot({ path: `${OUT}/taza.png`, fullPage: true });

// ---------- con cuenta: aprende de las catas propias ----------
await page.goto(BASE + 'cuenta.html#crear');
await page.waitForSelector('#cr-tipos input');
await page.check('input[name="cr-tipo"][value="consumidor"]');
await page.fill('#cr-nombre', 'Lucía'); await page.fill('#cr-usuario', 'lucia.taza'); await page.fill('#cr-clave', 'TazaCafe2026Huila'); await page.fill('#cr-clave2', 'TazaCafe2026Huila');
await page.click('#form-crear button[type=submit]');
await page.waitForSelector('#caja-codigo:not(.hidden)'); await page.check('#cod-listo');
await Promise.all([page.waitForURL(/panel\.html/), page.click('#cod-seguir')]);
await page.evaluate(async () => {
  const { cargar, guardar, normalizarExperiencia } = await import('./js/store.js');
  const { sesion, datos } = await cargar();
  const catas = [[3, 8, 6, 6, 9, 'g'], [6, 2, 6, 5, 3, 'brn'], [4, 7, 5, 6, 8, 'pap'], [7, 3, 6, 4, 4, 'cat']];
  for (const [d, a, ar, c, g, cafe] of catas) datos.experiencias.push(normalizarExperiencia({ cafe, rol: 'consumidor', palabra: 'prueba', puntajes: { dulzor: d, amargor: a, aroma: ar, cuerpo: c, gusto: g } }, ['g', 'brn', 'pap', 'cat', 'mh', 'br']));
  await guardar(sesion, datos);
});
await page.goto(BASE + 'taza.html');
await page.waitForSelector('#t-ranking tbody tr');
const cifras = await page.textContent('#t-cifras');
ok('Con cuenta: predice el gusto para usted, aprendido de sus 4 catas', cifras.includes('aprendido de 4 catas') && /\d,\d \/ 9/.test(await page.textContent('#t-gusto-suyo')));
const ranking = await page.$$eval('#t-ranking tbody tr', (trs) => trs.map((tr) => [...tr.children].map((td) => td.textContent)));
ok('Con cuenta: la tabla se ordena por su gusto, no por el del panel', ranking.every((f) => f[2] !== '—') && ranking[0][0] !== 'Geisha fermentado', ranking.map((f) => f[0] + ' ' + f[2]).join(' | '));
ok('Con cuenta: dice qué atributo pesa distinto para usted', /el amargor le (suma|resta)/.test(await page.textContent('#t-pesos')));
await page.screenshot({ path: `${OUT}/taza_cuenta.png`, fullPage: true });

ok('Sin errores de JavaScript', errores.length === 0, errores.join(' | '));
await browser.close();
fs.writeFileSync(`${OUT}/resultados.json`, JSON.stringify(resultados, null, 2));
const pasan = resultados.filter((r) => r.ok).length;
console.log(`${pasan}/${resultados.length} pruebas de «Su taza» pasan`);
process.exit(pasan === resultados.length ? 0 : 1);
