// «Su taza»: a qué sabrá su café, si le va a gustar, cómo servirlo, frente al mundo y paisaje sonoro.
import { montar } from '../layout.js';
import { $, h, s, clear, fmt } from '../util.js';
import { llenarSelect } from '../forms.js';
import { cargarOpcional } from '../store.js';
import { FAMILIAS, VARIEDADES, PROCESOS, TUESTES } from '../model.js';
import { CAFES_PANEL, ATRIBUTOS_PANEL, NOTAS_PANEL } from '../experiencias-panel.js';
import {
  aQueSabra, perfilPanel, parecidos, NOTAS_FAMILIA, gustoPanel, modeloPersonal, gustoPersonal, ranking,
  ejeMundo, comoServirlo, mezclaSonido, FUENTES, MODELO_GUSTO, VARIABLES_GUSTO,
} from '../taza.js';

await montar();
const abierta = await cargarOpcional();
const catas = (abierta?.datos?.experiencias || []).filter((e) => e.puntajes && Number.isFinite(Number(e.puntajes.gusto)));
const personal = modeloPersonal(catas);
const NOMBRE = { dulzor: 'el dulzor', amargor: 'el amargor', aroma: 'el aroma', cuerpo: 'el cuerpo' };

llenarSelect($('#t-origen'), [['etiqueta', 'Un café de mi bolsa (lo que dice la etiqueta)'], ...CAFES_PANEL.map((c) => [c.id, `${c.nombre} (panel de Pitalito)`])], 'etiqueta');
llenarSelect($('#t-variedad'), VARIEDADES.map((v) => [v, v === 'Otra' ? 'Otra o no sé' : v]), 'Castillo');
llenarSelect($('#t-proceso'), PROCESOS.map((p) => [p, p]), 'Lavado (convencional)');
llenarSelect($('#t-tueste'), TUESTES.map((t) => [t, t]), 'Medio');

/** Lo que se sabe del café elegido: perfil, notas, café del panel de referencia y atributos para el gusto. */
function cafeElegido() {
  const origen = $('#t-origen').value;
  const tueste = $('#t-tueste').value;
  if (origen !== 'etiqueta') {
    const c = CAFES_PANEL.find((x) => x.id === origen);
    const vals = perfilPanel(c.id);
    const orden = FAMILIAS.map((f, i) => ({ familia: f, v: vals[i] })).sort((a, b) => b.v - a.v);
    const notas = orden.slice(0, 3).map((o) => ({ familia: o.familia, notas: [...NOTAS_FAMILIA[o.familia]].sort((a, b) => (NOTAS_PANEL[c.id][b] || 0) - (NOTAS_PANEL[c.id][a] || 0)).slice(0, 3) }));
    return { panel: true, c, vals, orden, notas, ref: { id: c.id, nombre: c.nombre, r: 1 }, cercanos: parecidos(vals), atributos: ATRIBUTOS_PANEL[c.id], tueste, maximo: Math.max(...vals) * 1.15, unidad: '% de hojas' };
  }
  const altitud = Number($('#t-altitud').value);
  const r = aQueSabra({ variedad: $('#t-variedad').value, proceso: $('#t-proceso').value, tueste, altitud: Number.isFinite(altitud) && altitud >= 800 && altitud <= 2600 ? altitud : undefined });
  return { panel: false, ...r, atributos: ATRIBUTOS_PANEL[r.ref.id], tueste, maximo: 5, unidad: 'intensidad estimada' };
}

