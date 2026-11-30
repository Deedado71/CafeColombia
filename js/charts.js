// Gráficos en SVG dibujados con nodos (sin innerHTML) y redibujados al cambiar el tamaño.
import { h, s, clear, fmt } from './util.js';
import { FAMILIAS } from './model.js';

/** Barras horizontales de las ocho familias. */
export function barrasFamilias(cont, vals, maximo = 9, alt = false) {
  clear(cont).append(h('div', { class: 'bars' }, FAMILIAS.map((f, i) => {
    const fill = h('div', { class: 'fill' + (i >= 4 || alt ? ' alt' : '') });
    fill.style.width = Math.min(100, (vals[i] / maximo) * 100).toFixed(1) + '%';
    return h('div', { class: 'bar' }, h('span', { text: f }), h('div', { class: 'track' }, fill), h('b', { text: fmt(vals[i]) }));
  })));
}

/**
 * Línea de crecimiento: una o dos series sobre fechas.
 * series = [{ nombre, clase: 's1'|'s2', puntos: [{ x: Date, y: number, etiqueta }] }]
 */
export function lineaTiempo(fig, series, { yMin = 1, yMax = 9, titulo = '' } = {}) {
  const svg = s('svg', { class: 'chart', role: 'img', 'aria-label': titulo });
  clear(fig).append(svg);
  const dibujar = () => {
    const W = fig.clientWidth || 600, H = fig.clientHeight || 300;
    const m = { l: 40, r: 16, t: 16, b: 34 };
    const todos = series.flatMap((se) => se.puntos);
    clear(svg);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    if (!todos.length) {
      svg.append(s('text', { x: W / 2, y: H / 2, 'text-anchor': 'middle', text: 'Aún no hay lotes con fecha y resultado.' }));
      return;
    }
    const xs = todos.map((p) => p.x.getTime());
    let x0 = Math.min(...xs), x1 = Math.max(...xs);
    if (x1 === x0) { x0 -= 15 * 864e5; x1 += 15 * 864e5; }
    const X = (t) => m.l + ((t - x0) / (x1 - x0)) * (W - m.l - m.r);
    const Y = (v) => m.t + (1 - (v - yMin) / (yMax - yMin)) * (H - m.t - m.b);
    for (let v = Math.ceil(yMin); v <= yMax; v += yMax - yMin > 6 ? 2 : 1) {
      svg.append(s('line', { class: 'axis', x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v) }), s('text', { x: m.l - 8, y: Y(v) + 4, 'text-anchor': 'end', text: String(v) }));
    }
    const nT = W < 520 ? 2 : 4;
    for (let i = 0; i <= nT; i++) {
      const t = x0 + ((x1 - x0) * i) / nT;
      const d = new Date(t);
      svg.append(s('text', { x: X(t), y: H - 10, 'text-anchor': i === 0 ? 'start' : i === nT ? 'end' : 'middle', text: d.toLocaleDateString('es-CO', { month: 'short', year: '2-digit' }) }));
    }
    for (const se of series) {
      const pts = [...se.puntos].sort((a, b) => a.x - b.x);
      if (pts.length > 1) svg.append(s('polyline', { class: se.clase, points: pts.map((p) => `${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ') }));
      for (const p of pts) {
        const c = s('circle', { class: se.clase === 's1' ? 'p1' : 'p2', cx: X(p.x), cy: Y(p.y), r: 5 });
        c.append(s('title', { text: `${p.etiqueta}: ${fmt(p.y)}` }));
        svg.append(c);
      }
    }
  };
  dibujar();
  const ro = new ResizeObserver(dibujar);
  ro.observe(fig);
  return ro;
}

/** Comparación por sentido: dónde cae Pitalito frente a la literatura. */
export function dondeCae(fig, filas, rCritico) {
  const svg = s('svg', { class: 'chart', role: 'img', 'aria-label': 'Correlación con el panel por sentido: literatura frente a Pitalito' });
  clear(fig).append(svg);
  const dibujar = () => {
    const W = fig.clientWidth || 700, H = fig.clientHeight || 360;
    const lw = W < 520 ? 84 : 120, m = { r: 16, t: 26, b: 30 };
    const X = (r) => lw + ((r + 0.75) / 1.75) * (W - lw - m.r);
    const rh = (H - m.t - m.b) / filas.length;
    clear(svg);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    for (const v of [-0.5, 0, 0.5, 1]) {
      svg.append(s('line', { class: 'axis', x1: X(v), x2: X(v), y1: m.t - 6, y2: H - m.b }), s('text', { x: X(v), y: H - 10, 'text-anchor': 'middle', text: fmt(v, v % 1 ? 1 : 0) }));
    }
    svg.append(s('line', { class: 'crit', x1: X(rCritico), x2: X(rCritico), y1: m.t - 10, y2: H - m.b }));
    svg.append(s('text', { x: X(rCritico) - 4, y: m.t - 12, 'text-anchor': 'end', text: 'r crítico con 6 cafés' }));
    filas.forEach((f, i) => {
      const y = m.t + i * rh + rh / 2;
      svg.append(s('text', { x: 0, y: y + 4, text: f.sentido }));
      if (f.combinado) {
        const [r, lo, hi] = f.combinado;
        svg.append(s('rect', { x: X(lo), y: y - 5, width: X(hi) - X(lo), height: 10, rx: 5, class: 'dot-lit', opacity: 0.35 }));
        svg.append(s('rect', { x: X(r) - 2, y: y - 9, width: 4, height: 18, class: 'dot-lit' }));
      }
      for (const p of f.propios) {
        const c = s('rect', { x: X(p.r) - 6, y: y - 6, width: 12, height: 12, class: 'dot-own' });
        c.append(s('title', { text: `Pitalito, ${p.n}: r = ${fmt(p.r, 2)}` }));
        svg.append(c);
        if (W >= 520) svg.append(s('text', { x: X(p.r), y: y + 22, 'text-anchor': 'middle', text: p.n }));
      }
      if (f.nota && W >= 520) svg.append(s('text', { x: X(-0.72), y: y + 4, text: f.nota }));
    });
  };
  dibujar();
  const ro = new ResizeObserver(dibujar);
  ro.observe(fig);
  return ro;
}
