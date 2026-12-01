// Experiencias por café y marca: el ciclo completo.
// El caficultor publica su café, los expertos lo catan, los consumidores cuentan cómo les fue y el
// caficultor recibe todo en su panel. Las voces del panel RATA de Pitalito son las primeras.
import { montar } from '../layout.js';
import { $, h, clear, fmt, aviso, aCSV, descargar } from '../util.js';
import { cargarOpcional, guardar, normalizarCafe, normalizarExperiencia, ROLES, ROLES_POR_TIPO, FAMILIAS_REGISTRO, COMPRA, ATRIBUTOS_CATA, NOTAS_HOJA, SENTIDOS, DEFECTOS, NIVELES_DEFECTO, terminos } from '../store.js';
import { llenarSelect, val } from '../forms.js';
import { VOCES_PANEL, PANEL_INFO } from '../experiencias-panel.js';
import { AUTOCTONA } from '../wheel.js';
import { armarRueda, masMarcados, dibujarRuedaCompleta } from '../rueda-completa.js';
import { compartirExperiencia, publicarCafe } from '../nube.js';
import { cargarCompartido, catalogo as armarCatalogo, resumenCafe, media } from '../ciclo.js';

await montar();
const abierta = await cargarOpcional();
const sesion = abierta?.sesion || null;
const datos = abierta?.datos || null;
const tipo = sesion ? (sesion.tipo || datos?.perfil?.tipo || 'caficultor') : null;
const estado = $('#estado');
// lo publicado en Voz de Origen; null mientras carga
let compartido = null;
const compartidas = () => compartido?.experiencias || [];
const compartidasDe = (id) => compartidas().filter((x) => x.cafe === id);
const catalogo = () => armarCatalogo(datos, compartido);

const ROL = Object.fromEntries(ROLES.map(([k, t, g]) => [k, { t, g }]));
const DEFECTO = Object.fromEntries(DEFECTOS);
const NIVEL = Object.fromEntries(NIVELES_DEFECTO);
const GRUPO_CORTO = { expertos: 'exp.', consumidores: 'cons.', productores: 'prod.' };
const textoSentidos = (x) => SENTIDOS.filter(([k]) => x?.[k]?.length).map(([k, t]) => `${t}: ${x[k].join(', ')}`).join(' · ');
const textoDefectos = (x) => Object.entries(x || {}).map(([k, v]) => `${(DEFECTO[k] || k).toLowerCase()} (${NIVEL[v] || v})`).join(', ');
const GRUPOS = [['todas', 'Todas'], ['productores', 'Productores'], ['expertos', 'Expertos'], ['consumidores', 'Consumidores']];
// Las 31 notas de la hoja de cata más la capa autóctona: para marcar si una palabra ya está en la rueda.
const EN_RUEDA = new Set([...NOTAS_HOJA, ...Object.values(AUTOCTONA).flat()].map((t) => t.toLowerCase()));

// ---------- ruedas ----------
function partirNombre(nombre) {
  const w = nombre.split(/\s+/);
  const k = Math.ceil(w.length / 2);
  return [w.slice(0, k).join(' ').slice(0, 16), w.slice(k).join(' ').slice(0, 16)];
}
const NOTA_RUEDA = 'Cada rueda tiene su propia escala: el descriptor más marcado en este café tiene el color más fuerte y lo que nadie marcó queda en gris. El número es el porcentaje de hojas del panel que lo marcaron. Los de esencia colombiana, la panela y lo quemado se cuentan en las palabras y los recuerdos. Un punto (•) indica que hay registros suyos o compartidos en Voz de Origen; los segmentos punteados son descriptores nuevos que llegaron por las experiencias.';
function pintarRueda(svg, lista, nota, rueda, titulo) {
  dibujarRuedaCompleta(svg, rueda, titulo);
  const top = clear(lista);
  const marcados = masMarcados(rueda);
  if (!marcados.length) top.append(h('li', { class: 'muted', text: 'Este café no pasó por el panel: su rueda se arma con los registros y las catas.' }));
  for (const d of marcados) top.append(h('li', {}, h('span', {}, h('b', { text: d.nombre }), ' · ', d.fam.toLowerCase()), h('span', { text: fmt(d.pct, 0) + ' %' })));
  const nuevos = rueda.flatMap((c) => c.familias.flatMap((f) => f.desc.filter((d) => d.nuevo).map((d) => d.nombre)));
  nota.textContent = NOTA_RUEDA + (nuevos.length ? ` Nuevos en esta rueda: ${nuevos.join(', ')}.` : '');
}

