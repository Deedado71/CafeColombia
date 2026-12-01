// Bóveda cifrada del caficultor: perfil, fincas, lotes y notas de la rueda.
import { requerirSesion, kBoveda, leerSesion } from './auth.js';
import { sellar, abrir } from './crypto.js';
import { texto, numero, opcion, fecha, uid, hoy } from './util.js';
import { VARIEDADES, PROCESOS, TUESTES, CANALES, ATRIBUTOS, FAMILIAS } from './model.js';
import { CAFES_PANEL } from './experiencias-panel.js';

export const IDS_PANEL = CAFES_PANEL.map((c) => c.id.toLowerCase());

export const EXPOSICIONES = ['', 'Oriente (sol de la mañana)', 'Occidente (sol de la tarde)', 'Norte', 'Sur', 'Plano'];
export const SUELOS = ['', 'Andisol (volcánico)', 'Franco', 'Franco arcilloso', 'Arcilloso', 'Arenoso', 'Otro'];
export const SECADOS = ['', 'Marquesina / parabólico', 'Patio al sol', 'Camas africanas', 'Silo mecánico', 'Otro'];
export const ARBOLES_SOMBRA = ['', 'Ninguno (pleno sol)', 'Guamo (Inga)', 'Cámbulo o chachafruto (Erythrina)', 'Plátano o banano', 'Frutales', 'Mixta (varias especies)', 'Otro'];
export const COBERTURAS = ['', 'Ninguna', 'Mucuna', 'Crotalaria', 'Maní forrajero', 'Otra leguminosa', 'Otra'];
export const INOCULACIONES = ['', 'Sin inocular', 'Inoculado: cepa comercial', 'Inoculado: cepa nativa'];
export const FERMENTACIONES = ['', 'Sin fermentación', 'Tanque abierto (aeróbica)', 'Anaeróbica', 'Con levaduras', 'Carbono-maceración'];

// Roles de quien cuenta una experiencia, agrupados en las tres voces del proyecto.
export const ROLES = [
  ['caficultor', 'Caficultor o productor', 'productores'],
  ['catador', 'Catador o experto', 'expertos'],
  ['tostador', 'Tostador', 'expertos'],
  ['barista', 'Barista', 'expertos'],
  ['comerciante', 'Comerciante', 'expertos'],
  ['consumidor', 'Consumidor', 'consumidores'],
];
// Familias de la plantilla de registro de la rueda (modulo_rueda/plantilla_registro.csv).
// Tipos de cuenta: cada uno cierra una parte del ciclo (producir, catar, tomar).
export const TIPOS = [
  ['caficultor', 'Caficultor o productor', 'Registro mi finca, mis lotes y mis cafés, y recibo lo que opinan expertos y consumidores.'],
  ['experto', 'Experto: catador, barista o tostador', 'Cato cafés con el protocolo RATA y comparo mis puntajes con los del panel.'],
  ['consumidor', 'Consumidor', 'Cuento qué cafés me gustan y descubro otros parecidos.'],
];
export const ROLES_POR_TIPO = { caficultor: ['caficultor'], experto: ['catador', 'tostador', 'barista', 'comerciante'], consumidor: ['consumidor'] };
// Atributos de la hoja de cata del panel (RATA adaptado del CVA) y sus 31 notas.
export const ATRIBUTOS_CATA = [['fragancia', 'Fragancia'], ['aroma', 'Aroma'], ['acidez', 'Acidez'], ['dulzor', 'Dulzor'], ['amargor', 'Amargor'], ['cuerpo', 'Cuerpo'], ['astringencia', 'Astringencia'], ['residual', 'Residual'], ['gusto', 'Gusto global']];
export const NOTAS_HOJA = ['Fresa', 'Ciruela', 'Cereza', 'Vino tinto', 'Maracuyá', 'Mango', 'Durazno', 'Lima', 'Limón', 'Limón mandarino', 'Naranja', 'Bergamota', 'Jazmín', 'Rosa', 'Manzanilla', 'Azúcar morena', 'Caramelo', 'Galleta', 'Malta', 'Miel de abejas', 'Nuez', 'Avellana', 'Almendra', 'Chocolate de leche', 'Cocoa', 'Chocolate amargo', 'Canela', 'Cardamomo', 'Tabaco', 'Tierra mojada', 'Madera'];
// Lo que cada persona percibe por sentido, aunque no esté en la hoja ni lo detecten la nariz y la lengua electrónicas.
export const SENTIDOS = [
  ['vista', 'Vista', 'Color de la taza, claridad, crema o aceites'],
  ['nariz', 'Nariz', 'Olores y aromas, en seco y con el agua'],
  ['lengua', 'Lengua', 'Sabores: dulce, ácido, amargo, salado'],
  ['boca', 'Boca', 'Sensaciones: cuerpo, textura, lo que queda'],
];
export const MAX_TERMINOS = 4;
// Defectos frecuentes en taza, con su intensidad (1 leve, 2 media, 3 fuerte).
export const DEFECTOS = [
  ['fermentado', 'Fermentado o avinagrado'], ['moho', 'Moho o humedad'], ['sucio', 'Sucio o terroso'],
  ['quimico', 'Químico o fenólico'], ['papa', 'Papa cruda'], ['quemado', 'Quemado o ahumado'],
  ['rancio', 'Rancio o viejo'], ['verde', 'Verde o a pasto'], ['reseco', 'Astringente o reseco'],
];
export const NIVELES_DEFECTO = [[1, 'leve'], [2, 'media'], [3, 'fuerte']];
export const FAMILIAS_REGISTRO = ['', 'Floral', 'Frutal', 'Cítrico', 'Dulce', 'Tostado', 'Especiado', 'Terroso', 'Fermentado', 'Nuez', 'Otra'];
export const COMPRA = ['', 'Sí', 'Tal vez', 'No'];
const ID_RE = /^[a-z0-9]{1,20}$/;