function pintarSabra(x) {
  const cont = clear($('#t-barras'));
  const max = Math.max(...x.vals);
  FAMILIAS.forEach((f, i) => {
    const fill = h('div', { class: 'fill' + (i >= 4 ? ' alt' : '') });
    fill.style.width = Math.min(100, (x.vals[i] / (x.maximo || max)) * 100).toFixed(1) + '%';
    cont.append(h('div', { class: 'bar' }, h('span', { text: f }), h('div', { class: 'track' }, fill), h('b', { text: x.panel ? `${fmt(x.vals[i], 0)} %` : fmt(x.vals[i]) })));
  });
  const notas = clear($('#t-notas'));
  notas.append(h('p', { class: 'small', text: x.panel ? 'Lo que más marcó el panel, por familia:' : 'Notas que puede buscar en la taza:' }));
  for (const n of x.notas) notas.append(h('p', { class: 'fam' }, h('b', { text: `${n.familia}: ` }), n.notas.join(', ').toLowerCase()));
  const r2 = x.cercanos.find((c) => c.id !== x.ref.id);
  $('#t-parecido').textContent = x.panel
    ? `Del panel, el café de perfil más parecido es ${r2.nombre} (correlación ${fmt(r2.r, 2)}).`
    : `Se parece sobre todo a ${x.ref.nombre} del panel de Pitalito (correlación ${fmt(x.ref.r, 2)} entre los perfiles). Las notas salen de lo que el panel marcó en ese café.`;
  $('#t-nota-modelo').textContent = x.panel
    ? 'Perfil medido: porcentaje de las 41 hojas del panel que marcaron cada familia.'
    : (x.medido ? 'Perfil estimado desde la variedad, el proceso, el tueste y la altitud. Esta variedad está entre las que midió el panel.' : 'Perfil estimado desde la variedad, el proceso, el tueste y la altitud. Esta variedad no la midió el panel: el perfil base es una aproximación.');
}

