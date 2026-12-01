// Administración: moderar cafés, experiencias y catas, y ver las visitas por página.
// Ingreso en dos pasos: contraseña de Supabase y código de una app autenticadora (MFA).
import { montar } from '../layout.js';
import { $, h, clear, fmt, aviso } from '../util.js';
import { ROLES, ATRIBUTOS_CATA, SENTIDOS, DEFECTOS, NIVELES_DEFECTO } from '../store.js';
import { CAFES_PANEL } from '../experiencias-panel.js';
import {
  entrarAdmin, verificarCodigo, salirAdmin, adminActivo, pedirEnlaceAdmin, recibirEnlaceAdmin, guardarClaveAdmin, listarParaModerar, listarCafesParaModerar,
  moderar, moderarCafe, borrarCompartida, borrarCafe, borrarPruebas, visitas,
} from '../nube.js';

await montar();
const estado = $('#estado');
const ROL = Object.fromEntries(ROLES.map(([k, t]) => [k, t]));
const DEFECTO = Object.fromEntries(DEFECTOS);
const NIVEL = Object.fromEntries(NIVELES_DEFECTO);
const NOMBRE_PANEL = Object.fromEntries(CAFES_PANEL.map((c) => [c.id.toLowerCase(), c.nombre]));
const ESTADOS = [['pendiente', 'Pendientes'], ['aprobada', 'Publicadas'], ['rechazada', 'Rechazadas']];
const PERIODOS = [[7, '7 días'], [30, '30 días'], [90, '90 días']];
let filtro = 'pendiente';
let filtroCafes = 'pendiente';
let periodo = 30;
let nombresCafes = {};

function kpi(valor, etiqueta) { return h('div', { class: 'kpi' }, h('b', { text: valor }), h('span', { text: etiqueta })); }

function vencida(e) {
  if (!adminActivo()) { mostrarLogin(); aviso(estado, 'bad', e.message); return true; }
  return false;
}

function pestañas(caja, actual, alElegir) {
  clear(caja);
  for (const [k, t] of ESTADOS) caja.append(h('button', { type: 'button', 'aria-pressed': String(k === actual), text: t, onclick: () => alElegir(k) }));
}

/** Botones de moderación comunes a cafés y experiencias. */
function acciones(item, fnModerar, fnBorrar, nombre) {
  const caja = h('div', { class: 'row' });
  const accion = (texto, nuevo, clase = 'btn') => h('button', { class: clase, type: 'button', text: texto, onclick: async (ev) => {
    ev.currentTarget.disabled = true;
    try {
      await fnModerar(item.id, nuevo);
      aviso(estado, 'ok', `${nombre} ${nuevo === 'aprobada' ? 'publicado' : nuevo === 'rechazada' ? 'rechazado' : 'devuelto a pendientes'}.`);
      await refrescar();
    } catch (e) { if (!vencida(e)) aviso(estado, 'bad', e.message); }
  } });
  if (item.estado !== 'aprobada') caja.append(accion('Publicar', 'aprobada'));
  if (item.estado !== 'rechazada') caja.append(accion(item.estado === 'aprobada' ? 'Retirar' : 'Rechazar', 'rechazada', 'btn ghost'));
  if (item.estado !== 'pendiente') caja.append(accion('Volver a pendiente', 'pendiente', 'btn ghost'));
  let confirmar = false;
  const borrar = h('button', { class: 'btn ghost', type: 'button', text: 'Borrar' });
  borrar.addEventListener('click', async () => {
    if (!confirmar) { confirmar = true; borrar.textContent = 'Confirmar borrado definitivo'; return; }
    borrar.disabled = true;
    try { await fnBorrar(item.id); aviso(estado, 'ok', `${nombre} borrado.`); await refrescar(); } catch (e) { if (!vencida(e)) aviso(estado, 'bad', e.message); }
  });
  caja.append(borrar);
  return caja;
}

