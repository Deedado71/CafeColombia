// Pruebas de seguridad dinámicas: node tests/seguridad.mjs <url-base> <carpeta-salida>
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
// Playwright del proyecto (npm ci) o, si no está, el instalado en el sistema
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }
import fs from 'fs';
import { crearNube, URL_NUBE, ADMIN, entrarComoAdmin } from './nube-falsa.mjs';

const BASE = process.argv[2] || 'http://127.0.0.1:8765/';
const OUT = process.argv[3] || '/tmp/ch-sec';
fs.mkdirSync(OUT, { recursive: true });
const R = [];
const ok = (cat, nombre, cond, detalle = '') => { R.push({ categoria: cat, nombre, ok: !!cond, detalle }); console.log((cond ? 'PASA ' : 'FALLA') + ` · [${cat}] ${nombre}` + (detalle ? ' · ' + detalle : '')); };

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const nube = crearNube();
const ctx = await browser.newContext({ acceptDownloads: true });
await nube.conectar(ctx);
await ctx.addInitScript(() => {
  window.__xss = 0;
  window.__csp = [];
  document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(e.violatedDirective));
});
const page = await ctx.newPage();
const errores = [];
page.on('pageerror', (e) => errores.push(e.message));
page.on('dialog', async (d) => { errores.push('dialogo: ' + d.message()); await d.dismiss(); });

async function crear(usuario, clave, nombre) {
  await page.goto(BASE + 'cuenta.html#crear');
  await page.waitForSelector('#form-crear:not(.hidden)');
  await page.fill('#cr-nombre', nombre);
  await page.fill('#cr-usuario', usuario);
  await page.fill('#cr-clave', clave);
  await page.fill('#cr-clave2', clave);
  await page.click('#form-crear button[type=submit]');
  await page.waitForSelector('#caja-codigo:not(.hidden)');
  const codigoRec = await page.textContent('#cod-texto');
  await page.check('#cod-listo');
  await Promise.all([page.waitForURL(/panel\.html/), page.click('#cod-seguir')]);
  return codigoRec;
}
async function salir() { await Promise.all([page.waitForURL(/cuenta\.html/), page.click('#btn-salir')]); }
async function ingresar(u, c) {
  await page.goto(BASE + 'cuenta.html');
  await page.fill('#in-usuario', u);
  await page.fill('#in-clave', c);
  await page.click('#form-ingresar button[type=submit]');
  await page.waitForFunction(() => location.pathname.endsWith('panel.html') || document.querySelector('#estado .msg.bad'));
}

// ===================== 1. Política de contraseñas =====================
await page.goto(BASE + 'cuenta.html#crear');
for (const [clave, motivo] of [['abc123', 'corta'], ['soloLetrasSinNumero', 'sin números'], ['1234567890', 'común'], ['usuarioA2026x', 'contiene el usuario']]) {
  await page.fill('#cr-nombre', 'X'); await page.fill('#cr-usuario', 'usuarioa'); await page.fill('#cr-clave', clave); await page.fill('#cr-clave2', clave);
  await page.click('#form-crear button[type=submit]');
  await page.waitForSelector('#estado .msg.bad');
  ok('Autenticación', `Rechaza contraseña ${motivo}`, page.url().includes('cuenta.html'));
}

for (const nombre of ['__proto__', 'constructor']) {
  await page.fill('#cr-nombre', 'X'); await page.fill('#cr-usuario', nombre); await page.fill('#cr-clave', 'ClaveLarga2026Cafe'); await page.fill('#cr-clave2', 'ClaveLarga2026Cafe');
  await page.click('#form-crear button[type=submit]');
  await page.waitForSelector('#estado .msg.bad');
}
const protoLimpio = await page.evaluate(() => ({}).uid === undefined && ({}).sal === undefined);
ok('Autenticación', 'Rechaza nombres reservados (__proto__, constructor) sin tocar Object.prototype', page.url().includes('cuenta.html') && protoLimpio);
await page.goto(BASE + 'cuenta.html#ingresar');
await page.fill('#in-usuario', 'constructor'); await page.fill('#in-clave', 'ClaveLarga2026Cafe');
await page.click('#form-ingresar button[type=submit]');
await page.waitForSelector('#estado .msg.bad');
ok('Autenticación', 'Ingresar como "constructor" da el mensaje genérico', (await page.textContent('#estado')).includes('incorrectos'));
await page.evaluate(() => localStorage.removeItem('ch_intentos'));

