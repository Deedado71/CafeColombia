// Muestra el código de recuperación de una cuenta local (una sola vez) con opciones para guardarlo.
import { h, clear, descargar, hoy } from './util.js';

export function textoCodigo(usuario, codigo) {
  return [
    'Voz de Origen · Código de recuperación',
    '',
    `Usuario: ${usuario}`,
    `Código:  ${codigo}`,
    `Fecha:   ${hoy()}`,
    '',
    'Con este código se pone una contraseña nueva en «Ingresar → ¿Olvidó su contraseña o su usuario?».',
    'Sirve solo en el dispositivo y navegador donde se creó la cuenta, y una sola vez: al usarlo se entrega uno nuevo.',
    'Guárdelo impreso o en un lugar seguro. Quien lo tenga puede entrar a la cuenta en este dispositivo.',
    '',
  ].join('\n');
}

/**
 * Llena `caja` con el usuario, el código y los botones Descargar, Copiar e Imprimir.
 * `alSeguir` se llama cuando la persona confirma que lo guardó.
 */
export function pintarCodigo(caja, { usuario, codigo, titulo = 'Guarde su código de recuperación', alSeguir, textoSeguir = 'Continuar' }) {
  clear(caja);
  const nota = h('p', { class: 'muted small', role: 'status' });
  const listo = h('input', { type: 'checkbox', id: 'cod-listo' });
  const seguir = h('button', { class: 'btn', type: 'button', id: 'cod-seguir', text: textoSeguir, disabled: true });
  listo.addEventListener('change', () => { seguir.disabled = !listo.checked; });
  seguir.addEventListener('click', () => alSeguir?.());
  const copiar = h('button', { class: 'btn ghost', type: 'button', id: 'cod-copiar', text: 'Copiar' });
  copiar.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(`${usuario} · ${codigo}`); nota.textContent = 'Copiado.'; } catch { nota.textContent = 'No se pudo copiar: selecciónelo y cópielo a mano.'; }
  });
  const bajar = h('button', { class: 'btn ghost', type: 'button', id: 'cod-descargar', text: 'Descargar (.txt)' });
  bajar.addEventListener('click', () => descargar(`cafehuila-recuperacion-${usuario}.txt`, textoCodigo(usuario, codigo)));
  const imprimir = h('button', { class: 'btn ghost', type: 'button', id: 'cod-imprimir', text: 'Imprimir' });
  imprimir.addEventListener('click', () => print());
  caja.append(
    h('h2', { text: titulo }),
    h('p', { text: 'Si olvida la contraseña o el usuario, con este código pone una contraseña nueva sin perder sus datos. Se muestra una sola vez.' }),
    h('dl', { class: 'codigo-rec' },
      h('dt', { text: 'Usuario' }), h('dd', { id: 'cod-usuario', text: usuario }),
      h('dt', { text: 'Código' }), h('dd', { id: 'cod-texto', text: codigo, translate: 'no' })),
    h('div', { class: 'row noprint' }, bajar, copiar, imprimir),
    nota,
    h('p', { class: 'muted small', text: 'Sirve solo en este dispositivo y navegador. Quien tenga el código puede entrar a la cuenta aquí: no lo comparta.' }),
    h('label', { class: 'check noprint' }, listo, ' Ya lo guardé en un lugar seguro'),
    h('div', { class: 'row noprint' }, seguir));
  listo.focus();
}
