// Cuentas locales: registro, ingreso, código de recuperación, cambio de contraseña y borrado.
// Cifrado en sobre: la bóveda se cifra con una clave de datos aleatoria; esa clave se guarda cifrada con la
// contraseña y, aparte, con el código de recuperación. Así, con el código se pone una contraseña nueva sin
// perder los datos, y nada sale del dispositivo.
import {
  derivarClave, sellar, abrir, aleatorio, aB64, deB64, ITERACIONES,
  claveDatosNueva, importarClaveDatos, envolver, desenvolver, codigoRecuperacionNuevo, normalizarCodigo, CODIGO_RE,
} from './crypto.js';
import { guardarSesion, leerSesion, borrarSesion, tocarSesion } from './session.js';
import { uid } from './util.js';

const K_USUARIOS = 'ch_usuarios';
const K_INTENTOS = 'ch_intentos';
export const kBoveda = (id) => 'ch_boveda_' + id;
export const USUARIO_RE = /^[a-z0-9._-]{3,32}$/;
const RESERVADOS = new Set(['__proto__', 'constructor', 'prototype', 'hasownproperty', 'tostring', 'valueof']);
const MENSAJE_GENERICO = 'Usuario o contraseña incorrectos.';
const MENSAJE_RECUPERACION = 'El código de recuperación no corresponde a ninguna cuenta de este dispositivo.';
const aadClave = (id) => `${id}|clave`;
const aadRecuperacion = (id) => `${id}|recuperacion`;
const COMUNES = ['1234567890', '12345678910', 'contraseña', 'contrasena', 'password123', 'qwertyuiop', 'cafe123456', 'cafecafe12', 'huila12345', 'cafehuila1', 'pitalito123', 'colombia123'];