// ===================== 2. XSS almacenado =====================
const CARGAS = ['<img src=x onerror="window.__xss=1">', '"><svg onload=window.__xss=1>', '<script>window.__xss=1</script>', 'javascript:window.__xss=1', '{{constructor.constructor("window.__xss=1")()}}'];
const codigoAnaSec = (await crear('ana.sec', 'Seguridad2026Cafe', CARGAS[0])).trim();
await page.goto(BASE + 'fincas.html');
await page.fill('#f-nombre', CARGAS[1]); await page.fill('#f-vereda', CARGAS[0]); await page.fill('#f-notas', CARGAS[2]); await page.fill('#f-altitud', '1600');
await page.click('#form-finca button[type=submit]');
await page.waitForSelector('#lista-fincas .card');
await page.goto(BASE + 'lote.html#nuevo');
await page.fill('#l-codigo', CARGAS[1]); await page.fill('#ca-palabra', CARGAS[0]); await page.fill('#ca-recuerdo', CARGAS[2]); await page.fill('#l-notas', CARGAS[4]);
await page.fill('#fe-temp', '45');
await page.click('#form-lote button[type=submit]');
await page.waitForSelector('#estado .msg.ok');
await page.goto(BASE + 'rueda.html');
await page.fill('#n-nombre', CARGAS[0]); await page.fill('#n-recuerdo', CARGAS[1]); await page.fill('#n-ref', CARGAS[3]);
await page.click('#form-nota button[type=submit]');
await page.waitForSelector('#lista-notas b');
await page.goto(BASE + 'experiencias.html');
await page.waitForSelector('#form-cafe:not(.hidden)');
await page.fill('#c-nombre', CARGAS[1]); await page.fill('#c-marca', CARGAS[0]); await page.fill('#c-origen', CARGAS[3]);
await page.click('#form-cafe button[type=submit]');
await page.waitForSelector('#vista-cafe:not(.hidden)');
await page.fill('#e-alias', CARGAS[2].slice(0, 40)); await page.fill('#e-palabra', CARGAS[0]); await page.fill('#e-recuerdo', CARGAS[1]); await page.fill('#e-analogo', CARGAS[4]); await page.fill('#e-donde', CARGAS[3]);
await page.click('#form-exp button[type=submit]');
await page.waitForSelector('.voz.propia');
await page.waitForTimeout(250);
const vistaCafe = await page.evaluate(() => ({ x: window.__xss, n: document.querySelectorAll('img[src="x"], main svg[onload], script:not([src])').length, lit: document.querySelector('.voz.propia blockquote').textContent }));
ok('XSS', 'Comentarios y marcas en Experiencias se muestran como texto', !vistaCafe.x && vistaCafe.n === 0 && vistaCafe.lit.includes('"><svg onload'), JSON.stringify(vistaCafe));
let xss = 0, nodos = 0;
for (const p of ['panel', 'fincas', 'lotes', 'rueda', 'recomendaciones', 'prediccion', 'ajustes', 'experiencias']) {
  await page.goto(BASE + p + '.html');
  await page.waitForTimeout(250);
  xss += await page.evaluate(() => window.__xss);
  nodos += await page.evaluate(() => document.querySelectorAll('img[src="x"], main svg[onload], script:not([src])').length);
}
ok('XSS', 'Ninguna carga se ejecuta en 8 páginas', xss === 0, `ejecuciones=${xss}`);
ok('XSS', 'Las cargas no crean elementos en el DOM', nodos === 0, `elementos inyectados=${nodos}`);
await page.goto(BASE + 'panel.html');
await page.waitForSelector('#tabla-lotes tbody a');
ok('XSS', 'El texto malicioso se muestra como texto literal', (await page.textContent('#tabla-lotes')).includes('"><svg onload'));
const hrefMalo = await page.evaluate(async () => { const { h } = await import('./js/util.js'); return h('a', { href: 'javascript:alert(1)' }).getAttribute('href'); });
ok('XSS', 'Los enlaces rechazan el esquema javascript:', hrefMalo === null);