/** Voces de un café: panel (anónimas), registros de esta cuenta y lo publicado, en un mismo formato. */
function voces(cafe) {
  const out = [];
  if (cafe.delPanel) {
    for (const v of VOCES_PANEL.filter((x) => x.c === cafe.codigo)) {
      out.push({ grupo: v.rol === 'catador' ? 'expertos' : 'consumidores', quien: v.rol === 'catador' ? 'Catador básico' : 'Consumidor', fuente: `Participante ${v.n} · panel RATA`, palabra: v.p, recuerdo: v.r, gusto: v.g, disfruto: v.d, compraria: v.b, propia: null });
    }
  }
  const mias = (datos?.experiencias || []).filter((x) => x.cafe === cafe.id);
  for (const e of mias) {
    out.push({ ...e, grupo: ROL[e.rol].g, quien: ROL[e.rol].t, fuente: [e.alias || 'Sin nombre', e.donde, e.fecha, e.nube ? 'compartida' : ''].filter(Boolean).join(' · '), propia: e });
  }
  const ya = new Set(mias.map((e) => e.nube).filter(Boolean));
  for (const x of compartidasDe(cafe.id).filter((x) => !ya.has(x.id))) {
    out.push({ ...x, grupo: ROL[x.rol].g, quien: ROL[x.rol].t, fuente: [x.alias || 'Anónimo', x.donde, x.fecha, 'Voz de Origen'].filter(Boolean).join(' · '), propia: null, comunidad: true });
  }
  return out;
}

function kpi(valor, etiqueta) { return h('div', { class: 'kpi' }, h('b', { text: valor }), h('span', { text: etiqueta })); }

function pintarCatalogo() {
  const lista = catalogo();
  const propias = datos?.experiencias?.length || 0;
  clear($('#kpis')).append(
    kpi(String(lista.length), lista.length === 1 ? 'café' : 'cafés y marcas'),
    kpi(String(PANEL_INFO.participantes), 'participantes del panel'),
    kpi(String(VOCES_PANEL.filter((v) => v.r).length), 'recuerdos del panel'),
    kpi(compartido ? String(compartidas().length) : '…', compartidas().length === 1 ? 'experiencia compartida' : 'experiencias compartidas'),
    kpi(String(propias), propias === 1 ? 'registro suyo' : 'registros suyos'));
  pintarRueda($('#rueda-general'), $('#top-general'), $('#nota-general'), armarRueda(null, [...(datos?.experiencias || []), ...compartidas()]), ['Rueda general', 'de Pitalito']);
  const cont = clear($('#cafes'));
  for (const c of lista) {
    const vs = voces(c);
    const r = resumenCafe(c, compartidas(), datos?.experiencias || []);
    const recuerdo = vs.find((v) => v.recuerdo && v.recuerdo.length > 12)?.recuerdo;
    const meta = [c.marca, c.variedad, c.proceso, c.origen].filter(Boolean).join(' · ');
    const etiqueta = c.comunidad ? 'de la comunidad' : c.propio ? (c.aprobado ? 'suyo · publicado' : c.publicado ? 'suyo · en revisión' : 'suyo') : null;
    cont.append(h('a', { class: 'card cafe-card', href: `experiencias.html#cafe-${c.id}` },
      h('h3', { text: c.nombre }),
      h('p', { class: 'muted', text: meta || 'Sin datos de origen' }),
      h('div', { class: 'row' },
        c.delPanel && c.perfil ? h('span', { class: 'tag', text: 'perfil ' + c.perfil }) : null,
        c.delPanel ? h('span', { class: 'tag ok', text: `gusto ${fmt(c.panel.gusto, 1)} · ${fmt(c.panel.disfruto, 0)} % lo disfrutó` }) : null,
        etiqueta ? h('span', { class: 'tag', text: etiqueta }) : null,
        r.catasTotal ? h('span', { class: 'tag ok', text: `${r.catasTotal} ${r.catasTotal === 1 ? 'cata' : 'catas'}` }) : null,
        h('span', { class: 'tag', text: `${vs.length} ${vs.length === 1 ? 'voz' : 'voces'}` })),
      recuerdo ? h('p', { class: 'cita-corta', text: `«${recuerdo}»` }) : null));
  }
}

