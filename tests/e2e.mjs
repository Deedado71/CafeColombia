// Prueba de punta a punta con Playwright: node tests/e2e.mjs <url-base> <carpeta-capturas>
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
// Playwright del proyecto (npm ci) o, si no está, el instalado en el sistema
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }
import fs from 'fs';
import { crearNube, ADMIN } from './nube-falsa.mjs';

const BASE = process.argv[2] || 'http://127.0.0.1:8765/';
const OUT = process.argv[3] || '/tmp/ch-shots';
fs.mkdirSync(OUT, { recursive: true });
const resultados = [];
const ok = (nombre, cond, detalle = '') => { resultados.push({ nombre, ok: !!cond, detalle }); console.log((cond ? 'PASA ' : 'FALLA') + ' · ' + nombre + (detalle ? ' · ' + detalle : '')); };

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const nube = crearNube();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
await nube.conectar(ctx);
const page = await ctx.newPage();
const errores = [];
page.on('pageerror', (e) => errores.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errores.push('console: ' + m.text()); });
await page.addInitScript(() => { document.addEventListener('securitypolicyviolation', (e) => { (window.__csp = window.__csp || []).push(e.violatedDirective + ' ' + e.blockedURI); }); });
const shot = async (n, full = true) => { await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(150); return page.screenshot({ path: `${OUT}/${n}.png`, fullPage: full }); };

// 1. inicio
await page.goto(BASE + 'index.html');
await page.waitForSelector('.top');
ok('Inicio carga con cabecera y portada', await page.isVisible('.hero h1'));
await shot('01_inicio');

// 2. crear cuenta
await page.goto(BASE + 'cuenta.html#crear');
await page.waitForSelector('#form-crear:not(.hidden)');
await page.fill('#cr-nombre', 'Ana Caficultora');
await page.fill('#cr-usuario', 'ana.pitalito');
await page.fill('#cr-clave', 'corta1');
ok('Valida contraseña débil en vivo', (await page.textContent('#cr-reglas')).includes('Falta'));
await page.fill('#cr-clave', 'Cosecha2026Huila');
await page.fill('#cr-clave2', 'Cosecha2026Huila');
await shot('02_crear_cuenta', false);
await page.click('#form-crear button[type=submit]');
await page.waitForSelector('#caja-codigo:not(.hidden)');
const codigoAna = (await page.textContent('#cod-texto')).trim();
ok('Al crear la cuenta muestra usuario y código de recuperación (XXXXX-XXXXX-XXXXX-XXXXX)', /^[0-9A-HJKMNP-TV-Z]{5}(-[0-9A-HJKMNP-TV-Z]{5}){3}$/.test(codigoAna) && (await page.textContent('#cod-usuario')) === 'ana.pitalito', codigoAna);
ok('No deja seguir hasta confirmar que guardó el código', await page.isDisabled('#cod-seguir'));
await shot('02b_codigo_recuperacion', false);
await page.check('#cod-listo');
await Promise.all([page.waitForURL(/panel\.html/), page.click('#cod-seguir')]);
ok('Registro lleva al panel', page.url().includes('panel.html'));
await page.waitForSelector('#vacio:not(.hidden)');
ok('Panel vacío ofrece datos de ejemplo', await page.isVisible('#btn-ejemplo'));

// 3. datos de ejemplo
await Promise.all([page.waitForLoadState('load'), page.click('#btn-ejemplo')]);
await page.waitForSelector('#tabla-lotes tbody tr:nth-child(6)');
ok('Carga los seis cafés de Pitalito', (await page.$$('#tabla-lotes tbody tr')).length === 6);
await page.waitForTimeout(400);
ok('Gráfico de crecimiento dibujado', (await page.$$('#fig-crec svg circle')).length >= 6);
await shot('03_panel');

