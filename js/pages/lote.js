import { montar } from '../layout.js';
import { $, h, clear, fmt, aviso, hashId, hoy } from '../util.js';
import { cargar, guardar, normalizarLote, FERMENTACIONES, SECADOS, INOCULACIONES } from '../store.js';
import { VARIEDADES, PROCESOS, TUESTES, ATRIBUTOS, CANALES, NOMBRE_CANAL, FAMILIAS, perfilLote, dominante, indiceGusto, etapasHechas, ETAPAS, alertas, BASE_MEDIDA } from '../model.js';
import { campoNum, campoTexto, campoSelect, val } from '../forms.js';
import { barrasFamilias } from '../charts.js';

await montar({ privada: true });
const { sesion, datos } = await cargar();
const estado = $('#estado');
const id = hashId('lote');
const existente = id ? datos.lotes.find((l) => l.id === id) : null;
if (id && !existente) aviso(estado, 'bad', 'No se encontró ese lote en su cuenta.');
const l = existente || { fermentacion: {}, secado: {}, tueste: {}, cata: { familias: {} }, instrumental: { canales: {} } };
$('#titulo').textContent = existente ? existente.codigo : 'Nuevo lote';
let loteId = existente?.id || null;

// ---------- construir el formulario ----------
$('#g-id').append(
  campoTexto('l-codigo', 'Código o nombre del lote', { valor: l.codigo, max: 40 }),
  campoSelect('l-finca', 'Finca', [['', 'Sin finca'], ...datos.fincas.map((f) => [f.id, f.nombre])], l.fincaId || datos.fincas[0]?.id || ''),
  campoSelect('l-variedad', 'Variedad', VARIEDADES, l.variedad || VARIEDADES[0]),
  campoSelect('l-proceso', 'Proceso de beneficio', PROCESOS, l.proceso || PROCESOS[0]),
  campoTexto('l-cosecha', 'Fecha de cosecha', { valor: l.fechaCosecha || hoy(), tipo: 'date', max: 10 }),
  campoNum('l-kg', 'Kilos de cereza', { min: 0, max: 100000, valor: l.kgCereza }),
  campoSelect('l-inoculacion', 'Biofertilización del lote', INOCULACIONES, l.inoculacion || ''),
  campoTexto('l-cepa', 'Cepa o producto (opcional)', { valor: l.cepa, max: 60, placeholder: 'Azospirillum, consorcio nativo…' }),
);
$('#g-fer').append(
  campoSelect('fe-tipo', 'Tipo', FERMENTACIONES, l.fermentacion.tipo || ''),
  campoNum('fe-horas', 'Horas', { min: 0, max: 240, valor: l.fermentacion.horas }),
  campoNum('fe-temp', 'Temperatura máxima (°C)', { min: 0, max: 60, valor: l.fermentacion.temp }),
  campoNum('fe-ph', 'pH final', { min: 2, max: 8, valor: l.fermentacion.ph }),
);
$('#g-sec').append(
  campoSelect('se-metodo', 'Método', SECADOS, l.secado.metodo || ''),
  campoNum('se-dias', 'Días', { min: 0, max: 60, valor: l.secado.dias }),
  campoNum('se-temp', 'Temperatura máxima (°C)', { min: 0, max: 80, valor: l.secado.temp }),
  campoNum('se-humedad', 'Humedad final (%)', { min: 5, max: 25, valor: l.secado.humedad, ayuda: 'Rango comercial: 10–12 %' }),
);
$('#g-tue').append(
  campoSelect('tu-nivel', 'Nivel de tueste', ['', ...TUESTES], l.tueste.nivel || ''),
  campoTexto('tu-fecha', 'Fecha de tueste', { valor: l.tueste.fecha || '', tipo: 'date', max: 10 }),
);
$('#g-cata').append(
  campoTexto('ca-fecha', 'Fecha de cata', { valor: l.cata.fecha || '', tipo: 'date', max: 10 }),
  campoNum('ca-catadores', 'Número de catadores', { min: 1, max: 500, step: 1, valor: l.cata.catadores }),
  ...ATRIBUTOS.map((a) => campoNum('ca-' + a.k, a.n, { min: 1, max: 9, step: 0.1, valor: l.cata[a.k] })),
  campoNum('ca-gusto', 'Gusto global', { min: 1, max: 9, step: 0.1, valor: l.cata.gusto }),
  campoTexto('ca-palabra', 'Palabra que lo describe', { valor: l.cata.palabra, max: 40 }),
  campoTexto('ca-recuerdo', 'Recuerdo que evoca', { valor: l.cata.recuerdo, max: 200 }),
);
$('#g-fam').append(...FAMILIAS.map((f, i) => campoNum('fa-' + i, f, { min: 0, max: 9, step: 0.01, valor: l.cata.familias?.[f] })));
$('#g-ins').append(
  ...CANALES.map((c, i) => campoNum('ch-' + i, `${c} (${NOMBRE_CANAL[c]}, mV)`, { min: -200, max: 200, step: 0.001, valor: l.instrumental.canales?.[c] })),
  campoNum('in-a420', 'Absorbancia a 420 nm', { min: 0, max: 3, step: 0.001, valor: l.instrumental.a420 }),
);
$('#l-notas').value = l.notas || '';