function pintarCafe(c) {
  const vs = voces(c);
  const r = resumenCafe(c, compartidas(), datos?.experiencias || []);
  $('#cafe-nombre').textContent = c.nombre;
  $('#cafe-meta').textContent = [c.marca && `Marca ${c.marca}`, c.variedad, c.proceso, c.origen, c.tostador && `tostado por ${c.tostador}`, c.delPanel && c.perfil && `perfil ${c.perfil}`].filter(Boolean).join(' · ');
  const k = clear($('#cafe-kpis'));
  if (c.delPanel) {
    k.append(kpi(fmt(c.panel.gusto, 1), `gusto medio del panel (${c.panel.n} hojas)`), kpi(fmt(c.panel.disfruto, 0) + ' %', 'lo disfrutó'), kpi(fmt(c.panel.compraria, 0) + ' %', 'lo compraría'));
  }
  if (r.gustoExpertos !== null) k.append(kpi(fmt(r.gustoExpertos, 1), `gusto de ${r.expertos} ${r.expertos === 1 ? 'experto' : 'expertos'} en Voz de Origen`));
  if (r.gustoConsumidores !== null) k.append(kpi(fmt(r.gustoConsumidores, 1), `gusto de ${r.consumidores} ${r.consumidores === 1 ? 'consumidor' : 'consumidores'} en Voz de Origen`));
  if (!c.delPanel && r.compraria !== null) k.append(kpi(fmt(r.compraria, 0) + ' %', 'lo compraría'));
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
  if (c.delPanel) filas.push(['Catadores básicos (panel)', c.panel.catador], ['Consumidores (panel)', c.panel.consumidor]);
  for (const [g, t] of GRUPOS.slice(1)) {
    const m = media(vs.filter((v) => !v.delPanel && (v.propia || v.comunidad) && v.grupo === g).map((v) => v.gusto));
    if (m !== null) filas.push([`${t} (Voz de Origen)`, m]);
  }
  if (!filas.length) barras.append(h('p', { class: 'muted', text: 'Sin calificaciones todavía.' }));
  for (const [t, m] of filas) {
    const fill = h('div', { class: 'fill' }); fill.style.width = `${(100 * m) / 9}%`;
    barras.append(h('div', { class: 'bar' }, h('span', { text: t }), h('div', { class: 'track' }, fill), h('b', { text: fmt(m, 1) })));
  }

  // cata de expertos frente al panel
  const mias = (datos?.experiencias || []).filter((e) => e.cafe === c.id && Object.keys(e.puntajes || {}).length);
  const tb = clear($('#tabla-catas tbody'));
  for (const [kAt, nombre] of ATRIBUTOS_CATA) {
    tb.append(h('tr', {},
      h('td', { 'data-l': 'Atributo', text: nombre }),
      h('td', { class: 'num', 'data-l': 'Panel RATA', text: r.panel ? fmt(r.panel[kAt], 1) : '—' }),
      h('td', { class: 'num', 'data-l': 'Expertos', text: fmt(r.puntajesPor.expertos[kAt], 1) }),
      h('td', { class: 'num', 'data-l': 'Consumidores', text: fmt(r.puntajesPor.consumidores[kAt], 1) }),
      h('td', { class: 'num', 'data-l': 'Productores', text: fmt(r.puntajesPor.productores[kAt], 1) }),
      h('td', { class: 'num', 'data-l': 'Sus catas', text: fmt(media(mias.map((e) => e.puntajes[kAt])), 1) })));
  }
  const cp = r.catasPor;
  const partes = [[cp.expertos, 'de expertos'], [cp.consumidores, 'de consumidores'], [cp.productores, 'de productores']].filter(([n]) => n).map(([n, t]) => `${n} ${t}`);
  $('#catas-nota').textContent = (partes.length
    ? `Catas con la hoja del panel (escala de 1 a 9): ${partes.join(', ')}.`
    : 'Todavía no hay catas para este café.') + (c.delPanel ? ' La columna del panel es la media de sus 41 catadores.' : '');
  pintarPercibido(r);

  const propiasCafe = [...(datos?.experiencias || []).filter((e) => e.cafe === c.id), ...compartidasDe(c.id)];
  pintarRueda($('#rueda-cafe'), $('#top-cafe'), $('#nota-cafe'), armarRueda(c.delPanel ? c.codigo : false, propiasCafe), partirNombre(c.nombre));
  pintarPublicar(c);
  pintarVoces(c, vs);
}