// 4. finca
await page.goto(BASE + 'fincas.html');
await page.waitForSelector('#form-finca');
await page.fill('#f-nombre', 'La Esperanza');
await page.fill('#f-vereda', 'Bruselas');
await page.fill('#f-municipio', 'Pitalito');
await page.fill('#f-altitud', '1650');
await page.fill('#f-sombra', '35');
await page.selectOption('#f-exposicion', { index: 1 });
await page.selectOption('#f-arbolSombra', 'Cámbulo o chachafruto (Erythrina)');
await page.selectOption('#f-cobertura', 'Mucuna');
await page.fill('#f-sueloFecha', '2026-09-15'); await page.fill('#f-sueloPh', '5.4'); await page.fill('#f-sueloMO', '9.2');
await page.click('#form-finca button[type=submit]');
await page.waitForSelector('text=La Esperanza');
ok('Guarda una finca nueva', (await page.textContent('#lista-fincas')).includes('1650 m'));
const txtFincas = await page.textContent('#lista-fincas');
ok('Guarda sombra fijadora, cobertura y análisis de suelo', ['Erythrina', 'cobertura mucuna', 'análisis de suelo 2026-09-15'].every((t) => txtFincas.includes(t)));
await page.fill('#f-nombre', 'X');
await page.fill('#f-altitud', '9000');
await page.click('#form-finca button[type=submit]');
ok('Rechaza altitud fuera de rango', (await page.textContent('#estado')).includes('Altitud'));
await shot('04_fincas');