async function pintarCafes() {
  pestañas($('#ad-filtro-cafes'), filtroCafes, (k) => { filtroCafes = k; pintarCafes(); });
  const cont = clear($('#ad-cafes'));
  let lista;
  try { lista = await listarCafesParaModerar(filtroCafes); } catch (e) { if (!vencida(e)) aviso(estado, 'bad', e.message); return null; }
  if (!lista.length) cont.append(h('p', { class: 'muted', text: filtroCafes === 'pendiente' ? 'No hay cafés pendientes.' : 'No hay cafés en este estado.' }));
  for (const c of lista) {
    cont.append(h('article', { class: 'voz moderar' },
      h('p', { class: 'quien' }, h('b', { text: c.nombre }), c.marca ? ` · marca ${c.marca}` : ''),
      h('p', { class: 'muted small', text: [c.origen, c.variedad, c.proceso, c.tostador && `tostado por ${c.tostador}`, c.fecha].filter(Boolean).join(' · ') || 'Sin datos de origen' }),
      acciones(c, moderarCafe, borrarCafe, 'Café')));
  }
  return lista.length;
}

async function pintarLista() {
  pestañas($('#ad-filtro'), filtro, (k) => { filtro = k; pintarLista(); });
  const cont = clear($('#ad-lista'));
  let lista;
  try { lista = await listarParaModerar(filtro); } catch (e) { if (!vencida(e)) aviso(estado, 'bad', e.message); return null; }
  if (!lista.length) cont.append(h('p', { class: 'muted', text: filtro === 'pendiente' ? 'No hay experiencias pendientes.' : 'No hay experiencias en este estado.' }));
  for (const x of lista) {
    const cafe = NOMBRE_PANEL[x.cafe] || nombresCafes[x.cafe] || x.cafeNombre || x.cafe;
    const cata = Object.keys(x.puntajes).length ? 'Cata: ' + ATRIBUTOS_CATA.filter(([k]) => x.puntajes[k]).map(([k, t]) => `${t.toLowerCase()} ${x.puntajes[k]}`).join(', ') : null;
    const detalle = [x.fecha, Number.isFinite(x.gusto) ? `gusto ${x.gusto}/9` : null, x.compraria ? `¿lo compraría? ${x.compraria.toLowerCase()}` : null,
      x.analogo ? `se parece a ${x.analogo}` : null, x.familia ? `familia ${x.familia.toLowerCase()}` : null, x.donde || null,
      x.notas.length ? `notas: ${x.notas.join(', ')}` : null].filter(Boolean).join(' · ');
    cont.append(h('article', { class: 'voz moderar' },
      h('p', { class: 'quien' }, h('b', { text: ROL[x.rol] }), ' · ', x.alias || 'Anónimo', ' · ', h('b', { text: cafe })),
      x.recuerdo ? h('blockquote', { text: x.recuerdo }) : null,
      x.palabra ? h('p', { class: 'palabra' }, 'En una palabra: ', h('b', { text: x.palabra })) : null,
      cata ? h('p', { class: 'small', text: cata }) : null,
      // lo escrito por sentido es texto libre: el administrador lo revisa antes de publicar
      ...SENTIDOS.filter(([k]) => x.sentidos[k]?.length).map(([k, t]) => h('p', { class: 'small' }, h('b', { text: `${t}: ` }), x.sentidos[k].join(', '))),
      Object.keys(x.defectos).length ? h('p', { class: 'small', text: 'Defectos: ' + Object.entries(x.defectos).map(([k, v]) => `${DEFECTO[k].toLowerCase()} (${NIVEL[v]})`).join(', ') }) : null,
      detalle ? h('p', { class: 'muted small', text: detalle }) : null,
      acciones(x, moderar, borrarCompartida, 'Registro')));
  }
  return lista.length;
}