// ---------- lo que percibieron las personas, por sentido, y los defectos ----------
function pintarPercibido(r) {
  const caja = clear($('#percibido-sentidos'));
  for (const [k, t, ayuda] of SENTIDOS) {
    const lista = r.sentidos[k];
    const chips = h('div', { class: 'chips' });
    if (!lista.length) chips.append(h('span', { class: 'muted small', text: 'Nada todavía.' }));
    for (const e of lista) {
      const nuevo = !EN_RUEDA.has(e.termino);
      chips.append(h('span', { class: 'chip' + (nuevo ? ' nuevo' : ' en-rueda'), title: nuevo ? 'No está en la rueda' : 'Ya está en la rueda' },
        e.termino, e.n > 1 ? h('b', { text: ' ×' + e.n }) : null, h('small', { text: e.grupos.map((g) => GRUPO_CORTO[g] || g).join(' ') + (nuevo ? ' · nuevo' : '') })));
    }
    caja.append(h('div', {}, h('h4', { text: t }), h('p', { class: 'muted small', text: ayuda }), chips));
  }
  const def = clear($('#percibido-defectos'));
  if (!r.defectos.length) def.append(h('p', { class: 'muted small', text: 'Nadie ha señalado defectos en este café.' }));
  for (const d of r.defectos) {
    const fill = h('div', { class: 'fill' }); fill.style.width = `${(100 * d.intensidad) / 3}%`;
    def.append(h('div', { class: 'bar', title: `${d.n} ${d.n === 1 ? 'persona' : 'personas'}, intensidad media ${fmt(d.intensidad, 1)} de 3` }, h('span', { text: `${d.nombre} (${d.n} ${d.n === 1 ? 'persona' : 'personas'})` }), h('div', { class: 'track' }, fill), h('b', { text: NIVEL[Math.round(d.intensidad)] || '' })));
  }
}

// ---------- publicar un café propio (inicio del ciclo) ----------
function pintarPublicar(c) {
  const caja = $('#caja-publicar');
  caja.classList.toggle('hidden', !(sesion && c.propio));
  if (!(sesion && c.propio)) return;
  const enviado = c.publicado === 'enviado';
  $('#publicar-estado').textContent = c.aprobado
    ? 'Publicado: cualquier persona puede verlo en Voz de Origen y contar su experiencia o catarlo.'
    : enviado ? 'Enviado: está en revisión. Cuando el administrador lo apruebe, aparecerá para todos.'
      : 'Por ahora solo está en este dispositivo. Publíquelo para que expertos y consumidores lo encuentren, lo caten y le cuenten qué les pareció.';
  $('#publicar-form').classList.toggle('hidden', enviado || c.aprobado);
}

