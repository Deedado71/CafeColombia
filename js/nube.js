// Lo compartido en Supabase (cafés y experiencias, con moderación) y las herramientas del administrador.
import { texto, opcion } from './util.js';
import { ROLES, FAMILIAS_REGISTRO, COMPRA, normalizarPuntajes, normalizarNotas } from './store.js';
import { pedir } from './nube-base.js';
export { NUBE } from './nube-base.js';

const COLUMNAS = 'id,creada,cafe,cafe_nombre,rol,alias,palabra,analogo,familia,donde,recuerdo,intensidad,gusto,compraria,puntajes,notas';
const COLUMNAS_CAFE = 'id,creada,nombre,marca,origen,variedad,proceso,tostador';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ROL_IDS = ROLES.map((r) => r[0]);
const ESTADOS = ['pendiente', 'aprobada', 'rechazada'];
const fechaDe = (x) => (/^\d{4}-\d{2}-\d{2}/.test(String(x || '')) ? String(x).slice(0, 10) : '');

/** Valida una experiencia que llega del servidor antes de mostrarla (defensa en profundidad). */
export function limpiarCompartida(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const id = String(x.id || '');
  const cafe = String(x.cafe || '');
  if (!UUID_RE.test(id) || !/^[a-z0-9]{1,20}$/.test(cafe)) return null;
  const palabra = texto(x.palabra, 40), recuerdo = texto(x.recuerdo, 300);
  const puntajes = normalizarPuntajes(x.puntajes);
  if (!palabra && !recuerdo && !Object.keys(puntajes).length) return null;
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
    gusto: entero(x.gusto, 1, 9) ?? puntajes.gusto ?? null,
    compraria: opcion(x.compraria, COMPRA, ''),
    puntajes,
    notas: normalizarNotas(x.notas),
    fecha: fechaDe(x.creada),
    estado: opcion(x.estado, ESTADOS, 'pendiente'),
  };
}

/** Valida un café publicado que llega del servidor. */
export function limpiarCafe(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
  const id = String(x.id || '');
  const nombre = texto(x.nombre, 80);
  if (!/^[a-z0-9]{6,20}$/.test(id) || !nombre) return null;
  return { id, nombre, marca: texto(x.marca, 60), origen: texto(x.origen, 80), variedad: texto(x.variedad, 40), proceso: texto(x.proceso, 40), tostador: texto(x.tostador, 60), fecha: fechaDe(x.creada), estado: opcion(x.estado, ESTADOS, 'pendiente') };
}

/** Experiencias aprobadas por el administrador (públicas). */
export async function experienciasAprobadas() {
  const d = await pedir(`/rest/v1/experiencias_compartidas?select=${COLUMNAS}&estado=eq.aprobada&order=creada.desc&limit=1000`);
  return Array.isArray(d) ? d.slice(0, 1000).map(limpiarCompartida).filter(Boolean) : [];
}

/** Cafés y marcas que los productores publicaron y el administrador aprobó. */
export async function cafesAprobados() {
  const d = await pedir(`/rest/v1/cafes_compartidos?select=${COLUMNAS_CAFE}&estado=eq.aprobada&order=creada.desc&limit=500`);
  return Array.isArray(d) ? d.slice(0, 500).map(limpiarCafe).filter(Boolean) : [];
}

/** Envía una experiencia o una cata; queda pendiente hasta que un administrador la revise. */
export async function compartirExperiencia(e, cafeNombre = '') {
  const entero = (v) => (Number.isFinite(v) ? String(Math.round(v)) : '');
  const datos = {
    acepta: 'si',
    cafe: e.cafe, cafe_nombre: texto(cafeNombre, 120), rol: e.rol, alias: e.alias, palabra: e.palabra, analogo: e.analogo,
    familia: e.familia, donde: e.donde, recuerdo: e.recuerdo,
    intensidad: entero(e.intensidad), gusto: entero(e.gusto), compraria: e.compraria,
    puntajes: Object.fromEntries(Object.entries(normalizarPuntajes(e.puntajes)).map(([k, v]) => [k, String(v)])),
    notas: normalizarNotas(e.notas),
  };
  return pedir('/rest/v1/rpc/enviar_experiencia', { metodo: 'POST', cuerpo: { datos } });
}

