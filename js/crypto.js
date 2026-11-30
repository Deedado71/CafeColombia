// Criptografía con la Web Crypto API del navegador (sin librerías externas).
// Clave = PBKDF2-SHA-256 (310 000 iteraciones, sal aleatoria de 16 bytes) → AES-GCM 256.
// Cada bóveda se cifra con AES-GCM (IV aleatorio de 12 bytes) y se liga a su usuario con datos adicionales (AAD).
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
