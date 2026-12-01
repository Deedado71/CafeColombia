// Prueba del ciclo completo con los tres tipos de cuenta y el administrador:
// caficultor publica su café → admin lo aprueba → experto lo cata → consumidor lo prueba →
// admin modera → el caficultor ve la retroalimentación en su panel.
// Uso: node tests/ciclo.mjs <url-base> <carpeta-capturas>
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/node-tools/node_modules/playwright')); }
import fs from 'fs';
import { crearNube, entrarComoAdmin } from './nube-falsa.mjs';

const BASE = process.argv[2] || 'http://127.0.0.1:8765/';
const OUT = process.argv[3] || '/tmp/ch-ciclo';
fs.mkdirSync(OUT, { recursive: true });
const resultados = [];
const ok = (nombre, cond, detalle = '') => { resultados.push({ nombre, ok: !!cond, detalle }); console.log((cond ? 'PASA ' : 'FALLA') + ' · ' + nombre + (detalle ? ' · ' + detalle : '')); };

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const nube = crearNube({ factorVerificado: true });
const errores = [];

async function persona() {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  await nube.conectar(ctx);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errores.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errores.push('console: ' + m.text()); });
  return { ctx, page };
}
async function crearCuenta(page, tipo, nombre, usuario) {
  await page.goto(BASE + 'cuenta.html#crear');
  await page.waitForSelector('#cr-tipos input');
  await page.check(`input[name="cr-tipo"][value="${tipo}"]`);
  await page.fill('#cr-nombre', nombre);
  await page.fill('#cr-usuario', usuario);
  await page.fill('#cr-clave', 'CicloCafe2026Huila');
  await page.fill('#cr-clave2', 'CicloCafe2026Huila');
  await page.click('#form-crear button[type=submit]');
  await page.waitForSelector('#caja-codigo:not(.hidden)');
  const codigoRec = await page.textContent('#cod-texto');
  await page.check('#cod-listo');
  await Promise.all([page.waitForURL(/panel\.html/), page.click('#cod-seguir')]);
  return codigoRec;
  await page.waitForSelector('.top .nav');
}
const menu = async (page) => { await page.waitForSelector('.top .nav a'); return page.$$eval('.top .nav a', (as) => as.map((a) => a.textContent.trim())); };

// ===== 1. Caficultor: registra y publica su café
const caf = await persona();
await crearCuenta(caf.page, 'caficultor', 'Rosa Caficultora', 'rosa.caficultora');
ok('Caficultor: menú de finca (Fincas, Lotes, Predicción)', ['Fincas', 'Lotes', 'Predicción'].every((t) => menu(caf.page).then((m) => m.includes(t))) && (await menu(caf.page)).includes('Fincas'));
ok('Caficultor: su panel muestra fincas, lotes y «Lo que dicen de sus cafés»', await caf.page.isVisible('#panel-caficultor') && !(await caf.page.isVisible('#panel-experto')) && (await caf.page.textContent('#panel-caficultor')).includes('Lo que dicen de sus cafés'));
await caf.page.goto(BASE + 'experiencias.html');
await caf.page.fill('#c-nombre', 'Finca La Esperanza'); await caf.page.fill('#c-marca', 'Café Rosa'); await caf.page.fill('#c-variedad', 'Castillo'); await caf.page.fill('#c-proceso', 'Honey');
await caf.page.click('#form-cafe button[type=submit]');
await caf.page.waitForSelector('#caja-publicar:not(.hidden)');
const idCafe = (await caf.page.evaluate(() => location.hash)).replace('#cafe-', '');
await caf.page.click('#btn-publicar');
await caf.page.waitForSelector('.msg.bad');
ok('Caficultor: no publica sin aceptar el tratamiento de datos', !nube.estado.cafes.some((c) => c.id === idCafe));
await caf.page.check('#p-acepta');
await caf.page.click('#btn-publicar');
await caf.page.waitForFunction(() => document.querySelector('#publicar-estado').textContent.includes('en revisión'));
const enviado = nube.estado.cafes.find((c) => c.id === idCafe);
ok('Caficultor: su café llega a CaféHuila como pendiente', enviado?.estado === 'pendiente' && enviado.nombre === 'Finca La Esperanza' && enviado.marca === 'Café Rosa');
await caf.page.click('#btn-publicar').catch(() => {});
ok('Caficultor: el botón de publicar desaparece una vez enviado', !(await caf.page.isVisible('#btn-publicar')));