$('#btn-publicar').addEventListener('click', async (ev) => {
  const c = actual;
  const boton = ev.currentTarget;
  if (!c?.propio) return;
  if (!$('#p-acepta').checked) { aviso(estado, 'bad', 'Para publicar debe aceptar el tratamiento de datos.'); return; }
  boton.disabled = true;
  try {
    await publicarCafe(c);
    const local = datos.cafes.find((x) => x.id === c.id);
    local.publicado = 'enviado';
    await guardar(sesion, datos);
    aviso(estado, 'ok', `${c.nombre} se envió a Voz de Origen. Se publicará cuando el administrador lo revise.`);
    mostrar(false);
  } catch (e) { aviso(estado, 'bad', `No se pudo enviar: ${e.message}`); } finally { boton.disabled = false; }
});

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
    const cata = v.puntajes && Object.keys(v.puntajes).length
      ? 'Cata: ' + ATRIBUTOS_CATA.filter(([k]) => v.puntajes[k]).map(([k, t]) => `${t.toLowerCase()} ${v.puntajes[k]}`).join(', ') : null;
    const detalle = [
      Number.isFinite(v.gusto) ? `gusto ${fmt(v.gusto, 0)}/9` : null,
      v.disfruto === 'Sí' ? 'lo disfrutó' : v.disfruto === 'No' ? 'no lo disfrutó' : null,
      v.compraria ? `¿lo compraría? ${v.compraria.toLowerCase()}` : null,
      v.analogo ? `se parece a ${v.analogo}` : null,
      v.familia ? `familia ${v.familia.toLowerCase()}` : null,
      Number.isFinite(v.intensidad) ? `intensidad ${fmt(v.intensidad, 0)}/10` : null,
    ].filter(Boolean).join(' · ');
    const borrar = v.propia ? h('button', { class: 'btn ghost', type: 'button', text: v.propia.nube ? 'Borrar de este dispositivo' : 'Borrar' }) : null;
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
    cont.append(h('article', { class: 'voz ' + v.grupo + (v.propia ? ' propia' : '') + (v.comunidad ? ' comunidad' : '') },
      h('p', { class: 'quien' }, h('b', { text: v.quien }), ' · ', v.fuente),
      v.recuerdo ? h('blockquote', { text: v.recuerdo }) : null,
      v.palabra ? h('p', { class: 'palabra' }, 'En una palabra: ', h('b', { text: v.palabra })) : null,
      cata ? h('p', { class: 'small', text: cata }) : null,
      v.notas?.length ? h('p', { class: 'muted small', text: 'Notas: ' + v.notas.join(', ') }) : null,
      textoSentidos(v.sentidos) ? h('p', { class: 'small', text: textoSentidos(v.sentidos) }) : null,
      textoDefectos(v.defectos) ? h('p', { class: 'small', text: 'Defectos: ' + textoDefectos(v.defectos) }) : null,
      detalle ? h('p', { class: 'muted small', text: detalle }) : null,
      borrar));
  }
}

// ---------- formularios ----------
// Cualquier persona puede contar su experiencia y compartirla (queda pendiente de revisión).
// Con cuenta, además, se guarda cifrada en el dispositivo; el rol sale del tipo de cuenta.
// En modo cata el dispositivo pasa de mano en mano: cualquiera puede registrar con su propio rol.
const rolesPermitidos = () => (tipo && !$('#e-modo').checked ? ROLES.filter(([k]) => ROLES_POR_TIPO[tipo].includes(k)) : ROLES);
function llenarRoles() {
  const lista = rolesPermitidos();
  const previo = $('#e-rol').value;
  llenarSelect($('#e-rol'), lista.map(([k, t]) => [k, t]), lista.some(([k]) => k === previo) ? previo : (tipo ? lista[0][0] : 'consumidor'));
}
$('#form-exp').classList.remove('hidden');
llenarRoles();
$('#e-modo').addEventListener('change', llenarRoles);
llenarSelect($('#e-familia'), FAMILIAS_REGISTRO.map((f) => [f, f || '—']));
llenarSelect($('#e-compraria'), COMPRA.map((f) => [f, f || '—']));
if (sesion) {
  $('#form-cafe').classList.remove('hidden');
  $('#caja-exportar').classList.remove('hidden');
  $('#e-con-cuenta').classList.remove('hidden');
  $('#e-alias').value = datos.perfil?.nombre || '';
  llenarSelect($('#c-lote'), [['', 'Ninguno'], ...datos.lotes.map((l) => [l.id, l.codigo])]);
  if (tipo === 'consumidor') $('#form-cafe-titulo').textContent = 'Agregar un café o una marca que probó';
} else {
  $('#caja-ingresar').classList.remove('hidden');
  $('#e-sin-cuenta').classList.remove('hidden');
  $('#e-guardar').textContent = 'Enviar experiencia';
}
// el consentimiento aparece cuando la experiencia va a Voz de Origen
const actualizarAcepta = () => $('#e-acepta-caja').classList.toggle('hidden', Boolean(sesion) && !$('#e-compartir').checked);
$('#e-compartir').addEventListener('change', actualizarAcepta);
actualizarAcepta();