/** Envía un café o una marca para que aparezca en CaféHuila (pendiente de revisión). */
export async function publicarCafe(c) {
  const datos = { acepta: 'si', id: c.id, nombre: c.nombre, marca: c.marca, origen: c.origen, variedad: c.variedad, proceso: c.proceso, tostador: c.tostador };
  return pedir('/rest/v1/rpc/publicar_cafe', { metodo: 'POST', cuerpo: { datos } });
}

// ---------------------------------------------------------------- administración
// La sesión del administrador vive solo en memoria de esta pestaña: no se guarda en el navegador.
// Para moderar hace falta el segundo factor (aal2): una app autenticadora con código de 6 dígitos.
let admin = null;     // sesión completa (aal2)
let parcial = null;   // sesión con contraseña, esperando el código
const QR_RE = /^data:image\/svg\+xml[;,]/;

export async function entrarAdmin(correo, clave) {
  admin = null; parcial = null;
  const d = await pedir('/auth/v1/token?grant_type=password', { metodo: 'POST', cuerpo: { email: String(correo).trim(), password: String(clave) } })
    .catch((e) => { throw new Error(e.status === 400 ? 'Correo o contraseña incorrectos' : e.message); });
  if (!d || typeof d.access_token !== 'string') throw new Error('Respuesta no válida del servidor');
  const token = d.access_token;
  const filas = await pedir('/rest/v1/administradores?select=user_id', { token });
  if (!Array.isArray(filas) || !filas.length) {
    await pedir('/auth/v1/logout', { metodo: 'POST', token }).catch(() => {});
    throw new Error('Esta cuenta no tiene permisos de administrador');
  }
  const usuario = await pedir('/auth/v1/user', { token });
  const factores = Array.isArray(usuario?.factors) ? usuario.factors.filter((f) => f && f.factor_type === 'totp' && typeof f.id === 'string') : [];
  const verificado = factores.find((f) => f.status === 'verified');
  parcial = { token, correo: String(d.user?.email || correo), vence: Date.now() + 10 * 60 * 1000 };
  if (verificado) {
    parcial.factor = verificado.id;
    return { paso: 'codigo', correo: parcial.correo };
  }
  // primera vez: se borran intentos de registro sin terminar y se crea un factor nuevo
  for (const f of factores) await pedir(`/auth/v1/factors/${encodeURIComponent(f.id)}`, { metodo: 'DELETE', token }).catch(() => {});
  const nuevo = await pedir('/auth/v1/factors', { metodo: 'POST', token, cuerpo: { factor_type: 'totp', friendly_name: `CaféHuila ${new Date().toISOString().slice(0, 16)}`, issuer: 'CaféHuila' } });
  if (!nuevo || typeof nuevo.id !== 'string' || !nuevo.totp) throw new Error('No se pudo preparar el doble factor');
  parcial.factor = nuevo.id;
  const qr = typeof nuevo.totp.qr_code === 'string' && QR_RE.test(nuevo.totp.qr_code) ? nuevo.totp.qr_code : '';
  return { paso: 'registrar', correo: parcial.correo, qr, secreto: texto(nuevo.totp.secret, 64) };
}

/** Segundo paso: el código de 6 dígitos de la app autenticadora. */
export async function verificarCodigo(codigo) {
  if (!parcial || Date.now() > parcial.vence) { parcial = null; throw new Error('Pasó mucho tiempo. Ingrese de nuevo con su contraseña.'); }
  const c = String(codigo).replace(/\s+/g, '');
  if (!/^\d{6}$/.test(c)) throw new Error('El código tiene 6 dígitos');
  const reto = await pedir(`/auth/v1/factors/${encodeURIComponent(parcial.factor)}/challenge`, { metodo: 'POST', token: parcial.token, cuerpo: {} });
  if (!reto || typeof reto.id !== 'string') throw new Error('No se pudo verificar el código');
  const d = await pedir(`/auth/v1/factors/${encodeURIComponent(parcial.factor)}/verify`, { metodo: 'POST', token: parcial.token, cuerpo: { challenge_id: reto.id, code: c } })
    .catch((e) => { throw new Error(e.status === 400 || e.status === 422 ? 'Código incorrecto o vencido' : e.message); });
  if (!d || typeof d.access_token !== 'string') throw new Error('Código incorrecto o vencido');
  admin = { token: d.access_token, vence: Date.now() + Math.min(Number(d.expires_in) || 3600, 3600) * 1000, correo: parcial.correo };
  parcial = null;
  return { correo: admin.correo };
}