// ===== 2. El público todavía no lo ve
const anon = await persona();
await anon.page.goto(BASE + 'experiencias.html');
await anon.page.waitForFunction(() => !document.querySelector('#kpis').textContent.includes('…'));
ok('Público: un café pendiente no aparece en el catálogo', !(await anon.page.textContent('#cafes')).includes('Finca La Esperanza'));

// ===== 3. Administrador (con doble factor ya registrado) aprueba el café
const adm = await persona();
await entrarComoAdmin(adm.page, BASE);
ok('Administrador: con el factor ya registrado solo pide el código', !(await adm.page.isVisible('#mfa-registro')));
const tarjetaCafe = adm.page.locator('#ad-cafes .voz', { hasText: 'Finca La Esperanza' });
await tarjetaCafe.getByRole('button', { name: 'Publicar' }).click();
await adm.page.waitForFunction(() => document.querySelector('#estado').textContent.includes('Café publicado'));
ok('Administrador: publica el café', nube.estado.cafes.find((c) => c.id === idCafe).estado === 'aprobada');
await anon.page.reload();
await anon.page.waitForFunction(() => document.querySelector('#cafes').textContent.includes('Finca La Esperanza'));
ok('Público: el café aprobado aparece para todos', true);

// ===== 4. Experto: cata el café del caficultor y uno del panel
const exp = await persona();
await crearCuenta(exp.page, 'experto', 'Julián Catador', 'julian.catador');
const menuExp = await menu(exp.page);
ok('Experto: menú propio (Mis catas, Cafés) sin fincas ni lotes', menuExp.includes('Mis catas') && menuExp.includes('Cafés') && !menuExp.includes('Fincas') && !menuExp.includes('Lotes'), menuExp.join(', '));
ok('Experto: su panel es el de catas', await exp.page.isVisible('#panel-experto') && !(await exp.page.isVisible('#panel-caficultor')));
async function catar(page, cafe, puntos, notas, palabra) {
  await page.goto(BASE + `experiencias.html#cafe-${cafe}`);
  await page.waitForSelector('#form-cata:not(.hidden)');
  for (const [k, v] of Object.entries(puntos)) await page.fill(`#cata-${k}`, String(v));
  for (const n of notas) await page.check(`#cata-notas input[value="${n}"]`);
  if (palabra) await page.fill('#cata-palabra', palabra);
  await page.check('#cata-acepta');
  await page.click('#cata-guardar');
  await page.waitForFunction(() => document.querySelector('#estado').textContent.includes('Cata guardada'));
}
await exp.page.goto(BASE + `experiencias.html#cafe-${idCafe}`);
await exp.page.waitForSelector('#form-cata:not(.hidden)');
ok('Experto: el formulario de cata tiene los 9 atributos y las 31 notas', (await exp.page.$$('#cata-atributos input')).length === 9 && (await exp.page.$$('#cata-notas input')).length === 31);
await exp.page.fill('#cata-acidez', '6'); await exp.page.fill('#cata-gusto', '7');
await exp.page.click('#cata-guardar');
await exp.page.waitForSelector('.msg.bad');
ok('Experto: exige al menos cinco atributos', (await exp.page.textContent('#estado')).includes('cinco atributos'));
for (const n of ['Fresa', 'Ciruela', 'Cereza', 'Vino tinto', 'Mango', 'Lima', 'Limón', 'Naranja']) await exp.page.check(`#cata-notas input[value="${n}"]`);
ok('Experto: no deja marcar más de 8 notas', await exp.page.isDisabled('#cata-notas input[value="Rosa"]'));
for (const n of ['Mango', 'Lima', 'Limón', 'Naranja', 'Fresa', 'Cereza']) await exp.page.uncheck(`#cata-notas input[value="${n}"]`);
await catar(exp.page, idCafe, { fragancia: 7, aroma: 7, acidez: 6, dulzor: 7, amargor: 4, cuerpo: 6, gusto: 8 }, ['Caramelo', 'Miel de abejas'], 'meloso');
const cata = nube.estado.experiencias.at(-1);
ok('Experto: la cata llega pendiente con puntajes y notas', cata.estado === 'pendiente' && cata.rol === 'catador' && cata.puntajes.gusto === 8 && cata.puntajes.amargor === 4 && cata.notas.includes('Caramelo') && cata.notas.includes('Ciruela') && cata.cafe === idCafe);
await catar(exp.page, 'g', { fragancia: 7, aroma: 7, acidez: 7, dulzor: 6, amargor: 4, cuerpo: 5, astringencia: 4, residual: 6, gusto: 7 }, ['Ciruela', 'Rosa'], '');
await exp.page.goto(BASE + 'panel.html');
await exp.page.waitForSelector('#ex-tabla tbody tr td a');
ok('Experto: su panel lista sus catas en revisión', (await exp.page.textContent('#ex-tabla')).includes('Finca La Esperanza') && (await exp.page.textContent('#ex-tabla')).includes('en revisión'));
ok('Experto: calibración frente al panel en el café del estudio', (await exp.page.textContent('#ex-calibracion')).includes('Acidez') && (await exp.page.textContent('#ex-calibracion')).includes('+1,5'));
ok('Experto: las notas que más marca', (await exp.page.textContent('#ex-notas')).includes('Ciruela'));
await exp.page.screenshot({ path: `${OUT}/ciclo_experto.png`, fullPage: true });

