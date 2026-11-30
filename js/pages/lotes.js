import { montar } from '../layout.js';
import { $, h, clear, fmt, aCSV, descargar } from '../util.js';
import { cargar } from '../store.js';
import { perfilLote, indiceGusto, etapasHechas, ETAPAS, alertas, ATRIBUTOS, CANALES } from '../model.js';
import { llenarSelect } from '../forms.js';

await montar({ privada: true });
const { datos } = await cargar();
const fincaDe = (l) => datos.fincas.find((f) => f.id === l.fincaId);
llenarSelect($('#filtro-finca'), [['', 'Todas'], ...datos.fincas.map((f) => [f.id, f.nombre])]);

function pintar() {
  const filtro = $('#filtro-finca').value;
  const tbody = clear($('#tabla tbody'));
  const lotes = datos.lotes.filter((l) => !filtro || l.fincaId === filtro).sort((a, b) => String(b.fechaCosecha || '').localeCompare(String(a.fechaCosecha || '')));
  for (const l of lotes) {
    const finca = fincaDe(l), p = perfilLote(l, finca), ig = indiceGusto(p.vals, finca?.altitud, l.tueste?.nivel), et = etapasHechas(l);
    const al = alertas(l, finca).filter((a) => a.nivel !== 'info');
    tbody.append(h('tr', {},
      h('td', { 'data-l': 'Lote' }, h('a', { href: `lote.html#lote-${l.id}`, text: l.codigo })),
      h('td', { 'data-l': 'Variedad', text: l.variedad }),
      h('td', { 'data-l': 'Proceso', text: l.proceso }),
      h('td', { class: 'fecha', 'data-l': 'Cosecha', text: l.fechaCosecha || '—' }),
      h('td', { 'data-l': 'Etapas', text: `${et.filter(Boolean).length}/${ETAPAS.length}` }),
      h('td', { class: 'num', 'data-l': 'Gusto', text: fmt(l.cata?.gusto) }),
      h('td', { class: 'num', 'data-l': 'Índice', text: fmt(ig.indice) }),
      h('td', { 'data-l': 'Alertas' }, al.length ? h('span', { class: 'tag ' + (al.some((a) => a.nivel === 'bad') ? 'bad' : 'warn'), text: String(al.length) }) : h('span', { class: 'tag ok', text: '0' }))));
  }
  if (!lotes.length) tbody.append(h('tr', {}, h('td', { colspan: 8, class: 'muted', text: 'No hay lotes para mostrar.' })));
}
$('#filtro-finca').addEventListener('change', pintar);
pintar();

$('#btn-csv').addEventListener('click', () => {
  const cab = ['codigo', 'finca', 'variedad', 'proceso', 'fecha_cosecha', 'fermentacion_h', 'fermentacion_c', 'secado_dias', 'secado_c', 'humedad_final', 'tueste', ...ATRIBUTOS.map((a) => a.k), 'gusto', ...CANALES, 'a420', 'notas'];
  const filas = datos.lotes.map((l) => [l.codigo, fincaDe(l)?.nombre || '', l.variedad, l.proceso, l.fechaCosecha || '', l.fermentacion.horas ?? '', l.fermentacion.temp ?? '', l.secado.dias ?? '', l.secado.temp ?? '', l.secado.humedad ?? '', l.tueste.nivel, ...ATRIBUTOS.map((a) => l.cata[a.k] ?? ''), l.cata.gusto ?? '', ...CANALES.map((c) => l.instrumental.canales[c] ?? ''), l.instrumental.a420 ?? '', l.notas]);
  descargar('lotes_cafehuila.csv', aCSV([cab, ...filas]), 'text/csv');
});
