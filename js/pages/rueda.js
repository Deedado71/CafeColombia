import { montar } from '../layout.js';
import { $, h, clear, aviso, aCSV, descargar } from '../util.js';
import { cargar, guardar, normalizarNota } from '../store.js';
import { FAMILIAS, BASE, perfilLote } from '../model.js';
import { llenarSelect, val } from '../forms.js';
import { dibujarRueda } from '../wheel.js';

await montar({ privada: true });
const { sesion, datos } = await cargar();
const estado = $('#estado');
llenarSelect($('#n-familia'), FAMILIAS);
const lotes = [...datos.lotes].sort((a, b) => String(b.fechaCosecha || '').localeCompare(String(a.fechaCosecha || '')));
llenarSelect($('#sel-lote'), lotes.length ? lotes.map((l) => [l.id, l.codigo]) : [['', 'Sin lotes: perfil base de Bourbon']]);

function pintar() {
  const l = lotes.find((x) => x.id === $('#sel-lote').value);
  const vals = l ? perfilLote(l, datos.fincas.find((f) => f.id === l.fincaId)).vals : BASE.Bourbon;
  dibujarRueda($('#rueda'), vals, datos.notas);
  const cont = clear($('#lista-notas'));
  if (!datos.notas.length) { cont.append(h('p', { class: 'muted', text: 'Aún no hay notas. Cada nota agranda el anillo exterior de la rueda.' })); return; }
  for (const n of datos.notas) {
    cont.append(h('div', { class: 'row spread' },
      h('div', {}, h('b', { text: n.nombre }), ' ', h('span', { class: 'tag', text: n.familia }),
        h('div', { class: 'muted', text: [n.referencia && 'Ref.: ' + n.referencia, n.recuerdo && 'Recuerdo: ' + n.recuerdo, n.lugar && 'Lugar: ' + n.lugar].filter(Boolean).join(' · ') })),
      h('button', { class: 'btn ghost', type: 'button', text: 'Quitar', onclick: async () => { datos.notas = datos.notas.filter((x) => x.id !== n.id); await guardar(sesion, datos); pintar(); } })));
  }
}

$('#sel-lote').addEventListener('change', pintar);
$('#form-nota').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  try {
    if (datos.notas.length >= 500) throw new RangeError('Máximo 500 notas por cuenta');
    const n = normalizarNota({ nombre: val('n-nombre'), familia: val('n-familia'), referencia: val('n-ref'), recuerdo: val('n-recuerdo'), lugar: val('n-lugar') });
    datos.notas.push(n);
    await guardar(sesion, datos);
    for (const id of ['n-nombre', 'n-ref', 'n-recuerdo', 'n-lugar']) $('#' + id).value = '';
    aviso(estado, 'ok', `Nota «${n.nombre}» agregada.`);
    pintar();
  } catch (e) { aviso(estado, 'bad', e.message); }
});
$('#btn-csv').addEventListener('click', () => {
  descargar('notas_rueda_cafehuila.csv', aCSV([['nombre', 'familia', 'referencia', 'recuerdo', 'lugar', 'fecha'], ...datos.notas.map((n) => [n.nombre, n.familia, n.referencia, n.recuerdo, n.lugar, n.fecha])]), 'text/csv');
});
pintar();