// ===== 5. Consumidor: prueba el café del caficultor y Geisha
const con = await persona();
await crearCuenta(con.page, 'consumidor', 'Camila', 'camila.toma.cafe');
const menuCon = await menu(con.page);
ok('Consumidor: menú propio (Mis cafés, Cafés) sin fincas ni catas', menuCon.includes('Mis cafés') && !menuCon.includes('Fincas') && !menuCon.includes('Mis catas'), menuCon.join(', '));
await con.page.waitForFunction(() => document.querySelector('#co-recomendados')?.textContent.includes('Geisha'), null, { timeout: 8000 }).catch(() => {});
ok('Consumidor: antes de probar recibe los mejor calificados del panel', (await con.page.textContent('#co-recomendados')).includes('Geisha'));
await con.page.goto(BASE + `experiencias.html#cafe-${idCafe}`);
await con.page.waitForSelector('#form-exp:not(.hidden)');
ok('Consumidor: también puede catar, como consumidor', await con.page.isVisible('#form-cata') && (await con.page.textContent('#cata-titulo')).includes('como consumidor') && (await con.page.$$eval('#cata-rol option', (o) => o.map((x) => x.value))).join() === 'consumidor');
ok('Consumidor: la cata trae vista, nariz, lengua, boca y los 9 defectos', (await con.page.$$('#cata-sentidos input')).length === 4 && (await con.page.$$('#cata-defectos input[type=checkbox]')).length === 9 && await con.page.isDisabled('#cata-d-fermentado'));
await con.page.fill('#cata-gusto', '8'); await con.page.fill('#cata-dulzor', '7');
await con.page.click('#cata-guardar');
await con.page.waitForSelector('.msg.bad');
ok('Consumidor: su cata pide al menos tres atributos (no cinco como la de experto)', (await con.page.textContent('#estado')).includes('tres atributos'));
await con.page.fill('#cata-acidez', '5');
await con.page.fill('#cata-s-nariz', 'guayaba, humo de leña, guayaba, a, b, c');
await con.page.click('#cata-guardar');
await con.page.waitForFunction(() => document.querySelector('#estado').textContent.includes('hasta 4'));
await con.page.fill('#cata-s-nariz', 'Guayaba, humo de leña');
await con.page.fill('#cata-s-lengua', 'panela');
await con.page.fill('#cata-s-boca', 'cremoso');
await con.page.fill('#cata-s-vista', 'caramelo oscuro');
await con.page.check('#cata-dc-fermentado');
await con.page.selectOption('#cata-d-fermentado', '1');
await con.page.fill('#cata-palabra', 'guayabita');
await con.page.selectOption('#cata-compraria', 'Sí');
await con.page.fill('#cata-recuerdo', 'El patio de la casa de mi abuela');
await con.page.check('#cata-acepta');
await con.page.click('#cata-guardar');
await con.page.waitForFunction(() => document.querySelector('#estado').textContent.includes('Cata guardada'));
const cataCon = nube.estado.experiencias.at(-1);
ok('Consumidor: su cata llega con experiencia, sentidos y defecto', cataCon.rol === 'consumidor' && cataCon.puntajes.gusto === 8 && cataCon.palabra === 'guayabita' && cataCon.recuerdo.includes('abuela') && JSON.stringify(cataCon.sentidos) === JSON.stringify({ vista: ['caramelo oscuro'], nariz: ['guayaba', 'humo de leña'], lengua: ['panela'], boca: ['cremoso'] }) && cataCon.defectos.fermentado === 1, JSON.stringify(cataCon).slice(0, 300));
const rolesCon = await con.page.$$eval('#e-rol option', (o) => o.map((x) => x.value));
ok('Consumidor: solo puede contar como consumidor', rolesCon.length === 1 && rolesCon[0] === 'consumidor', rolesCon.join(','));
// intento de suplantar el rol manipulando el formulario
await con.page.evaluate(() => { const o = document.createElement('option'); o.value = 'catador'; o.textContent = 'catador'; document.querySelector('#e-rol').append(o); document.querySelector('#e-rol').value = 'catador'; });
await con.page.fill('#e-palabra', 'dulce');
await con.page.click('#e-guardar');
await con.page.waitForSelector('.msg.bad');
ok('Consumidor: si manipula el formulario para hacerse pasar por catador, se rechaza', (await con.page.textContent('#estado')).includes('Elija quién lo cuenta'));
await con.page.selectOption('#e-rol', 'consumidor');
await con.page.fill('#e-palabra', 'caramelo'); await con.page.fill('#e-recuerdo', 'Las tardes en la plaza de Pitalito'); await con.page.fill('#e-gusto', '8'); await con.page.selectOption('#e-compraria', 'Sí');
await con.page.check('#e-compartir'); await con.page.check('#e-acepta');
await con.page.click('#e-guardar');
await con.page.waitForFunction(() => document.querySelector('#estado').textContent.includes('administrador la revise'));
const exper = nube.estado.experiencias.at(-1);
ok('Consumidor: su experiencia se guarda y llega pendiente', exper.rol === 'consumidor' && exper.palabra === 'caramelo' && exper.estado === 'pendiente');
await con.page.goto(BASE + 'experiencias.html#cafe-g');
await con.page.waitForSelector('#form-exp:not(.hidden)');
await con.page.fill('#e-palabra', 'ciruela'); await con.page.fill('#e-gusto', '9'); await con.page.selectOption('#e-compraria', 'Sí');
await con.page.click('#e-guardar');
await con.page.waitForFunction(() => document.querySelector('#estado').textContent.includes('quedó guardada'));
await con.page.goto(BASE + 'panel.html');
await con.page.waitForSelector('#co-tabla tbody tr td a');
ok('Consumidor: su panel lista sus cafés y su rueda de gustos', (await con.page.textContent('#co-tabla')).includes('Finca La Esperanza') && (await con.page.textContent('#co-gustos')).includes('caramelo'));
await con.page.waitForFunction(() => !document.querySelector('#co-recomendados').textContent.includes('mejor calificados'));
const rec = await con.page.textContent('#co-recomendados');
ok('Consumidor: le recomienda cafés que comparten lo que le gustó y que no ha probado', rec.includes('Comparte') && !rec.includes('Geisha') && !rec.includes('Finca La Esperanza'), rec.slice(0, 160));
await con.page.screenshot({ path: `${OUT}/ciclo_consumidor.png`, fullPage: true });

