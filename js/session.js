// Sesión: la clave de la bóveda se guarda como CryptoKey NO extraíble en IndexedDB,
// así ninguna página ni script puede leer sus bytes. Expira por inactividad y por tiempo total.
const DB = 'cafehuila';
const ALMACEN = 'sesion';
export const INACTIVIDAD_MS = 30 * 60 * 1000; // 30 min sin actividad
export const MAXIMA_MS = 12 * 60 * 60 * 1000; // 12 h desde el ingreso

function abrirDB() {
  return new Promise((ok, mal) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(ALMACEN);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => mal(r.error);
  });
}

async function operar(modo, fn) {
  const db = await abrirDB();
  return new Promise((ok, mal) => {
    const tx = db.transaction(ALMACEN, modo);
    const req = fn(tx.objectStore(ALMACEN));
    tx.oncomplete = () => { db.close(); ok(req ? req.result : undefined); };
    tx.onerror = () => { db.close(); mal(tx.error); };
  });
}

export async function guardarSesion(sesion) {
  await operar('readwrite', (st) => st.put(sesion, 'actual'));
}

export async function borrarSesion() {
  try { await operar('readwrite', (st) => st.delete('actual')); } catch { /* sin IndexedDB no hay sesión */ }
  try { sessionStorage.removeItem('ch_tick'); } catch { /* nada */ }
}

/** Devuelve la sesión vigente o null (y la borra si venció). */
export async function leerSesion() {
  let s;
  try { s = await operar('readonly', (st) => st.get('actual')); } catch { return null; }
  if (!s || !s.uid || !s.clave) return null;
  const ahora = Date.now();
  if (ahora - s.ultima > INACTIVIDAD_MS || ahora - s.creada > MAXIMA_MS) {
    await borrarSesion();
    return null;
  }
  return s;
}

/** Marca actividad (como máximo una escritura por minuto). */
export async function tocarSesion(s) {
  const ahora = Date.now();
  if (ahora - s.ultima < 60 * 1000) return;
  s.ultima = ahora;
  try { await guardarSesion(s); } catch { /* nada */ }
}
