// Experiencias por café y marca: voces del panel RATA y registros de caficultores, expertos y consumidores.
import { montar } from '../layout.js';
import { $, h, clear, fmt, aviso, aCSV, descargar } from '../util.js';
import { cargarOpcional, guardar, normalizarCafe, normalizarExperiencia, ROLES, FAMILIAS_REGISTRO, COMPRA, IDS_PANEL } from '../store.js';
import { llenarSelect, val } from '../forms.js';
import { CAFES_PANEL, VOCES_PANEL, PANEL_INFO } from '../experiencias-panel.js';
import { AUTOCTONA } from '../wheel.js';
import { armarRueda, masMarcados, dibujarRuedaCompleta } from '../rueda-completa.js';

await montar();
const abierta = await cargarOpcional();
const sesion = abierta?.sesion || null;
const datos = abierta?.datos || null;
const estado = $('#estado');

const ROL = Object.fromEntries(ROLES.map(([k, t, g]) => [k, { t, g }]));
const GRUPOS = [['todas', 'Todas'], ['productores', 'Productores'], ['expertos', 'Expertos'], ['consumidores', 'Consumidores']];
// Las 31 notas de la hoja de cata más la capa autóctona: para marcar si una palabra ya está en la rueda.
const NOTAS_RUEDA = ['Fresa', 'Ciruela', 'Cereza', 'Vino tinto', 'Maracuyá', 'Mango', 'Durazno', 'Lima', 'Limón', 'Limón mandarino', 'Naranja', 'Bergamota', 'Jazmín', 'Rosa', 'Manzanilla', 'Azúcar morena', 'Caramelo', 'Galleta', 'Malta', 'Miel de abejas', 'Nuez', 'Avellana', 'Almendra', 'Chocolate de leche', 'Cocoa', 'Chocolate amargo', 'Canela', 'Cardamomo', 'Tabaco', 'Tierra mojada', 'Madera'];
const EN_RUEDA = new Set([...NOTAS_RUEDA, ...Object.values(AUTOCTONA).flat()].map((t) => t.toLowerCase()));

// ---------- ruedas ----------
function partirNombre(nombre) {
  const w = nombre.split(/\s+/);
  const k = Math.ceil(w.length / 2);
  return [w.slice(0, k).join(' ').slice(0, 16), w.slice(k).join(' ').slice(0, 16)];
}
const NOTA_RUEDA = 'Color más intenso: más catadores marcaron ese descriptor. Los de esencia colombiana, la panela y lo quemado se cuentan en las palabras y los recuerdos. Un punto (•) indica que hay registros suyos; los segmentos punteados son descriptores nuevos que llegaron por las experiencias.';
function pintarRueda(svg, lista, nota, rueda, titulo) {
  dibujarRuedaCompleta(svg, rueda, titulo);
  const top = clear(lista);
  const marcados = masMarcados(rueda);
  if (!marcados.length) top.append(h('li', { class: 'muted', text: 'Este café no pasó por el panel: su rueda se arma con los registros.' }));
  for (const d of marcados) top.append(h('li', {}, h('span', {}, h('b', { text: d.nombre }), ' · ', d.fam.toLowerCase()), h('span', { text: fmt(d.pct, 0) + ' %' })));
  const nuevos = rueda.flatMap((c) => c.familias.flatMap((f) => f.desc.filter((d) => d.nuevo).map((d) => d.nombre)));
  nota.textContent = NOTA_RUEDA + (nuevos.length ? ` Nuevos en esta rueda: ${nuevos.join(', ')}.` : '');
}

// ---------- catálogo: cafés del panel y cafés propios ----------
function catalogo() {
  const panel = CAFES_PANEL.map((c) => ({ ...c, id: c.id.toLowerCase(), codigo: c.id, delPanel: true, origen: 'Pitalito, Huila' }));
  const propios = (datos?.cafes || []).map((c) => ({ ...c, delPanel: false }));
  return [...panel, ...propios];
}

/** Voces de un café: panel (anónimas) y registros de esta cuenta, en un mismo formato. */
function voces(cafe) {
  const out = [];
  if (cafe.delPanel) {
    for (const v of VOCES_PANEL.filter((x) => x.c === cafe.codigo)) {
      out.push({ grupo: v.rol === 'catador' ? 'expertos' : 'consumidores', quien: v.rol === 'catador' ? 'Catador básico' : 'Consumidor', fuente: `Participante ${v.n} · panel RATA`, palabra: v.p, recuerdo: v.r, gusto: v.g, disfruto: v.d, compraria: v.b, propia: null });
    }
  }
  for (const e of (datos?.experiencias || []).filter((x) => x.cafe === cafe.id)) {
    out.push({ grupo: ROL[e.rol].g, quien: ROL[e.rol].t, fuente: [e.alias || 'Sin nombre', e.donde, e.fecha].filter(Boolean).join(' · '), palabra: e.palabra, recuerdo: e.recuerdo, analogo: e.analogo, familia: e.familia, intensidad: e.intensidad, gusto: e.gusto, compraria: e.compraria, propia: e });
  }
  return out;
}