function leerForm() {
  return {
    id: loteId,
    codigo: val('l-codigo'), fincaId: val('l-finca'), variedad: val('l-variedad'), proceso: val('l-proceso'), fechaCosecha: val('l-cosecha'), kgCereza: val('l-kg'), inoculacion: val('l-inoculacion'), cepa: val('l-cepa'),
    fermentacion: { tipo: val('fe-tipo'), horas: val('fe-horas'), temp: val('fe-temp'), ph: val('fe-ph') },
    secado: { metodo: val('se-metodo'), dias: val('se-dias'), temp: val('se-temp'), humedad: val('se-humedad') },
    tueste: { nivel: val('tu-nivel'), fecha: val('tu-fecha') },
    cata: {
      fecha: val('ca-fecha'), catadores: val('ca-catadores'), gusto: val('ca-gusto'), palabra: val('ca-palabra'), recuerdo: val('ca-recuerdo'),
      ...Object.fromEntries(ATRIBUTOS.map((a) => [a.k, val('ca-' + a.k)])),
      familias: Object.fromEntries(FAMILIAS.map((f, i) => [f, val('fa-' + i)])),
    },
    instrumental: { canales: Object.fromEntries(CANALES.map((c, i) => [c, val('ch-' + i)])), a420: val('in-a420') },
    notas: $('#l-notas').value,
  };
}

function actualizar() {
  let lote;
  try { lote = normalizarLote({ ...leerForm(), codigo: val('l-codigo') || 'borrador' }, datos.fincas); } catch (e) { aviso(estado, 'warn', e.message); return; }
  const finca = datos.fincas.find((f) => f.id === lote.fincaId);
  const p = perfilLote(lote, finca);
  $('#modo').textContent = 'Modo: ' + p.modo + (p.modo.startsWith('estimado') && !BASE_MEDIDA.includes(lote.variedad) ? ' · la base de esta variedad es aproximada' : '');
  barrasFamilias($('#barras'), p.vals, 5);
  $('#dominante').textContent = 'Familia dominante: ' + dominante(p.vals);
  const ig = indiceGusto(p.vals, finca?.altitud, lote.tueste.nivel);
  $('#indice').textContent = `Índice de gusto orientativo: ${fmt(ig.indice)} / 10 · equivalente SCA lineal ${fmt(ig.sca, 2)} (no validado)`;
  const et = etapasHechas(lote);
  clear($('#etapas')).append(...ETAPAS.map((e, i) => h('li', { class: et[i] ? 'done' : '', text: e })));
  const al = alertas(lote, finca);
  clear($('#alertas')).append(...(al.length ? al.map((a) => h('div', { class: 'msg ' + (a.nivel === 'info' ? 'warn' : a.nivel), text: `${a.etapa}: ${a.texto}` })) : [h('p', { class: 'muted', text: 'Sin alertas.' })]));
}
$('#form-lote').addEventListener('input', actualizar);
actualizar();

$('#form-lote').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  try {
    const lote = normalizarLote(leerForm(), datos.fincas);
    const i = datos.lotes.findIndex((x) => x.id === lote.id);
    if (i >= 0) datos.lotes[i] = lote; else datos.lotes.push(lote);
    await guardar(sesion, datos);
    aviso(estado, 'ok', `Lote «${lote.codigo}» guardado.`);
    if (!loteId) history.replaceState(null, '', `lote.html#lote-${lote.id}`);
    loteId = lote.id;
    $('#titulo').textContent = lote.codigo;
    $('#btn-borrar').classList.remove('hidden');
  } catch (e) { aviso(estado, 'bad', e.message); }
});

const borrar = $('#btn-borrar');
if (loteId) borrar.classList.remove('hidden');
let confirmar = false;
borrar.addEventListener('click', async () => {
  if (!confirmar) { confirmar = true; borrar.textContent = 'Confirmar: borrar este lote'; return; }
  datos.lotes = datos.lotes.filter((x) => x.id !== loteId);
  await guardar(sesion, datos);
  location.replace('lotes.html');
});
