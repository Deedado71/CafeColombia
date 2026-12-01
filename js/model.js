// Modelos del proyecto Voz de Origen (PDP, Universidad de los Andes).
// Todos son exploratorios: se ajustaron con 5 a 6 cafés de Pitalito y no están validados en cafés nuevos.

export const FAMILIAS = ['Frutos rojos', 'Frutas tropicales', 'Cítricos', 'Floral', 'Dulce', 'Frutos secos', 'Tostado', 'Especias'];
export const VARIEDADES = ['Bourbon', 'Geisha', 'Papayo', 'Caturra', 'Castillo', 'Pink Bourbon', 'Otra'];
export const PROCESOS = ['Lavado (convencional)', 'Honey', 'Natural', 'Anaeróbico', 'Carbono-maceración'];
export const TUESTES = ['Claro', 'Medio', 'Oscuro'];
export const CANALES = ['AAE', 'CT0', 'CA0', 'C00', 'AE1', 'CPA1(AAE)', 'CPA1(C00)', 'CPA1(AE1)'];
export const NOMBRE_CANAL = { AAE: 'umami', CT0: 'salado', CA0: 'acidez', C00: 'amargor', AE1: 'astringencia', 'CPA1(AAE)': 'riqueza', 'CPA1(C00)': 'regusto amargo', 'CPA1(AE1)': 'regusto astringente' };
export const ATRIBUTOS = [
  { k: 'fragancia', n: 'Fragancia' }, { k: 'aroma', n: 'Aroma' }, { k: 'acidez', n: 'Acidez' }, { k: 'dulzor', n: 'Dulzor' },
  { k: 'amargor', n: 'Amargor' }, { k: 'cuerpo', n: 'Cuerpo' }, { k: 'astringencia', n: 'Astringencia' }, { k: 'residual', n: 'Residual' },
];

// Perfil base por variedad (intensidad de las ocho familias). Bourbon, Geisha y Papayo
// salen de las medias del panel de 41 catadores; Caturra, Castillo y Pink Bourbon son aproximaciones.
export const BASE = {
  Bourbon: [2.0, 0.9, 1.7, 0.4, 1.6, 1.2, 3.0, 2.5],
  Geisha: [2.9, 1.0, 2.0, 0.7, 2.6, 1.2, 2.2, 2.0],
  Papayo: [1.0, 0.6, 1.3, 0.4, 1.7, 1.0, 2.4, 2.9],
  Caturra: [1.0, 0.6, 1.4, 0.8, 1.9, 1.4, 3.4, 2.3],
  Castillo: [1.2, 0.8, 1.2, 0.5, 1.6, 1.5, 3.6, 2.2],
  'Pink Bourbon': [2.6, 0.9, 1.9, 0.7, 2.2, 1.2, 2.6, 2.3],
  Otra: [1.97, 0.83, 1.67, 0.5, 1.97, 1.13, 2.53, 2.47],
};
export const BASE_MEDIDA = ['Bourbon', 'Geisha', 'Papayo'];
const PROC = { 'Lavado (convencional)': 0, Honey: 0.15, Natural: 0.3, 'Anaeróbico': 0.45, 'Carbono-maceración': 0.4 };
const TOST = { Claro: -0.15, Medio: 0, Oscuro: 0.3 };

// PLS de dos componentes: 8 canales de la lengua TS-5000Z + absorbancia a 420 nm → 8 familias.
// R² = 0,97 dentro de la muestra (n = 5); dejando un café fuera, R² negativo.
export const PLS = {
  mu: [2.7193, 2.0435, 3.2417, 6.2397, 3.1077, 0.759, 0.787, 0.1748],
  sd: [2.625, 0.8283, 3.2384, 4.8984, 1.8692, 0.272, 0.9504, 0.4442],
  muC: 0.776, sdC: 0.0802,
  b0: [1.829, 0.75, 1.567, 0.467, 1.857, 1.15, 2.393, 2.727],
  W: [
    [0.1589, -0.242, 0.1516, 0.1616, 0.1715, -0.061, 0.137, -0.083, -0.0282],
    [0.0111, -0.0593, 0.0055, 0.0113, 0.0149, -0.0526, 0.0009, -0.0463, 0.0234],
    [0.0053, -0.1104, -0.0075, 0.0054, 0.0127, -0.1191, -0.0166, -0.1008, 0.0605],
    [0.0211, -0.0659, 0.0161, 0.0215, 0.0251, -0.0466, 0.0113, -0.0433, 0.0164],
    [0.0431, -0.1694, 0.0285, 0.0439, 0.0536, -0.1351, 0.0158, -0.1217, 0.0545],
    [0.0101, -0.0135, 0.0098, 0.0102, 0.0107, -0.0018, 0.009, -0.0036, -0.0028],
    [0.0711, 0.0996, 0.0932, 0.0722, 0.0626, 0.2103, 0.1042, 0.1617, -0.1372],
    [-0.0815, 0.1644, -0.0728, -0.0828, -0.0907, 0.0774, -0.0619, 0.0812, -0.0098],
  ],
};

