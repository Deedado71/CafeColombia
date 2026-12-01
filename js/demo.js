// Datos de demostración: los seis cafés de Pitalito del estudio.
// Panel (41 catadores), lengua TS-5000Z y absorbancia a 420 nm son datos reales del proyecto.
// Fechas de cosecha, tipo de fermentación y días de secado son ilustrativos.
import { registrar } from './auth.js';
import { uid } from './util.js';
import { cargar, guardar, normalizarFinca, normalizarLote } from './store.js';

const FAM = ['Frutos rojos', 'Frutas tropicales', 'Cítricos', 'Floral', 'Dulce', 'Frutos secos', 'Tostado', 'Especias'];
const PANEL = {
  BRN: [6.41, 6.46, 5.51, 4.54, 5.98, 5.66, 4.83, 5.93, 5.5, [3.46, 0.77, 1.47, 0.5, 1.83, 1.24, 3.85, 2.04]],
  G: [6.32, 6.12, 5.46, 4.59, 5.05, 5.05, 4.05, 6.07, 5.9, [2.7, 0.98, 1.98, 0.77, 2.63, 1.21, 1.81, 2.09]],
  PAP: [5.88, 5.76, 5.46, 3.17, 5.98, 4.46, 4.32, 4.83, 4.4, [0.76, 0.38, 1.2, 0.33, 1.57, 0.81, 2.05, 3.34]],
  CAT: [6.02, 5.2, 5.07, 4.0, 6.05, 4.61, 4.24, 5.02, 4.9, [1.24, 0.51, 1.62, 0.42, 2.05, 1.29, 2.8, 2.47]],
  MH: [5.17, 5.05, 4.8, 3.46, 5.41, 4.32, 3.83, 4.88, 4.5, [0.94, 0.85, 1.26, 0.43, 1.64, 1.52, 2.27, 3.16]],
  BR: [6.15, 5.59, 5.0, 4.05, 4.9, 4.8, 3.95, 4.73, 5.0, [1.28, 0.76, 1.93, 0.3, 1.62, 0.97, 1.98, 3.0]],
};
const LENGUA = {
  BR: [-0.63, 2.352, -0.789, -0.356, 0.701, 0.709, -0.656, 0.162],
  BRN: [6.481, 1.425, 8.496, 13.279, 5.805, 1.2, 2.214, 0.632],
  G: [4.705, 0.955, 4.912, 9.935, 4.616, 0.345, 1.257, -0.555],
  MH: [0.456, 2.114, 0.9, 2.637, 1.704, 0.746, 0.369, 0.636],
  PAP: [2.584, 3.371, 2.689, 5.704, 2.713, 0.795, 0.751, -0.002],
};
const A420 = { BR: 0.93, G: 0.763, MH: 0.762, PAP: 0.713, BRN: 0.712, CAT: 0.594 };
const CANALES = ['AAE', 'CT0', 'CA0', 'C00', 'AE1', 'CPA1(AAE)', 'CPA1(C00)', 'CPA1(AE1)'];
const ATR = ['fragancia', 'aroma', 'acidez', 'dulzor', 'amargor', 'cuerpo', 'astringencia', 'residual'];

const LOTES = [
  { c: 'CAT', codigo: 'Caturro lavado', variedad: 'Caturra', proceso: 'Lavado (convencional)', cosecha: '2026-04-10', fer: { tipo: 'Sin fermentación' }, tueste: 'Medio' },
  { c: 'PAP', codigo: 'Papayo lavado', variedad: 'Papayo', proceso: 'Lavado (convencional)', cosecha: '2026-05-02', fer: { tipo: 'Tanque abierto (aeróbica)', horas: 20, temp: 24 }, tueste: 'Medio' },
  { c: 'MH', codigo: 'María Elena fermentado', variedad: 'Otra', proceso: 'Lavado (convencional)', cosecha: '2026-05-20', fer: { tipo: 'Tanque abierto (aeróbica)', horas: 30, temp: 26 }, tueste: 'Oscuro' },
  { c: 'BR', codigo: 'Bourbon rosado lavado', variedad: 'Pink Bourbon', proceso: 'Lavado (convencional)', cosecha: '2026-06-15', fer: { tipo: 'Tanque abierto (aeróbica)', horas: 22, temp: 23 }, tueste: 'Medio' },
  { c: 'BRN', codigo: 'Bourbon rojo natural', variedad: 'Bourbon', proceso: 'Natural', cosecha: '2026-07-08', fer: { tipo: 'Tanque abierto (aeróbica)', horas: 24, temp: 25 }, tueste: 'Medio' },
  { c: 'G', codigo: 'Geisha fermentado', variedad: 'Geisha', proceso: 'Anaeróbico', cosecha: '2026-08-01', fer: { tipo: 'Anaeróbica', horas: 36, temp: 22 }, tueste: 'Medio' },
];

export async function sembrarDemo(sesion, datos) {
  const finca = normalizarFinca({ nombre: 'Finca de demostración', vereda: '', municipio: 'Pitalito', notas: 'Seis cafés del estudio. Panel, lengua electrónica y absorbancia son datos reales; fechas y fermentaciones son ilustrativas.' });
  datos.fincas.push(finca);
  for (const l of LOTES) {
    const p = PANEL[l.c];
    const cata = { fecha: '2026-10-23', gusto: p[8], catadores: 41, familias: Object.fromEntries(FAM.map((f, i) => [f, p[9][i]])) };
    ATR.forEach((a, i) => { cata[a] = p[i]; });
    const canales = LENGUA[l.c] ? Object.fromEntries(CANALES.map((c, i) => [c, LENGUA[l.c][i]])) : {};
    datos.lotes.push(normalizarLote({
      id: uid(), fincaId: finca.id, codigo: l.codigo, variedad: l.variedad, proceso: l.proceso, fechaCosecha: l.cosecha,
      fermentacion: l.fer, secado: { metodo: 'Marquesina / parabólico', dias: 15, temp: 32, humedad: 11 },
      tueste: { nivel: l.tueste, fecha: '2026-10-20' }, cata, instrumental: { canales, a420: A420[l.c] },
      notas: 'Lote de demostración (datos del estudio).',
    }, datos.fincas));
  }
  datos.perfil.nombre = datos.perfil.nombre || 'Cuenta de demostración';
  await guardar(sesion, datos);
}

/** Crea una cuenta temporal de demostración (se borra al salir) y la llena. */
export async function crearCuentaDemo() {
  const usuario = 'demo-' + uid(6);
  const clave = uid(24) + '9A';
  await registrar(usuario, clave, { nombre: 'Cuenta de demostración', municipio: 'Pitalito', departamento: 'Huila' }, { conRecuperacion: false });
  const { sesion, datos } = await cargar();
  await sembrarDemo(sesion, datos);
}
