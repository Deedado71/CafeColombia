import { montar } from '../layout.js';
import { $, h, clear, fmt, aviso, numero } from '../util.js';
import { cargar } from '../store.js';
import { VARIEDADES, PROCESOS, TUESTES, CANALES, NOMBRE_CANAL, perfilPorFinca, perfilInstrumental, instrumentalCompleto, dominante, indiceGusto, BASE_MEDIDA } from '../model.js';
import { campoNum, campoSelect, val } from '../forms.js';
import { barrasFamilias } from '../charts.js';

await montar({ privada: true });
const { datos } = await cargar();
const estado = $('#estado');
const altDefecto = datos.fincas.find((f) => Number.isFinite(f.altitud))?.altitud ?? 1700;

$('#g-pred').append(
  campoSelect('p-variedad', 'Variedad', VARIEDADES, VARIEDADES[0]),
  campoSelect('p-proceso', 'Proceso', PROCESOS, PROCESOS[0]),
  campoSelect('p-tueste', 'Tueste', TUESTES, 'Medio'),
  campoNum('p-altitud', 'Altitud (m s. n. m.)', { min: 800, max: 2600, step: 10, valor: altDefecto }),
);
$('#g-ins').append(
  ...CANALES.map((c, i) => campoNum('ch-' + i, `${c} (${NOMBRE_CANAL[c]}, mV)`, { min: -200, max: 200, step: 0.001 })),
  campoNum('in-a420', 'Absorbancia a 420 nm', { min: 0, max: 3, step: 0.001 }),
);

function calcular() {
  clear(estado);
  let alt, canales, a420;
  try {
    alt = numero(val('p-altitud'), 800, 2600, 'Altitud') ?? 1700;
    canales = Object.fromEntries(CANALES.map((c, i) => [c, numero(val('ch-' + i), -200, 200, c)]));
    a420 = numero(val('in-a420'), 0, 3, 'A420');
  } catch (e) { aviso(estado, 'bad', e.message); return; }
  const entrada = { variedad: val('p-variedad'), proceso: val('p-proceso'), tueste: val('p-tueste'), altitud: alt };
  const usarIns = instrumentalCompleto(canales);
  const vals = usarIns ? perfilInstrumental(canales, a420) : perfilPorFinca(entrada);
  if (!usarIns && Number.isFinite(a420)) aviso(estado, 'warn', 'La absorbancia a 420 nm sola no predice el perfil (R² negativo dejando un café fuera con n = 6): ingrésela junto con los ocho canales.');
  $('#modo').textContent = usarIns ? 'Modo: modelo instrumental (PLS, exploratorio)' : 'Modo: estimado por variedad, proceso, tueste y altitud' + (BASE_MEDIDA.includes(entrada.variedad) ? '' : ' · la base de esta variedad es aproximada');
  barrasFamilias($('#barras'), vals, 5);
  $('#dominante').textContent = 'Familia dominante: ' + dominante(vals);
  const ig = indiceGusto(vals, alt, entrada.tueste);
  $('#indice').textContent = `Índice de gusto orientativo: ${fmt(ig.indice)} / 10 · equivalente SCA lineal ${fmt(ig.sca, 2)} (no validado)`;

  // optimización por enumeración del espacio de decisiones (proceso × tueste)
  const esc = [];
  for (const proceso of PROCESOS) for (const tueste of TUESTES) {
    const v = perfilPorFinca({ ...entrada, proceso, tueste });
    esc.push({ proceso, tueste, dom: dominante(v), ...indiceGusto(v, alt, tueste) });
  }
  esc.sort((a, b) => b.indice - a.indice);
  const tbody = clear($('#tabla-esc tbody'));
  esc.slice(0, 6).forEach((e, i) => tbody.append(h('tr', {},
    h('td', { 'data-l': '#', text: String(i + 1) }), h('td', { 'data-l': 'Proceso', text: e.proceso }), h('td', { 'data-l': 'Tueste', text: e.tueste }),
    h('td', { 'data-l': 'Dominante', text: e.dom }), h('td', { class: 'num', 'data-l': 'Índice', text: fmt(e.indice) }), h('td', { class: 'num', 'data-l': 'SCA lineal', text: fmt(e.sca, 2) }))));
}
$('#form-pred').addEventListener('input', calcular);
$('#form-pred').addEventListener('submit', (ev) => ev.preventDefault());
calcular();
