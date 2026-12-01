// Rueda de Pitalito del documento: 4 categorías, 8 familias y 28 descriptores.
// Se arma por café o general (los seis cafés) con datos del panel, y crece con las experiencias registradas.
import { s, clear, fmt } from './util.js';
import { NOTAS_PANEL, VOCES_PANEL, CAFES_PANEL } from './experiencias-panel.js';

// nota: columna de la hoja de cata; patron: búsqueda en palabras y recuerdos (descriptores que no estaban en la hoja)
const D = (nombre, extra = {}) => ({ nombre, ...extra });
export const ESTRUCTURA = [
  { cat: 'Frutal-vinoso', color: '#8E2C3E', familias: [
    { fam: 'Frutos rojos', desc: [D('Vino tinto', { nota: 'Vino tinto' }), D('Ciruela', { nota: 'Ciruela' }), D('Cereza', { nota: 'Cereza' }), D('Fresa', { nota: 'Fresa' })] },
    { fam: 'Cítricos', desc: [D('Naranja', { nota: 'Naranja' }), D('Mandarina', { nota: 'Limón mandarino' })] },
    { fam: 'Floral', desc: [D('Jazmín', { nota: 'Jazmín' }), D('Rosa', { nota: 'Rosa' }), D('Hierbas', { nota: 'Manzanilla' })] },
  ] },
  { cat: 'Terroso-amargo', color: '#6B4A30', familias: [
    { fam: 'Especias', desc: [D('Tierra mojada', { nota: 'Tierra mojada' }), D('Madera', { nota: 'Madera' }), D('Tabaco', { nota: 'Tabaco' }), D('Canela', { nota: 'Canela' }), D('Cardamomo', { nota: 'Cardamomo' })] },
    { fam: 'Tostado', desc: [D('Cocoa', { nota: 'Cocoa' }), D('Chocolate amargo', { nota: 'Chocolate amargo' }), D('Quemado', { patron: /quemad/ })] },
    { fam: 'Frutos secos', desc: [D('Nuez', { nota: 'Nuez' }), D('Avellana', { nota: 'Avellana' })] },
  ] },
  { cat: 'Dulce', color: '#B8582E', familias: [
    { fam: 'Dulce', desc: [D('Panela', { patron: /panela/ }), D('Miel', { nota: 'Miel de abejas' }), D('Caramelo', { nota: 'Caramelo' }), D('Galleta', { nota: 'Galleta' })] },
  ] },
  { cat: 'Esencia colombiana', color: '#4F7A52', familias: [
    { fam: 'Recuerdos', desc: [D('Tinto', { patron: /(^|[^o] )tinto\b|^tinto/ }), D('Greca', { patron: /greca/ }), D('Sello Rojo', { patron: /sello rojo/ }), D('Ponymalta', { patron: /pony ?malta/ }), D('Finca', { patron: /finca/ })] },
  ] },
];

// Familias de la plantilla de registro → familia de la rueda.
const DESTINO = { Floral: 'Floral', Frutal: 'Frutos rojos', 'Cítrico': 'Cítricos', Dulce: 'Dulce', Tostado: 'Tostado', Especiado: 'Especias', Terroso: 'Especias', Fermentado: 'Frutos rojos', Nuez: 'Frutos secos', Otra: 'Recuerdos', '': 'Recuerdos' };
const plano = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

/**
 * Arma la rueda. codigo: 'G', 'BRN'… para un café del panel; null para la rueda general;
 * false para un café sin datos del panel (solo cuentan los registros).
 * propias: experiencias de la cuenta (ya filtradas por café, o todas para la general).
 * Devuelve categorías → familias → descriptores con { pct (panel, % de hojas), propias (n registros), nuevo }.
 */
