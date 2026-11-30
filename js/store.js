// Bóveda cifrada del caficultor: perfil, fincas, lotes y notas de la rueda.
import { requerirSesion, kBoveda } from './auth.js';
import { sellar, abrir } from './crypto.js';
import { texto, numero, opcion, fecha, uid } from './util.js';
import { VARIEDADES, PROCESOS, TUESTES, CANALES, ATRIBUTOS, FAMILIAS } from './model.js';

export const EXPOSICIONES = ['', 'Oriente (sol de la mañana)', 'Occidente (sol de la tarde)', 'Norte', 'Sur', 'Plano'];
export const SUELOS = ['', 'Andisol (volcánico)', 'Franco', 'Franco arcilloso', 'Arcilloso', 'Arenoso', 'Otro'];
export const SECADOS = ['', 'Marquesina / parabólico', 'Patio al sol', 'Camas africanas', 'Silo mecánico', 'Otro'];
export const FERMENTACIONES = ['', 'Sin fermentación', 'Tanque abierto (aeróbica)', 'Anaeróbica', 'Con levaduras', 'Carbono-maceración'];

export async function cargar() {
  const sesion = await requerirSesion();
  const caja = JSON.parse(localStorage.getItem(kBoveda(sesion.uid)) || 'null');
  const datos = await abrir(sesion.clave, caja, sesion.uid);
  return { sesion, datos };
}

export async function guardar(sesion, datos) {
  datos.actualizado = new Date().toISOString();
  localStorage.setItem(kBoveda(sesion.uid), JSON.stringify(await sellar(sesion.clave, datos, sesion.uid)));
}

// ---------- normalización: todo dato que entra pasa por aquí ----------
export function normalizarPerfil(p = {}) {
  return { nombre: texto(p.nombre, 80), municipio: texto(p.municipio, 60) || 'Pitalito', departamento: texto(p.departamento, 60) || 'Huila' };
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
    fecha: new Date().toISOString().slice(0, 10),
  };
}

/** Valida y repara una bóveda importada desde un respaldo. */
export function normalizarBoveda(d) {
  if (!d || typeof d !== 'object') throw new Error('Respaldo no válido');
  const fincas = (Array.isArray(d.fincas) ? d.fincas : []).slice(0, 200).map(normalizarFinca);
  return {
    version: 1,
    perfil: normalizarPerfil(d.perfil),
    fincas,
    lotes: (Array.isArray(d.lotes) ? d.lotes : []).slice(0, 2000).map((l) => normalizarLote(l, fincas)),
    notas: (Array.isArray(d.notas) ? d.notas : []).slice(0, 500).map(normalizarNota),
    creado: typeof d.creado === 'string' ? d.creado.slice(0, 30) : new Date().toISOString(),
    actualizado: new Date().toISOString(),
  };
}
