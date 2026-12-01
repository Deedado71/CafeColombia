// Panel del caficultor: fincas, lotes, alertas y lo que expertos y consumidores dicen de sus cafés.
import { $, h, clear, fmt } from '../util.js';
import { perfilLote, dominante, indiceGusto, etapasHechas, ETAPAS, alertas } from '../model.js';
import { lineaTiempo } from '../charts.js';
import { sembrarDemo } from '../demo.js';
import { resumenCafe } from '../ciclo.js';

export function pintar(sesion, datos, compartido) {
const fincaDe = (l) => datos.fincas.find((f) => f.id === l.fincaId);

if (!datos.lotes.length) {
  $('#vacio').classList.remove('hidden');
  $('#btn-ejemplo').addEventListener('click', async (ev) => {
    ev.currentTarget.disabled = true;
    await sembrarDemo(sesion, datos);
    location.reload();
  });
}

const lotes = [...datos.lotes].sort((a, b) => String(b.fechaCosecha || '').localeCompare(String(a.fechaCosecha || '')));
const filas = lotes.map((l) => {
  const finca = fincaDe(l);
  const p = perfilLote(l, finca);
  return { l, finca, p, ig: indiceGusto(p.vals, finca?.altitud, l.tueste?.nivel), etapas: etapasHechas(l), al: alertas(l, finca) };
});

// ---------- cifras ----------
const conGusto = filas.filter((f) => Number.isFinite(f.l.cata?.gusto));
const etapasTotales = filas.reduce((a, f) => a + f.etapas.filter(Boolean).length, 0);
const kpis = [
  [String(datos.fincas.length), datos.fincas.length === 1 ? 'finca' : 'fincas'],
  [String(datos.lotes.length), datos.lotes.length === 1 ? 'lote registrado' : 'lotes registrados'],
  [conGusto.length ? fmt(conGusto.reduce((a, f) => a + f.l.cata.gusto, 0) / conGusto.length) : '—', 'gusto global medio (1–9)'],
  [filas.length ? Math.round((100 * etapasTotales) / (filas.length * ETAPAS.length)) + ' %' : '—', 'etapas completas'],
];
clear($('#kpis')).append(...kpis.map(([v, t]) => h('div', { class: 'kpi' }, h('b', { text: v }), h('span', { text: t }))));

// ---------- crecimiento ----------
const conFecha = filas.filter((f) => f.l.fechaCosecha);
lineaTiempo($('#fig-crec'), [
  { nombre: 'Gusto del panel', clase: 's1', puntos: conFecha.filter((f) => Number.isFinite(f.l.cata?.gusto)).map((f) => ({ x: new Date(f.l.fechaCosecha), y: f.l.cata.gusto, etiqueta: f.l.codigo })) },
  { nombre: 'Índice estimado', clase: 's2', puntos: conFecha.map((f) => ({ x: new Date(f.l.fechaCosecha), y: Math.min(9, f.ig.indice), etiqueta: f.l.codigo + ' (índice)' })) },
], { titulo: 'Gusto global y índice estimado por fecha de cosecha' });

// ---------- alertas ----------
const todas = filas.flatMap((f) => f.al.filter((a) => a.nivel !== 'info').map((a) => ({ ...a, lote: f.l })));
const cajaAl = clear($('#alertas'));
if (!todas.length) cajaAl.append(h('p', { class: 'muted', text: filas.length ? 'Sin alertas de proceso en sus lotes.' : 'Las alertas aparecen cuando registre lotes.' }));
for (const a of todas.slice(0, 8)) {
  cajaAl.append(h('div', { class: 'msg ' + a.nivel },
    h('b', { text: `${a.lote.codigo} · ${a.etapa}: ` }), a.texto, ' ',
    h('a', { href: `lote.html#lote-${a.lote.id}`, text: 'Abrir lote' })));
}
if (datos.fincas.some((f) => !Number.isFinite(f.altitud))) cajaAl.append(h('div', { class: 'msg warn' }, 'Hay fincas sin altitud. ', h('a', { href: 'fincas.html', text: 'Complete los datos de campo' }), ' para separar el efecto del lugar del de la variedad y el proceso.'));

// ---------- tabla ----------
const tbody = clear($('#tabla-lotes tbody'));
for (const f of filas) {
  tbody.append(h('tr', {},
    h('td', { 'data-l': 'Lote' }, h('a', { href: `lote.html#lote-${f.l.id}`, text: f.l.codigo })),
    h('td', { 'data-l': 'Finca', text: f.finca?.nombre || '—' }),
    h('td', { class: 'fecha', 'data-l': 'Cosecha', text: f.l.fechaCosecha || '—' }),
    h('td', { 'data-l': 'Etapas' }, h('ol', { class: 'steps', 'aria-label': `${f.etapas.filter(Boolean).length} de ${ETAPAS.length} etapas` }, ETAPAS.map((e, i) => h('li', { class: f.etapas[i] ? 'done' : '', text: e })))),
    h('td', { 'data-l': 'Dominante' }, h('span', { class: 'tag', text: dominante(f.p.vals) })),
    h('td', { class: 'num', 'data-l': 'Gusto', text: fmt(f.l.cata?.gusto) })));
}
if (!filas.length) tbody.append(h('tr', {}, h('td', { colspan: 6, class: 'muted', text: 'Todavía no hay lotes.' })));

// ---------- retroalimentación del ciclo ----------
pintarRetro(datos, compartido);
}

