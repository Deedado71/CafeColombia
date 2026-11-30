// Base de la conexión con Supabase (sin dependencias): configuración, peticiones y conteo de visitas.
// Solo usa la clave PUBLICABLE, que es pública por diseño: los permisos los fijan las reglas (RLS)
// y las funciones de supabase/esquema.sql. La clave secreta nunca va en el navegador.
export const NUBE = Object.freeze({
  url: 'https://risofzqdgtksjctjemfb.supabase.co',
  clave: 'sb_publishable_TYNIaUpJCl4k341dZLG77w_OWGi0gGJ',
});
const TIEMPO_MS = 8000;

/** Petición a Supabase. El token del administrador (si hay) va en Authorization; la clave publicable solo en apikey. */
export async function pedir(ruta, { metodo = 'GET', cuerpo, token, prefer } = {}) {
  const headers = { apikey: NUBE.clave, Accept: 'application/json' };
  if (cuerpo !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  if (prefer) headers.Prefer = prefer;
  const r = await fetch(NUBE.url + ruta, {
    method: metodo, headers, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: AbortSignal.timeout(TIEMPO_MS),
  });
  const txt = await r.text();
  let datos = null;
  try { datos = txt ? JSON.parse(txt) : null; } catch { datos = null; }
  if (!r.ok) {
    // solo se muestra el mensaje de las funciones propias (frases cortas en español), nunca detalles internos
    const msg = datos && typeof datos.message === 'string' && /^[A-ZÁÉÍÓÚ][\p{L}\s.,]{3,90}$/u.test(datos.message) ? datos.message : null;
    const e = new Error(msg || (r.status === 401 || r.status === 403 ? 'Sin permiso' : 'No se pudo conectar con el servidor'));
    e.status = r.status;
    throw e;
  }
  return datos;
}

/** Cuenta una vista de página: sin cookies, sin identificadores, y respetando "no rastrear". */
export function registrarVisita(pagina) {
  try {
    if (navigator.doNotTrack === '1' || navigator.globalPrivacyControl === true) return;
    if (!/^[a-z0-9-]{1,30}$/.test(pagina)) return;
    pedir('/rest/v1/rpc/registrar_visita', { metodo: 'POST', cuerpo: { p_pagina: pagina } }).catch(() => {});
  } catch { /* sin conexión: no pasa nada */ }
}