function leerJSON(k, defecto) {
  // objeto sin prototipo: un usuario llamado "constructor" o "__proto__" no puede tocar Object.prototype
  try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return Object.assign(Object.create(null), v && typeof v === 'object' && !Array.isArray(v) ? v : defecto); } catch { return Object.assign(Object.create(null), defecto); }
}
function escribirJSON(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
const usuarios = () => leerJSON(K_USUARIOS, {});

export const normalizarUsuario = (u) => String(u ?? '').trim().toLowerCase();

export function almacenamientoDisponible() {
  try {
    localStorage.setItem('ch_prueba', '1');
    localStorage.removeItem('ch_prueba');
    return typeof indexedDB !== 'undefined' && !!(crypto && crypto.subtle);
  } catch { return false; }
}

/** Devuelve la lista de problemas de una contraseña (vacía si es válida). */
export function problemasClave(clave, usuario = '') {
  const p = [];
  const c = String(clave ?? '');
  if (c.length < 10) p.push('al menos 10 caracteres');
  if (c.length > 128) p.push('máximo 128 caracteres');
  if (!/[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(c) || !/\d/.test(c)) p.push('letras y números');
  if (usuario && c.toLowerCase().includes(normalizarUsuario(usuario))) p.push('que no contenga el usuario');
  if (COMUNES.includes(c.toLowerCase())) p.push('que no sea una contraseña común');
  return p;
}

// ---------- límite de intentos (frena la fuerza bruta desde la interfaz) ----------
function estadoIntentos(u) { return leerJSON(K_INTENTOS, {})[u] || { n: 0, hasta: 0 }; }
function registrarFallo(u) {
  const t = leerJSON(K_INTENTOS, {});
  const e = t[u] || { n: 0, hasta: 0 };
  e.n += 1;
  if (e.n >= 5) e.hasta = Date.now() + Math.min(15 * 60, 30 * 2 ** (e.n - 5)) * 1000;
  t[u] = e;
  escribirJSON(K_INTENTOS, t);
}
function limpiarFallos(u) { const t = leerJSON(K_INTENTOS, {}); delete t[u]; escribirJSON(K_INTENTOS, t); }
export function segundosBloqueo(usuario) {
  const e = estadoIntentos(normalizarUsuario(usuario));
  return Math.max(0, Math.ceil((e.hasta - Date.now()) / 1000));
}

const TIPOS_CUENTA = ['caficultor', 'experto', 'consumidor'];
async function iniciarSesion(id, usuario, clave, tipo) {
  const ahora = Date.now();
  // el tipo de cuenta solo decide el menú; los datos siguen cifrados en la bóveda
  await guardarSesion({ uid: id, usuario, clave, tipo: TIPOS_CUENTA.includes(tipo) ? tipo : 'caficultor', creada: ahora, ultima: ahora });
}

export function bovedaVacia(perfil) {
  const ahora = new Date().toISOString();
  return { version: 1, perfil, fincas: [], lotes: [], notas: [], cafes: [], experiencias: [], creado: ahora, actualizado: ahora };
}

/** Sobre del código de recuperación: código nuevo, su sal y la clave de datos cifrada con él. */
async function sobreRecuperacion(id, bytes) {
  const codigo = codigoRecuperacionNuevo();
  const salRec = aleatorio(16);
  const kek = await derivarClave(normalizarCodigo(codigo), salRec);
  return { codigo, salRec: aB64(salRec), sobreRec: await envolver(kek, bytes, aadRecuperacion(id)) };
}

/** Abre la bóveda con la contraseña. Las cuentas creadas antes del cifrado en sobre se migran al ingresar. */
async function abrirConClave(u, reg, clave) {
  const kek = await derivarClave(String(clave ?? ''), deB64(reg.sal), reg.iter);
  const caja = JSON.parse(localStorage.getItem(kBoveda(reg.uid)));
  if (reg.v === 2) {
    const bytes = await desenvolver(kek, reg.sobre, aadClave(reg.uid));
    const clave2 = await importarClaveDatos(bytes);
    return { bytes, clave: clave2, datos: await abrir(clave2, caja, reg.uid), reg };
  }
  // versión 1: la bóveda estaba cifrada directo con la clave de la contraseña
  const datos = await abrir(kek, caja, reg.uid);
  const bytes = claveDatosNueva();
  const clave2 = await importarClaveDatos(bytes);
  localStorage.setItem(kBoveda(reg.uid), JSON.stringify(await sellar(clave2, datos, reg.uid)));
  const nuevo = { ...reg, v: 2, sobre: await envolver(kek, bytes, aadClave(reg.uid)), salRec: null, sobreRec: null };
  const todos = usuarios();
  todos[u] = nuevo;
  escribirJSON(K_USUARIOS, todos);
  return { bytes, clave: clave2, datos, reg: nuevo };
}

/** Crea una cuenta nueva, deja la sesión abierta y devuelve el código de recuperación (se muestra una sola vez). */
export async function registrar(usuario, clave, perfil, { conRecuperacion = true } = {}) {
  const u = normalizarUsuario(usuario);
  if (!USUARIO_RE.test(u) || RESERVADOS.has(u)) throw new Error('El usuario debe tener de 3 a 32 caracteres: letras minúsculas, números, punto, guion o guion bajo.');
  const pr = problemasClave(clave, u);
  if (pr.length) throw new Error('La contraseña necesita ' + pr.join(', ') + '.');
  const todos = usuarios();
  if (Object.prototype.hasOwnProperty.call(todos, u)) throw new Error('Ese usuario ya existe en este dispositivo.');
  const sal = aleatorio(16);
  const id = uid(16);
  const kek = await derivarClave(clave, sal);
  const bytes = claveDatosNueva();
  const k = await importarClaveDatos(bytes);
  const rec = conRecuperacion ? await sobreRecuperacion(id, bytes) : { codigo: null, salRec: null, sobreRec: null };
  localStorage.setItem(kBoveda(id), JSON.stringify(await sellar(k, bovedaVacia(perfil), id)));
  todos[u] = { uid: id, v: 2, sal: aB64(sal), iter: ITERACIONES, sobre: await envolver(kek, bytes, aadClave(id)), salRec: rec.salRec, sobreRec: rec.sobreRec, creado: new Date().toISOString() };
  escribirJSON(K_USUARIOS, todos);
  await iniciarSesion(id, u, k, perfil?.tipo);
  return { id, usuario: u, codigo: rec.codigo };
}

/** Ingresa; el mensaje de error no revela si el usuario existe. */
export async function ingresar(usuario, clave) {
  const u = normalizarUsuario(usuario);
  const espera = segundosBloqueo(u);
  if (espera > 0) throw new Error(`Demasiados intentos. Espere ${espera} s.`);
  const reg = usuarios()[u];
  let abierta;
  try {
    // se deriva la clave aunque el usuario no exista, para no delatarlo por el tiempo de respuesta
    if (!reg) { await derivarClave(String(clave ?? ''), aleatorio(16)); throw new Error('no existe'); }
    abierta = await abrirConClave(u, reg, clave);
  } catch {
    registrarFallo(u);
    throw new Error(MENSAJE_GENERICO);
  }
  limpiarFallos(u);
  await iniciarSesion(reg.uid, u, abierta.clave, abierta.datos?.perfil?.tipo);
  return reg.uid;
}

/**
 * Olvidó la contraseña: con el código de recuperación pone una nueva. Si no recuerda el usuario, se deja
 * en blanco y se busca la cuenta de este dispositivo a la que corresponde el código. El código se cambia
 * por uno nuevo (cada código sirve una sola vez) y se devuelve para mostrarlo.
 */
export async function recuperar(usuario, codigo, nueva) {
  const u = normalizarUsuario(usuario);
  const clave = String(nueva ?? '');
  const llave = 'rec:' + (u || '*');
  const espera = segundosBloqueo(llave);
  if (espera > 0) throw new Error(`Demasiados intentos. Espere ${espera} s.`);
  const c = normalizarCodigo(codigo);
  if (!CODIGO_RE.test(c)) throw new Error('El código de recuperación tiene 20 letras y números (por ejemplo K7M2Q-9X4P1-…).');
  const todos = usuarios();
  const candidatos = (u ? [u] : Object.keys(todos)).filter((x) => todos[x]?.v === 2 && todos[x].sobreRec).slice(0, 20);
  let hallado = null;
  for (const x of candidatos) {
    const reg = todos[x];
    try {
      const kek = await derivarClave(c, deB64(reg.salRec));
      hallado = { u: x, reg, bytes: await desenvolver(kek, reg.sobreRec, aadRecuperacion(reg.uid)) };
      break;
    } catch { /* no es esta cuenta */ }
  }
  if (!hallado) {
    if (!candidatos.length) await derivarClave(c, aleatorio(16)); // mismo tiempo aunque no haya cuentas
    registrarFallo(llave);
    throw new Error(MENSAJE_RECUPERACION);
  }
  const pr = problemasClave(clave, hallado.u);
  if (pr.length) throw new Error('La nueva contraseña necesita ' + pr.join(', ') + '.');
  limpiarFallos(llave);
  const { reg, bytes } = hallado;
  const sal = aleatorio(16);
  const kek = await derivarClave(clave, sal);
  const rec = await sobreRecuperacion(reg.uid, bytes);
  todos[hallado.u] = { ...reg, sal: aB64(sal), iter: ITERACIONES, sobre: await envolver(kek, bytes, aadClave(reg.uid)), salRec: rec.salRec, sobreRec: rec.sobreRec };
  escribirJSON(K_USUARIOS, todos);
  limpiarFallos(hallado.u);
  const k = await importarClaveDatos(bytes);
  const datos = await abrir(k, JSON.parse(localStorage.getItem(kBoveda(reg.uid))), reg.uid);
  await iniciarSesion(reg.uid, hallado.u, k, datos?.perfil?.tipo);
  return { usuario: hallado.u, codigo: rec.codigo };
}

/** ¿Esta cuenta ya tiene código de recuperación? (las cuentas antiguas no lo tienen hasta generarlo) */
export function tieneRecuperacion(usuario) {
  const reg = usuarios()[normalizarUsuario(usuario)];
  return Boolean(reg?.v === 2 && reg.sobreRec);
}

/** Genera un código de recuperación nuevo (el anterior deja de servir). Pide la contraseña actual. */
export async function nuevoCodigoRecuperacion(sesion, clave) {
  const { reg, bytes } = await verificar(sesion.usuario, clave);
  const rec = await sobreRecuperacion(reg.uid, bytes);
  const todos = usuarios();
  todos[sesion.usuario] = { ...todos[sesion.usuario], salRec: rec.salRec, sobreRec: rec.sobreRec };
  escribirJSON(K_USUARIOS, todos);
  return rec.codigo;
}

export async function salir(destino = 'cuenta.html') {
  // las cuentas de demostración se borran al salir
  const s = await leerSesion();
  if (s && s.usuario.startsWith('demo-')) {
    localStorage.removeItem(kBoveda(s.uid));
    const todos = usuarios();
    delete todos[s.usuario];
    escribirJSON(K_USUARIOS, todos);
  }
  await borrarSesion();
  location.replace(destino);
}

/** Exige sesión; si no hay, redirige al ingreso. */
export async function requerirSesion() {
  const s = await leerSesion();
  if (!s) {
    location.replace('cuenta.html#ingresar');
    return new Promise(() => {}); // detiene la página mientras redirige
  }
  await tocarSesion(s);
  return s;
}

export { leerSesion };

async function verificar(usuario, clave) {
  const reg = usuarios()[usuario];
  if (!reg) throw new Error(MENSAJE_GENERICO);
  return abrirConClave(usuario, reg, clave).catch(() => { throw new Error('La contraseña actual no es correcta.'); });
}

export async function cambiarClave(sesion, actual, nueva) {
  const pr = problemasClave(nueva, sesion.usuario);
  if (pr.length) throw new Error('La nueva contraseña necesita ' + pr.join(', ') + '.');
  const { reg, bytes, clave, datos } = await verificar(sesion.usuario, actual);
  // la clave de datos no cambia: solo se vuelve a cifrar con la nueva contraseña
  const sal = aleatorio(16);
  const kek = await derivarClave(nueva, sal);
  const todos = usuarios();
  todos[sesion.usuario] = { ...reg, sal: aB64(sal), iter: ITERACIONES, sobre: await envolver(kek, bytes, aadClave(reg.uid)) };
  escribirJSON(K_USUARIOS, todos);
  await iniciarSesion(reg.uid, sesion.usuario, clave, datos?.perfil?.tipo);
}

export async function borrarCuenta(sesion, clave) {
  const { reg } = await verificar(sesion.usuario, clave);
  localStorage.removeItem(kBoveda(reg.uid));
  const todos = usuarios();
  delete todos[sesion.usuario];
  escribirJSON(K_USUARIOS, todos);
  await borrarSesion();
}

export function usuarioExiste(u) { return Object.prototype.hasOwnProperty.call(usuarios(), normalizarUsuario(u)); }
