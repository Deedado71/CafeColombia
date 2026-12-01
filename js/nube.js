// Lo compartido en Supabase (cafés y experiencias, con moderación) y las herramientas del administrador.
import { texto, opcion } from './util.js';
import { ROLES, FAMILIAS_REGISTRO, COMPRA, normalizarPuntajes, normalizarNotas, normalizarSentidos, normalizarDefectos } from './store.js';
import { pedir } from './nube-base.js';
export { NUBE } from './nube-base.js';

const COLUMNAS_V2 = 'id,creada,cafe,cafe_nombre,rol,alias,palabra,analogo,familia,donde,recuerdo,intensidad,gusto,compraria,puntajes,notas';
const COLUMNAS = COLUMNAS_V2 + ',sentidos,defectos';
/**
 * Lee experiencias con las columnas de la versión 3 (sentidos y defectos). Si el proyecto todavía tiene el
 * esquema anterior, Supabase responde 400 y se repite la lectura sin esas columnas: la página no se cae.
 */
async function leerExperiencias(consulta, opciones) {
  try {
    return await pedir(`/rest/v1/experiencias_compartidas?select=${COLUMNAS}${consulta}`, opciones);
  } catch (e) {
    if (e.status !== 400) throw e;
    return pedir(`/rest/v1/experiencias_compartidas?select=${COLUMNAS_V2}${consulta}`, opciones);
  }
}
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
    sentidos: normalizarSentidos(x.sentidos),
    defectos: normalizarDefectos(x.defectos),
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
  const d = await leerExperiencias('&estado=eq.aprobada&order=creada.desc&limit=1000');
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
    sentidos: normalizarSentidos(e.sentidos),
    defectos: Object.fromEntries(Object.entries(normalizarDefectos(e.defectos)).map(([k, v]) => [k, String(v)])),
  };
  return pedir('/rest/v1/rpc/enviar_experiencia', { metodo: 'POST', cuerpo: { datos } });
}

/** Envía un café o una marca para que aparezca en Voz de Origen (pendiente de revisión). */
export async function publicarCafe(c) {
  const datos = { acepta: 'si', id: c.id, nombre: c.nombre, marca: c.marca, origen: c.origen, variedad: c.variedad, proceso: c.proceso, tostador: c.tostador };
  return pedir('/rest/v1/rpc/publicar_cafe', { metodo: 'POST', cuerpo: { datos } });
}

// ---------------------------------------------------------------- administración
// La sesión del administrador vive solo en memoria de esta pestaña: no se guarda en el navegador.
// Para moderar hace falta el segundo factor (aal2): una app autenticadora con código de 6 dígitos.
let admin = null;     // sesión completa (aal2)
let parcial = null;   // sesión con contraseña (o con enlace de recuperación), esperando el código
let recuperacion = null; // sesión del enlace de recuperación, lista para poner la contraseña nueva
const QR_RE = /^data:image\/svg\+xml[;,]/;

/**
 * La API de Supabase entrega el QR como SVG crudo (<?xml…><svg…>); su librería de JavaScript le agrega el
 * prefijo data: y aquí se hace lo mismo. Se muestra en un <img>, donde un SVG no puede ejecutar código.
 */
export function urlQR(qr) {
  if (typeof qr !== 'string' || qr.length > 200000) return '';
  if (QR_RE.test(qr)) return qr;
  const t = qr.trim();
  if (/^(<\?xml[^>]*>\s*)?<svg[\s>]/i.test(t)) return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(t);
  return '';
}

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
  const nuevo = await pedir('/auth/v1/factors', { metodo: 'POST', token, cuerpo: { factor_type: 'totp', friendly_name: `Voz de Origen ${new Date().toISOString().slice(0, 16)}`, issuer: 'Voz de Origen' } });
  if (!nuevo || typeof nuevo.id !== 'string' || !nuevo.totp) throw new Error('No se pudo preparar el doble factor');
  parcial.factor = nuevo.id;
  const qr = urlQR(nuevo.totp.qr_code);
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
  if (parcial.recuperando) {
    // con el código ya se tiene una sesión aal2, que Supabase exige para cambiar la contraseña con MFA activo
    recuperacion = { token: d.access_token, correo: parcial.correo, vence: parcial.vence };
    parcial = null;
    return { correo: recuperacion.correo, recuperando: true };
  }
  admin = { token: d.access_token, vence: Date.now() + Math.min(Number(d.expires_in) || 3600, 3600) * 1000, correo: parcial.correo };
  parcial = null;
  return { correo: admin.correo };
}

