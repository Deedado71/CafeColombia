// «Su taza»: predicciones para quien toma café, a partir del panel de Pitalito y de la literatura.
// Todo es exploratorio: el modelo de gusto sale de 246 hojas de 41 personas y seis cafés.
import { FAMILIAS, perfilPorFinca } from './model.js';
import { CAFES_PANEL, NOTAS_PANEL, ATRIBUTOS_PANEL } from './experiencias-panel.js';

// Notas de la hoja de cata agrupadas en las ocho familias del modelo.
export const NOTAS_FAMILIA = {
  'Frutos rojos': ['Vino tinto', 'Ciruela', 'Cereza', 'Fresa'],
  'Frutas tropicales': ['Maracuyá', 'Mango', 'Durazno'],
  'Cítricos': ['Naranja', 'Limón mandarino', 'Limón', 'Lima', 'Bergamota'],
  Floral: ['Jazmín', 'Rosa', 'Manzanilla'],
  Dulce: ['Caramelo', 'Miel de abejas', 'Azúcar morena', 'Malta', 'Galleta'],
  'Frutos secos': ['Avellana', 'Nuez', 'Almendra'],
  Tostado: ['Chocolate amargo', 'Cocoa', 'Chocolate de leche'],
  Especias: ['Tierra mojada', 'Madera', 'Tabaco', 'Canela', 'Cardamomo'],
};

// Gusto global (1 a 9) del panel: modelo mixto con el catador como efecto aleatorio, 246 hojas.
// Dejando cada café fuera del ajuste, el error absoluto medio fue de 0,22 puntos (n = 6 cafés).
export const MODELO_GUSTO = { b0: 3.17, dulzor: 0.3406, amargor: -0.288, aroma: 0.1943, cuerpo: 0.2064, eam: 0.22, deIndividual: 1.8 };
export const VARIABLES_GUSTO = ['dulzor', 'amargor', 'aroma', 'cuerpo'];
export const MEDIAS_PANEL = { dulzor: 3.97, amargor: 5.56, aroma: 5.7, cuerpo: 4.82 };
const acotar = (v, a = 1, b = 9) => Math.min(b, Math.max(a, v));
const num = (v) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : null);

/** Gusto que el panel predice para unos atributos (los que falten toman la media del panel). */
export function gustoPanel(atributos) {
  const x = (k) => num(atributos?.[k]) ?? MEDIAS_PANEL[k];
  return acotar(MODELO_GUSTO.b0 + VARIABLES_GUSTO.reduce((s, k) => s + MODELO_GUSTO[k] * x(k), 0));
}

/** Perfil de familias de un café del panel: media del % de hojas que marcaron cada nota de la familia. */
export function perfilPanel(id) {
  const n = NOTAS_PANEL[id];
  if (!n) return null;
  return FAMILIAS.map((f) => NOTAS_FAMILIA[f].reduce((s, t) => s + (n[t] || 0), 0) / NOTAS_FAMILIA[f].length);
}

export function correlacion(a, b) {
  const n = Math.min(a.length, b.length);
  const ma = a.slice(0, n).reduce((s, x) => s + x, 0) / n, mb = b.slice(0, n).reduce((s, x) => s + x, 0) / n;
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; }
  return saa && sbb ? sab / Math.sqrt(saa * sbb) : 0;
}

/** Los cafés del panel ordenados por parecido de perfil (correlación de las ocho familias). */
export function parecidos(vals) {
  return CAFES_PANEL.map((c) => ({ id: c.id, nombre: c.nombre, r: correlacion(vals, perfilPanel(c.id)) }))
    .sort((a, b) => b.r - a.r);
}

/** «¿A qué sabrá?»: perfil estimado desde la etiqueta, el café del panel más parecido y sus notas probables. */
export function aQueSabra({ variedad, proceso, tueste, altitud }) {
  const vals = perfilPorFinca({ variedad, proceso, tueste, altitud });
  const orden = FAMILIAS.map((f, i) => ({ familia: f, v: vals[i] })).sort((a, b) => b.v - a.v);
  const cercanos = parecidos(vals);
  const ref = cercanos[0];
  const notasRef = NOTAS_PANEL[ref.id];
  const notas = orden.slice(0, 3).map((o) => ({
    familia: o.familia,
    notas: [...NOTAS_FAMILIA[o.familia]].sort((a, b) => (notasRef[b] || 0) - (notasRef[a] || 0)).slice(0, 3),
  }));
  return { vals, orden, cercanos, ref, notas, medido: ['Bourbon', 'Geisha', 'Papayo'].includes(variedad) };
}