// cata: la hacen las tres clases de cuenta; el rol sale del tipo de cuenta y cada grupo tiene su propia media
const MIN_ATRIBUTOS = tipo === 'experto' ? 5 : 3;
if (sesion) {
  $('#form-cata').classList.remove('hidden');
  const roles = ROLES.filter(([k]) => ROLES_POR_TIPO[tipo].includes(k));
  llenarSelect($('#cata-rol'), roles.map(([k, t]) => [k, t]), roles[0][0]);
  llenarSelect($('#cata-compraria'), COMPRA.map((f) => [f, f || '—']));
  $('#cata-titulo').textContent = tipo === 'experto' ? 'Catar este café' : tipo === 'consumidor' ? 'Catar este café como consumidor' : 'Catar este café como productor';
  $('#cata-ayuda').textContent = tipo === 'experto'
    ? 'Califique de 1 a 9 con la hoja del panel RATA (al menos cinco atributos, incluido el gusto global) y marque hasta 8 notas.'
    : 'No hace falta ser experto: califique de 1 a 9 lo que sepa (al menos tres atributos, incluido el gusto global), marque las notas que reconozca y escriba lo demás con sus palabras. Su cata se resume aparte de la de los expertos.';
  const sen = clear($('#cata-sentidos'));
  for (const [k, t, ayuda] of SENTIDOS) {
    sen.append(h('div', { class: 'field' }, h('label', { for: `cata-s-${k}`, text: `${t}: ${ayuda.toLowerCase()}` }), h('input', { id: `cata-s-${k}`, maxlength: 140, placeholder: k === 'vista' ? 'ámbar rojizo, crema espesa' : k === 'nariz' ? 'guayaba, humo de leña' : k === 'lengua' ? 'panela, salado al final' : 'cremoso, seco en las encías' })));
  }
  const def = clear($('#cata-defectos'));
  for (const [k, t] of DEFECTOS) {
    const sel = h('select', { id: `cata-d-${k}`, 'aria-label': `Intensidad: ${t}`, disabled: true });
    for (const [v, n] of NIVELES_DEFECTO) sel.append(h('option', { value: String(v), text: n }));
    const chk = h('input', { type: 'checkbox', id: `cata-dc-${k}`, value: k });
    chk.addEventListener('change', () => { sel.disabled = !chk.checked; });
    def.append(h('div', { class: 'defecto' }, h('label', { class: 'check', for: `cata-dc-${k}` }, chk, ' ' + t), sel));
  }
  const at = clear($('#cata-atributos'));
  for (const [k, t] of ATRIBUTOS_CATA) {
    at.append(h('div', { class: 'field' }, h('label', { for: `cata-${k}`, text: `${t} (1 a 9)` }), h('input', { id: `cata-${k}`, type: 'number', min: 1, max: 9, step: 1, inputmode: 'numeric' })));
  }
  const notas = clear($('#cata-notas'));
  for (const n of NOTAS_HOJA) notas.append(h('label', { class: 'chip chip-check' }, h('input', { type: 'checkbox', value: n }), n));
  notas.addEventListener('change', () => {
    const marcadas = notas.querySelectorAll('input:checked');
    for (const i of notas.querySelectorAll('input')) i.disabled = !i.checked && marcadas.length >= 8;
  });
  $('#cata-compartir').addEventListener('change', () => $('#cata-acepta-caja').classList.toggle('hidden', !$('#cata-compartir').checked));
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
    aviso(estado, 'ok', `Se agregó ${c.nombre}. Ya puede contar experiencias con este café${tipo === 'consumidor' ? '' : ' y publicarlo en Voz de Origen'}.`);
  } catch (e) { aviso(estado, 'bad', e.message); }
});

/** Guarda en el dispositivo (si hay cuenta) y comparte en Voz de Origen (si se pidió). */
async function registrar(e, compartir) {
  let enviada = false, fallo = '';
  if (compartir) {
    const nombre = actual.delPanel ? '' : [actual.marca, actual.nombre].filter(Boolean).join(' · ');
    try { const id = await compartirExperiencia(e, nombre); if (typeof id === 'string') e.nube = id; enviada = true; } catch (err) { fallo = err.message; }
  }
  if (!sesion) {
    if (!enviada) throw new Error(`No se pudo enviar: ${fallo}`);
    return { enviada };
  }
  if (datos.experiencias.length >= 5000) throw new RangeError('Llegó al máximo de 5000 experiencias');
  datos.experiencias.push(e);
  await guardar(sesion, datos);
  return { enviada, fallo };
}