const ajustar = (v) => Math.max(0.1, v);

/** Estimador por finca: variedad, proceso, tueste y altitud. */
export function perfilPorFinca({ variedad, proceso, tueste, altitud }) {
  const alt = Number.isFinite(altitud) ? altitud : 1700;
  const mod = (PROC[proceso] || 0) + (TOST[tueste] || 0) + ((alt - 1700) / 1000) * 0.3;
  const vals = (BASE[variedad] || BASE.Bourbon).map((x) => ajustar(x + mod));
  vals[0] += mod * 0.5;
  vals[7] += mod * 0.3;
  vals[6] += (TOST[tueste] || 0) * 2;
  return vals.map(ajustar);
}

export function instrumentalCompleto(canales) {
  return CANALES.every((c) => Number.isFinite(canales?.[c]));
}

/** Modelo instrumental (PLS). Requiere los 8 canales; la absorbancia es opcional. */
export function perfilInstrumental(canales, a420) {
  const z = CANALES.map((c, i) => (canales[c] - PLS.mu[i]) / PLS.sd[i]);
  const zc = Number.isFinite(a420) ? (a420 - PLS.muC) / PLS.sdC : 0;
  return FAMILIAS.map((_, j) => ajustar(PLS.b0[j] + PLS.W[j].reduce((acc, w, k) => acc + w * (k === 8 ? zc : z[k]), 0)));
}

/** Perfil de un lote: observado (panel) > instrumental > estimado por finca. */
export function perfilLote(lote, finca) {
  const obs = lote.cata?.familias;
  if (obs && FAMILIAS.every((f) => Number.isFinite(obs[f]))) return { vals: FAMILIAS.map((f) => obs[f]), modo: 'observado por el panel' };
  if (instrumentalCompleto(lote.instrumental?.canales)) {
    return { vals: perfilInstrumental(lote.instrumental.canales, lote.instrumental.a420), modo: 'modelo instrumental (PLS, exploratorio)' };
  }
  return {
    vals: perfilPorFinca({ variedad: lote.variedad, proceso: lote.proceso, tueste: lote.tueste?.nivel, altitud: finca?.altitud }),
    modo: 'estimado por variedad, proceso, tueste y altitud',
  };
}

export const dominante = (vals) => FAMILIAS[vals.indexOf(Math.max(...vals))];

/** Índice de gusto orientativo (escala 1–10) y su equivalente lineal tipo SCA. No validado. */
export function indiceGusto(vals, altitud, tueste) {
  const alt = Number.isFinite(altitud) ? altitud : 1700;
  const g = Math.min(10, Math.max(1, 6.5 + (vals[0] + vals[4]) / 4 + (alt - 1600) / 500 - (TOST[tueste] || 0)));
  return { indice: g, sca: Math.round(g * 10 * 4) / 4 };
}

/** Etapas del lote para el seguimiento. */
export const ETAPAS = ['Cosecha', 'Fermentación', 'Secado', 'Tueste', 'Cata', 'Instrumental'];
export function etapasHechas(l) {
  return [
    !!l.fechaCosecha,
    Number.isFinite(l.fermentacion?.horas) || l.proceso === 'Natural' || l.fermentacion?.tipo === 'Sin fermentación',
    Number.isFinite(l.secado?.dias) || Number.isFinite(l.secado?.humedad),
    !!l.tueste?.nivel,
    Number.isFinite(l.cata?.gusto) || ATRIBUTOS.some((a) => Number.isFinite(l.cata?.[a.k])),
    instrumentalCompleto(l.instrumental?.canales) || Number.isFinite(l.instrumental?.a420),
  ];
}