// ---------- gusto personal: se aprende de las catas de cada cuenta ----------
function resolver(A, b) {
  const n = b.length, M = A.map((fila, i) => [...fila, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let f = c + 1; f < n; f++) if (Math.abs(M[f][c]) > Math.abs(M[p][c])) p = f;
    [M[c], M[p]] = [M[p], M[c]];
    if (Math.abs(M[c][c]) < 1e-12) return null;
    for (let f = 0; f < n; f++) {
      if (f === c) continue;
      const k = M[f][c] / M[c][c];
      for (let j = c; j <= n; j++) M[f][j] -= k * M[c][j];
    }
  }
  return M.map((fila, i) => fila[n] / fila[i]);
}

/**
 * Ajusta, sobre el modelo del panel, cuánto pesa cada atributo para esta persona. Con pocas catas
 * el ajuste se encoge hacia el panel (regresión ridge hacia el modelo del panel); hacen falta 3.
 */
export function modeloPersonal(catas, { lambda = 8, minimo = 3 } = {}) {
  const filas = (catas || []).map((e) => e?.puntajes).filter((p) => p && Number.isFinite(Number(p.gusto)));
  if (filas.length < minimo) return { n: filas.length, listo: false };
  const X = filas.map((p) => [1, ...VARIABLES_GUSTO.map((k) => (num(p[k]) ?? MEDIAS_PANEL[k]) - MEDIAS_PANEL[k])]);
  const y = filas.map((p) => Number(p.gusto) - gustoPanel(p));
  const d = 5, A = Array.from({ length: d }, (_, i) => Array.from({ length: d }, (_, j) => X.reduce((s, x) => s + x[i] * x[j], 0) + (i === j ? (i === 0 ? 1 : lambda) : 0)));
  const b = Array.from({ length: d }, (_, i) => X.reduce((s, x, f) => s + x[i] * y[f], 0));
  const beta = resolver(A, b);
  if (!beta) return { n: filas.length, listo: false };
  const pesos = Object.fromEntries(VARIABLES_GUSTO.map((k, i) => [k, MODELO_GUSTO[k] + beta[i + 1]]));
  const errorPanel = filas.reduce((s, p) => s + Math.abs(Number(p.gusto) - gustoPanel(p)), 0) / filas.length;
  return { n: filas.length, listo: true, desplazamiento: beta[0], pesos, errorPanel };
}

export function gustoPersonal(atributos, modelo) {
  if (!modelo?.listo) return null;
  const x = (k) => (num(atributos?.[k]) ?? MEDIAS_PANEL[k]) - MEDIAS_PANEL[k];
  return acotar(gustoPanel(atributos) + modelo.desplazamiento + VARIABLES_GUSTO.reduce((s, k) => s + (modelo.pesos[k] - MODELO_GUSTO[k]) * x(k), 0));
}

/** Los seis cafés del panel ordenados por el gusto que se le predice a esta persona (o al panel). */
export function ranking(modelo) {
  return CAFES_PANEL.map((c) => {
    const a = ATRIBUTOS_PANEL[c.id];
    return { id: c.id, nombre: c.nombre, panel: gustoPanel(a), suyo: gustoPersonal(a, modelo), observado: a.gusto };
  }).sort((a, b) => (b.suyo ?? b.panel) - (a.suyo ?? a.panel));
}

// ---------- frente al mundo ----------
const FRUTAL = ['Frutos rojos', 'Frutas tropicales', 'Cítricos', 'Floral'].map((f) => FAMILIAS.indexOf(f));
const TOSTADO = ['Frutos secos', 'Tostado'].map((f) => FAMILIAS.indexOf(f));
/** Índice de −1 (tostado y nueces) a +1 (frutal y floral) dentro de un mismo perfil. */
export function indiceFrutal(vals) {
  const pf = FRUTAL.reduce((s, i) => s + vals[i], 0) / FRUTAL.length, pt = TOSTADO.reduce((s, i) => s + vals[i], 0) / TOSTADO.length;
  return pf + pt > 0 ? (pf - pt) / (pf + pt) : 0;
}
/**
 * Posición en el eje frutal ↔ tostado. Los cafés del panel salen de sus hojas; un café estimado se
 * calibra: se compara con lo que el mismo estimador da para los cafés del panel, para usar una sola escala.
 */
export function ejeMundo(vals) {
  const VAR = { G: 'Geisha', BRN: 'Bourbon', PAP: 'Papayo', CAT: 'Caturra', MH: 'Otra', BR: 'Pink Bourbon' };
  const panel = CAFES_PANEL.map((c) => ({ id: c.id, nombre: c.nombre, x: indiceFrutal(perfilPanel(c.id)) }));
  const est = CAFES_PANEL.map((c) => indiceFrutal(perfilPorFinca({ variedad: VAR[c.id] || 'Otra', proceso: c.proceso, tueste: 'Medio' })));
  const m = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
  const sd = (xs) => Math.sqrt(m(xs.map((x) => (x - m(xs)) ** 2))) || 1;
  const xsP = panel.map((p) => p.x);
  const suyo = m(xsP) + ((indiceFrutal(vals) - m(est)) / sd(est)) * sd(xsP);
  return { panel, suyo: Math.max(-1, Math.min(1, suyo)) };
}

