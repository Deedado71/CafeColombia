// El ciclo de Voz de Origen: catálogo común (panel, cafés propios y cafés publicados) y resúmenes de lo que
// dicen productores, expertos y consumidores de cada café. Lo usan Experiencias y los tres paneles.
import { ROLES, ATRIBUTOS_CATA, SENTIDOS, DEFECTOS } from './store.js';
import { CAFES_PANEL, ATRIBUTOS_PANEL } from './experiencias-panel.js';
import { experienciasAprobadas, cafesAprobados } from './nube.js';

const GRUPO = Object.fromEntries(ROLES.map(([k, , g]) => [k, g]));
export const grupoDe = (rol) => GRUPO[rol] || 'consumidores';
export const media = (xs) => { const v = xs.filter(Number.isFinite); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };

/** Lo publicado en Voz de Origen. Nunca lanza: sin conexión devuelve listas vacías y error = true. */
export async function cargarCompartido() {
  const [exp, cafes] = await Promise.allSettled([experienciasAprobadas(), cafesAprobados()]);
  return {
    experiencias: exp.status === 'fulfilled' ? exp.value : [],
    cafes: cafes.status === 'fulfilled' ? cafes.value : [],
    error: exp.status === 'rejected' || cafes.status === 'rejected',
  };
}

/** Catálogo: los seis cafés del panel, los de esta cuenta y los publicados por otras personas. */
export function catalogo(datos, compartido) {
  const panel = CAFES_PANEL.map((c) => ({ ...c, id: c.id.toLowerCase(), codigo: c.id, delPanel: true, origen: 'Pitalito, Huila' }));
  const publicados = new Set((compartido?.cafes || []).map((c) => c.id));
  const propios = (datos?.cafes || []).map((c) => ({ ...c, delPanel: false, propio: true, aprobado: publicados.has(c.id) }));
  const vistos = new Set([...panel, ...propios].map((c) => c.id));
  const comunidad = [];
  for (const c of compartido?.cafes || []) {
    if (vistos.has(c.id)) continue;
    vistos.add(c.id);
    comunidad.push({ ...c, delPanel: false, comunidad: true, aprobado: true });
  }
  // cafés que solo conocemos por una experiencia aprobada (versión anterior, sin café publicado)
  for (const x of compartido?.experiencias || []) {
    if (vistos.has(x.cafe)) continue;
    vistos.add(x.cafe);
    comunidad.push({ id: x.cafe, nombre: x.cafeNombre || 'Café de la comunidad', origen: 'compartido en Voz de Origen', delPanel: false, comunidad: true });
  }
  return [...panel, ...propios, ...comunidad];
}

/** Resumen de lo que dicen de un café: experiencias compartidas y, si se pasan, las propias. */
export function resumenCafe(cafe, compartidas = [], propias = []) {
  const ids = new Set(propias.map((e) => e.nube).filter(Boolean));
  const todas = [...propias, ...compartidas.filter((x) => x.cafe === cafe.id && !ids.has(x.id))].filter((x) => x.cafe === cafe.id);
  const por = (g) => todas.filter((x) => grupoDe(x.rol) === g);
  const catas = todas.filter((x) => Object.keys(x.puntajes || {}).length);
  // las catas se resumen por grupo: no se mezclan expertos, consumidores y productores en una sola media
  const catasDe = (g) => catas.filter((x) => grupoDe(x.rol) === g);
  const mediaPuntajes = (lista) => Object.fromEntries(ATRIBUTOS_CATA.map(([k]) => [k, media(lista.map((x) => x.puntajes[k]))]));
  // lo percibido por sentido: término → cuántas personas y de qué grupos
  const sentidos = {};
  for (const [k] of SENTIDOS) {
    const m = new Map();
    for (const x of todas) for (const t of x.sentidos?.[k] || []) {
      const e = m.get(t) || { termino: t, n: 0, grupos: new Set() };
      e.n += 1; e.grupos.add(grupoDe(x.rol)); m.set(t, e);
    }
    sentidos[k] = [...m.values()].sort((a, b) => b.n - a.n || a.termino.localeCompare(b.termino)).slice(0, 12).map((e) => ({ ...e, grupos: [...e.grupos] }));
  }
  const defectos = DEFECTOS.map(([k, t]) => {
    const v = todas.map((x) => x.defectos?.[k]).filter(Number.isFinite);
    return { clave: k, nombre: t, n: v.length, intensidad: media(v) };
  }).filter((d) => d.n).sort((a, b) => b.n - a.n);
  const palabras = new Map();
  for (const x of todas) if (x.palabra) { const w = x.palabra.toLowerCase(); palabras.set(w, (palabras.get(w) || 0) + 1); }
  const compra = todas.filter((x) => x.compraria);
  return {
    n: todas.length,
    expertos: por('expertos').length,
    consumidores: por('consumidores').length,
    productores: por('productores').length,
    gustoExpertos: media(por('expertos').map((x) => x.gusto)),
    gustoConsumidores: media(por('consumidores').map((x) => x.gusto)),
    compraria: compra.length ? (100 * compra.filter((x) => x.compraria === 'Sí').length) / compra.length : null,
    catas: catasDe('expertos').length,
    catasTotal: catas.length,
    catasPor: { expertos: catasDe('expertos').length, consumidores: catasDe('consumidores').length, productores: catasDe('productores').length },
    puntajes: mediaPuntajes(catasDe('expertos')),
    puntajesPor: { expertos: mediaPuntajes(catasDe('expertos')), consumidores: mediaPuntajes(catasDe('consumidores')), productores: mediaPuntajes(catasDe('productores')) },
    sentidos,
    defectos,
    panel: cafe.delPanel ? ATRIBUTOS_PANEL[cafe.codigo] || null : null,
    palabras: [...palabras.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6),
    recuerdos: todas.filter((x) => x.recuerdo).slice(0, 3).map((x) => x.recuerdo),
  };
}