/**
 * Alertas y recomendaciones por etapa. Las reglas resumen la literatura recopilada en el proyecto
 * (fermentación, secado, tueste y empaque) y el rango comercial de humedad del café verde.
 */
export function alertas(l, finca) {
  const out = [];
  const fe = l.fermentacion || {}, se = l.secado || {};
  if (Number.isFinite(fe.temp) && fe.temp >= 40) out.push({ nivel: 'bad', etapa: 'Fermentación', texto: `Fermentación a ${fe.temp} °C: por encima de 40 °C aumenta el riesgo de sabores defectuosos.` });
  if (Number.isFinite(fe.horas) && l.proceso === 'Lavado (convencional)' && (fe.horas < 18 || fe.horas > 24)) out.push({ nivel: 'warn', etapa: 'Fermentación', texto: `Fermentación de ${fe.horas} h: la guía del proyecto recomienda entre 18 y 24 h para el lavado.` });
  if (Number.isFinite(se.temp) && se.temp >= 40) out.push({ nivel: 'bad', etapa: 'Secado', texto: `Secado a ${se.temp} °C: el secado rápido sobre 40 °C degrada la calidad; prefiera secado lento.` });
  if (Number.isFinite(se.humedad) && (se.humedad < 10 || se.humedad > 12)) out.push({ nivel: 'warn', etapa: 'Secado', texto: `Humedad final de ${se.humedad} %: el rango comercial del café pergamino seco es 10–12 %.` });
  const { vals } = perfilLote(l, finca);
  const dom = dominante(vals);
  if (l.tueste?.nivel === 'Oscuro' && ['Frutos rojos', 'Cítricos', 'Floral', 'Frutas tropicales'].includes(dom)) out.push({ nivel: 'warn', etapa: 'Tueste', texto: `Perfil ${dom.toLowerCase()} con tueste oscuro: un tueste claro a medio conserva mejor las notas frutales y florales.` });
  if (!finca?.altitud) out.push({ nivel: 'info', etapa: 'Finca', texto: 'Registre la altitud, la exposición de la ladera, la sombra y el suelo de la finca para separar el efecto del lugar del de la variedad y el proceso.' });
  if (finca && !finca.sueloFecha) out.push({ nivel: 'info', etapa: 'Suelo', texto: 'La finca no tiene un análisis de suelo registrado. Hágalo antes de fertilizar o inocular: es el primer paso de la ruta de suelo de la guía.' });
  return out;
}

export const RECOMENDACIONES = [
  { etapa: 'Fermentación', texto: 'Controle la fermentación entre 18 y 24 h y por debajo de 40 °C. Las fermentaciones anaeróbicas y la co-inoculación con levaduras nativas amplían las notas frutales y florales (Pajuelo-Muñoz 2026; de Melo Oliveira 2025).' },
  { etapa: 'Secado', texto: 'Seque lento, por debajo de 40 °C y sin humo directo, hasta 10–12 % de humedad. El secado rápido a alta temperatura degrada la calidad (Benedicto 2023).' },
  { etapa: 'Tueste', texto: 'Para perfiles frutales y florales, tuestes claros a medios conservan los precursores del linalol y los ésteres; el tueste oscuro domina el perfil volátil sobre el origen (Zakidou 2021; Vezzulli 2023).' },
  { etapa: 'Empaque y venta', texto: 'Empaque con válvula unidireccional para retener el aroma; el precio responde más a la intensidad de aroma reportada que al sabor en taza (Barahona 2020). Registre la ficha sensorial de cada lote para la trazabilidad.' },
  { etapa: 'Finca', texto: 'Registre altitud, exposición de la ladera, sombra y suelo. En 13 fincas de Pitalito el microclima movió los atributos menos de un punto (di Donfrancesco 2019); en gradientes mayores la altitud y la ladera sí cambian la acidez (Avelino 2005).' },
  { etapa: 'Cata', texto: 'Cate en una sala sin ruido: con ruido de unos 85 dBA se perciben menos el dulzor, el amargor, la acidez y el aroma (Bravo-Moncayo 2020). Anote la palabra y el recuerdo que trae cada café.' },
];