export function armarRueda(codigo, propias = []) {
  const codigos = codigo === false ? [] : codigo ? [codigo] : CAFES_PANEL.map((c) => c.id);
  const textos = VOCES_PANEL.filter((v) => codigos.includes(v.c)).map((v) => plano(`${v.p} ${v.r}`));
  const hojas = 41 * codigos.length;
  const rueda = ESTRUCTURA.map((c) => ({ ...c, familias: c.familias.map((f) => ({ ...f, desc: f.desc.map((d) => {
    let pct = null;
    if (!codigos.length) pct = null;
    else if (d.nota) pct = codigos.map((k) => NOTAS_PANEL[k]?.[d.nota] ?? 0).reduce((a, b) => a + b, 0) / codigos.length;
    else if (d.patron) pct = (100 * textos.filter((t) => d.patron.test(t)).length) / hojas;
    return { nombre: d.nombre, patron: d.patron, pct, propias: 0, nuevo: false };
  }) })) }));
  const familias = rueda.flatMap((c) => c.familias);
  for (const e of propias) {
    // análogo y palabra (i = 0, 1) pueden crear descriptores nuevos; las notas de una cata solo suman a los que existen
    const notas = Array.isArray(e.notas) ? e.notas : [];
    // lo percibido por nariz, lengua y boca suma a los descriptores que ya existen, como las notas;
    // la vista no, porque «caramelo» o «chocolate» ahí son colores, no sabores
    const sentidos = e.sentidos && typeof e.sentidos === 'object' ? ['nariz', 'lengua', 'boca'].flatMap((k) => (Array.isArray(e.sentidos[k]) ? e.sentidos[k] : [])) : [];
    const terminos = [String(e.analogo || '').trim(), String(e.palabra || '').trim(), ...notas.map(String), ...sentidos.map(String)];
    for (const [i, t] of terminos.entries()) {
      if (!t) continue;
      const p = plano(t);
      let hit = null;
      for (const f of familias) for (const d of f.desc) if (plano(d.nombre) === p || (d.patron && d.patron.test(p))) hit = d;
      if (hit) { hit.propias += 1; continue; }
      if (i >= 2) continue;
      // un término nuevo entra a la rueda solo si quien lo registró le dio familia, o si es el análogo
      if (!e.familia && i === 1) continue;
      const fam = familias.find((f) => f.fam === DESTINO[e.familia || '']);
      if (!fam || fam.desc.filter((d) => d.nuevo).length >= 4) continue;
      const nombre = t.charAt(0).toUpperCase() + t.slice(1, 22);
      const ya = fam.desc.find((d) => d.nuevo && plano(d.nombre) === plano(nombre));
      if (ya) ya.propias += 1; else fam.desc.push({ nombre, pct: null, propias: 1, nuevo: true });
    }
  }
  return rueda;
}

/** Los descriptores más marcados por el panel en esa rueda. */
export function masMarcados(rueda, n = 6) {
  return rueda.flatMap((c) => c.familias.flatMap((f) => f.desc.map((d) => ({ ...d, fam: f.fam, color: c.color }))))
    .filter((d) => d.pct !== null).sort((a, b) => b.pct - a.pct).slice(0, n);
}