// 5. lote nuevo con alerta
await page.goto(BASE + 'lote.html#nuevo');
await page.waitForSelector('#l-codigo');
await page.fill('#l-codigo', 'Geisha anaeróbico 2027');
await page.selectOption('#l-finca', { label: 'La Esperanza' });
await page.selectOption('#l-variedad', 'Geisha');
await page.selectOption('#l-proceso', 'Anaeróbico');
await page.fill('#fe-horas', '48');
await page.fill('#fe-temp', '45');
await page.fill('#se-humedad', '14');
await page.selectOption('#tu-nivel', 'Oscuro');
await page.fill('#ca-gusto', '6.4');
await page.waitForTimeout(200);
const textoAlertas = await page.textContent('#alertas');
ok('Alerta de fermentación sobre 40 °C', textoAlertas.includes('45 °C'));
ok('Alerta de humedad fuera de 10–12 %', textoAlertas.includes('14 %'));
await page.click('#form-lote button[type=submit]');
await page.waitForSelector('.msg.ok');
ok('Guarda el lote y cambia el hash', /#lote-[a-z0-9]+$/.test(page.url()));
await page.click('#form-lote button[type=submit]');
await page.waitForTimeout(300);
await shot('05_lote');
await page.goto(BASE + 'lotes.html');
await page.waitForSelector('#tabla tbody tr');
const nLotes = (await page.$$('#tabla tbody tr')).length;
ok('Guardar dos veces no duplica el lote', nLotes === 7, `${nLotes} lotes`);
await shot('06_lotes');

// 6. predicción
await page.goto(BASE + 'prediccion.html');
await page.waitForSelector('#tabla-esc tbody tr');
ok('Escenarios de proceso y tueste ordenados', (await page.$$('#tabla-esc tbody tr')).length === 6);
await page.click('#form-pred details summary');
await page.fill('#in-a420', '0.8');
await page.waitForTimeout(150);
ok('Advierte que A420 sola no predice', (await page.textContent('#estado')).includes('420'));
await shot('07_prediccion');

// 7. rueda
await page.goto(BASE + 'rueda.html');
await page.waitForSelector('#rueda path');
await page.fill('#n-nombre', 'Panela quemada');
await page.selectOption('#n-familia', 'Dulce');
await page.fill('#n-recuerdo', 'La cocina de la abuela');
await page.click('#form-nota button[type=submit]');
await page.waitForSelector('#lista-notas b');
ok('Nota aparece en la rueda', (await page.textContent('#rueda')).includes('Panela quemada'));
await page.selectOption('#sel-rueda', 'p-BRN');
ok('Rueda participativa por café en la página Rueda', (await page.textContent('#top-part')).includes('Vino tinto') && (await page.$$('#rueda-part .seg')).length >= 28);
await shot('08_rueda');

// 8. recomendaciones y evidencia
await page.goto(BASE + 'recomendaciones.html');
await page.waitForSelector('#guia .msg');
ok('Recomendaciones personalizadas', (await page.textContent('#personales')).includes('Geisha anaeróbico 2027'));
ok('Guía con la proyección de suelo marcada como proyección', (await page.textContent('#suelo')).includes('Proyección, sin validar') && (await page.$$('#suelo .ruta li')).length === 5);
await shot('09_recomendaciones');
await page.goto(BASE + 'evidencia.html');
await page.waitForSelector('#fig-donde svg rect');
ok('Evidencia dibuja la comparación', (await page.$$('#fig-donde svg rect')).length >= 5);
await shot('10_evidencia');
await page.click('a[href="instrumentos.html"]:not(nav a)');
await page.waitForSelector('.sentido');
await page.waitForSelector('.top .nav');
const sentidos = await page.$$eval('.sentido h2', (e) => e.map((x) => x.textContent));
ok('Instrumentos: seis sentidos y tribómetro como propuesta', sentidos.length === 6 && (await page.textContent('#tacto')).includes('todavía no existe'));
const navAncho = await page.evaluate(() => { const b = document.querySelector('.brand').getBoundingClientRect(), n = document.querySelector('.nav').getBoundingClientRect(); return n.height < 60 && Math.abs(n.top - b.top) < 20; });
ok('El menú con Instrumentos cabe junto a la marca a 1280 px', navAncho);
await shot('14_instrumentos');

// 9b. experiencias
await page.goto(BASE + 'experiencias.html');
await page.waitForSelector('.cafe-card');
await page.waitForFunction(() => !document.querySelector('#kpis').textContent.includes('…'));
ok('Experiencias: catálogo con los seis cafés del panel y uno compartido por la comunidad', (await page.$$('.cafe-card')).length === 7 && (await page.textContent('#cafes')).includes('Tostadores del Sur'));
ok('Rueda general: 4 categorías y 28 descriptores del documento', (await page.$$('#rueda-general .seg')).length === 28 && (await page.textContent('#top-general')).includes('Chocolate amargo'));
await page.click('a[href="experiencias.html#cafe-g"]');
await page.waitForSelector('.voz');
ok('Experiencias: voces del panel por café', (await page.$$('.voz')).length >= 30 && (await page.textContent('#cafe-kpis')).includes('76 %'));
await page.waitForSelector('.voz.comunidad');
const comunidad = await page.textContent('.voz.comunidad');
ok('Experiencias: muestra las aprobadas de CaféHuila como texto (sin ejecutar HTML)', comunidad.includes('<img src=x') && comunidad.includes('Lucía') && !(await page.evaluate(() => window.__xss)) && (await page.$$('.voz.comunidad img')).length === 0);
ok('Experiencias: las pendientes no se muestran al público', !(await page.textContent('body')).includes('Esta no debe verse'));
await page.selectOption('#e-rol', 'caficultor'); await page.fill('#e-palabra', 'panela'); await page.fill('#e-recuerdo', 'La primera cosecha de la finca'); await page.fill('#e-gusto', '8');
await page.check('#e-modo');
await page.click('#form-exp button[type=submit]');
await page.waitForFunction(() => document.querySelector('#estado').textContent.includes('Registro 1'));
await page.selectOption('#e-rol', 'consumidor'); await page.fill('#e-palabra', 'frutal'); await page.fill('#e-gusto', '7');
await page.click('#form-exp button[type=submit]');
await page.waitForFunction(() => document.querySelector('#estado').textContent.includes('Registro 2'));
await page.fill('#e-palabra', 'mora'); await page.fill('#e-recuerdo', 'La finca de mi abuela en Bruselas'); await page.fill('#e-gusto', '9');
await page.uncheck('#e-modo'); await page.check('#e-compartir'); await page.check('#e-acepta');
const antes = nube.estado.experiencias.length;
await page.click('#form-exp button[type=submit]');
await page.waitForFunction(() => document.querySelector('#estado').textContent.includes('administrador la revise'));
const enviada = nube.estado.experiencias.at(-1);
ok('Con cuenta: guarda local y comparte como pendiente', nube.estado.experiencias.length === antes + 1 && enviada.estado === 'pendiente' && enviada.palabra === 'mora' && enviada.cafe === 'g' && (await page.textContent('#voces')).includes('compartida'));
await page.click('#filtro button:nth-child(2)');
ok('Rueda del café: crece con las experiencias (Panela •)', (await page.textContent('#rueda-cafe')).includes('Panela •'));
ok('Experiencias: modo cata guarda varios registros y filtra por voz', (await page.$$('.voz')).length === 2 && (await page.textContent('#voces')).includes('La primera cosecha'));
await page.click('#filtro button:nth-child(4)');
ok('Experiencias: en modo cata otra persona registra con su propio rol (consumidor)', (await page.textContent('#voces')).includes('frutal'));
const csvExp = await (async () => { const dl = page.waitForEvent('download'); await page.click('#btn-csv'); const d = await dl; return fs.readFileSync(await d.path(), 'utf8'); })();
ok('Experiencias: CSV con el formato de la plantilla de la rueda', csvExp.includes('Descriptor nuevo (palabra propia)') && csvExp.includes('panela') && csvExp.includes('productor'));
await page.goto(BASE + 'experiencias.html');
await page.fill('#c-nombre', 'Café de la Cumbre'); await page.fill('#c-marca', 'La Cumbre');
await page.click('#form-cafe button[type=submit]');
await page.waitForSelector('#vista-cafe:not(.hidden)');
ok('Experiencias: agrega una marca nueva', (await page.textContent('#cafe-meta')).includes('Marca La Cumbre'));
await page.goto(BASE + 'experiencias.html#cafe-g');
await page.waitForSelector('.voz');
await shot('15_experiencias');

// 9. cuenta: cambio de clave, salida e ingreso
await page.goto(BASE + 'ajustes.html');
await page.fill('#c-actual', 'Cosecha2026Huila');
await page.fill('#c-nueva', 'NuevaClave2027Cafe');
await page.fill('#c-nueva2', 'NuevaClave2027Cafe');
await page.click('#form-clave button[type=submit]');
await page.waitForSelector('.msg.ok');
ok('Cambia la contraseña', (await page.textContent('#estado')).includes('cambiada'));
await shot('11_cuenta');
await Promise.all([page.waitForURL(/cuenta\.html/), page.click('#btn-salir')]);
await page.goto(BASE + 'panel.html');
await page.waitForURL(/cuenta\.html/);
ok('Sin sesión, el panel redirige al ingreso', page.url().includes('cuenta.html'));
await page.fill('#in-usuario', 'ana.pitalito');
await page.fill('#in-clave', 'Cosecha2026Huila');
await page.click('#form-ingresar button[type=submit]');
await page.waitForSelector('.msg.bad');
ok('La contraseña anterior ya no sirve', (await page.textContent('#estado')).includes('incorrectos'));
await page.fill('#in-clave', 'NuevaClave2027Cafe');
await Promise.all([page.waitForURL(/panel\.html/), page.click('#form-ingresar button[type=submit]')]);
await page.waitForSelector('#tabla-lotes tbody a');
ok('Ingresa con la contraseña nueva y conserva los lotes', (await page.$$('#tabla-lotes tbody tr')).length === 7);

// 9c. sin cuenta: contar una experiencia que queda pendiente
const anon = await browser.newContext({ viewport: { width: 1280, height: 860 } });
await nube.conectar(anon);
const pa = await anon.newPage();
pa.on('pageerror', (e) => errores.push('pageerror: ' + e.message));
await pa.goto(BASE + 'experiencias.html#cafe-brn');
await pa.waitForSelector('#form-exp:not(.hidden)');
ok('Sin cuenta: el formulario de experiencias está disponible y sin modo cata', await pa.isVisible('#e-sin-cuenta') && !(await pa.isVisible('#e-modo')) && (await pa.textContent('#e-guardar')) === 'Enviar experiencia');
await pa.click('#e-guardar');
await pa.waitForSelector('.msg.bad');
ok('Sin cuenta: pide al menos una palabra o un recuerdo', (await pa.textContent('#estado')).includes('al menos una palabra'));
await pa.selectOption('#e-rol', 'catador'); await pa.fill('#e-alias', 'Catador de Garzón'); await pa.fill('#e-palabra', 'vino'); await pa.fill('#e-gusto', '8'); await pa.selectOption('#e-compraria', 'Sí');
await pa.click('#e-guardar');
await pa.waitForFunction(() => document.querySelector('#estado').textContent.includes('tratamiento de datos'));
ok('Sin cuenta: no envía sin aceptar el tratamiento de datos (Ley 1581)', !nube.estado.experiencias.some((x) => x.palabra === 'vino'));
await pa.check('#e-acepta');
await pa.click('#e-guardar');
await pa.waitForSelector('.msg.ok');
const anonima = nube.estado.experiencias.at(-1);
ok('Sin cuenta: la experiencia llega pendiente y no se guarda en el dispositivo', anonima.palabra === 'vino' && anonima.estado === 'pendiente' && anonima.cafe === 'brn' && anonima.gusto === 8 && !(await pa.textContent('#voces')).includes('Catador de Garzón'));
const sinBearer = nube.estado.peticiones.filter((x) => x.ruta.startsWith('/rest/v1/rpc/enviar') ).every((x) => x.auth === '');
ok('La clave publicable va solo en apikey; los envíos públicos no llevan token', nube.estado.malas.length === 0 && sinBearer, nube.estado.malas.join(','));

// 9d. administrador: moderación y visitas
await pa.goto(BASE + 'admin.html');
await pa.waitForSelector('#form-admin');
ok('Administración: no aparece en el menú y no se indexa', !(await pa.textContent('.nav')).includes('Admin') && (await pa.getAttribute('meta[name=robots]', 'content')).includes('noindex'));
await pa.fill('#ad-correo', ADMIN.correo); await pa.fill('#ad-clave', 'mala');
await pa.click('#ad-entrar');
await pa.waitForSelector('.msg.bad');
ok('Administración: rechaza una contraseña incorrecta', (await pa.textContent('#estado')).includes('incorrectos'));
await pa.fill('#ad-correo', 'otro@cafehuila.test'); await pa.fill('#ad-clave', 'loquesea');
await pa.click('#ad-entrar');
await pa.waitForFunction(() => document.querySelector('#estado').textContent.includes('permisos de administrador'));
ok('Administración: una cuenta sin rol no entra', await pa.isVisible('#form-admin') && !(await pa.isVisible('#vista-admin')));
await pa.fill('#ad-correo', ADMIN.correo); await pa.fill('#ad-clave', ADMIN.clave);
await pa.click('#ad-entrar');
await pa.waitForSelector('#form-mfa:not(.hidden)');
ok('Administración: la primera vez pide registrar la app autenticadora (QR y clave)', await pa.isVisible('#mfa-registro') && (await pa.getAttribute('#mfa-qr', 'src')).startsWith('data:image/svg+xml') && await pa.isVisible('#mfa-qr') && (await pa.evaluate(() => { const i = document.querySelector('#mfa-qr'); return i.decode().then(() => i.naturalWidth).catch(() => 0); })) > 0 && (await pa.textContent('#mfa-secreto')) === 'JBSWY3DPEHPK3PXP' && !(await pa.isVisible('#vista-admin')));
await pa.fill('#mfa-codigo', '000000'); await pa.click('#mfa-verificar');
await pa.waitForFunction(() => document.querySelector('#estado').textContent.includes('Código incorrecto'));
ok('Administración: un código equivocado no deja entrar', !(await pa.isVisible('#vista-admin')));
await pa.fill('#mfa-codigo', ADMIN.codigo); await pa.click('#mfa-verificar');
await pa.waitForSelector('#vista-admin:not(.hidden) .voz.moderar');
const pendientes = await pa.textContent('#ad-lista');
ok('Administración: lista las pendientes (incluidas las nuevas)', pendientes.includes('Esta no debe verse') && pendientes.includes('Catador de Garzón') && pendientes.includes('mora'));
ok('Administración: kpis y visitas por página', (await pa.textContent('#ad-kpis')).includes('experiencias y catas por revisar') && (await pa.textContent('#ad-paginas')).includes('evidencia') && (await pa.textContent('#ad-paginas')).includes('experiencias'));
const guardado = await pa.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }));
ok('Administración: los tokens no se guardan en el navegador', !guardado.includes(ADMIN.token) && !guardado.includes(ADMIN.tokenParcial));
ok('Administración: el QR y la clave del factor se borran al entrar', !(await pa.getAttribute('#mfa-qr', 'src')) && (await pa.textContent('#mfa-secreto')) === '');
const tarjeta = pa.locator('.voz.moderar', { hasText: 'Catador de Garzón' });
await tarjeta.getByRole('button', { name: 'Publicar' }).click();
await pa.waitForFunction(() => document.querySelector('#estado').textContent.includes('Registro publicado'));
ok('Administración: publicar una experiencia la hace pública', nube.estado.experiencias.find((x) => x.alias === 'Catador de Garzón').estado === 'aprobada');
await pa.screenshot({ path: `${OUT}/16_admin.png`, fullPage: true });
await pa.click('#ad-salir');
await pa.waitForSelector('#form-admin:not(.hidden)');
ok('Administración: sale y vuelve al ingreso', !(await pa.isVisible('#vista-admin')));
await pa.goto(BASE + 'experiencias.html#cafe-brn');
await pa.waitForSelector('.voz.comunidad');
ok('La experiencia publicada aparece para todos', (await pa.textContent('#voces')).includes('Catador de Garzón'));
const vistas = nube.estado.peticiones.filter((x) => x.ruta === '/rest/v1/rpc/registrar_visita').map((x) => x.cuerpo.p_pagina);
ok('Visitas: se cuentan por página y no se cuenta la de administración', vistas.includes('index') && vistas.includes('experiencias') && !vistas.includes('admin'));
await anon.close();

