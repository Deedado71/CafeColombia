import { montar } from '../layout.js';
import { $, h, clear, fmt, aviso } from '../util.js';
import { cargar, guardar, normalizarFinca, EXPOSICIONES, SUELOS, ARBOLES_SOMBRA, COBERTURAS } from '../store.js';
import { llenarSelect, val } from '../forms.js';

await montar({ privada: true });
const { sesion, datos } = await cargar();
const estado = $('#estado');
let editando = null;

llenarSelect($('#f-exposicion'), EXPOSICIONES);
llenarSelect($('#f-suelo'), SUELOS);
llenarSelect($('#f-arbolSombra'), ARBOLES_SOMBRA);
llenarSelect($('#f-cobertura'), COBERTURAS);

const CAMPOS = ['nombre', 'vereda', 'municipio', 'altitud', 'area', 'sombra', 'exposicion', 'suelo', 'arbolSombra', 'cobertura', 'sueloFecha', 'sueloPh', 'sueloMO', 'notas'];

function cargarForm(f) {
  editando = f ? f.id : null;
  for (const c of CAMPOS) $('#f-' + c).value = f?.[c] ?? (c === 'municipio' ? datos.perfil?.municipio || '' : '');
  $('#form-titulo').textContent = f ? `Editar ${f.nombre}` : 'Nueva finca';
  $('#btn-cancelar').classList.toggle('hidden', !f);
}

function pintar() {
  const cont = clear($('#lista-fincas'));
  if (!datos.fincas.length) { cont.append(h('p', { class: 'muted', text: 'Aún no hay fincas.' })); return; }
  for (const f of datos.fincas) {
    const n = datos.lotes.filter((l) => l.fincaId === f.id).length;
    let confirmar = false;
    const borrar = h('button', { class: 'btn ghost', type: 'button', text: 'Borrar' });
    borrar.addEventListener('click', async () => {
      if (!confirmar) { confirmar = true; borrar.textContent = n ? `Confirmar (desvincula ${n} lotes)` : 'Confirmar borrado'; return; }
      datos.fincas = datos.fincas.filter((x) => x.id !== f.id);
      datos.lotes.forEach((l) => { if (l.fincaId === f.id) l.fincaId = null; });
      await guardar(sesion, datos);
      aviso(estado, 'ok', 'Finca borrada.');
      pintar();
    });
    cont.append(h('div', { class: 'card' },
      h('h3', { text: f.nombre }),
      h('p', { class: 'muted', text: [f.vereda, f.municipio].filter(Boolean).join(', ') || 'Sin ubicación' }),
      h('div', { class: 'row' },
        h('span', { class: 'tag', text: Number.isFinite(f.altitud) ? `${fmt(f.altitud, 0)} m` : 'sin altitud' }),
        Number.isFinite(f.sombra) ? h('span', { class: 'tag', text: `sombra ${fmt(f.sombra, 0)} %` }) : null,
        f.exposicion ? h('span', { class: 'tag', text: f.exposicion }) : null,
        f.suelo ? h('span', { class: 'tag', text: f.suelo }) : null,
        f.arbolSombra ? h('span', { class: 'tag', text: f.arbolSombra }) : null,
        f.cobertura && f.cobertura !== 'Ninguna' ? h('span', { class: 'tag', text: 'cobertura ' + f.cobertura.toLowerCase() }) : null,
        f.sueloFecha ? h('span', { class: 'tag ok', text: 'análisis de suelo ' + f.sueloFecha }) : h('span', { class: 'tag warn', text: 'sin análisis de suelo' }),
        h('span', { class: 'tag ok', text: `${n} ${n === 1 ? 'lote' : 'lotes'}` })),
      h('div', { class: 'row' }, h('button', { class: 'btn ghost', type: 'button', text: 'Editar', onclick: () => cargarForm(f) }), borrar)));
  }
}

$('#btn-cancelar').addEventListener('click', () => cargarForm(null));
$('#form-finca').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  try {
    const entrada = Object.fromEntries(CAMPOS.map((c) => [c, val('f-' + c)]));
    if (editando) entrada.id = editando;
    const f = normalizarFinca(entrada);
    const i = datos.fincas.findIndex((x) => x.id === f.id);
    if (i >= 0) datos.fincas[i] = f; else datos.fincas.push(f);
    await guardar(sesion, datos);
    aviso(estado, 'ok', `Finca «${f.nombre}» guardada.`);
    cargarForm(null);
    pintar();
  } catch (e) { aviso(estado, 'bad', e.message); }
});

cargarForm(null);
pintar();
