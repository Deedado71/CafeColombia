// Utilidades de DOM seguras: todo texto del usuario entra como nodo de texto, nunca como HTML.
const SVG_NS = 'http://www.w3.org/2000/svg';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function apply(el, attrs) {
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.setAttribute('class', v);
    else if (k === 'text') el.textContent = String(v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'href' || k === 'src') {
      const s = String(v);
      // solo rutas internas o https explícitas: bloquea javascript: y data:
      if (/^(https:\/\/|[a-z0-9_-]+\.html(#[a-z0-9-]*)?$|#[a-z0-9-]*$)/i.test(s)) el.setAttribute(k, s);
    } else el.setAttribute(k, v === true ? '' : String(v));
  }
}

function append(el, kids) {
  for (const k of kids.flat(Infinity)) {
    if (k === null || k === undefined || k === false) continue;
    el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
  return el;
}

/** Crea un elemento HTML. */
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  apply(el, attrs);
  return append(el, kids);
}

/** Crea un elemento SVG. */
export function s(tag, attrs, ...kids) {
  const el = document.createElementNS(SVG_NS, tag);
  apply(el, attrs);
  return append(el, kids);
}

export function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

/** Número en formato colombiano (coma decimal). */
export function fmt(x, d = 1) {
  if (x === null || x === undefined || x === '' || !Number.isFinite(Number(x))) return '—';
  return Number(x).toFixed(d).replace('.', ',').replace('-', '−');
}

export function uid(n = 10) {
  const a = crypto.getRandomValues(new Uint8Array(n));
  return Array.from(a, (b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36]).join('');
}

/** Limpia texto libre: quita caracteres de control y recorta. */
export function texto(v, max = 120) {
  return String(v ?? '').replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, ' ').trim().slice(0, max);
}

/** Convierte a número dentro de un rango; vacío → null; fuera de rango → error. */
export function numero(v, min, max, nombre = 'valor') {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(String(v).replace(',', '.'));
  if (!Number.isFinite(n)) throw new RangeError(`${nombre}: no es un número`);
  if (n < min || n > max) throw new RangeError(`${nombre}: debe estar entre ${min} y ${max}`);
  return n;
}

/** Valor permitido de una lista cerrada. */
export function opcion(v, lista, porDefecto = null) {
  return lista.includes(v) ? v : porDefecto;
}

export function fecha(v) {
  const t = String(v ?? '');
  return /^\d{4}-\d{2}-\d{2}$/.test(t) && !Number.isNaN(Date.parse(t)) ? t : null;
}

/** Celda CSV segura frente a inyección de fórmulas en hojas de cálculo. */
export function celdaCSV(v) {
  let t = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(t)) t = "'" + t;
  return '"' + t.replace(/"/g, '""') + '"';
}

export function aCSV(filas) { return filas.map((f) => f.map(celdaCSV).join(',')).join('\r\n'); }

/** Lee el id de la vista desde el hash (#lote-abc123). */
export function hashId(prefijo) {
  const m = location.hash.match(new RegExp('^#' + prefijo + '-([a-z0-9]{6,20})$'));
  return m ? m[1] : null;
}

export function aviso(contenedor, tipo, mensaje) {
  const m = h('div', { class: 'msg ' + tipo, role: tipo === 'bad' ? 'alert' : 'status', text: mensaje });
  clear(contenedor).append(m);
  return m;
}

/** Descarga un archivo; si el entorno la bloquea, muestra el texto para copiar. */
export function descargar(nombre, contenido, tipo = 'text/plain') {
  const dlg = document.getElementById('dlg-copia');
  try {
    const url = URL.createObjectURL(new Blob([contenido], { type: tipo + ';charset=utf-8' }));
    const a = h('a', { download: nombre });
    a.href = url;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch { /* la ventana de copia queda como alternativa */ }
  // dentro de un marco (vista previa) las descargas suelen bloquearse: se ofrece copiar
  if (dlg && window.top !== window.self) {
    $('#dlg-copia-txt').value = contenido;
    $('#dlg-copia-nombre').textContent = nombre;
    if (typeof dlg.showModal === 'function') dlg.showModal();
  }
}

/** Fecha de hoy en la hora local (en Colombia, después de las 7 p. m. la fecha UTC ya es la de mañana). */
export function hoy() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