// 10. móvil
const movil = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true });
await nube.conectar(movil);
const pm = await movil.newPage();
await pm.goto(BASE + 'index.html');
await pm.waitForSelector('.hero');
const ancho = await pm.evaluate(() => document.documentElement.scrollWidth);
ok('Sin desbordamiento horizontal en móvil (inicio)', ancho <= 390, `scrollWidth=${ancho}`);
await pm.screenshot({ path: `${OUT}/12_movil_inicio.png`, fullPage: true });
await pm.goto(BASE + 'evidencia.html');
await pm.waitForSelector('#fig-donde svg');
const ancho2 = await pm.evaluate(() => document.documentElement.scrollWidth);
ok('Sin desbordamiento horizontal en móvil (evidencia)', ancho2 <= 390, `scrollWidth=${ancho2}`);
await pm.screenshot({ path: `${OUT}/13_movil_evidencia.png`, fullPage: true });
await pm.goto(BASE + 'experiencias.html#cafe-brn');
await pm.waitForSelector('.voz');
const ancho3 = await pm.evaluate(() => document.documentElement.scrollWidth);
ok('Sin desbordamiento horizontal en móvil (experiencias)', ancho3 <= 390, `scrollWidth=${ancho3}`);

const csp = await page.evaluate(() => window.__csp || []);
ok('Sin violaciones de la política de contenido', csp.length === 0, csp.join(' | '));
ok('Sin errores de JavaScript', errores.length === 0, errores.slice(0, 3).join(' | '));
await browser.close();
fs.writeFileSync(`${OUT}/resultados_e2e.json`, JSON.stringify(resultados, null, 2));
const fallas = resultados.filter((r) => !r.ok).length;
console.log(`\n${resultados.length - fallas}/${resultados.length} pruebas pasan`);
process.exit(fallas ? 1 : 0);