function completar(d) {
  // bóvedas creadas antes de las experiencias
  if (!Array.isArray(d.cafes)) d.cafes = [];
  if (!Array.isArray(d.experiencias)) d.experiencias = [];
  return d;
}

async function abrirBoveda(sesion) {
  const caja = JSON.parse(localStorage.getItem(kBoveda(sesion.uid)) || 'null');
  return completar(await abrir(sesion.clave, caja, sesion.uid));
}

export async function cargar() {
  const sesion = await requerirSesion();
  return { sesion, datos: await abrirBoveda(sesion) };
}

/** Para páginas públicas: abre la bóveda si hay sesión, sin redirigir si no la hay. */
export async function cargarOpcional() {
  const sesion = await leerSesion();
  if (!sesion) return null;
  try { return { sesion, datos: await abrirBoveda(sesion) }; } catch { return null; }
}

export async function guardar(sesion, datos) {
  datos.actualizado = new Date().toISOString();
  localStorage.setItem(kBoveda(sesion.uid), JSON.stringify(await sellar(sesion.clave, datos, sesion.uid)));
}

// ---------- normalización: todo dato que entra pasa por aquí ----------
export function normalizarPerfil(p = {}) {
  return { nombre: texto(p.nombre, 80), municipio: texto(p.municipio, 60) || 'Pitalito', departamento: texto(p.departamento, 60) || 'Huila', tipo: opcion(p.tipo, TIPOS.map((t) => t[0]), 'caficultor') };
}

/** Puntajes de una cata: solo los nueve atributos, enteros de 1 a 9. */
export function normalizarPuntajes(p) {
  const out = {};
  if (!p || typeof p !== 'object' || Array.isArray(p)) return out;
  for (const [k] of ATRIBUTOS_CATA) {
    const v = Number(p[k]);
    if (Number.isInteger(v) && v >= 1 && v <= 9) out[k] = v;
  }
  return out;
}
/** Términos libres por sentido: texto corto en minúsculas, sin repetir, máximo 4 por sentido. */
export function terminos(v) {
  const lista = Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[,;\n]/) : [];
  const out = [];
  for (const x of lista.slice(0, 20)) {
    if (typeof x !== 'string') continue;
    const t = texto(x.toLowerCase(), 30);
    if (t && !out.includes(t)) out.push(t);
    if (out.length >= MAX_TERMINOS) break;
  }
  return out;
}
export function normalizarSentidos(s) {
  const out = {};
  if (!s || typeof s !== 'object' || Array.isArray(s)) return out;
  for (const [k] of SENTIDOS) {
    const t = Object.hasOwn(s, k) ? terminos(s[k]) : [];
    if (t.length) out[k] = t;
  }
  return out;
}
/** Defectos: solo los de la lista, con intensidad entera de 1 a 3. */
export function normalizarDefectos(d) {
  const out = {};
  if (!d || typeof d !== 'object' || Array.isArray(d)) return out;
  for (const [k] of DEFECTOS) {
    const v = Object.hasOwn(d, k) ? Number(d[k]) : NaN;
    if (Number.isInteger(v) && v >= 1 && v <= 3) out[k] = v;
  }
  return out;
}
/** Notas de una cata: solo las de la hoja, sin repetir, máximo 8. */
export function normalizarNotas(n) {
  return Array.isArray(n) ? [...new Set(n.filter((x) => NOTAS_HOJA.includes(x)))].slice(0, 8) : [];
}