// ---------- cómo servirlo ----------
export const FUENTES = {
  chapko: { cita: 'Chapko y Seo, 2019', url: 'https://doi.org/10.1016/j.foodres.2018.12.026' },
  bravo: { cita: 'Bravo-Moncayo et al., 2020', url: 'https://doi.org/10.1016/j.foodqual.2020.104020' },
  vandoorn: { cita: 'Van Doorn, Wuillemin y Spence, 2014', url: 'https://doi.org/10.1186/2044-7248-3-10' },
  akiyama: { cita: 'Akiyama et al., 2008', url: 'https://doi.org/10.1111/j.1750-3841.2008.00752.x' },
  yeager: { cita: 'Yeager et al., 2022', url: 'https://doi.org/10.1111/1750-3841.16089' },
  crisinel: { cita: 'Crisinel et al., 2012', url: 'https://doi.org/10.1016/j.foodqual.2011.08.009' },
  wang: { cita: 'Wang, Spence y Knoeferle, 2020', url: 'https://doi.org/10.1037/xhp0000820' },
  yener: { cita: 'Yener et al., 2015', url: 'https://doi.org/10.1016/j.foodres.2014.12.046' },
  chambers: { cita: 'Chambers et al., 2016', url: 'https://doi.org/10.1111/joss.12237' },
};

/** Qué cambia en la taza según cómo se sirve. Cada frase dice la dirección del efecto y su fuente. */
export function comoServirlo({ temperatura, lugar, taza, tueste }) {
  const out = [];
  if (temperatura === 'caliente') out.push({ f: 'chapko', t: 'Caliente (70 a 55 °C) el café se percibe distinto que tibio (40 a 25 °C): la temperatura cambió 18 de 32 atributos, más que el origen del café (7). Pruébelo ahora y otra vez cuando se entibie; puede descubrir notas que caliente no aparecen.' });
  else out.push({ f: 'chapko', t: 'Tibio (40 a 25 °C) el café se percibe distinto que caliente (70 a 55 °C): la temperatura cambió 18 de 32 atributos, más que el origen del café (7). Si lo prueba también caliente, compare.' });
  if (lugar === 'ruidoso') out.push({ f: 'bravo', t: 'Con ruido de unos 85 dB, como un patio de comidas, se perciben menos el dulzor, el amargor, la acidez y el aroma, y el café gusta menos. Para catarlo, busque un lugar tranquilo.' });
  else out.push({ f: 'bravo', t: 'En silencio se perciben mejor el dulzor, el amargor, la acidez y el aroma que con ruido de patio de comidas (unos 85 dB).' });
  if (taza === 'blanca') out.push({ f: 'vandoorn', t: 'En taza blanca, un café con leche se calificó más intenso y menos dulce que en taza transparente o azul. Si quiere que se sienta más dulce, pruebe otra taza.' });
  else if (taza === 'transparente' || taza === 'azul') out.push({ f: 'vandoorn', t: `En taza ${taza}, un café con leche se calificó más dulce que en taza blanca, donde se sintió más intenso.` });
  if (tueste === 'Claro') out.push({ f: 'akiyama', t: 'En cafés etíopes, el tueste claro tuvo la mayor cantidad de cetona de frambuesa, un aroma dulce-frutal. Un tueste claro favorece las notas frutales.' });
  else if (tueste === 'Oscuro') out.push({ f: 'yeager', t: 'El tueste es lo que más oscurece la bebida, y la temperatura de preparación lo modula. En tueste oscuro, el modelo sube el tostado y baja lo frutal.' });
  else out.push({ f: 'yeager', t: 'El color de la bebida depende sobre todo del tueste. En tuestes claros y medios, preparado en frío tiende al rojizo y en caliente, al negro.' });
  return out;
}

// ---------- paisaje sonoro ----------
/**
 * Mezcla del sonido: tonos agudos y suaves acompañan lo dulce; graves y metálicos, lo amargo
 * (Crisinel et al., 2012). Devuelve la proporción de agudo (0 a 1) según el perfil.
 */
export function mezclaSonido(vals, modo = 'acorde') {
  if (modo === 'dulce') return 1;
  if (modo === 'amargo') return 0;
  const i = (f) => vals[FAMILIAS.indexOf(f)];
  const dulce = i('Dulce') + i('Frutos rojos') + i('Frutas tropicales') + i('Floral') + i('Cítricos');
  const amargo = i('Tostado') + i('Especias') + i('Frutos secos');
  const p = dulce / (dulce + amargo * 5 / 3 || 1);
  return Math.max(0.15, Math.min(0.85, p));
}