// ===================== 3. Política de seguridad de contenido =====================
const paginas = ['index', 'taza', 'cuenta', 'panel', 'fincas', 'lotes', 'lote', 'prediccion', 'rueda', 'recomendaciones', 'evidencia', 'ajustes', 'acerca', 'instrumentos', 'experiencias', 'admin'];
let conCSP = 0;
for (const p of paginas) {
  const html = fs.readFileSync(new URL(`../${p}.html`, import.meta.url), 'utf8');
  if (/http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'/.test(html) && !/<script>(?!<\/script>)/.test(html) && !/ on[a-z]+=/.test(html)) conCSP++;
}
ok('CSP', `Las ${paginas.length} páginas declaran CSP estricta y no tienen scripts ni manejadores en línea`, conCSP === paginas.length, `${conCSP}/${paginas.length}`);
const conectaSolo = paginas.every((p) => /connect-src 'self' https:\/\/risofzqdgtksjctjemfb\.supabase\.co;/.test(fs.readFileSync(new URL(`../${p}.html`, import.meta.url), 'utf8')));
ok('CSP', 'Las páginas solo se conectan con el propio sitio y con el proyecto de Supabase', conectaSolo);
// una contraseña nunca puede terminar en la URL: los formularios con campos con nombre usan POST (y CSP form-action 'none' bloquea el envío)
const formsConClave = paginas.flatMap((p) => [...fs.readFileSync(new URL(`../${p}.html`, import.meta.url), 'utf8').matchAll(/<form[^>]*>[\s\S]*?<\/form>/g)].map((m) => m[0]).filter((f) => /type="password"[^>]*name=|name="[^"]+"[^>]*type="password"/.test(f)));
ok('CSP', 'Los formularios con contraseña y campos con nombre usan POST, nunca GET', formsConClave.length > 0 && formsConClave.every((f) => /<form[^>]*method="post"/.test(f)), `${formsConClave.length} formularios`);
await page.goto(BASE + 'panel.html');
// Trusted Types: aunque alguien encontrara un error en el código, el navegador no deja convertir texto en código
const intentos = await page.evaluate(() => {
  const r = {};
  const probar = (k, fn) => { try { fn(); r[k] = 'permitido'; } catch (e) { r[k] = e.name; } };
  probar('scriptTexto', () => { const x = document.createElement('script'); x.textContent = 'window.__xss=2'; document.body.append(x); });
  probar('scriptSrc', () => { const x = document.createElement('script'); x.src = 'https://cdn.example.com/x.js'; document.body.append(x); });
  probar('innerHTML', () => { const d = document.createElement('div'); d.innerHTML = '<img src=x onerror="window.__xss=3">'; document.body.append(d); });
  return r;
});
await page.evaluate(() => { const d = document.createElement('div'); d.setAttribute('style', 'background:url(https://example.com/t.png)'); document.body.append(d); });
await page.waitForTimeout(300);
const csp = await page.evaluate(() => window.__csp);
ok('CSP', 'Trusted Types bloquea HTML y código inyectado (innerHTML, texto y src de script)', Object.values(intentos).every((v) => v !== 'permitido') && (await page.evaluate(() => window.__xss)) === 0 && csp.some((d) => d.startsWith('require-trusted-types-for') || d.startsWith('trusted-types')), JSON.stringify(intentos));
const sinUnsafe = paginas.every((p) => !/unsafe-(eval|inline)/.test(fs.readFileSync(new URL(`../${p}.html`, import.meta.url), 'utf8')));
ok('CSP', 'Bloquea estilos en línea y no permite unsafe-eval ni unsafe-inline', csp.some((d) => d.startsWith('style-src')) && sinUnsafe, csp.join(', '));

// ===================== 4. Cifrado en reposo =====================
const ls = await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage))));
ok('Cifrado', 'Ningún dato del caficultor aparece en claro en localStorage', !/onerror|svg onload|Seguridad|Panela|Geisha|Pitalito|1600/.test(ls));
const bov = await page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('ch_boveda_')).map(([, v]) => JSON.parse(v)));
ok('Cifrado', 'La bóveda es AES-GCM con IV de 12 bytes', bov.length === 1 && bov[0].v === 1 && atob(bov[0].iv).length === 12);
const reg = await page.evaluate(() => JSON.parse(localStorage.getItem('ch_usuarios'))['ana.sec']);
ok('Cifrado', 'Se guarda sal aleatoria de 16 bytes y 310 000 iteraciones, nunca la contraseña', reg && atob(reg.sal).length === 16 && reg.iter === 310000 && !JSON.stringify(reg).includes('Seguridad2026Cafe'));
const exportable = await page.evaluate(() => new Promise((res) => {
  const r = indexedDB.open('cafehuila', 1);
  r.onsuccess = () => { const g = r.result.transaction('sesion').objectStore('sesion').get('actual'); g.onsuccess = async () => { const k = g.result.clave; try { await crypto.subtle.exportKey('raw', k); res('exportada'); } catch (e) { res(k.extractable ? 'extraible' : 'no-extraible'); } }; };
}));
ok('Cifrado', 'La clave de sesión no se puede extraer', exportable === 'no-extraible', exportable);