const media = (xs) => { const v = xs.filter(Number.isFinite); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
const pct = (xs, si) => xs.length ? (100 * xs.filter((x) => x === si).length) / xs.length : null;

function kpi(valor, etiqueta) { return h('div', { class: 'kpi' }, h('b', { text: valor }), h('span', { text: etiqueta })); }

function pintarCatalogo() {
  const lista = catalogo();
  const propias = datos?.experiencias?.length || 0;
  clear($('#kpis')).append(
    kpi(String(lista.length), lista.length === 1 ? 'café' : 'cafés y marcas'),
    kpi(String(PANEL_INFO.participantes), 'participantes del panel'),
    kpi(String(VOCES_PANEL.filter((v) => v.r).length), 'recuerdos del panel'),
    kpi(String(propias), propias === 1 ? 'registro suyo' : 'registros suyos'));
  pintarRueda($('#rueda-general'), $('#top-general'), $('#nota-general'), armarRueda(null, datos?.experiencias || []), ['Rueda general', 'de Pitalito']);
  const cont = clear($('#cafes'));
  for (const c of lista) {
    const vs = voces(c);
    const recuerdo = vs.find((v) => v.recuerdo && v.recuerdo.length > 12)?.recuerdo;
    const meta = [c.marca, c.variedad, c.proceso, c.origen].filter(Boolean).join(' · ');
    cont.append(h('a', { class: 'card cafe-card', href: `experiencias.html#cafe-${c.id}` },
      h('h3', { text: c.nombre }),
      h('p', { class: 'muted', text: meta || 'Sin datos de origen' }),
      h('div', { class: 'row' },
        c.delPanel && c.perfil ? h('span', { class: 'tag', text: 'perfil ' + c.perfil }) : null,
        c.delPanel ? h('span', { class: 'tag ok', text: `gusto ${fmt(c.panel.gusto, 1)} · ${fmt(c.panel.disfruto, 0)} % lo disfrutó` }) : h('span', { class: 'tag', text: c.marca ? 'marca' : 'café propio' }),
        h('span', { class: 'tag', text: `${vs.length} ${vs.length === 1 ? 'voz' : 'voces'}` })),
      recuerdo ? h('p', { class: 'cita-corta', text: `«${recuerdo}»` }) : null));
  }
}

function pintarCafe(c) {
  const vs = voces(c);
  $('#cafe-nombre').textContent = c.nombre;
  $('#cafe-meta').textContent = [c.marca && `Marca ${c.marca}`, c.variedad, c.proceso, c.origen, c.tostador && `tostado por ${c.tostador}`, c.delPanel && c.perfil && `perfil ${c.perfil}`].filter(Boolean).join(' · ');
  const k = clear($('#cafe-kpis'));
  if (c.delPanel) {
    k.append(kpi(fmt(c.panel.gusto, 1), `gusto medio del panel (${c.panel.n} hojas)`), kpi(fmt(c.panel.disfruto, 0) + ' %', 'lo disfrutó'), kpi(fmt(c.panel.compraria, 0) + ' %', 'lo compraría'));
  }
  const propias = vs.filter((v) => v.propia);
  if (propias.length) k.append(kpi(fmt(media(propias.map((v) => v.gusto)), 1), `gusto en ${propias.length} ${propias.length === 1 ? 'registro suyo' : 'registros suyos'}`));
  if (!k.childElementCount) k.append(kpi('0', 'experiencias registradas'));

  // palabras
  const cuenta = new Map();
  for (const v of vs) if (v.palabra) { const w = v.palabra.toLowerCase(); cuenta.set(w, (cuenta.get(w) || 0) + 1); }
  const top = [...cuenta.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
  const chips = clear($('#cafe-palabras'));
  if (!top.length) chips.append(h('p', { class: 'muted', text: 'Todavía no hay palabras.' }));
  for (const [w, n] of top) chips.append(h('span', { class: 'chip' + (EN_RUEDA.has(w) ? ' en-rueda' : '') }, w, n > 1 ? h('b', { text: ' ×' + n }) : null));

  // gusto por voz
  const barras = clear($('#cafe-voces-gusto'));
  const filas = [];
  if (c.delPanel) filas.push(['Catadores básicos', c.panel.catador], ['Consumidores', c.panel.consumidor]);
  for (const [g, t] of GRUPOS.slice(1)) {
    const m = media(propias.filter((v) => v.grupo === g).map((v) => v.gusto));
    if (m !== null) filas.push([`${t} (sus registros)`, m]);
  }
  if (!filas.length) barras.append(h('p', { class: 'muted', text: 'Sin calificaciones todavía.' }));
  for (const [t, m] of filas) {
    const fill = h('div', { class: 'fill' }); fill.style.width = `${(100 * m) / 9}%`;
    barras.append(h('div', { class: 'bar' }, h('span', { text: t }), h('div', { class: 'track' }, fill), h('b', { text: fmt(m, 1) })));
  }
  const propiasCafe = (datos?.experiencias || []).filter((e) => e.cafe === c.id);
  pintarRueda($('#rueda-cafe'), $('#top-cafe'), $('#nota-cafe'), armarRueda(c.delPanel ? c.codigo : false, propiasCafe), partirNombre(c.nombre));
  pintarVoces(c, vs);
}

let filtro = 'todas';
function pintarVoces(c, vs) {
  const f = clear($('#filtro'));
  for (const [g, t] of GRUPOS) {
    const n = g === 'todas' ? vs.length : vs.filter((v) => v.grupo === g).length;
    f.append(h('button', { type: 'button', 'aria-pressed': String(g === filtro), text: `${t} (${n})`, onclick: () => { filtro = g; pintarVoces(c, vs); } }));
  }
  const cont = clear($('#voces'));
  const lista = vs.filter((v) => filtro === 'todas' || v.grupo === filtro);
  // primero las que traen recuerdo
  lista.sort((a, b) => Number(Boolean(b.recuerdo)) - Number(Boolean(a.recuerdo)) || Number(Boolean(b.propia)) - Number(Boolean(a.propia)));
  if (!lista.length) cont.append(h('p', { class: 'muted', text: filtro === 'productores' ? 'Todavía no hay voces de productores para este café. Si usted lo cultivó, cuente cómo fue.' : 'Todavía no hay voces en este grupo.' }));
  for (const v of lista) {
    const detalle = [
      Number.isFinite(v.gusto) ? `gusto ${fmt(v.gusto, 0)}/9` : null,
      v.disfruto === 'Sí' ? 'lo disfrutó' : v.disfruto === 'No' ? 'no lo disfrutó' : null,
      v.compraria ? `¿lo compraría? ${v.compraria.toLowerCase()}` : null,
      v.analogo ? `se parece a ${v.analogo}` : null,
      v.familia ? `familia ${v.familia.toLowerCase()}` : null,
      Number.isFinite(v.intensidad) ? `intensidad ${fmt(v.intensidad, 0)}/10` : null,
    ].filter(Boolean).join(' · ');
    const borrar = v.propia ? h('button', { class: 'btn ghost', type: 'button', text: 'Borrar' }) : null;
    if (borrar) {
      let confirmar = false;
      borrar.addEventListener('click', async () => {
        if (!confirmar) { confirmar = true; borrar.textContent = 'Confirmar borrado'; return; }
        datos.experiencias = datos.experiencias.filter((x) => x.id !== v.propia.id);
        await guardar(sesion, datos);
        aviso(estado, 'ok', 'Experiencia borrada.');
        mostrar();
      });
    }
    cont.append(h('article', { class: 'voz ' + v.grupo + (v.propia ? ' propia' : '') },
      h('p', { class: 'quien' }, h('b', { text: v.quien }), ' · ', v.fuente),
      v.recuerdo ? h('blockquote', { text: v.recuerdo }) : null,
      v.palabra ? h('p', { class: 'palabra' }, 'En una palabra: ', h('b', { text: v.palabra })) : null,
      detalle ? h('p', { class: 'muted small', text: detalle }) : null,
      borrar));
  }
}

// ---------- formularios (solo con sesión) ----------
if (sesion) {
  $('#form-cafe').classList.remove('hidden');
  $('#form-exp').classList.remove('hidden');
  $('#caja-exportar').classList.remove('hidden');
  llenarSelect($('#c-lote'), [['', 'Ninguno'], ...datos.lotes.map((l) => [l.id, l.codigo])]);
  llenarSelect($('#e-rol'), ROLES.map(([k, t]) => [k, t]), 'consumidor');
  llenarSelect($('#e-familia'), FAMILIAS_REGISTRO.map((f) => [f, f || '—']));
  llenarSelect($('#e-compraria'), COMPRA.map((f) => [f, f || '—']));
} else {
  $('#caja-ingresar').classList.remove('hidden');
}

$('#form-cafe').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  try {
    const c = normalizarCafe({ nombre: val('c-nombre'), marca: val('c-marca'), origen: val('c-origen'), variedad: val('c-variedad'), proceso: val('c-proceso'), tostador: val('c-tostador'), loteId: val('c-lote') }, datos.lotes);
    if (datos.cafes.length >= 300) throw new RangeError('Llegó al máximo de 300 cafés');
    datos.cafes.push(c);
    await guardar(sesion, datos);
    $('#form-cafe').reset();
    location.hash = `cafe-${c.id}`;
    aviso(estado, 'ok', `Se agregó ${c.nombre}. Ya puede contar experiencias con este café.`);
  } catch (e) { aviso(estado, 'bad', e.message); }
});