// ===== 6. Administrador modera la cata y la experiencia
await adm.page.reload();
await entrarComoAdmin(adm.page, BASE);
const tarjetaCon = await adm.page.locator('#ad-lista .voz', { hasText: 'guayabita' }).textContent();
for (const texto of ['meloso', 'Las tardes en la plaza', 'guayabita']) {
  await adm.page.locator('#ad-lista .voz', { hasText: texto }).getByRole('button', { name: 'Publicar' }).click();
  await adm.page.waitForFunction(() => document.querySelector('#estado').textContent.includes('Registro publicado'));
  await adm.page.waitForFunction((t) => !document.querySelector('#ad-lista').textContent.includes(t), texto);
}
ok('Administrador: ve lo escrito por sentido y los defectos antes de publicar', tarjetaCon.includes('Nariz: guayaba, humo de leña') && tarjetaCon.includes('fermentado o avinagrado (leve)'), tarjetaCon.slice(0, 200));
ok('Administrador: publica las dos catas y la experiencia', nube.estado.experiencias.filter((x) => x.cafe === idCafe && x.estado === 'aprobada').length === 3);
await adm.page.screenshot({ path: `${OUT}/ciclo_admin.png`, fullPage: true });

// ===== 7. El ciclo se cierra: el caficultor ve lo que dicen de su café
await caf.page.goto(BASE + 'panel.html');
await caf.page.waitForFunction(() => document.querySelector('#retro').textContent.includes('cata de expertos'));
const retro = await caf.page.textContent('#retro');
ok('Caficultor: recibe la cata del experto y la experiencia del consumidor', retro.includes('publicado') && retro.includes('1 cata de expertos (gusto 8,0)') && retro.includes('2 consumidores (gusto 8,0)') && retro.includes('100 % lo compraría'), retro.slice(0, 200));
ok('Caficultor: ve las palabras y un recuerdo', retro.includes('caramelo') && retro.includes('guayabita') && (retro.includes('Las tardes en la plaza') || retro.includes('El patio de la casa')));
await caf.page.goto(BASE + `experiencias.html#cafe-${idCafe}`);
await caf.page.waitForSelector('.voz.comunidad');
const filaGusto = await caf.page.$$eval('#tabla-catas tbody tr', (trs) => [...trs.at(-1).children].map((td) => td.textContent));
ok('Café: la tabla separa expertos y consumidores (cada grupo con su media)', filaGusto[2] === '8,0' && filaGusto[3] === '8,0' && (await caf.page.textContent('#catas-nota')).includes('1 de expertos, 1 de consumidores'), filaGusto.join(' | '));
const acidez = await caf.page.$$eval('#tabla-catas tbody tr', (trs) => [...trs[2].children].map((td) => td.textContent));
ok('Café: la acidez del consumidor (5) no cambia la de los expertos (6)', acidez[2] === '6,0' && acidez[3] === '5,0', acidez.join(' | '));
const percibido = await caf.page.textContent('#percibido-sentidos');
ok('Café: muestra lo que percibieron por sentido y marca lo nuevo', percibido.includes('guayaba') && percibido.includes('humo de leña') && percibido.includes('cremoso') && percibido.includes('caramelo oscuro') && (await caf.page.$$('#percibido-sentidos .chip.nuevo')).length >= 2, percibido.slice(0, 200));
ok('Café: muestra los defectos señalados con su intensidad', (await caf.page.textContent('#percibido-defectos')).includes('Fermentado o avinagrado (1 persona)') && (await caf.page.textContent('#percibido-defectos')).includes('leve'));
ok('Café: cada voz muestra lo que percibió por sentido', (await caf.page.textContent('#voces')).includes('Nariz: guayaba, humo de leña') && (await caf.page.textContent('#voces')).includes('Defectos: fermentado o avinagrado (leve)'));
ok('Café: su rueda suma las notas de la cata (Caramelo •)', (await caf.page.textContent('#rueda-cafe')).includes('Caramelo •'));
await caf.page.screenshot({ path: `${OUT}/ciclo_caficultor.png`, fullPage: true });