// ------------------------------------------------ olvidó la contraseña del administrador
/** Dirección a la que vuelve el enlace del correo: esta misma página, sin parámetros. */
export function urlRegreso() { return location.origin + location.pathname; }

/** Pide a Supabase el correo con el enlace. La respuesta no dice si el correo existe. */
export async function pedirEnlaceAdmin(correo) {
  const c = String(correo ?? '').trim();
  if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(c)) throw new Error('Escriba un correo válido');
  await pedir(`/auth/v1/recover?redirect_to=${encodeURIComponent(urlRegreso())}`, { metodo: 'POST', cuerpo: { email: c } })
    .catch((e) => { if (e.status === 429) throw new Error('Supabase limita los correos por hora. Espere un rato y pruebe de nuevo.'); throw e; });
}

/**
 * Lee el enlace de recuperación que llega en el fragmento (#access_token=…&type=recovery).
 * Devuelve null si no hay enlace, { paso: 'codigo' } si falta el código de la app o { paso: 'clave' }.
 */
export async function recibirEnlaceAdmin(fragmento) {
  const f = new URLSearchParams(String(fragmento ?? '').replace(/^#/, ''));
  if (f.get('error') || f.get('error_code')) {
    throw new Error(f.get('error_code') === 'otp_expired'
      ? 'El enlace del correo ya se usó o venció. Pida uno nuevo.'
      : 'El enlace de recuperación no es válido. Pida uno nuevo.');
  }
  const token = f.get('access_token');
  if (f.get('type') !== 'recovery' || !token) return null;
  if (!/^[\w.-]{20,4096}$/.test(token)) throw new Error('El enlace de recuperación no es válido. Pida uno nuevo.');
  admin = null; parcial = null; recuperacion = null;
  const filas = await pedir('/rest/v1/administradores?select=user_id', { token });
  if (!Array.isArray(filas) || !filas.length) {
    await pedir('/auth/v1/logout', { metodo: 'POST', token }).catch(() => {});
    throw new Error('Esta cuenta no tiene permisos de administrador');
  }
  const usuario = await pedir('/auth/v1/user', { token });
  const correo = texto(usuario?.email, 120);
  const vence = Date.now() + 10 * 60 * 1000;
  const verificado = (Array.isArray(usuario?.factors) ? usuario.factors : [])
    .find((x) => x && x.factor_type === 'totp' && x.status === 'verified' && typeof x.id === 'string');
  if (verificado) {
    parcial = { token, correo, vence, factor: verificado.id, recuperando: true };
    return { paso: 'codigo', correo };
  }
  recuperacion = { token, correo, vence };
  return { paso: 'clave', correo };
}

/** Guarda la contraseña nueva y cierra esa sesión: después se ingresa normalmente. */
export async function guardarClaveAdmin(nueva, repetida) {
  if (!recuperacion || Date.now() > recuperacion.vence) { recuperacion = null; throw new Error('Pasó mucho tiempo. Pida un enlace nuevo.'); }
  const c = String(nueva ?? '');
  if (c !== String(repetida ?? '')) throw new Error('Las dos contraseñas no coinciden');
  if (c.length < 12 || c.length > 128) throw new Error('La contraseña debe tener de 12 a 128 caracteres');
  const { token, correo } = recuperacion;
  await pedir('/auth/v1/user', { metodo: 'PUT', token, cuerpo: { password: c } })
    .catch((e) => { throw new Error(e.status === 422 ? 'Supabase no aceptó esa contraseña (puede ser igual a la anterior o muy débil).' : e.message); });
  recuperacion = null;
  await pedir('/auth/v1/logout', { metodo: 'POST', token }).catch(() => {});
  return { correo };
}

function tokenAdmin() {
  if (!admin || Date.now() > admin.vence - 30000) { admin = null; throw new Error('La sesión de administrador venció. Ingrese de nuevo.'); }
  return admin.token;
}

export function adminActivo() { return Boolean(admin && Date.now() < admin.vence - 30000); }

export async function salirAdmin() {
  const t = admin?.token || parcial?.token || recuperacion?.token;
  admin = null; parcial = null; recuperacion = null;
  if (t) await pedir('/auth/v1/logout', { metodo: 'POST', token: t }).catch(() => {});
}

export async function listarParaModerar(estado) {
  const e = opcion(estado, ESTADOS, 'pendiente');
  const d = await leerExperiencias(`,estado&estado=eq.${e}&order=creada.desc&limit=500`, { token: tokenAdmin() });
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
