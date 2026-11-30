// Experiencias compartidas en Supabase (con moderación) y herramientas del administrador.
import { texto, opcion } from './util.js';
import { ROLES, FAMILIAS_REGISTRO, COMPRA } from './store.js';
import { pedir } from './nube-base.js';
export { NUBE } from './nube-base.js';

const COLUMNAS = 'id,creada,cafe,cafe_nombre,rol,alias,palabra,analogo,familia,donde,recuerdo,intensidad,gusto,compraria';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ROL_IDS = ROLES.map((r) => r[0]);

/** Valida una experiencia que llega del servidor antes de mostrarla (defensa en profundidad). */
export function limpiarCompartida(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const id = String(x.id || '');
  const cafe = String(x.cafe || '');
  if (!UUID_RE.test(id) || !/^[a-z0-9]{1,20}$/.test(cafe)) return null;
  const palabra = texto(x.palabra, 40), recuerdo = texto(x.recuerdo, 300);
  if (!palabra && !recuerdo) return null;
  const entero = (v, a, b) => (Number.isInteger(v) && v >= a && v <= b ? v : null);
  return {
    id, cafe,
    cafeNombre: texto(x.cafe_nombre, 120),
    rol: opcion(x.rol, ROL_IDS, 'consumidor'),
    alias: texto(x.alias, 40),
    palabra,
    analogo: texto(x.analogo, 80),
    familia: opcion(x.familia, FAMILIAS_REGISTRO, ''),
    donde: texto(x.donde, 80),
    recuerdo,
    intensidad: entero(x.intensidad, 0, 10),
    gusto: entero(x.gusto, 1, 9),
    compraria: opcion(x.compraria, COMPRA, ''),
    fecha: /^\d{4}-\d{2}-\d{2}/.test(String(x.creada || '')) ? String(x.creada).slice(0, 10) : '',
    estado: opcion(x.estado, ['pendiente', 'aprobada', 'rechazada'], 'pendiente'),
  };
}

/** Experiencias aprobadas por el administrador (públicas). */
export async function experienciasAprobadas() {
  const d = await pedir(`/rest/v1/experiencias_compartidas?select=${COLUMNAS}&estado=eq.aprobada&order=creada.desc&limit=1000`);
  return Array.isArray(d) ? d.slice(0, 1000).map(limpiarCompartida).filter(Boolean) : [];
}

/** Envía una experiencia; queda pendiente hasta que un administrador la revise. */
export async function compartirExperiencia(e, cafeNombre = '') {
  const datos = {
    cafe: e.cafe, cafe_nombre: texto(cafeNombre, 120), rol: e.rol, alias: e.alias, palabra: e.palabra, analogo: e.analogo,
    familia: e.familia, donde: e.donde, recuerdo: e.recuerdo,
    intensidad: Number.isFinite(e.intensidad) ? String(e.intensidad) : '',
    gusto: Number.isFinite(e.gusto) ? String(e.gusto) : '',
    compraria: e.compraria,
  };
  return pedir('/rest/v1/rpc/enviar_experiencia', { metodo: 'POST', cuerpo: { datos } });
}

// ---------------------------------------------------------------- administración
// La sesión del administrador vive solo en memoria de esta pestaña: no se guarda en el navegador.
let admin = null;

export async function entrarAdmin(correo, clave) {
  const d = await pedir('/auth/v1/token?grant_type=password', { metodo: 'POST', cuerpo: { email: String(correo).trim(), password: String(clave) } })
    .catch((e) => { throw new Error(e.status === 400 ? 'Correo o contraseña incorrectos' : e.message); });
  if (!d || typeof d.access_token !== 'string') throw new Error('Respuesta no válida del servidor');
  const token = d.access_token;
  const filas = await pedir(`/rest/v1/administradores?select=user_id`, { token });
  if (!Array.isArray(filas) || !filas.length) {
    await pedir('/auth/v1/logout', { metodo: 'POST', token }).catch(() => {});
    throw new Error('Esta cuenta no tiene permisos de administrador');
  }
  admin = { token, vence: Date.now() + Math.min(Number(d.expires_in) || 3600, 3600) * 1000, correo: String(d.user?.email || correo) };
  return { correo: admin.correo };
}

function tokenAdmin() {
  if (!admin || Date.now() > admin.vence - 30000) { admin = null; throw new Error('La sesión de administrador venció. Ingrese de nuevo.'); }
  return admin.token;
}

export function adminActivo() { return Boolean(admin && Date.now() < admin.vence - 30000); }

export async function salirAdmin() {
  const t = admin?.token;
  admin = null;
  if (t) await pedir('/auth/v1/logout', { metodo: 'POST', token: t }).catch(() => {});
}

export async function listarParaModerar(estado) {
  const e = opcion(estado, ['pendiente', 'aprobada', 'rechazada'], 'pendiente');
  const d = await pedir(`/rest/v1/experiencias_compartidas?select=${COLUMNAS},estado&estado=eq.${e}&order=creada.desc&limit=500`, { token: tokenAdmin() });
  return Array.isArray(d) ? d.map(limpiarCompartida).filter(Boolean) : [];
}

export async function moderar(id, estado) {
  if (!UUID_RE.test(id)) throw new Error('Identificador no válido');
  return pedir('/rest/v1/rpc/moderar_experiencia', { metodo: 'POST', token: tokenAdmin(), cuerpo: { p_id: id, p_estado: estado } });
}

export async function borrarCompartida(id) {
  if (!UUID_RE.test(id)) throw new Error('Identificador no válido');
  return pedir('/rest/v1/rpc/borrar_experiencia', { metodo: 'POST', token: tokenAdmin(), cuerpo: { p_id: id } });
}

export async function visitas(dias = 30) {
  const desde = new Date(Date.now() - (Math.max(1, Math.min(dias, 366)) - 1) * 864e5).toISOString().slice(0, 10);
  const d = await pedir(`/rest/v1/visitas?select=dia,pagina,vistas&dia=gte.${desde}&order=dia.asc&limit=10000`, { token: tokenAdmin() });
  return Array.isArray(d) ? d.filter((v) => v && /^\d{4}-\d{2}-\d{2}$/.test(v.dia) && /^[a-z0-9-]{1,30}$/.test(v.pagina) && Number.isInteger(v.vistas) && v.vistas >= 0) : [];
}