export function normalizarFinca(f = {}) {
  const nombre = texto(f.nombre, 80);
  if (!nombre) throw new RangeError('La finca necesita un nombre');
  return {
    id: /^[a-z0-9]{6,20}$/.test(f.id || '') ? f.id : uid(),
    nombre,
    vereda: texto(f.vereda, 80),
    municipio: texto(f.municipio, 60),
    altitud: numero(f.altitud, 0, 3500, 'Altitud'),
    area: numero(f.area, 0, 1000, 'Área'),
    sombra: numero(f.sombra, 0, 100, 'Sombra'),
    exposicion: opcion(f.exposicion, EXPOSICIONES, ''),
    suelo: opcion(f.suelo, SUELOS, ''),
    arbolSombra: opcion(f.arbolSombra, ARBOLES_SOMBRA, ''),
    cobertura: opcion(f.cobertura, COBERTURAS, ''),
    sueloFecha: fecha(f.sueloFecha),
    sueloPh: numero(f.sueloPh, 3, 9, 'pH del suelo'),
    sueloMO: numero(f.sueloMO, 0, 60, 'Materia orgánica'),
    notas: texto(f.notas, 500),
  };
}

function nums(obj, claves, min, max) {
  const out = {};
  for (const k of claves) out[k] = numero(obj?.[k], min, max, k);
  return out;
}

export function normalizarLote(l = {}, fincas = []) {
  const codigo = texto(l.codigo, 40);
  if (!codigo) throw new RangeError('El lote necesita un código o nombre');
  const fincaId = fincas.some((f) => f.id === l.fincaId) ? l.fincaId : null;
  const fe = l.fermentacion || {}, se = l.secado || {}, tu = l.tueste || {}, ca = l.cata || {}, ins = l.instrumental || {};
  const canales = {};
  for (const c of CANALES) canales[c] = numero(ins.canales?.[c], -200, 200, c);
  return {
    id: /^[a-z0-9]{6,20}$/.test(l.id || '') ? l.id : uid(),
    fincaId,
    codigo,
    variedad: opcion(l.variedad, VARIEDADES, VARIEDADES[0]),
    proceso: opcion(l.proceso, PROCESOS, PROCESOS[0]),
    fechaCosecha: fecha(l.fechaCosecha),
    kgCereza: numero(l.kgCereza, 0, 100000, 'Kilos de cereza'),
    inoculacion: opcion(l.inoculacion, INOCULACIONES, ''),
    cepa: texto(l.cepa, 60),
    fermentacion: {
      tipo: opcion(fe.tipo, FERMENTACIONES, ''),
      horas: numero(fe.horas, 0, 240, 'Horas de fermentación'),
      temp: numero(fe.temp, 0, 60, 'Temperatura de fermentación'),
      ph: numero(fe.ph, 2, 8, 'pH final'),
    },
    secado: {
      metodo: opcion(se.metodo, SECADOS, ''),
      dias: numero(se.dias, 0, 60, 'Días de secado'),
      temp: numero(se.temp, 0, 80, 'Temperatura de secado'),
      humedad: numero(se.humedad, 5, 25, 'Humedad final'),
    },
    tueste: { nivel: opcion(tu.nivel, TUESTES, ''), fecha: fecha(tu.fecha) },
    cata: {
      fecha: fecha(ca.fecha),
      ...nums(ca, ATRIBUTOS.map((a) => a.k), 1, 9),
      gusto: numero(ca.gusto, 1, 9, 'Gusto global'),
      catadores: numero(ca.catadores, 1, 500, 'Catadores'),
      palabra: texto(ca.palabra, 40),
      recuerdo: texto(ca.recuerdo, 200),
      familias: Object.fromEntries(FAMILIAS.map((f) => [f, numero(ca.familias?.[f], 0, 9, f)])),
    },
    instrumental: { canales, a420: numero(ins.a420, 0, 3, 'A420') },
    notas: texto(l.notas, 800),
  };
}