let actual = null;
let enModo = 0;
$('#form-exp').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  try {
    const ids = [...IDS_PANEL, ...datos.cafes.map((c) => c.id)];
    const e = normalizarExperiencia({ cafe: actual?.id, rol: val('e-rol'), alias: val('e-alias'), palabra: val('e-palabra'), analogo: val('e-analogo'), familia: val('e-familia'), donde: val('e-donde'), recuerdo: val('e-recuerdo'), intensidad: val('e-intensidad'), gusto: val('e-gusto'), compraria: val('e-compraria') }, ids);
    if (datos.experiencias.length >= 5000) throw new RangeError('Llegó al máximo de 5000 experiencias');
    datos.experiencias.push(e);
    await guardar(sesion, datos);
    const modo = $('#e-modo').checked;
    const rol = $('#e-rol').value, donde = $('#e-donde').value;
    $('#form-exp').reset();
    if (modo) {
      enModo += 1;
      $('#e-modo').checked = true; $('#e-rol').value = rol; $('#e-donde').value = donde;
      aviso(estado, 'ok', `Registro ${enModo} guardado. Puede pasar el dispositivo a la siguiente persona.`);
      $('#e-palabra').focus();
    } else {
      aviso(estado, 'ok', 'Gracias. Su experiencia quedó guardada.');
    }
    pintarCafe(actual);
  } catch (err) { aviso(estado, 'bad', err.message); }
});

