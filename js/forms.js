// Constructores de campos de formulario.
import { h } from './util.js';

export function campoNum(id, etiqueta, { min, max, step = 'any', valor = null, ayuda = '' } = {}) {
  return h('div', { class: 'field' },
    h('label', { for: id, text: etiqueta }),
    h('input', { id, type: 'number', min, max, step, inputmode: 'decimal', value: valor ?? '' }),
    ayuda ? h('small', { class: 'muted', text: ayuda }) : null);
}

export function campoTexto(id, etiqueta, { valor = '', max = 80, tipo = 'text', placeholder = '' } = {}) {
  return h('div', { class: 'field' },
    h('label', { for: id, text: etiqueta }),
    h('input', { id, type: tipo, maxlength: max, value: valor ?? '', placeholder: placeholder || null }));
}

export function campoSelect(id, etiqueta, opciones, valor = '') {
  const sel = h('select', { id }, opciones.map((o) => {
    const [v, t] = Array.isArray(o) ? o : [o, o || '—'];
    return h('option', { value: v, text: t, selected: v === valor });
  }));
  return h('div', { class: 'field' }, h('label', { for: id, text: etiqueta }), sel);
}

export function llenarSelect(sel, opciones, valor = '') {
  while (sel.firstChild) sel.removeChild(sel.firstChild);
  for (const o of opciones) {
    const [v, t] = Array.isArray(o) ? o : [o, o || '—'];
    sel.append(h('option', { value: v, text: t, selected: v === valor }));
  }
}

export const val = (id) => document.getElementById(id)?.value ?? '';