export function normalizarNota(n = {}) {
  const nombre = texto(n.nombre, 50);
  if (!nombre) throw new RangeError('La nota necesita un nombre');
  return {
    id: uid(),
    nombre,
    familia: opcion(n.familia, FAMILIAS, FAMILIAS[0]),
    referencia: texto(n.referencia, 80),
    recuerdo: texto(n.recuerdo, 160),
    lugar: texto(n.lugar, 80),
    fecha: hoy(),
  };
}

export function normalizarCafe(c = {}, lotes = []) {
  const nombre = texto(c.nombre, 80);
  if (!nombre) throw new RangeError('El café necesita un nombre');
  return {
    id: /^[a-z0-9]{6,20}$/.test(c.id || '') ? c.id : uid(),
    nombre,
    marca: texto(c.marca, 60),
    origen: texto(c.origen, 80),
    variedad: texto(c.variedad, 40),
    proceso: texto(c.proceso, 40),
    tostador: texto(c.tostador, 60),
    loteId: lotes.some((l) => l.id === c.loteId) ? c.loteId : null,
    // '' si solo está en este dispositivo; 'enviado' si se mandó a Voz de Origen para publicarlo
    publicado: c.publicado === 'enviado' ? 'enviado' : '',
  };
}

/** Una experiencia: la plantilla de registro de la rueda más gusto y compra. */
export function normalizarExperiencia(e = {}, idsCafe = []) {
  const cafe = String(e.cafe || '');
  if (!ID_RE.test(cafe) || !idsCafe.includes(cafe)) throw new RangeError('Elija un café de la lista');
  const palabra = texto(e.palabra, 40), recuerdo = texto(e.recuerdo, 300);
  const puntajes = normalizarPuntajes(e.puntajes);
  const sentidos = normalizarSentidos(e.sentidos), defectos = normalizarDefectos(e.defectos);
  if (!palabra && !recuerdo && !Object.keys(puntajes).length) throw new RangeError('Escriba al menos una palabra o un recuerdo');
  const gusto = numero(e.gusto, 1, 9, 'Gusto') ?? puntajes.gusto ?? null;
  return {
    id: /^[a-z0-9]{6,20}$/.test(e.id || '') ? e.id : uid(),
    cafe,
    rol: opcion(e.rol, ROLES.map((r) => r[0]), 'consumidor'),
    alias: texto(e.alias, 40),
    palabra,
    analogo: texto(e.analogo, 80),
    familia: opcion(e.familia, FAMILIAS_REGISTRO, ''),
    donde: texto(e.donde, 80),
    recuerdo,
    intensidad: numero(e.intensidad, 0, 10, 'Intensidad'),
    gusto,
    compraria: opcion(e.compraria, COMPRA, ''),
    puntajes,
    notas: normalizarNotas(e.notas),
    sentidos,
    defectos,
    fecha: fecha(e.fecha) || hoy(),
    // identificador de la copia compartida en Voz de Origen (Supabase), si se compartió
    nube: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(e.nube || '') ? e.nube : '',
  };
}

/** Valida y repara una bóveda importada desde un respaldo. */
export function normalizarBoveda(d) {
  if (!d || typeof d !== 'object') throw new Error('Respaldo no válido');
  const fincas = (Array.isArray(d.fincas) ? d.fincas : []).slice(0, 200).map(normalizarFinca);
  const lotes = (Array.isArray(d.lotes) ? d.lotes : []).slice(0, 2000).map((l) => normalizarLote(l, fincas));
  const cafes = (Array.isArray(d.cafes) ? d.cafes : []).slice(0, 300).map((c) => normalizarCafe(c, lotes));
  const ids = [...IDS_PANEL, ...cafes.map((c) => c.id)];
  const experiencias = (Array.isArray(d.experiencias) ? d.experiencias : []).slice(0, 5000).map((e) => normalizarExperiencia(e, ids));
  return {
    version: 1,
    perfil: normalizarPerfil(d.perfil),
    fincas,
    lotes,
    notas: (Array.isArray(d.notas) ? d.notas : []).slice(0, 500).map(normalizarNota),
    cafes,
    experiencias,
    creado: typeof d.creado === 'string' ? d.creado.slice(0, 30) : new Date().toISOString(),
    actualizado: new Date().toISOString(),
  };
}