let actual = null;
let enModo = 0;
$('#form-exp').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const boton = $('#e-guardar');
  try {
    const ids = catalogo().map((c) => c.id);
    const e = normalizarExperiencia({ cafe: actual?.id, rol: val('e-rol'), alias: val('e-alias'), palabra: val('e-palabra'), analogo: val('e-analogo'), familia: val('e-familia'), donde: val('e-donde'), recuerdo: val('e-recuerdo'), intensidad: val('e-intensidad'), gusto: val('e-gusto'), compraria: val('e-compraria') }, ids);
    if (!rolesPermitidos().some(([k]) => k === e.rol)) throw new RangeError('Elija quién lo cuenta');
    const compartir = !sesion || $('#e-compartir').checked;
    if (compartir && !$('#e-acepta').checked) throw new RangeError('Para compartir debe aceptar el tratamiento de datos.');
    boton.disabled = true;
    const { enviada, fallo } = await registrar(e, compartir);
    if (!sesion) {
      $('#form-exp').reset();
      aviso(estado, 'ok', 'Gracias. Su experiencia llegó a Voz de Origen y se publicará cuando el administrador la revise.');
      return;
    }
    const extra = compartir ? (enviada ? ' Además se envió a Voz de Origen y se publicará cuando el administrador la revise.' : ` No se pudo compartir (${fallo}); quedó guardada solo en este dispositivo.`) : '';
    const modo = $('#e-modo').checked;
    const rol = $('#e-rol').value, donde = $('#e-donde').value, alias = $('#e-alias').value;
    const compartirAntes = $('#e-compartir').checked, aceptaAntes = $('#e-acepta').checked;
    $('#form-exp').reset();
    $('#e-compartir').checked = compartirAntes; $('#e-acepta').checked = aceptaAntes;
    if (!modo) $('#e-alias').value = alias;
    actualizarAcepta();
    llenarRoles();
    if (modo) {
      enModo += 1;
      $('#e-modo').checked = true; llenarRoles(); $('#e-rol').value = rol; $('#e-donde').value = donde;
      aviso(estado, compartir && !enviada ? 'bad' : 'ok', `Registro ${enModo} guardado.${extra} Puede pasar el dispositivo a la siguiente persona.`);
      $('#e-palabra').focus();
    } else {
      aviso(estado, compartir && !enviada ? 'bad' : 'ok', `Gracias. Su experiencia quedó guardada.${extra}`);
    }
    pintarCafe(actual);
  } catch (err) { aviso(estado, 'bad', err.message); } finally { boton.disabled = false; }
});

$('#form-cata').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const boton = $('#cata-guardar');
  try {
    const puntajes = {};
    for (const [k, t] of ATRIBUTOS_CATA) {
      const v = val(`cata-${k}`);
      if (v === '') continue;
      const n = Number(v);
      if (!Number.isInteger(n) || n < 1 || n > 9) throw new RangeError(`${t}: un número entero de 1 a 9`);
      puntajes[k] = n;
    }
    if (Object.keys(puntajes).length < MIN_ATRIBUTOS) throw new RangeError(`Califique al menos ${MIN_ATRIBUTOS === 5 ? 'cinco' : 'tres'} atributos, incluido el gusto global.`);
    if (!puntajes.gusto) throw new RangeError('Califique el gusto global.');
    const notas = [...document.querySelectorAll('#cata-notas input:checked')].map((i) => i.value);
    const sentidos = {};
    for (const [k, t] of SENTIDOS) {
      const crudo = val(`cata-s-${k}`).split(/[,;]/).map((x) => x.trim()).filter(Boolean);
      if (crudo.length > 4) throw new RangeError(`${t}: escriba hasta 4 cosas, separadas por comas.`);
      if (crudo.some((x) => x.length > 30)) throw new RangeError(`${t}: cada cosa en pocas palabras (hasta 30 letras).`);
      sentidos[k] = terminos(crudo);
    }
    const defectos = {};
    for (const [k] of DEFECTOS) if ($(`#cata-dc-${k}`).checked) defectos[k] = Number($(`#cata-d-${k}`).value);
    if (!ROLES_POR_TIPO[tipo].includes(val('cata-rol'))) throw new RangeError('Elija como qué cata');
    const e = normalizarExperiencia({ cafe: actual?.id, rol: val('cata-rol'), alias: datos.perfil?.nombre || '', palabra: val('cata-palabra'), recuerdo: val('cata-recuerdo'), donde: val('cata-donde'), compraria: val('cata-compraria'), puntajes, notas, sentidos, defectos }, catalogo().map((c) => c.id));
    const compartir = $('#cata-compartir').checked;
    if (compartir && !$('#cata-acepta').checked) throw new RangeError('Para compartir la cata debe aceptar el tratamiento de datos.');
    boton.disabled = true;
    const { enviada, fallo } = await registrar(e, compartir);
    $('#form-cata').reset();
    $('#cata-compartir').checked = compartir;
    $('#cata-acepta').checked = compartir;
    for (const i of document.querySelectorAll('#cata-notas input')) i.disabled = false;
    for (const i of document.querySelectorAll('#cata-defectos select')) i.disabled = true;
    aviso(estado, compartir && !enviada ? 'bad' : 'ok', 'Cata guardada.' + (compartir ? (enviada ? ' Se envió a Voz de Origen y se publicará cuando el administrador la revise.' : ` No se pudo compartir (${fallo}).`) : ''));
    pintarCafe(actual);
  } catch (err) { aviso(estado, 'bad', err.message); } finally { boton.disabled = false; }
});

