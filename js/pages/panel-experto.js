// Panel del experto: sus catas, su calibración frente al panel RATA y las notas que más marca.
import { $, h, clear, fmt } from '../util.js';
import { ATRIBUTOS_CATA } from '../store.js';
import { ATRIBUTOS_PANEL } from '../experiencias-panel.js';
import { catalogo, media } from '../ciclo.js';

function kpi(valor, etiqueta) { return h('div', { class: 'kpi' }, h('b', { text: valor }), h('span', { text: etiqueta })); }

export function pintar(sesion, datos, compartido) {
  const cafes = Object.fromEntries(catalogo(datos, compartido).map((c) => [c.id, c]));
  const catas = datos.experiencias.filter((e) => Object.keys(e.puntajes || {}).length).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  const publicadas = new Set((compartido?.experiencias || []).map((x) => x.id));
  clear($('#ex-kpis')).append(
    kpi(String(catas.length), catas.length === 1 ? 'cata registrada' : 'catas registradas'),
    kpi(String(new Set(catas.map((e) => e.cafe)).size), 'cafés catados'),
    kpi(fmt(media(catas.map((e) => e.puntajes.gusto)), 1), 'gusto global medio (1–9)'),
    kpi(compartido ? String(catas.filter((e) => publicadas.has(e.nube)).length) : '…', 'publicadas en Voz de Origen'));

  // calibración: diferencia con el panel en los cafés del estudio
  const delPanel = catas.filter((e) => cafes[e.cafe]?.delPanel);
  const cal = clear($('#ex-calibracion'));
  if (!delPanel.length) cal.append(h('p', { class: 'muted' }, 'Cate al menos uno de los seis cafés del panel para ver su calibración. ', h('a', { href: 'experiencias.html#todos', text: 'Ver cafés' })));
  for (const [k, t] of ATRIBUTOS_CATA) {
    const d = media(delPanel.filter((e) => Number.isFinite(e.puntajes[k])).map((e) => e.puntajes[k] - ATRIBUTOS_PANEL[cafes[e.cafe].codigo][k]));
    if (d === null) continue;
    const fill = h('div', { class: 'fill' + (Math.abs(d) > 1 ? ' alerta' : '') });
    fill.style.width = `${Math.min(100, (100 * Math.abs(d)) / 3)}%`;
    cal.append(h('div', { class: 'bar' }, h('span', { text: t }), h('div', { class: 'track' }, fill), h('b', { text: (d > 0 ? '+' : '') + fmt(d, 1) })));
  }

  // notas más marcadas
  const cuenta = new Map();
  for (const e of catas) for (const n of e.notas || []) cuenta.set(n, (cuenta.get(n) || 0) + 1);
  const notas = clear($('#ex-notas'));
  const top = [...cuenta.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  if (!top.length) notas.append(h('li', { class: 'muted', text: 'Todavía no ha marcado notas.' }));
  for (const [n, c] of top) notas.append(h('li', {}, h('b', { text: n }), h('span', { text: `${c} ${c === 1 ? 'cata' : 'catas'}` })));

  // tabla
  const tb = clear($('#ex-tabla tbody'));
  if (!catas.length) tb.append(h('tr', {}, h('td', { colspan: 8, class: 'muted', text: 'Todavía no hay catas. Abra un café en Experiencias y use «Catar este café».' })));
  for (const e of catas) {
    const c = cafes[e.cafe];
    const est = !e.nube ? 'solo aquí' : !compartido ? '…' : publicadas.has(e.nube) ? 'publicada' : 'en revisión';
    tb.append(h('tr', {},
      h('td', { class: 'fecha', 'data-l': 'Fecha', text: e.fecha }),
      h('td', { 'data-l': 'Café' }, h('a', { href: `experiencias.html#cafe-${e.cafe}`, text: c?.nombre || e.cafe })),
      ...['gusto', 'acidez', 'dulzor', 'amargor'].map((k) => h('td', { class: 'num', 'data-l': k, text: fmt(e.puntajes[k], 0) })),
      h('td', { 'data-l': 'Notas', text: (e.notas || []).join(', ') || '—' }),
      h('td', { 'data-l': 'Estado' }, h('span', { class: 'tag' + (est === 'publicada' ? ' ok' : ''), text: est }))));
  }
}