export function pintarRetro(datos, compartido) {
  const caja = clear($('#retro'));
  if (!compartido) { caja.append(h('p', { class: 'muted', text: 'Cargando lo publicado en Voz de Origen…' })); return; }
  if (compartido.error) caja.append(h('p', { class: 'msg warn', text: 'No se pudo cargar lo publicado en Voz de Origen; intente más tarde.' }));
  if (!datos.cafes.length) {
    caja.append(h('p', {}, 'Todavía no ha registrado cafés. ', h('a', { href: 'experiencias.html#todos', text: 'Registre su café o su marca' }), ' y publíquelo para que expertos y consumidores lo caten y le cuenten qué les pareció.'));
    return;
  }
  const aprobados = new Set(compartido.cafes.map((c) => c.id));
  for (const c of datos.cafes) {
    const r = resumenCafe({ ...c, delPanel: false }, compartido.experiencias, []);
    const estado = aprobados.has(c.id) ? 'publicado' : c.publicado ? 'en revisión' : 'sin publicar';
    caja.append(h('article', { class: 'retro-cafe' },
      h('div', { class: 'row spread' }, h('h3', {}, h('a', { href: `experiencias.html#cafe-${c.id}`, text: c.nombre })), h('span', { class: 'tag' + (estado === 'publicado' ? ' ok' : ''), text: estado })),
      r.n
        ? h('p', {}, `${r.catas} ${r.catas === 1 ? 'cata' : 'catas'} de expertos`, r.gustoExpertos !== null ? ` (gusto ${fmt(r.gustoExpertos, 1)})` : '', ` · ${r.consumidores} ${r.consumidores === 1 ? 'consumidor' : 'consumidores'}`, r.gustoConsumidores !== null ? ` (gusto ${fmt(r.gustoConsumidores, 1)})` : '', r.compraria !== null ? ` · ${fmt(r.compraria, 0)} % lo compraría` : '')
        : h('p', { class: 'muted', text: estado === 'publicado' ? 'Publicado; todavía nadie lo ha catado ni comentado.' : estado === 'en revisión' ? 'En revisión por el administrador.' : 'Publíquelo desde Experiencias para recibir opiniones.' }),
      r.palabras.length ? h('p', { class: 'muted small', text: 'Palabras: ' + r.palabras.map(([w, n]) => (n > 1 ? `${w} ×${n}` : w)).join(', ') }) : null,
      r.recuerdos.length ? h('blockquote', { text: r.recuerdos[0] }) : null));
  }
}
