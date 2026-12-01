// Panel del consumidor: sus cafés, su rueda de gustos y cafés que le podrían gustar.
import { $, h, clear, fmt } from '../util.js';
import { CAFES_PANEL, NOTAS_PANEL } from '../experiencias-panel.js';
import { catalogo, media, resumenCafe } from '../ciclo.js';

const plano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
function kpi(valor, etiqueta) { return h('div', { class: 'kpi' }, h('b', { text: valor }), h('span', { text: etiqueta })); }

/** Términos que describen un café: notas del panel (≥ 20 % de las hojas) y palabras, análogos y notas compartidas. */
function terminosDe(c, compartidas) {
  const t = new Map();
  const sumar = (w, peso) => { const k = plano(w); if (k) t.set(k, (t.get(k) || 0) + peso); };
  if (c.delPanel) for (const [n, pct] of Object.entries(NOTAS_PANEL[c.codigo] || {})) if (pct >= 20) sumar(n, pct / 20);
  for (const x of compartidas.filter((y) => y.cafe === c.id)) {
    sumar(x.palabra, 1); sumar(x.analogo, 1);
    for (const n of x.notas || []) sumar(n, 1);
  }
  return t;
}

export function pintar(sesion, datos, compartido) {
  const lista = catalogo(datos, compartido);
  const cafes = Object.fromEntries(lista.map((c) => [c.id, c]));
  const mias = [...datos.experiencias].sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  const publicadas = new Set((compartido?.experiencias || []).map((x) => x.id));
  const compra = mias.filter((e) => e.compraria);
  clear($('#co-kpis')).append(
    kpi(String(new Set(mias.map((e) => e.cafe)).size), 'cafés probados'),
    kpi(fmt(media(mias.map((e) => e.gusto)), 1), 'gusto medio que da (1–9)'),
    kpi(compra.length ? fmt((100 * compra.filter((e) => e.compraria === 'Sí').length) / compra.length, 0) + ' %' : '—', 'de los que compraría'),
    kpi(String(mias.filter((e) => e.recuerdo).length), 'recuerdos registrados'));

  // su rueda de gustos: lo que escribe en los cafés que le gustan
  const gustos = new Map();
  for (const e of mias) {
    const peso = Number.isFinite(e.gusto) ? (e.gusto >= 7 ? 2 : e.gusto <= 3 ? 0 : 1) : 1;
    for (const w of [e.palabra, e.analogo, e.familia && `familia ${e.familia.toLowerCase()}`]) if (w && peso) gustos.set(plano(w), (gustos.get(plano(w)) || 0) + peso);
  }
  const ul = clear($('#co-gustos'));
  const top = [...gustos.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  if (!top.length) ul.append(h('li', { class: 'muted', text: 'Cuente su experiencia con algunos cafés para ver su rueda.' }));
  for (const [w, n] of top) ul.append(h('li', {}, h('b', { text: w }), h('span', { text: `×${n}` })));

  // recomendaciones: cafés que comparten términos con los que le gustaron y que no ha probado
  const gustados = mias.filter((e) => Number.isFinite(e.gusto) && e.gusto >= 7);
  const suyos = new Map();
  for (const e of gustados) {
    const c = cafes[e.cafe];
    if (c) for (const [k, v] of terminosDe(c, compartido?.experiencias || [])) suyos.set(k, (suyos.get(k) || 0) + v);
    for (const w of [e.palabra, e.analogo]) if (w) suyos.set(plano(w), (suyos.get(plano(w)) || 0) + 2);
  }
  const probados = new Set(mias.map((e) => e.cafe));
  const candidatos = lista.filter((c) => !probados.has(c.id)).map((c) => {
    const t = terminosDe(c, compartido?.experiencias || []);
    const comunes = [...t.keys()].filter((k) => suyos.has(k));
    const puntaje = comunes.reduce((a, k) => a + Math.min(t.get(k), 3) * Math.min(suyos.get(k), 3), 0);
    const gusto = c.delPanel ? c.panel.gusto : resumenCafe(c, compartido?.experiencias || []).gustoConsumidores;
    return { c, comunes, puntaje: puntaje + (gusto || 0) / 3, gusto };
  }).filter((x) => x.comunes.length || !gustados.length).sort((a, b) => b.puntaje - a.puntaje).slice(0, 3);
  const rec = clear($('#co-recomendados'));
  if (!gustados.length) rec.append(h('p', { class: 'muted', text: 'Califique con 7 o más los cafés que le gusten para recibir recomendaciones. Mientras tanto, estos son los mejor calificados por el panel:' }));
  const mostrar = gustados.length ? candidatos : CAFES_PANEL.slice().sort((a, b) => b.panel.gusto - a.panel.gusto).slice(0, 3).map((c) => ({ c: cafes[c.id.toLowerCase()], comunes: [], gusto: c.panel.gusto }));
  if (gustados.length && !candidatos.length) rec.append(h('p', { class: 'muted', text: 'Ya probó los cafés que se parecen a los que le gustan. Cuando se publiquen más, aparecerán aquí.' }));
  for (const x of mostrar) {
    rec.append(h('a', { class: 'card cafe-card', href: `experiencias.html#cafe-${x.c.id}` },
      h('h3', { text: x.c.nombre }),
      x.comunes.length ? h('p', { class: 'muted', text: 'Comparte: ' + x.comunes.slice(0, 4).join(', ') }) : null,
      Number.isFinite(x.gusto) ? h('span', { class: 'tag ok', text: `gusto ${fmt(x.gusto, 1)}` }) : null));
  }

  // tabla
  const tb = clear($('#co-tabla tbody'));
  if (!mias.length) tb.append(h('tr', {}, h('td', { colspan: 6, class: 'muted', text: 'Todavía no ha contado experiencias. Abra un café en «Cafés».' })));
  for (const e of mias) {
    const est = !e.nube ? 'solo aquí' : !compartido ? '…' : publicadas.has(e.nube) ? 'publicada' : 'en revisión';
    tb.append(h('tr', {},
      h('td', { class: 'fecha', 'data-l': 'Fecha', text: e.fecha }),
      h('td', { 'data-l': 'Café' }, h('a', { href: `experiencias.html#cafe-${e.cafe}`, text: cafes[e.cafe]?.nombre || e.cafe })),
      h('td', { class: 'num', 'data-l': 'Gusto', text: fmt(e.gusto, 0) }),
      h('td', { 'data-l': '¿Lo compraría?', text: e.compraria || '—' }),
      h('td', { 'data-l': 'Palabra', text: e.palabra || '—' }),
      h('td', { 'data-l': 'Estado' }, h('span', { class: 'tag' + (est === 'publicada' ? ' ok' : ''), text: est }))));
  }
}