async function pintarVisitas() {
  const f = clear($('#ad-periodo'));
  for (const [d, t] of PERIODOS) f.append(h('button', { type: 'button', 'aria-pressed': String(d === periodo), text: t, onclick: () => { periodo = d; refrescar(); } }));
  let filas;
  try { filas = await visitas(periodo); } catch (e) { if (!vencida(e)) aviso(estado, 'bad', e.message); return null; }
  const hoy = new Date().toISOString().slice(0, 10);
  const porDia = new Map(), porPagina = new Map(), hoyPagina = new Map();
  for (const v of filas) {
    porDia.set(v.dia, (porDia.get(v.dia) || 0) + v.vistas);
    porPagina.set(v.pagina, (porPagina.get(v.pagina) || 0) + v.vistas);
    if (v.dia === hoy) hoyPagina.set(v.pagina, (hoyPagina.get(v.pagina) || 0) + v.vistas);
  }
  const dias = clear($('#ad-dias'));
  const max = Math.max(1, ...porDia.values());
  const ultimos = [...porDia.entries()].sort((a, b) => b[0].localeCompare(a[0])).slice(0, 14);
  if (!ultimos.length) dias.append(h('p', { class: 'muted', text: 'Todavía no hay visitas registradas en este periodo.' }));
  for (const [d, n] of ultimos) {
    const fill = h('div', { class: 'fill' }); fill.style.width = `${(100 * n) / max}%`;
    dias.append(h('div', { class: 'bar' }, h('span', { text: d }), h('div', { class: 'track' }, fill), h('b', { text: String(n) })));
  }
  const tb = clear($('#ad-paginas tbody'));
  for (const [p, n] of [...porPagina.entries()].sort((a, b) => b[1] - a[1])) {
    tb.append(h('tr', {}, h('td', { 'data-l': 'Página', text: p === 'index' ? 'inicio' : p }), h('td', { class: 'num', 'data-l': 'Vistas', text: String(n) }), h('td', { class: 'num', 'data-l': 'Hoy', text: String(hoyPagina.get(p) || 0) })));
  }
  return { total: [...porDia.values()].reduce((a, b) => a + b, 0), hoy: porDia.get(hoy) || 0 };
}

async function refrescar() {
  // nombres de todos los cafés publicados o pendientes, para mostrar a qué café va cada experiencia
  const todos = await Promise.all(['pendiente', 'aprobada'].map((e) => listarCafesParaModerar(e).catch(() => [])));
  nombresCafes = Object.fromEntries(todos.flat().map((c) => [c.id, c.nombre]));
  const [cafes, exp, vis] = await Promise.all([pintarCafes(), pintarLista(), pintarVisitas()]);
  const pendCafes = filtroCafes === 'pendiente' ? cafes : (todos[0] || []).length;
  const pendExp = filtro === 'pendiente' ? exp : await listarParaModerar('pendiente').then((l) => l.length).catch(() => null);
  clear($('#ad-kpis')).append(
    kpi(pendCafes === null ? '—' : String(pendCafes), 'cafés por revisar'),
    kpi(pendExp === null ? '—' : String(pendExp), 'experiencias y catas por revisar'),
    kpi(vis ? fmt(vis.hoy, 0) : '—', 'vistas hoy'),
    kpi(vis ? fmt(vis.total, 0) : '—', `vistas en ${periodo} días`));
}

const VISTAS = ['#form-admin', '#form-olvido', '#form-nueva', '#form-mfa', '#vista-admin'];
function mostrar(id) { for (const v of VISTAS) $(v).classList.toggle('hidden', v !== id); }
function mostrarLogin() { mostrar('#form-admin'); }
function mostrarNueva(correo) {
  $('#nv-quien').textContent = correo ? `Cuenta: ${correo}` : '';
  mostrar('#form-nueva');
  $('#nv-clave').focus();
}

$('#form-admin').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const boton = $('#ad-entrar');
  boton.disabled = true;
  try {
    const r = await entrarAdmin($('#ad-correo').value, $('#ad-clave').value);
    $('#ad-clave').value = '';
    $('#form-admin').classList.add('hidden');
    $('#form-mfa').classList.remove('hidden');
    $('#mfa-registro').classList.toggle('hidden', r.paso !== 'registrar');
    $('#mfa-pide').classList.toggle('hidden', r.paso === 'registrar');
    if (r.paso === 'registrar') {
      // el QR es un SVG en data: que entrega Supabase; en <img> no puede ejecutar código
      $('#mfa-qr').classList.toggle('hidden', !r.qr);
      if (r.qr) $('#mfa-qr').src = r.qr;
      $('#mfa-secreto').textContent = r.secreto;
    }
    clear(estado);
    $('#mfa-codigo').focus();
  } catch (e) {
    aviso(estado, 'bad', e.message);
  } finally { boton.disabled = false; }
});