function tokenAdmin() {
  if (!admin || Date.now() > admin.vence - 30000) { admin = null; throw new Error('La sesión de administrador venció. Ingrese de nuevo.'); }
  return admin.token;
}

export function adminActivo() { return Boolean(admin && Date.now() < admin.vence - 30000); }

export async function salirAdmin() {
  const t = admin?.token || parcial?.token;
  admin = null; parcial = null;
  if (t) await pedir('/auth/v1/logout', { metodo: 'POST', token: t }).catch(() => {});
}

export async function listarParaModerar(estado) {
  const e = opcion(estado, ESTADOS, 'pendiente');
  const d = await pedir(`/rest/v1/experiencias_compartidas?select=${COLUMNAS},estado&estado=eq.${e}&order=creada.desc&limit=500`, { token: tokenAdmin() });
  return Array.isArray(d) ? d.map(limpiarCompartida).filter(Boolean) : [];
}

export async function listarCafesParaModerar(estado) {
  const e = opcion(estado, ESTADOS, 'pendiente');
  const d = await pedir(`/rest/v1/cafes_compartidos?select=${COLUMNAS_CAFE},estado&estado=eq.${e}&order=creada.desc&limit=500`, { token: tokenAdmin() });
  return Array.isArray(d) ? d.map(limpiarCafe).filter(Boolean) : [];
}

export async function moderar(id, estado) {
  if (!UUID_RE.test(id)) throw new Error('Identificador no válido');
  return pedir('/rest/v1/rpc/moderar_experiencia', { metodo: 'POST', token: tokenAdmin(), cuerpo: { p_id: id, p_estado: opcion(estado, ESTADOS, 'pendiente') } });
}

export async function moderarCafe(id, estado) {
  if (!/^[a-z0-9]{6,20}$/.test(id)) throw new Error('Identificador no válido');
  return pedir('/rest/v1/rpc/moderar_cafe', { metodo: 'POST', token: tokenAdmin(), cuerpo: { p_id: id, p_estado: opcion(estado, ESTADOS, 'pendiente') } });
}

export async function borrarCompartida(id) {
  if (!UUID_RE.test(id)) throw new Error('Identificador no válido');
  return pedir('/rest/v1/rpc/borrar_experiencia', { metodo: 'POST', token: tokenAdmin(), cuerpo: { p_id: id } });
}

export async function borrarCafe(id) {
  if (!/^[a-z0-9]{6,20}$/.test(id)) throw new Error('Identificador no válido');
  return pedir('/rest/v1/rpc/borrar_cafe', { metodo: 'POST', token: tokenAdmin(), cuerpo: { p_id: id } });
}

export async function borrarPruebas() {
  return pedir('/rest/v1/rpc/borrar_pruebas', { metodo: 'POST', token: tokenAdmin(), cuerpo: {} });
}

export async function visitas(dias = 30) {
  const desde = new Date(Date.now() - (Math.max(1, Math.min(dias, 366)) - 1) * 864e5).toISOString().slice(0, 10);
  const d = await pedir(`/rest/v1/visitas?select=dia,pagina,vistas&dia=gte.${desde}&order=dia.asc&limit=10000`, { token: tokenAdmin() });
  return Array.isArray(d) ? d.filter((v) => v && /^\d{4}-\d{2}-\d{2}$/.test(v.dia) && /^[a-z0-9-]{1,30}$/.test(v.pagina) && Number.isInteger(v.vistas) && v.vistas >= 0) : [];
}
