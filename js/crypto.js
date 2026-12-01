// Criptografía con la Web Crypto API del navegador (sin librerías externas).
// Cifrado en sobre: cada bóveda se cifra con una clave de datos aleatoria (AES-GCM 256, IV de 12 bytes,
// ligada a su usuario con AAD). Esa clave se guarda dos veces, cifrada con una clave que sale de la
// contraseña y con otra que sale del código de recuperación (PBKDF2-SHA-256, 310 000 iteraciones).
const enc = new TextEncoder();
const dec = new TextDecoder();
export const ITERACIONES = 310000;

export function aleatorio(n) { return crypto.getRandomValues(new Uint8Array(n)); }

export function aB64(buf) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(s);
}

export function deB64(t) {
  const s = atob(String(t));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

/** Deriva una clave AES-GCM no extraíble a partir de la contraseña. */
export async function derivarClave(clave, sal, iteraciones = ITERACIONES) {
  const base = await crypto.subtle.importKey('raw', enc.encode(String(clave).normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: sal, iterations: iteraciones, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

/** Cifra un objeto JSON. */
export async function sellar(clave, objeto, aad) {
  const iv = aleatorio(12);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(aad) }, clave, enc.encode(JSON.stringify(objeto)));
  return { v: 1, iv: aB64(iv), ct: aB64(ct) };
}

/** Descifra; lanza un error si la clave no corresponde o el contenido fue alterado. */
export async function abrir(clave, caja, aad) {
  if (!caja || caja.v !== 1 || typeof caja.iv !== 'string' || typeof caja.ct !== 'string') throw new Error('Formato de bóveda no válido');
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(caja.iv), additionalData: enc.encode(aad) }, clave, deB64(caja.ct));
  return JSON.parse(dec.decode(pt));
}

// ---------- cifrado en sobre ----------
/** Clave de datos nueva: 32 bytes aleatorios (se guardan solo cifrados). */
export function claveDatosNueva() { return aleatorio(32); }

/** Importa la clave de datos como CryptoKey no extraíble para la sesión. */
export function importarClaveDatos(bytes) {
  return crypto.subtle.importKey('raw', bytes, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/** Cifra la clave de datos con la clave derivada de un secreto (contraseña o código). */
export async function envolver(kek, bytes, aad) {
  const iv = aleatorio(12);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(aad) }, kek, bytes);
  return { iv: aB64(iv), ct: aB64(ct) };
}

/** Descifra la clave de datos; lanza un error si el secreto no corresponde. */
export async function desenvolver(kek, sobre, aad) {
  if (!sobre || typeof sobre.iv !== 'string' || typeof sobre.ct !== 'string') throw new Error('Sobre no válido');
  const b = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deB64(sobre.iv), additionalData: enc.encode(aad) }, kek, deB64(sobre.ct)));
  if (b.length !== 32) throw new Error('Sobre no válido');
  return b;
}

// Código de recuperación: 20 caracteres del alfabeto de Crockford (sin I, L, O ni U para no confundirlos),
// unos 100 bits de azar, mostrado en grupos de cinco: K7M2Q-9X4P1-...
const ALFABETO = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export function codigoRecuperacionNuevo() {
  const b = aleatorio(20);
  const c = Array.from(b, (x) => ALFABETO[x & 31]).join('');
  return c.match(/.{5}/g).join('-');
}
/** Normaliza lo que la persona escribe: mayúsculas, sin espacios ni guiones, O→0 e I/L→1. */
export function normalizarCodigo(t) {
  return String(t ?? '').toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
}
export const CODIGO_RE = /^[0-9A-HJKMNP-TV-Z]{20}$/;
