import { montar } from '../layout.js';
import { $, h, clear } from '../util.js';
import { dondeCae } from '../charts.js';

await montar();

// Resultados del metaanálisis multisensorial del proyecto (combinados REML con IC de Hartung-Knapp).
const FILAS = [
  { sentido: 'Gusto', combinado: [0.858, 0.817, 0.891], propios: [{ r: 0.81, n: 'acidez' }, { r: -0.18, n: 'amargor' }] },
  { sentido: 'Olfato', combinado: [0.88, 0.78, 0.936], propios: [], nota: 'Pitalito: sin modelo contra el panel' },
  { sentido: 'Vista', propios: [{ r: -0.45, n: 'A420 mín.' }, { r: 0.45, n: 'A420 máx.' }] },
  { sentido: 'Tacto', propios: [{ r: -0.59, n: 'astringencia' }], nota: '' },
  { sentido: 'Oído', propios: [], nota: 'Sin estudios contra panel en café' },
  { sentido: 'Integración', propios: [{ r: 0.89, n: 'cata → agrado' }] },
];
$('#fig-donde').style.minHeight = '360px';
dondeCae($('#fig-donde'), FILAS, 0.811);

const MAPA = [
  ['Gusto', 'Ferreira 2007', 'Lengua de impedancia', 'r = 0,964', 'Panel (calidad global)'],
  ['Gusto', 'Gabrieli 2022', 'Lengua potenciométrica + IA', 'RV = 0,78 (33 cafés)', 'Panel (13 descriptores)'],
  ['Gusto', 'Várvölgyi 2012', 'Lengua electrónica', 'Distingue arábica y robusta', 'Composición y panel'],
  ['Gusto', 'Jang 2024', 'Lengua y nariz de ZnO + IA', '98,1 % sabores; 100 % origen', 'Clasificación'],
  ['Gusto y olfato', 'Tolessa 2016; Ribeiro 2011; Baqueta 2019', 'NIR', 'r combinado gustativo = 0,83', 'Panel'],
  ['Olfato', 'Ribeiro 2009 y 2012', 'Cromatografía de gases', 'r = 0,89–0,95', 'Panel'],
  ['Olfato', 'Liberto 2019', 'HS-SPME-MS', 'R² = 0,54–0,82 (150 cafés)', 'Panel'],
  ['Olfato', 'Cascos 2024', 'Nariz de óxidos metálicos', 'R² = 0,88 (frutal)', 'Panel'],
  ['Olfato', 'Wu 2023', 'NIR + nariz', 'R = 0,91 en descriptores', 'Panel descriptivo'],
  ['Vista', 'Leme 2018', 'Visión artificial', 'Grado de tueste', 'Tueste'],
  ['Vista', 'García Rivas 2025', 'Aprendizaje automático y CNN', 'Clase de tueste', 'Tueste'],
  ['Vista', 'Yeager 2022', 'Colorimetría de la bebida', 'Tueste y temperatura cambian el color', 'Bebida'],
  ['Tacto', 'Brossard 2016', 'Tribología con saliva', 'R² = 0,93 (en vino tinto)', 'Panel'],
  ['Oído', 'Wilson 2014', 'Acústica del tueste', 'Primer crack más fuerte y grave', 'Proceso'],
  ['Oído', 'Yergenson 2020', 'NIR in situ + audio', 'Predice los tiempos de crack', 'Proceso'],
  ['Oído', 'Shi 2026', 'Acústica + bosque aleatorio', '95,7 %; AUC = 0,992', 'Proceso'],
  ['Oído', 'Bravo-Moncayo 2020', 'Ruido de ~85 dBA', 'Menos dulzor, amargor, acidez y aroma percibidos', 'Consumidores'],
  ['Integración', 'Bilucaglia 2025', 'EEG + árboles potenciados', 'Atributos predichos con sujeto fuera', 'Panel experto'],
  ['Integración', 'Ferraz 2026', 'Variables de proceso + RF', 'R² = 0,53; error de 0,80 puntos', 'Puntaje SCA'],
  ['Integración', 'Gunning 2026', 'CATA', 'Tres atributos predicen el agrado', 'Consumidores'],
];
const cab = ['Sentido', 'Estudio', 'Instrumento', 'Resultado', 'Se compara con'];
clear($('#tabla-mapa')).append(...MAPA.map((f) => h('tr', {}, f.map((c, i) => h('td', { 'data-l': cab[i], text: c })))));
