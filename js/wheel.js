// Rueda de aromas de Pitalito: familias (anillo interior), capa autóctona del panel y notas del caficultor.
import { s, clear, fmt } from './util.js';
import { FAMILIAS } from './model.js';

const COLORES = ['#B3263A', '#E08A2E', '#E5B92E', '#9B6FB5', '#C97B4A', '#7A5A3A', '#4A2E20', '#3F7A55'];
export const AUTOCTONA = {
  Dulce: ['Panela', 'Aguapanela', 'Cereal tostado'],
  'Frutos rojos': ['Tinto tradicional'],
  Tostado: ['Café recién molido', 'Sello Rojo', 'Ponymalta'],
  'Frutos secos': ['Greca', 'Café de la finca'],
};

export function dibujarRueda(svg, vals, notas = []) {
  clear(svg);
  const cx = 340, cy = 340, n = FAMILIAS.length;
  svg.setAttribute('viewBox', '0 0 680 680');
  svg.append(s('circle', { cx, cy, r: 300, fill: 'none', stroke: 'currentColor', opacity: 0.12 }));
  FAMILIAS.forEach((fam, i) => {
    const a0 = (i * 2 * Math.PI) / n - Math.PI / 2 - Math.PI / n, a1 = a0 + (2 * Math.PI) / n;
    const r1 = 66, r2 = 168;
    const P = (r, a) => `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
    const op = 0.15 + Math.min(1, (vals[i] || 0) / 4) * 0.8;
    const sector = s('path', { d: `M${P(r1, a0)} L${P(r2, a0)} A${r2} ${r2} 0 0 1 ${P(r2, a1)} L${P(r1, a1)} A${r1} ${r1} 0 0 0 ${P(r1, a0)} Z`, fill: COLORES[i], 'fill-opacity': op.toFixed(2), stroke: 'white', 'stroke-width': 2 });
    sector.append(s('title', { text: `${fam}: ${fmt(vals[i])}` }));
    svg.append(sector);
    const am = (a0 + a1) / 2;
    const tx = cx + 118 * Math.cos(am), ty = cy + 118 * Math.sin(am);
    let rot = (am * 180) / Math.PI;
    if (rot > 90 && rot < 270) rot -= 180;
    if (rot < -90) rot += 180;
    svg.append(s('text', { x: tx, y: ty + 4, 'text-anchor': 'middle', transform: `rotate(${rot.toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)})`, text: `${fam}` }));
    // notas apiladas en vertical fuera del anillo, para que no se monten entre sí
    const bx = cx + 184 * Math.cos(am), by = cy + 184 * Math.sin(am);
    const izquierda = Math.cos(am) < -0.05;
    const dir = Math.sin(am) < -0.2 ? -1 : 1;
    let k = 0;
    const ponerNota = (nombre, propia) => {
      const ny = by + dir * k * 15 + 4;
      svg.append(s('circle', { cx: bx + (izquierda ? 4 : -4), cy: ny - 4, r: propia ? 3.5 : 2.6, fill: propia ? 'none' : COLORES[i], stroke: COLORES[i], 'stroke-width': 1.5 }));
      svg.append(s('text', { class: 'note', x: bx + (izquierda ? -4 : 4), y: ny, 'text-anchor': izquierda ? 'end' : 'start', text: nombre }));
      k += 1;
    };
    (AUTOCTONA[fam] || []).forEach((t) => ponerNota(t, false));
    notas.filter((nt) => nt.familia === fam).slice(0, 6).forEach((nt) => ponerNota(nt.nombre, true));
  });
  svg.append(s('text', { x: cx, y: cy - 4, 'text-anchor': 'middle', text: 'Rueda de' }));
  svg.append(s('text', { x: cx, y: cy + 12, 'text-anchor': 'middle', text: 'Pitalito' }));
}