// ===================== 5. CSV sin inyección de fórmulas =====================
await page.goto(BASE + 'lote.html#nuevo');
await page.fill('#l-codigo', '=HYPERLINK("http://malo.example","clic")');
await page.click('#form-lote button[type=submit]');
await page.waitForSelector('#estado .msg.ok');
await page.goto(BASE + 'lotes.html');
const [descarga] = await Promise.all([page.waitForEvent('download'), page.click('#btn-csv')]);
const csv = fs.readFileSync(await descarga.path(), 'utf8');
ok('CSV', 'Neutraliza fórmulas al exportar', csv.includes(`"'=HYPERLINK`) && !/(^|,)"=/m.test(csv));

// ===================== 6. Integridad y aislamiento entre cuentas =====================
const uidA = reg.uid;
await salir();
await crear('beto.sec', 'OtraClave2026Huila', 'Beto');
const lotesB = (await page.$$('#tabla-lotes tbody tr a')).length;
ok('Aislamiento', 'Una cuenta nueva no ve los lotes de otra', lotesB === 0);
const leerAjena = await page.evaluate(async (uidA) => {
  const { abrir } = await import('./js/crypto.js');
  const r = await new Promise((res) => { const o = indexedDB.open('cafehuila', 1); o.onsuccess = () => { const g = o.result.transaction('sesion').objectStore('sesion').get('actual'); g.onsuccess = () => res(g.result); }; });
  try { await abrir(r.clave, JSON.parse(localStorage.getItem('ch_boveda_' + uidA)), uidA); return 'leida'; } catch (e) { return 'rechazada'; }
}, uidA);
ok('Aislamiento', 'La clave de una cuenta no descifra la bóveda de otra', leerAjena === 'rechazada');
const uidB = await page.evaluate(() => JSON.parse(localStorage.getItem('ch_usuarios'))['beto.sec'].uid);
await salir();
const respaldoA = await page.evaluate((u) => localStorage.getItem('ch_boveda_' + u), uidA);
await page.evaluate(([a, b]) => { localStorage.setItem('ch_boveda_' + b, localStorage.getItem('ch_boveda_' + a)); }, [uidA, uidB]);
await ingresar('beto.sec', 'OtraClave2026Huila');
ok('Integridad', 'Una bóveda copiada de otra cuenta no se acepta (datos adicionales ligados al usuario)', page.url().includes('cuenta.html'));
await page.evaluate(([a]) => { const b = JSON.parse(localStorage.getItem('ch_boveda_' + a)); const ct = atob(b.ct).split(''); ct[5] = String.fromCharCode(ct[5].charCodeAt(0) ^ 1); b.ct = btoa(ct.join('')); localStorage.setItem('ch_boveda_' + a, JSON.stringify(b)); }, [uidA]);
await ingresar('ana.sec', 'Seguridad2026Cafe');
ok('Integridad', 'Un byte alterado en la bóveda impide abrirla (etiqueta GCM)', page.url().includes('cuenta.html'));
await page.evaluate(([a, v]) => localStorage.setItem('ch_boveda_' + a, v), [uidA, respaldoA]);
await page.evaluate(() => localStorage.removeItem('ch_intentos'));

// ===================== 7. Fuerza bruta y enumeración =====================
const msgs = [];
for (let i = 0; i < 5; i++) { await ingresar('ana.sec', 'mala' + i + 'Clave123'); msgs.push(await page.textContent('#estado')); }
await ingresar('ana.sec', 'Seguridad2026Cafe');
ok('Fuerza bruta', 'Tras 5 fallos bloquea incluso la contraseña correcta', (await page.textContent('#estado')).includes('Espere'));
await page.evaluate(() => localStorage.removeItem('ch_intentos'));
await ingresar('no.existe', 'Cualquiera2026x');
const msgInexistente = await page.textContent('#estado');
ok('Enumeración', 'Mismo mensaje para usuario inexistente y contraseña errónea', msgInexistente === msgs[0], msgInexistente);
const t = async (u, c) => { const t0 = Date.now(); await ingresar(u, c); return Date.now() - t0; };
await page.evaluate(() => localStorage.removeItem('ch_intentos'));
const t1 = await t('ana.sec', 'Equivocada2026x'), t2 = await t('fantasma', 'Equivocada2026x');
ok('Enumeración', 'Tiempo de respuesta similar con y sin usuario (ambos derivan PBKDF2)', Math.abs(t1 - t2) < Math.max(t1, t2) * 0.5, `${t1} ms frente a ${t2} ms`);
await page.evaluate(() => localStorage.removeItem('ch_intentos'));

// ===================== 8. Sesión =====================
await ingresar('ana.sec', 'Seguridad2026Cafe');
ok('Sesión', 'Ingresa con la contraseña correcta', page.url().includes('panel.html'));
await page.evaluate(() => new Promise((res) => { const o = indexedDB.open('cafehuila', 1); o.onsuccess = () => { const st = o.result.transaction('sesion', 'readwrite').objectStore('sesion'); const g = st.get('actual'); g.onsuccess = () => { const s = g.result; s.ultima = Date.now() - 31 * 60 * 1000; st.put(s, 'actual').onsuccess = res; }; }; }));
await page.goto(BASE + 'panel.html');
await page.waitForURL(/cuenta\.html/);
ok('Sesión', 'La sesión vence tras 30 minutos de inactividad', page.url().includes('cuenta.html'));
await ingresar('ana.sec', 'Seguridad2026Cafe');
await salir();
const sesionTrasSalir = await page.evaluate(() => new Promise((res) => { const o = indexedDB.open('cafehuila', 1); o.onsuccess = () => { const g = o.result.transaction('sesion').objectStore('sesion').get('actual'); g.onsuccess = () => res(!!g.result); }; }));
ok('Sesión', 'Salir borra la clave de sesión', sesionTrasSalir === false);
for (const p of ['panel', 'fincas', 'lotes', 'lote', 'prediccion', 'rueda', 'recomendaciones', 'ajustes']) {
  await page.goto(BASE + p + '.html');
  await page.waitForURL(/cuenta\.html/);
}
ok('Sesión', 'Las 8 páginas privadas exigen sesión', page.url().includes('cuenta.html'));

// ===================== 8b. Código de recuperación =====================
async function recuperarCon(u, codigo, clave) {
  await page.goto(BASE + 'cuenta.html#recuperar');
  await page.waitForSelector('#form-recuperar:not(.hidden)');
  await page.fill('#rc-usuario', u); await page.fill('#rc-codigo', codigo);
  await page.fill('#rc-clave', clave); await page.fill('#rc-clave2', clave);
  await page.click('#form-recuperar button[type=submit]');
  await page.waitForFunction(() => !document.querySelector('#caja-codigo').classList.contains('hidden') || document.querySelector('#estado .msg.bad'));
}
const regRec = await page.evaluate(() => JSON.parse(localStorage.getItem('ch_usuarios'))['ana.sec']);
ok('Recuperación', 'La clave de datos se guarda envuelta dos veces (contraseña y código), nunca en claro', regRec.v === 2 && atob(regRec.sobre.ct).length === 48 && atob(regRec.sobreRec.ct).length === 48 && atob(regRec.salRec).length === 16 && regRec.sobre.ct !== regRec.sobreRec.ct);
const lsRec = await page.evaluate(() => JSON.stringify(localStorage));
ok('Recuperación', 'El código de recuperación no queda guardado en el navegador', !lsRec.includes(codigoAnaSec) && !lsRec.includes(codigoAnaSec.replace(/-/g, '')));
await recuperarCon('ana.sec', 'AAAAA-BBBBB-CCCCC-DDDDD', 'Recuperada2026Cafe');
const msgRecMalo = await page.textContent('#estado');
await recuperarCon('', 'AAAAA-BBBBB-CCCCC-DDDDE', 'Recuperada2026Cafe');
ok('Recuperación', 'Un código equivocado da un mensaje genérico y no cambia nada', msgRecMalo.includes('no corresponde') && (await page.textContent('#estado')).includes('no corresponde') && (await page.evaluate(() => JSON.parse(localStorage.getItem('ch_usuarios'))['ana.sec'].sobre.ct)) === regRec.sobre.ct);
for (let i = 0; i < 5; i++) await recuperarCon('', 'ZZZZZ-ZZZZZ-ZZZZZ-ZZZZ' + i, 'Recuperada2026Cafe');
await recuperarCon('', codigoAnaSec, 'Recuperada2026Cafe');
ok('Recuperación', 'Tras 5 códigos equivocados se bloquea un tiempo, incluso con el código correcto', (await page.textContent('#estado')).includes('Espere'));
await page.evaluate(() => localStorage.removeItem('ch_intentos'));
await recuperarCon('', codigoAnaSec.toLowerCase().replace(/-/g, ' '), 'Recuperada2026Cafe');
const codigoNuevo = (await page.textContent('#cod-texto')).trim();
ok('Recuperación', 'Sin escribir el usuario, el código encuentra la cuenta y la muestra', (await page.textContent('#cod-usuario')) === 'ana.sec' && (await page.textContent('#estado')).includes('ana.sec'));
ok('Recuperación', 'Entrega un código nuevo distinto (cada código sirve una vez)', /^[0-9A-HJKMNP-TV-Z]{5}(-[0-9A-HJKMNP-TV-Z]{5}){3}$/.test(codigoNuevo) && codigoNuevo !== codigoAnaSec);
await page.check('#cod-listo');
await Promise.all([page.waitForURL(/panel\.html/), page.click('#cod-seguir')]);
await page.goto(BASE + 'lotes.html');
await page.waitForSelector('#tabla tbody tr');
ok('Recuperación', 'Los datos siguen intactos después de recuperar', (await page.textContent('#tabla')).includes('HYPERLINK'));
await salir();
await ingresar('ana.sec', 'Seguridad2026Cafe');
ok('Recuperación', 'La contraseña anterior deja de servir', page.url().includes('cuenta.html'));
await page.evaluate(() => localStorage.removeItem('ch_intentos'));
await ingresar('ana.sec', 'Recuperada2026Cafe');
ok('Recuperación', 'Ingresa con la contraseña nueva', page.url().includes('panel.html'));
await salir();
await recuperarCon('', codigoAnaSec, 'Seguridad2026Cafe');
ok('Recuperación', 'El código ya usado no vuelve a servir', (await page.textContent('#estado')).includes('no corresponde'));
await page.evaluate(() => localStorage.removeItem('ch_intentos'));
await recuperarCon('ana.sec', codigoNuevo, 'Seguridad2026Cafe');
const codigoTercero = (await page.textContent('#cod-texto')).trim();
ok('Recuperación', 'El código nuevo sí sirve', codigoTercero.length === 23 && codigoTercero !== codigoNuevo);
await page.check('#cod-listo');
await Promise.all([page.waitForURL(/panel\.html/), page.click('#cod-seguir')]);
// cambiar la contraseña no invalida el código; generar uno nuevo sí invalida el anterior
await page.goto(BASE + 'ajustes.html');
await page.fill('#g-clave', 'Equivocada2026x'); await page.click('#g-generar');
await page.waitForSelector('#estado .msg.bad');
ok('Recuperación', 'Generar un código nuevo pide la contraseña actual', (await page.textContent('#estado')).includes('no es correcta'));
await page.fill('#g-clave', 'Seguridad2026Cafe'); await page.click('#g-generar');
await page.waitForSelector('#g-codigo #cod-texto');
const codigoAjustes = (await page.textContent('#g-codigo #cod-texto')).trim();
await page.check('#cod-listo'); await page.click('#cod-seguir');
ok('Recuperación', 'En «Cuenta» se genera un código y la cuenta queda marcada con código', (await page.textContent('#rec-estado')).includes('tiene código') && await page.isHidden('#g-codigo'));
await page.fill('#c-actual', 'Seguridad2026Cafe'); await page.fill('#c-nueva', 'Cambiada2026Cafe'); await page.fill('#c-nueva2', 'Cambiada2026Cafe');
await page.click('#form-clave button[type=submit]');
await page.waitForSelector('#estado .msg.ok');
await salir();
await recuperarCon('', codigoTercero, 'Seguridad2026Cafe');
ok('Recuperación', 'Al generar un código en «Cuenta» el anterior deja de servir', (await page.textContent('#estado')).includes('no corresponde'));
await page.evaluate(() => localStorage.removeItem('ch_intentos'));
await recuperarCon('', codigoAjustes, 'Seguridad2026Cafe');
ok('Recuperación', 'El código sigue sirviendo después de cambiar la contraseña', !(await page.isHidden('#caja-codigo')));
await page.check('#cod-listo');
await Promise.all([page.waitForURL(/panel\.html/), page.click('#cod-seguir')]);
await salir();
// cuenta antigua (sin cifrado en sobre): se migra al ingresar y pide generar el código
await page.evaluate(async () => {
  const { derivarClave, sellar, aleatorio, aB64 } = await import('./js/crypto.js');
  const sal = aleatorio(16); const uid = 'vieja0000000000a';
  const k = await derivarClave('Antigua2026Cafe', sal);
  localStorage.setItem('ch_boveda_' + uid, JSON.stringify(await sellar(k, { perfil: { nombre: 'Cuenta vieja', tipo: 'caficultor' }, fincas: [], lotes: [], notas: [], experiencias: [] }, uid)));
  const todos = JSON.parse(localStorage.getItem('ch_usuarios'));
  todos['vieja.sec'] = { uid, sal: aB64(sal), iter: 310000, creado: '2026-11-01T00:00:00Z' };
  localStorage.setItem('ch_usuarios', JSON.stringify(todos));
});
await ingresar('vieja.sec', 'Antigua2026Cafe');
const regVieja = await page.evaluate(() => JSON.parse(localStorage.getItem('ch_usuarios'))['vieja.sec']);
ok('Recuperación', 'Una cuenta antigua abre igual y se migra al cifrado en sobre', page.url().includes('panel.html') && regVieja.v === 2 && regVieja.sobre && !regVieja.sobreRec);
await page.goto(BASE + 'ajustes.html');
await page.waitForSelector('#rec-estado.aviso-rec');
ok('Recuperación', 'A una cuenta sin código se le avisa en «Cuenta» que lo genere', (await page.textContent('#rec-estado')).includes('todavía no tiene'));
await salir();
await ingresar('vieja.sec', 'Antigua2026Cafe');
ok('Recuperación', 'La cuenta migrada vuelve a abrir con su contraseña', page.url().includes('panel.html'));
await salir();
await page.goto(BASE + 'cuenta.html');
await page.fill('#in-usuario', 'df.gonzalezp1@uniandes.edu.co'); await page.fill('#in-clave', 'x');
await page.click('#form-ingresar button[type=submit]');
await page.waitForSelector('#estado a[href="admin.html"]');
ok('Recuperación', 'Si alguien escribe un correo como usuario, se le indica la página del administrador', true);
await page.evaluate(() => localStorage.removeItem('ch_intentos'));

// ===================== 9. Respaldo malicioso =====================
await ingresar('ana.sec', 'Seguridad2026Cafe');
await page.goto(BASE + 'ajustes.html');
const malicioso = JSON.stringify({ app: 'CaféHuila', datos: JSON.parse('{"__proto__":{"contaminado":true},"perfil":{"nombre":"' + 'A'.repeat(5000) + '"},"fincas":[{"nombre":"<img src=x onerror=window.__xss=3>","altitud":99999}],"lotes":[{"codigo":"ok","variedad":"<script>","proceso":"Natural","cata":{"gusto":"50"}}],"notas":"no-es-lista"}') });
fs.writeFileSync(`${OUT}/respaldo_malicioso.json`, malicioso);
await page.setInputFiles('#in-importar', `${OUT}/respaldo_malicioso.json`);
await page.waitForSelector('#estado .msg');
const rechazo = await page.textContent('#estado');
ok('Importación', 'Rechaza un respaldo con valores fuera de rango', rechazo.includes('No se pudo restaurar'), rechazo.slice(0, 90));
ok('Importación', 'No contamina el prototipo de Object', (await page.evaluate(() => ({}).contaminado)) === undefined);
const ajeno = JSON.stringify({ app: 'CaféHuila', datos: { perfil: {}, fincas: [], lotes: [], experiencias: [{ cafe: 'zzzzzz', palabra: 'hola' }] } });
fs.writeFileSync(`${OUT}/respaldo_ajeno.json`, ajeno);
await page.evaluate(() => { document.querySelector('#estado').textContent = ''; });
await page.setInputFiles('#in-importar', `${OUT}/respaldo_ajeno.json`);
await page.waitForFunction(() => document.querySelector('#estado .msg')?.textContent.includes('No se pudo restaurar'));
ok('Importación', 'Rechaza experiencias de un café que no existe', true);
const valido = JSON.stringify({ app: 'CaféHuila', datos: { perfil: { nombre: 'B'.repeat(5000) }, fincas: [{ nombre: '<b>Finca</b>', altitud: 1500 }], lotes: [{ codigo: 'L1', variedad: '<script>', proceso: 'Natural' }], notas: 'no-es-lista', experiencias: [{ cafe: 'g', rol: 'administrador', palabra: 'C'.repeat(500), recuerdo: '<b>x</b>', gusto: '7' }] } });
fs.writeFileSync(`${OUT}/respaldo_raro.json`, valido);
await page.setInputFiles('#in-importar', `${OUT}/respaldo_raro.json`);
await page.waitForSelector('#estado .msg.ok');
const tras = await page.evaluate(async () => { const { cargar } = await import('./js/store.js'); const { datos } = await cargar(); return { n: datos.perfil.nombre.length, v: datos.lotes[0].variedad, notas: Array.isArray(datos.notas), rol: datos.experiencias[0].rol, p: datos.experiencias[0].palabra.length }; });
ok('Importación', 'Recorta textos largos y reemplaza valores no permitidos', tras.n === 80 && tras.v === 'Bourbon' && tras.notas && tras.rol === 'consumidor' && tras.p === 40, JSON.stringify(tras));

// ===================== 10. Servidor (Supabase) =====================
// claves: en el código del navegador solo puede estar la publicable
const codigo = fs.readdirSync(new URL('../js/', import.meta.url), { recursive: true }).filter((f) => f.endsWith('.js')).map((f) => fs.readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8')).join('\n');
ok('Servidor', 'El código no contiene claves secretas (sb_secret, service_role ni JWT)', !/sb_secret_|service_role|eyJhbGciOi/.test(codigo) && /sb_publishable_/.test(codigo));
// respuestas maliciosas o malformadas del servidor no rompen la página ni se ejecutan
const raro = await browser.newContext();
await raro.addInitScript(() => { window.__xss = 0; });
await raro.route(`${URL_NUBE}/**`, (route) => {
  const u = new URL(route.request().url());
  if (u.pathname === '/rest/v1/experiencias_compartidas') {
    const malas = [
      { id: 'no-es-uuid', cafe: 'g', palabra: 'x' },
      { id: '00000000-0000-4000-8000-000000000001', cafe: '../../etc', palabra: 'y' },
      { id: '00000000-0000-4000-8000-000000000002', cafe: 'g', palabra: '', recuerdo: '' },
      { id: '00000000-0000-4000-8000-000000000003', cafe: 'g', rol: 'admin', palabra: 'P'.repeat(500), recuerdo: '<svg onload="window.__xss=3">', gusto: 99, intensidad: '7', familia: 'Veneno', compraria: '<b>', cafe_nombre: 'javascript:alert(1)' },
      null, 'texto', [1, 2],
    ];
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(malas) });
  }
  return route.fulfill({ status: 204, body: '' });
});
const pr = await raro.newPage();
const erroresRaro = [];
pr.on('pageerror', (e) => erroresRaro.push(e.message));
await pr.goto(BASE + 'experiencias.html#cafe-g');
await pr.waitForSelector('.voz.comunidad');
const voz = await pr.evaluate(() => [...document.querySelectorAll('.voz.comunidad')].map((v) => v.textContent));
ok('Servidor', 'Descarta registros malformados y limpia los válidos antes de mostrarlos', voz.length === 1 && voz[0].includes('Consumidor') && voz[0].includes('P'.repeat(40)) && !voz[0].includes('P'.repeat(41)) && !voz[0].includes('gusto 99'), JSON.stringify(voz).slice(0, 160));
ok('Servidor', 'Un HTML enviado desde el servidor se muestra como texto y no se ejecuta', (await pr.evaluate(() => window.__xss)) === 0 && (await pr.$$('.voz.comunidad svg')).length === 0 && erroresRaro.length === 0, erroresRaro.join(' | '));
// servidor caído: la página sigue funcionando con el panel
const caido = await browser.newContext();
await caido.route(`${URL_NUBE}/**`, (route) => route.abort('connectionfailed'));
const pc = await caido.newPage();
const erroresCaido = [];
pc.on('pageerror', (e) => erroresCaido.push(e.message));
await pc.goto(BASE + 'experiencias.html#cafe-g');
await pc.waitForFunction(() => document.querySelector('#nube-nota').textContent.includes('no se pudo cargar'));
ok('Servidor', 'Sin conexión con Supabase la página sigue mostrando el panel', (await pc.$$('.voz')).length >= 30 && erroresCaido.length === 0);
// el administrador: sesión solo en memoria y sin token en peticiones públicas
const pa = await raro.newPage();
await raro.unroute(`${URL_NUBE}/**`);
await nube.conectar(raro);
await entrarComoAdmin(pa, BASE);
await pa.reload();
await pa.waitForSelector('#form-admin');
ok('Servidor', 'La sesión del administrador no sobrevive a una recarga (vive solo en memoria)', await pa.isVisible('#form-admin') && !(await pa.isVisible('#vista-admin')));
const conToken = nube.estado.peticiones.filter((x) => x.auth === `Bearer ${ADMIN.token}` || x.auth === `Bearer ${ADMIN.tokenParcial}`).map((x) => x.ruta);
ok('Servidor', 'Los tokens del administrador solo viajan a las rutas de administración', conToken.length > 0 && conToken.every((r) => /^\/rest\/v1\/(administradores|experiencias_compartidas|cafes_compartidos|visitas|rpc\/(moderar|borrar)_(experiencia|cafe)|rpc\/borrar_pruebas)$|^\/auth\/v1\/(logout|user|factors.*)$/.test(r)) && !conToken.includes('/rest/v1/rpc/registrar_visita') && !conToken.includes('/rest/v1/rpc/enviar_experiencia'), conToken.join(','));
ok('Servidor', 'La clave publicable nunca va en la cabecera Authorization', nube.estado.malas.length === 0);
await raro.close(); await caido.close();

ok('General', 'Sin errores de JavaScript ni diálogos durante las pruebas', errores.length === 0, errores.slice(0, 3).join(' | '));
await browser.close();
fs.writeFileSync(`${OUT}/resultados_seguridad.json`, JSON.stringify(R, null, 2));
const f = R.filter((r) => !r.ok).length;
console.log(`\n${R.length - f}/${R.length} pruebas de seguridad pasan`);
process.exit(f ? 1 : 0);