function pintarGusto(x) {
  const gp = gustoPanel(x.atributos);
  const gs = gustoPersonal(x.atributos, personal);
  const k = clear($('#t-cifras'));
  k.append(h('div', { class: 'kpi' }, h('b', { id: 't-gusto-panel', text: `${fmt(gp)} / 9` }), h('span', { text: 'gusto que predice el panel' })));
  k.append(h('div', { class: 'kpi' }, h('b', { id: 't-gusto-suyo', text: gs === null ? '—' : `${fmt(gs)} / 9` }),
    h('span', { text: gs === null ? (abierta ? `para usted: faltan ${3 - personal.n} ${3 - personal.n === 1 ? 'cata' : 'catas'} con gusto global` : 'para usted: ingrese y cate 3 cafés') : `para usted, aprendido de ${personal.n} catas` })));
  k.append(h('div', { class: 'kpi' }, h('b', { text: `± ${fmt(MODELO_GUSTO.deIndividual)}` }), h('span', { text: 'cuánto varía entre personas' })));
  $('#t-gusto-nota').textContent = (x.panel
    ? `Con los atributos que el panel le dio a ${x.c.nombre}. `
    : `Con los atributos del café más parecido del panel (${x.ref.nombre}). `)
    + 'El modelo del panel suma el dulzor, el aroma y el cuerpo y resta el amargor; dejando cada café fuera, acertó la media del panel con un error de 0,22 puntos. Para una persona sola el error es mayor: por eso aprende de sus propias catas.';
  const tb = clear($('#t-ranking tbody'));
  for (const f of ranking(personal)) {
    tb.append(h('tr', { class: (x.panel ? x.c.id : x.ref.id) === f.id ? 'sel' : null },
      h('td', { 'data-l': 'Café', text: f.nombre }),
      h('td', { class: 'num', 'data-l': 'Panel', text: fmt(f.panel) }),
      h('td', { class: 'num', 'data-l': 'Usted', text: f.suyo === null ? '—' : fmt(f.suyo) }),
      h('td', { class: 'num', 'data-l': 'Observado', text: fmt(f.observado) })));
  }
  if (personal.listo) {
    const dif = VARIABLES_GUSTO.map((v) => [v, personal.pesos[v] - MODELO_GUSTO[v]]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
    const p = personal.pesos[dif[0]], q = MODELO_GUSTO[dif[0]];
    const verbo = (w) => (w >= 0 ? 'suma' : 'resta');
    const frase = Math.sign(p) !== Math.sign(q)
      ? `${NOMBRE[dif[0]]} le ${verbo(p)} al gusto, mientras que al panel le ${verbo(q)}`
      : `${NOMBRE[dif[0]]} le ${verbo(p)} ${Math.abs(p) > Math.abs(q) ? 'más' : 'menos'} que al panel`;
    $('#t-pesos').textContent = `Lo que más lo distingue del panel: a usted ${frase}. Con más catas, la predicción se acerca más a usted.`;
  } else {
    $('#t-pesos').textContent = 'Cuando tenga 3 catas con gusto global (en Experiencias, con su cuenta), esta tabla se ordena según usted.';
  }
}

function pintarServir(x) {
  const ul = clear($('#t-servir'));
  for (const c of comoServirlo({ temperatura: $('#t-temp').value, lugar: $('#t-lugar').value, taza: $('#t-taza').value, tueste: x.tueste })) {
    const f = FUENTES[c.f];
    ul.append(h('li', {}, c.t + ' ', h('span', { class: 'fuente' }, '(', f.url ? h('a', { href: f.url, rel: 'noopener', text: f.cita }) : f.cita, ')')));
  }
}

function pintarMundo(x) {
  const svg = clear($('#t-mundo'));
  const { panel, suyo } = ejeMundo(x.vals);
  const pos = x.panel ? panel.find((p) => p.id === x.c.id).x : suyo;
  // el eje se amplía al rango de los cafés, para que se distingan (los extremos siguen siendo cualitativos)
  const todos = [...panel.map((p) => p.x), pos];
  const lo = Math.min(...todos) - 0.06, hi = Math.max(...todos) + 0.06;
  const X = (v) => 60 + ((hi - v) / (hi - lo || 1)) * 520; // lo más frutal a la izquierda
  svg.append(
    s('line', { x1: 50, y1: 120, x2: 590, y2: 120, class: 'eje' }),
    s('text', { x: 50, y: 28, class: 'rot', 'text-anchor': 'start' }, '← Más frutal y floral'),
    s('text', { x: 50, y: 50, class: 'rot chico', 'text-anchor': 'start' }, 'hacia la firma de Etiopía'),
    s('text', { x: 590, y: 28, class: 'rot', 'text-anchor': 'end' }, 'Más tostado y nueces →'),
    s('text', { x: 590, y: 50, class: 'rot chico', 'text-anchor': 'end' }, 'hacia la firma de Brasil e India'));
  const ordenados = [...panel].sort((a, b) => a.x - b.x);
  ordenados.forEach((p, i) => {
    const cx = X(p.x);
    svg.append(s('circle', { cx, cy: 120, r: 7, class: 'pan' }, s('title', {}, `${p.nombre} (panel de Pitalito)`)));
    const arriba = i % 2 === 0;
    svg.append(s('text', { x: cx, y: arriba ? (i % 4 === 0 ? 96 : 78) : (i % 4 === 1 ? 148 : 166), class: 'rot chico', 'text-anchor': 'middle' }, p.id));
  });
  svg.append(s('circle', { cx: X(pos), cy: 120, r: 11, class: 'suyo' }, s('title', {}, 'Su café')));
  svg.append(s('text', { x: X(pos), y: 196, class: 'rot', 'text-anchor': 'middle' }, 'Su café'));
  svg.append(s('text', { x: 320, y: 226, class: 'rot chico', 'text-anchor': 'middle' }, 'Puntos: los seis cafés del panel de Pitalito (G, BRN, BR, CAT, MH, PAP)'));
  const media = panel.reduce((t, p) => t + p.x, 0) / panel.length;
  const lado = pos > media + 0.03 ? 'más hacia lo frutal y floral que el promedio de Pitalito' : pos < media - 0.03 ? 'más hacia lo tostado y las nueces que el promedio de Pitalito' : 'cerca del promedio de Pitalito';
  const ul = clear($('#t-mundo-texto'));
  const cita = (k) => h('a', { href: FUENTES[k].url, rel: 'noopener', text: FUENTES[k].cita });
  ul.append(
    h('li', {}, `Su café queda ${lado}. Los seis cafés del panel son más tostados que frutales; el eje está ampliado para distinguirlos.`),
    h('li', {}, 'Entre seis orígenes, Etiopía se distinguió por los terpenos, Colombia por los compuestos azufrados y Brasil e India por los tiazoles, en el polvo y en la bebida (', cita('yener'), ').'),
    h('li', {}, 'La cetona de frambuesa, de olor dulce-frutal, caracterizó el café etíope recién preparado, sobre todo en tueste claro (', cita('akiyama'), ').'),
    h('li', {}, 'El léxico de sabores del café que se usa en el mundo empezó con 13 cafés de Pitalito, Colombia; de ahí salieron sus primeros 74 atributos (', cita('chambers'), ').'),
    h('li', { class: 'muted' }, 'El eje es una lectura aproximada: las firmas químicas se traducen a familias de sabor, y no compara contra un panel de otros países.'));
}

// ---------- sonido (Web Audio, se genera en el navegador; no descarga nada) ----------
let audio = null;
function pararSonido(mensaje = 'Detenido.') {
  if (audio) { try { audio.ctx.close(); } catch { /* ya cerrado */ } clearTimeout(audio.fin); clearInterval(audio.ciclo); audio = null; }
  $('#t-son-parar').disabled = true;
  $('#t-son-estado').textContent = mensaje;
}
function sonar(modo) {
  pararSonido('');
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) { $('#t-son-estado').textContent = 'Este navegador no puede generar sonido.'; return; }
  const x = cafeElegido();
  const agudo = mezclaSonido(x.vals, modo);
  const ctx = new Ctx();
  const salida = ctx.createGain(); salida.gain.value = 0.18; salida.connect(ctx.destination);
  // agudo: notas cortas tipo piano (Do mayor, registro alto); grave: notas largas tipo metal (registro bajo, filtradas)
  const AGUDAS = [523.25, 659.25, 783.99, 1046.5, 880, 698.46];
  const GRAVES = [65.41, 82.41, 98, 73.42];
  let paso = 0;
  const nota = () => {
    const t = ctx.currentTime;
    if (Math.random() < agudo) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'triangle'; o.frequency.value = AGUDAS[paso % AGUDAS.length];
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
      o.connect(g).connect(salida); o.start(t); o.stop(t + 1.3);
    } else {
      const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = GRAVES[paso % GRAVES.length];
      f.type = 'lowpass'; f.frequency.value = 420;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.45, t + 0.35); g.gain.linearRampToValueAtTime(0.0001, t + 2.2);
      o.connect(f).connect(g).connect(salida); o.start(t); o.stop(t + 2.3);
    }
    paso += 1;
  };
  nota();
  audio = { ctx, ciclo: setInterval(nota, 650), fin: setTimeout(() => pararSonido('Terminó (90 s). Anote en su cata si notó algún cambio.'), 90000) };
  $('#t-son-parar').disabled = false;
  const txt = { acorde: `acorde con su café: ${Math.round(agudo * 100)} % de notas agudas y suaves, el resto graves`, dulce: 'para realzar el dulzor: notas agudas y suaves', amargo: 'para realzar lo amargo y tostado: notas graves y metálicas' }[modo];
  $('#t-son-estado').textContent = `Sonando ${txt}. Dura 90 segundos; tome el sorbo mientras suena.`;
}
$('#t-son-acorde').addEventListener('click', () => sonar('acorde'));
$('#t-son-dulce').addEventListener('click', () => sonar('dulce'));
$('#t-son-amargo').addEventListener('click', () => sonar('amargo'));
$('#t-son-parar').addEventListener('click', () => pararSonido());
addEventListener('pagehide', () => pararSonido(''));

// ---------- fuentes ----------
const fu = clear($('#t-fuentes'));
fu.append(
  h('li', { text: '¿A qué sabrá? y ¿me va a gustar?: panel de 41 personas (21 catadores y 20 consumidores) que cató seis cafés de Pitalito con un protocolo RATA, 246 hojas. Modelo mixto del gusto global con dulzor, amargor, aroma y cuerpo.' }),
  ...['chapko', 'bravo', 'vandoorn', 'yeager', 'akiyama', 'yener', 'chambers', 'crisinel', 'wang'].map((k) => h('li', {}, h('a', { href: FUENTES[k].url, rel: 'noopener', text: FUENTES[k].cita }))));

function pintarTodo() {
  const x = cafeElegido();
  $('#t-etiqueta').classList.toggle('hidden', x.panel);
  pintarSabra(x); pintarGusto(x); pintarServir(x); pintarMundo(x);
}
for (const id of ['t-origen', 't-variedad', 't-proceso', 't-tueste', 't-temp', 't-lugar', 't-taza']) $('#' + id).addEventListener('change', pintarTodo);
$('#t-altitud').addEventListener('input', pintarTodo);
$('#form-taza').addEventListener('submit', (ev) => ev.preventDefault());
pintarTodo();