// ===== 8. Cambiar el tipo de cuenta
await con.page.goto(BASE + 'ajustes.html');
await con.page.selectOption('#p-tipo', 'experto');
await Promise.all([con.page.waitForURL(/panel\.html/), con.page.click('#form-perfil button[type=submit]')]);
await con.page.waitForSelector('#panel-experto:not(.hidden)');
ok('Cuenta: cambiar de consumidor a experto cambia el menú y el panel', (await menu(con.page)).includes('Mis catas'));

// ===== 9. El administrador olvidó su contraseña (enlace del correo + código de la app)
const recA = await persona();
await recA.page.goto(BASE + 'admin.html');
await recA.page.click('#ad-olvido');
await recA.page.fill('#ol-correo', 'admin@cafehuila.test');
await recA.page.click('#ol-enviar');
await recA.page.waitForSelector('#estado .ok, #estado [class*=ok]');
const pedido = nube.estado.correosRecuperacion.at(-1);
ok('Admin olvidó la contraseña: pide el enlace a Supabase y vuelve a admin.html', pedido?.email === 'admin@cafehuila.test' && /\/admin\.html$/.test(pedido?.redirect || ''), JSON.stringify(pedido));
await recA.page.goto(BASE + `admin.html#access_token=token-recuperacion-aal1&expires_in=3600&refresh_token=r&token_type=bearer&type=recovery`);
await recA.page.waitForSelector('#form-mfa:not(.hidden)');
ok('Admin: el enlace se borra de la barra de direcciones y pide el código de la app', !recA.page.url().includes('#') && !recA.page.url().includes('token') && await recA.page.isVisible('#mfa-pide'));
await recA.page.fill('#mfa-codigo', '123456');
await recA.page.click('#mfa-verificar');
await recA.page.waitForSelector('#form-nueva:not(.hidden)');
ok('Admin: con el código pasa a la contraseña nueva (sin entrar a moderar)', !(await recA.page.isVisible('#vista-admin')) && (await recA.page.textContent('#nv-quien')).includes('admin@cafehuila.test'));
await recA.page.fill('#nv-clave', 'NuevaClaveAdmin2026'); await recA.page.fill('#nv-clave2', 'OtraDistinta2026xx');
await recA.page.click('#nv-guardar');
await recA.page.waitForFunction(() => document.querySelector('#estado').textContent.includes('no coinciden'));
await recA.page.fill('#nv-clave2', 'NuevaClaveAdmin2026');
await recA.page.click('#nv-guardar');
await recA.page.waitForSelector('#form-admin:not(.hidden)');
ok('Admin: guarda la contraseña nueva y vuelve al ingreso', nube.estado.claveAdmin === 'NuevaClaveAdmin2026' && (await recA.page.textContent('#estado')).includes('Contraseña cambiada') && (await recA.page.inputValue('#ad-correo')) === 'admin@cafehuila.test');
await recA.page.fill('#ad-clave', 'NuevaClaveAdmin2026');
await recA.page.click('#ad-entrar');
await recA.page.waitForSelector('#form-mfa:not(.hidden)');
await recA.page.fill('#mfa-codigo', '123456'); await recA.page.click('#mfa-verificar');
await recA.page.waitForSelector('#vista-admin:not(.hidden)');
ok('Admin: ingresa con la contraseña nueva y el código', await recA.page.isVisible('#vista-admin'));
await recA.page.goto(BASE + 'admin.html#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired');
await recA.page.waitForFunction(() => document.querySelector('#estado').textContent.includes('venció'));
ok('Admin: un enlace vencido muestra un mensaje claro y no un error', !recA.page.url().includes('#') && await recA.page.isVisible('#form-admin'));
await recA.ctx.close();

ok('Sin errores de JavaScript en el ciclo', errores.length === 0, errores.slice(0, 3).join(' | '));
ok('La clave publicable nunca va en Authorization', nube.estado.malas.length === 0);
await browser.close();
fs.writeFileSync(`${OUT}/resultados_ciclo.json`, JSON.stringify(resultados, null, 2));
const fallas = resultados.filter((r) => !r.ok).length;
console.log(`\n${resultados.length - fallas}/${resultados.length} pruebas del ciclo pasan`);
process.exit(fallas ? 1 : 0);
