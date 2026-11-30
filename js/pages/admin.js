// Administración: moderar las experiencias compartidas y ver las visitas por página.
import { montar } from '../layout.js';
import { $, h, clear, fmt, aviso } from '../util.js';
import { ROLES } from '../store.js';
import { CAFES_PANEL } from '../experiencias-panel.js';
import { entrarAdmin, salirAdmin, adminActivo, listarParaModerar, moderar, borrarCompartida, visitas } from '../nube.js';

await montar();
const estado = $('#estado');
const ROL = Object.fromEntries(ROLES.map(([k, t]) => [k, t]));
const NOMBRE_PANEL = Object.fromEntries(CAFES_PANEL.map((c) => [c.id.toLowerCase(), c.nombre]));
const ESTADOS = [['pendiente', 'Pendientes'], ['aprobada', 'Publicadas'], ['rechazada', 'Rechazadas']];
const PERIODOS = [[7, '7 días'], [30, '30 días'], [90, '90 días']];
let filtro = 'pendiente';
let periodo = 30;

function kpi(valor, etiqueta) { return h('div', { class: 'kpi' }, h('b', { text: valor }), h('span', { text: etiqueta })); }

function vencida(e) {
  if (!adminActivo()) { mostrarLogin(); aviso(estado, 'bad', e.message); return true; }
  return false;
}

async function pintarLista() {
  const f = clear($('#ad-filtro'));
  for (const [k, t] of ESTADOS) f.append(h('button', { type: 'button', 'aria-pressed': String(k === filtro), text: t, onclick: () => { filtro = k; pintarLista(); } }));
  const cont = clear($('#ad-lista'));
  let lista;
  try { lista = await listarParaModerar(filtro); } catch (e) { if (!vencida(e)) aviso(estado, 'bad', e.message); return; }
  if (!lista.length) cont.append(h('p', { class: 'muted', text: filtro === 'pendiente' ? 'No hay experiencias pendientes.' : 'No hay experiencias en este estado.' }));
  for (const x of lista) {
    const cafe = NOMBRE_PANEL[x.cafe] || x.cafeNombre || x.cafe;
    const detalle = [x.fecha, Number.isFinite(x.gusto) ? `gusto ${x.gusto}/9` : null, x.compraria ? `¿lo compraría? ${x.compraria.toLowerCase()}` : null,
      x.analogo ? `se parece a ${x.analogo}` : null, x.familia ? `familia ${x.familia.toLowerCase()}` : null, x.donde || null].filter(Boolean).join(' · ');
    const acciones = h('div', { class: 'row' });
    const accion = (texto, nuevo, clase = 'btn') => h('button', { class: clase, type: 'button', text: texto, onclick: async (ev) => {
      ev.currentTarget.disabled = true;
      try { await moderar(x.id, nuevo); aviso(estado, 'ok', `Experiencia ${nuevo === 'aprobada' ? 'publicada' : nuevo === 'rechazada' ? 'rechazada' : 'devuelta a pendientes'}.`); await refrescar(); } catch (e) { if (!vencida(e)) aviso(estado, 'bad', e.message); }
    } });
    if (x.estado !== 'aprobada') acciones.append(accion('Publicar', 'aprobada'));
    if (x.estado !== 'rechazada') acciones.append(accion(x.estado === 'aprobada' ? 'Retirar' : 'Rechazar', 'rechazada', 'btn ghost'));
    if (x.estado !== 'pendiente') acciones.append(accion('Volver a pendiente', 'pendiente', 'btn ghost'));
    let confirmar = false;
    const borrar = h('button', { class: 'btn ghost', type: 'button', text: 'Borrar' });
    borrar.addEventListener('click', async () => {
      if (!confirmar) { confirmar = true; borrar.textContent = 'Confirmar borrado definitivo'; return; }
      borrar.disabled = true;
      try { await borrarCompartida(x.id); aviso(estado, 'ok', 'Experiencia borrada.'); await refrescar(); } catch (e) { if (!vencida(e)) aviso(estado, 'bad', e.message); }
    });
    acciones.append(borrar);
    cont.append(h('article', { class: 'voz moderar' },
      h('p', { class: 'quien' }, h('b', { text: ROL[x.rol] }), ' · ', x.alias || 'Anónimo', ' · ', h('b', { text: cafe })),
      x.recuerdo ? h('blockquote', { text: x.recuerdo }) : null,
      x.palabra ? h('p', { class: 'palabra' }, 'En una palabra: ', h('b', { text: x.palabra })) : null,
      detalle ? h('p', { class: 'muted small', text: detalle }) : null,
      acciones));
  }
  return lista.length;
}

async function pintarVisitas() {
  const f = clear($('#ad-periodo'));
  for (const [d, t] of PERIODOS) f.append(h('button', { type: 'button', 'aria-pressed': String(d === periodo), text: t, onclick: () => { periodo = d; pintarVisitas(); } }));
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
    tb.append(h('tr', {}, h('td', { text: p === 'index' ? 'inicio' : p }), h('td', { class: 'num', text: String(n) }), h('td', { class: 'num', text: String(hoyPagina.get(p) || 0) })));
  }
  const total = [...porDia.values()].reduce((a, b) => a + b, 0);
  return { total, hoy: porDia.get(hoy) || 0 };
}

async function refrescar() {
  const [pend, vis] = await Promise.all([listarParaModerar('pendiente').then((l) => l.length).catch(() => null), pintarVisitas()]);
  await pintarLista();
  clear($('#ad-kpis')).append(
    kpi(pend === null ? '—' : String(pend), 'pendientes de revisar'),
    kpi(vis ? fmt(vis.hoy, 0) : '—', 'vistas hoy'),
    kpi(vis ? fmt(vis.total, 0) : '—', `vistas en ${periodo} días`));
}

function mostrarLogin() {
  $('#form-admin').classList.remove('hidden');
  $('#vista-admin').classList.add('hidden');
}

$('#form-admin').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const boton = $('#ad-entrar');
  boton.disabled = true;
  try {
    const { correo } = await entrarAdmin($('#ad-correo').value, $('#ad-clave').value);
    $('#ad-clave').value = '';
    $('#form-admin').classList.add('hidden');
    $('#vista-admin').classList.remove('hidden');
    $('#ad-quien').textContent = `Sesión de administrador: ${correo}`;
    clear(estado);
    await refrescar();
  } catch (e) {
    aviso(estado, 'bad', e.message);
  } finally { boton.disabled = false; }
});

$('#ad-salir').addEventListener('click', async () => {
  await salirAdmin();
  mostrarLogin();
  aviso(estado, 'ok', 'Sesión de administrador cerrada.');
});