$('#btn-csv').addEventListener('click', () => {
  const nombres = Object.fromEntries(catalogo().map((c) => [c.id, [c.marca, c.nombre].filter(Boolean).join(' · ')]));
  const repetida = new Map();
  for (const e of datos.experiencias) if (e.palabra) { const w = e.palabra.toLowerCase(); repetida.set(w, (repetida.get(w) || 0) + 1); }
  const filas = [['Fecha', 'Nombre de quien registra', 'Rol (productor/consumidor/comerciante/tostador/catador)', 'Descriptor nuevo (palabra propia)', '¿A qué se parece? (análogo)', 'Familia sugerida (floral/frutal/cítrico/dulce/tostado/especiado/terroso/fermentado/nuez/otra)', '¿Dónde lo probó? (vereda, finca, ciudad)', '¿Con qué café o fruto?', 'Recuerdo asociado (historia breve)', 'Intensidad (0-10)', '¿Está en la rueda actual? (Sí/No)', '¿Repetido en otra cata? (Sí/No)', 'Gusto (1-9)', '¿Lo compraría?']];
  for (const e of datos.experiencias) {
    const w = e.palabra.toLowerCase();
    filas.push([e.fecha, e.alias, e.rol === 'caficultor' ? 'productor' : e.rol, e.palabra, e.analogo, e.familia.toLowerCase(), e.donde, nombres[e.cafe] || e.cafe, e.recuerdo, e.intensidad ?? '', w ? (EN_RUEDA.has(w) ? 'Sí' : 'No') : '', w ? ((repetida.get(w) || 0) > 1 ? 'Sí' : 'No') : '', e.gusto ?? '', e.compraria]);
  }
  descargar('registro_experiencias_cafehuila.csv', '﻿' + aCSV(filas), 'text/csv');
});

// ---------- rutas por hash ----------
function mostrar() {
  const m = location.hash.match(/^#cafe-([a-z0-9]{1,20})$/);
  actual = m ? catalogo().find((c) => c.id === m[1]) || null : null;
  $('#vista-catalogo').classList.toggle('hidden', Boolean(actual));
  $('#vista-cafe').classList.toggle('hidden', !actual);
  if (actual) { filtro = 'todas'; pintarCafe(actual); } else pintarCatalogo();
  scrollTo(0, 0);
}
addEventListener('hashchange', () => { clear(estado); mostrar(); });
mostrar();