$('#btn-csv').addEventListener('click', () => {
  const nombres = Object.fromEntries(catalogo().map((c) => [c.id, [c.marca, c.nombre].filter(Boolean).join(' · ')]));
  const repetida = new Map();
  for (const e of datos.experiencias) if (e.palabra) { const w = e.palabra.toLowerCase(); repetida.set(w, (repetida.get(w) || 0) + 1); }
  const filas = [['Fecha', 'Nombre de quien registra', 'Rol (productor/consumidor/comerciante/tostador/catador)', 'Descriptor nuevo (palabra propia)', '¿A qué se parece? (análogo)', 'Familia sugerida (floral/frutal/cítrico/dulce/tostado/especiado/terroso/fermentado/nuez/otra)', '¿Dónde lo probó? (vereda, finca, ciudad)', '¿Con qué café o fruto?', 'Recuerdo asociado (historia breve)', 'Intensidad (0-10)', '¿Está en la rueda actual? (Sí/No)', '¿Repetido en otra cata? (Sí/No)', 'Gusto (1-9)', '¿Lo compraría?', 'Notas de la cata', ...ATRIBUTOS_CATA.map(([, t]) => `${t} (1-9)`), ...SENTIDOS.map(([, t]) => `${t} (lo que percibió)`), 'Defectos (intensidad)']];
  for (const e of datos.experiencias) {
    const w = e.palabra.toLowerCase();
    filas.push([e.fecha, e.alias, e.rol === 'caficultor' ? 'productor' : e.rol, e.palabra, e.analogo, e.familia.toLowerCase(), e.donde, nombres[e.cafe] || e.cafe, e.recuerdo, e.intensidad ?? '', w ? (EN_RUEDA.has(w) ? 'Sí' : 'No') : '', w ? ((repetida.get(w) || 0) > 1 ? 'Sí' : 'No') : '', e.gusto ?? '', e.compraria, (e.notas || []).join('; '), ...ATRIBUTOS_CATA.map(([k]) => e.puntajes?.[k] ?? ''), ...SENTIDOS.map(([k]) => (e.sentidos?.[k] || []).join('; ')), textoDefectos(e.defectos)]);
  }
  descargar('registro_experiencias_cafehuila.csv', '﻿' + aCSV(filas), 'text/csv');
});

// ---------- rutas por hash ----------
function mostrar(arriba = true) {
  const m = location.hash.match(/^#cafe-([a-z0-9]{1,20})$/);
  actual = m ? catalogo().find((c) => c.id === m[1]) || null : null;
  $('#vista-catalogo').classList.toggle('hidden', Boolean(actual));
  $('#vista-cafe').classList.toggle('hidden', !actual);
  if (actual) pintarCafe(actual); else pintarCatalogo();
  if (arriba) scrollTo(0, 0);
}
addEventListener('hashchange', () => { clear(estado); filtro = 'todas'; mostrar(); });
mostrar();
// lo publicado llega después, sin frenar la página
cargarCompartido().then((c) => {
  compartido = c;
  if (c.error) $('#nube-nota').textContent = 'Por ahora no se pudo cargar lo compartido en Voz de Origen; se muestran el panel y sus registros.';
  mostrar(false);
});