$('#form-mfa').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const boton = $('#mfa-verificar');
  boton.disabled = true;
  try {
    const { correo, recuperando } = await verificarCodigo($('#mfa-codigo').value);
    $('#mfa-codigo').value = '';
    if (recuperando) { clear(estado); mostrarNueva(correo); return; }
    $('#mfa-qr').removeAttribute('src');
    $('#mfa-secreto').textContent = '';
    $('#form-mfa').classList.add('hidden');
    $('#vista-admin').classList.remove('hidden');
    $('#ad-quien').textContent = `Sesión de administrador: ${correo}`;
    clear(estado);
    await refrescar();
  } catch (e) {
    aviso(estado, 'bad', e.message);
    if (/Ingrese de nuevo/.test(e.message)) mostrarLogin();
  } finally { boton.disabled = false; }
});

$('#mfa-cancelar').addEventListener('click', async () => { await salirAdmin(); mostrarLogin(); });

$('#ad-salir').addEventListener('click', async () => {
  await salirAdmin();
  mostrarLogin();
  aviso(estado, 'ok', 'Sesión de administrador cerrada.');
});

$('#ad-pruebas').addEventListener('click', async (ev) => {
  const boton = ev.currentTarget;
  boton.disabled = true;
  try {
    const n = await borrarPruebas();
    aviso(estado, 'ok', `Se borraron ${Number.isInteger(n) ? n : 0} registros de prueba.`);
    await refrescar();
  } catch (e) { if (!vencida(e)) aviso(estado, 'bad', e.message); } finally { boton.disabled = false; }
});

$('#ad-olvido').addEventListener('click', () => {
  $('#ol-correo').value = $('#ad-correo').value;
  clear(estado);
  mostrar('#form-olvido');
  $('#ol-correo').focus();
});
$('#ol-volver').addEventListener('click', () => { clear(estado); mostrarLogin(); });

$('#form-olvido').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const boton = $('#ol-enviar');
  boton.disabled = true;
  try {
    await pedirEnlaceAdmin($('#ol-correo').value);
    mostrarLogin();
    aviso(estado, 'ok', 'Si ese correo es de un administrador, le llegará un enlace en unos minutos (revise también spam). Ábralo en este mismo navegador.');
  } catch (e) { aviso(estado, 'bad', e.message); } finally { boton.disabled = false; }
});

$('#form-nueva').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const boton = $('#nv-guardar');
  boton.disabled = true;
  try {
    const { correo } = await guardarClaveAdmin($('#nv-clave').value, $('#nv-clave2').value);
    $('#nv-clave').value = ''; $('#nv-clave2').value = '';
    $('#ad-correo').value = correo;
    mostrarLogin();
    aviso(estado, 'ok', 'Contraseña cambiada. Ingrese con la nueva.');
  } catch (e) {
    aviso(estado, 'bad', e.message);
    if (/Pida un enlace/.test(e.message)) mostrarLogin();
  } finally { boton.disabled = false; }
});

// ¿Llegó desde el enlace del correo? El fragmento trae el token: se lee y se borra de la barra de direcciones.
async function revisarFragmento() {
  if (location.hash.length <= 1) return;
  const fragmento = location.hash;
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const r = await recibirEnlaceAdmin(fragmento);
    if (r?.paso === 'codigo') {
      mostrar('#form-mfa');
      $('#mfa-registro').classList.add('hidden');
      $('#mfa-pide').classList.remove('hidden');
      aviso(estado, 'ok', 'Enlace válido. Escriba el código de su app autenticadora para poner la contraseña nueva.');
      $('#mfa-codigo').focus();
    } else if (r?.paso === 'clave') {
      mostrarNueva(r.correo);
    }
  } catch (e) { mostrarLogin(); aviso(estado, 'bad', e.message); }
}
await revisarFragmento();
addEventListener('hashchange', revisarFragmento);
