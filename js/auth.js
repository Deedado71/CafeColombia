// Cuentas locales por caficultor: registro, ingreso, cambio de contraseña y borrado.
import { derivarClave, sellar, abrir, aleatorio, aB64, deB64, ITERACIONES } from './crypto.js';
import { guardarSesion, leerSesion, borrarSesion, tocarSesion } from './session.js';
import { uid } from './util.js';

const K_USUARIOS = 'ch_usuarios';
const K_INTENTOS = 'ch_intentos';
export const kBoveda = (id) => 'ch_boveda_' + id;
export const USUARIO_RE = /^[a-z0-9._-]{3,32}$/;
const RESERVADOS = new Set(['__proto__', 'constructor', 'prototype', 'hasownproperty', 'tostring', 'valueof']);
const MENSAJE_GENERICO = 'Usuario o contraseña incorrectos.';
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

/** Crea una cuenta nueva y deja la sesión abierta. */
export async function registrar(usuario, clave, perfil) {
  const u = normalizarUsuario(usuario);
  if (!USUARIO_RE.test(u) || RESERVADOS.has(u)) throw new Error('El usuario debe tener de 3 a 32 caracteres: letras minúsculas, números, punto, guion o guion bajo.');
  const pr = problemasClave(clave, u);
  if (pr.length) throw new Error('La contraseña necesita ' + pr.join(', ') + '.');
  const todos = usuarios();
  if (Object.prototype.hasOwnProperty.call(todos, u)) throw new Error('Ese usuario ya existe en este dispositivo.');
  const sal = aleatorio(16);
  const id = uid(16);
  const k = await derivarClave(clave, sal);
  localStorage.setItem(kBoveda(id), JSON.stringify(await sellar(k, bovedaVacia(perfil), id)));
  todos[u] = { uid: id, sal: aB64(sal), iter: ITERACIONES, creado: new Date().toISOString() };
  escribirJSON(K_USUARIOS, todos);
  await iniciarSesion(id, u, k, perfil?.tipo);
  return id;
}

/** Ingresa; el mensaje de error no revela si el usuario existe. */
export async function ingresar(usuario, clave) {
  const u = normalizarUsuario(usuario);
  const espera = segundosBloqueo(u);
  if (espera > 0) throw new Error(`Demasiados intentos. Espere ${espera} s.`);
  const reg = usuarios()[u];
  // se deriva la clave aunque el usuario no exista, para no delatarlo por el tiempo de respuesta
  const sal = reg ? deB64(reg.sal) : aleatorio(16);
  const k = await derivarClave(String(clave ?? ''), sal, reg ? reg.iter : ITERACIONES);
  let datos;
  try {
    if (!reg) throw new Error('no existe');
    datos = await abrir(k, JSON.parse(localStorage.getItem(kBoveda(reg.uid))), reg.uid);
  } catch {
    registrarFallo(u);
    throw new Error(MENSAJE_GENERICO);
  }
  limpiarFallos(u);
  await iniciarSesion(reg.uid, u, k, datos?.perfil?.tipo);
  return reg.uid;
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
  const k = await derivarClave(clave, deB64(reg.sal), reg.iter);
  const datos = await abrir(k, JSON.parse(localStorage.getItem(kBoveda(reg.uid))), reg.uid).catch(() => { throw new Error('La contraseña actual no es correcta.'); });
  return { reg, datos };
}

export async function cambiarClave(sesion, actual, nueva) {
  const pr = problemasClave(nueva, sesion.usuario);
  if (pr.length) throw new Error('La nueva contraseña necesita ' + pr.join(', ') + '.');
  const { reg, datos } = await verificar(sesion.usuario, actual);
  const sal = aleatorio(16);
  const k = await derivarClave(nueva, sal);
  localStorage.setItem(kBoveda(reg.uid), JSON.stringify(await sellar(k, datos, reg.uid)));
  const todos = usuarios();
  todos[sesion.usuario] = { ...reg, sal: aB64(sal), iter: ITERACIONES };
  escribirJSON(K_USUARIOS, todos);
  await iniciarSesion(reg.uid, sesion.usuario, k);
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