/** Dibuja la rueda de tres anillos: categoría, familia y descriptor. */
export function dibujarRuedaCompleta(svg, rueda, titulo = ['Rueda de', 'Pitalito']) {
  clear(svg);
  svg.setAttribute('viewBox', '0 0 700 700');
  const cx = 350, cy = 350, R = { c0: 62, c1: 124, f1: 202, d1: 338 };
  const total = rueda.reduce((a, c) => a + c.familias.reduce((b, f) => b + f.desc.length, 0), 0);
  const paso = (2 * Math.PI) / total;
  const P = (r, a) => `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
  const arco = (r0, r1, a0, a1) => { const g = a1 - a0 > Math.PI ? 1 : 0; return `M${P(r0, a0)} L${P(r1, a0)} A${r1} ${r1} 0 ${g} 1 ${P(r1, a1)} L${P(r0, a1)} A${r0} ${r0} 0 ${g} 0 ${P(r0, a0)} Z`; };
  const texto = (r, a, t, clase, radial = true) => {
    const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a);
    let rot = (a * 180) / Math.PI;
    if (!radial) rot += 90;
    const n = ((rot % 360) + 360) % 360;
    if (radial ? n > 90 && n < 270 : n > 90 && n < 270) rot += 180;
    return s('text', { class: clase, x: x.toFixed(1), y: y.toFixed(1), 'text-anchor': 'middle', 'dominant-baseline': 'central', transform: `rotate(${rot.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})`, text: t });
  };
  // escala propia de cada rueda: el descriptor más marcado tiene el color más fuerte; lo que nadie marcó queda gris
  const todos = rueda.flatMap((c) => c.familias.flatMap((f) => f.desc));
  const maxPct = Math.max(0, ...todos.filter((d) => d.pct !== null).map((d) => d.pct));
  const maxPropias = Math.max(0, ...todos.map((d) => d.propias));
  const nivelDe = (d) => (d.pct !== null && maxPct > 0 ? d.pct / maxPct : maxPropias > 0 ? d.propias / maxPropias : 0);
  let a = -Math.PI / 2;
  for (const c of rueda) {
    const ac0 = a;
    for (const f of c.familias) {
      const af0 = a;
      for (const d of f.desc) {
        const a0 = a, a1 = a + paso;
        const nivel = nivelDe(d);
        const vacio = nivel === 0 && !d.propias;
        const seg = s('path', { d: arco(R.f1, R.d1, a0, a1), fill: c.color, 'fill-opacity': (vacio ? 0.08 : 0.12 + 0.86 * nivel).toFixed(2), stroke: d.nuevo ? c.color : 'white', 'stroke-width': 1.5, 'stroke-dasharray': d.nuevo ? '4 3' : null, class: 'seg' + (vacio ? ' vacio' : '') });
        seg.append(s('title', { text: `${d.nombre}${d.pct !== null ? ` · ${fmt(d.pct, 0)} % del panel` : ''}${d.propias ? ` · ${d.propias} ${d.propias === 1 ? 'registro' : 'registros'}` : ''}${d.nuevo ? ' · descriptor nuevo' : ''}` }));
        svg.append(seg);
        const am = (a0 + a1) / 2;
        const conPct = d.pct !== null && d.pct >= 0.5;
        const nombre = d.nombre + (d.propias ? ' •' : '');
        const largo = conPct && nombre.length > 13;
        svg.append(texto(conPct ? R.f1 + (largo ? 52 : 58) : R.f1 + 68, am, nombre, 'wd' + (largo ? ' largo' : '') + (nivel > 0.55 ? ' claro' : '') + (d.nuevo ? ' nuevo' : '') + (vacio ? ' apagado' : '')));
        if (conPct) svg.append(texto(R.d1 - 15, am, `${fmt(d.pct, 0)} %`, 'wp' + (nivel > 0.55 ? ' claro' : '')));
        a = a1;
      }
      const vals = f.desc.filter((d) => d.pct !== null).map((d) => d.pct);
      const fm = vals.length ? vals.reduce((x, y) => x + y, 0) / vals.length : 0;
      const opFam = 0.35 + 0.6 * Math.min(1, fm / 30);
      svg.append(s('path', { d: arco(R.c1, R.f1, af0, a), fill: c.color, 'fill-opacity': opFam.toFixed(2), stroke: 'white', 'stroke-width': 2 }));
      // texto blanco solo sobre un fondo bastante oscuro; en familias casi vacías va con el color de la página
      svg.append(texto((R.c1 + R.f1) / 2, (af0 + a) / 2, f.fam, 'wf' + (opFam > 0.55 ? ' claro' : ''), a - af0 < 0.9));
    }
    svg.append(s('path', { d: arco(R.c0, R.c1, ac0, a), fill: c.color, stroke: 'white', 'stroke-width': 3 }));
    const am = (ac0 + a) / 2;
    const partes = c.cat.split(' ');
    if (partes.length > 1 && a - ac0 < 1.6) {
      // si el texto queda girado 180°, la primera línea debe ir hacia afuera
      const n = ((((am * 180) / Math.PI + 90) % 360) + 360) % 360;
      const sg = n > 90 && n < 270 ? -1 : 1;
      svg.append(texto((R.c0 + R.c1) / 2 + sg * 8, am, partes[0], 'wc claro', false));
      svg.append(texto((R.c0 + R.c1) / 2 - sg * 8, am, partes.slice(1).join(' '), 'wc claro', false));
    } else svg.append(texto((R.c0 + R.c1) / 2, am, c.cat, 'wc claro', false));
  }
  svg.append(s('text', { class: 'wt', x: cx, y: cy - 8, 'text-anchor': 'middle', text: titulo[0] }));
  svg.append(s('text', { class: 'wt', x: cx, y: cy + 12, 'text-anchor': 'middle', text: titulo[1] }));
}
