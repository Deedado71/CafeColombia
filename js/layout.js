// Cabecera, navegación, pie y ventana de copia comunes a todas las páginas.
import { h, s, $ } from './util.js';
import { leerSesion, INACTIVIDAD_MS } from './session.js';
import { salir } from './auth.js';
import { registrarVisita } from './nube-base.js';

const PUBLICAS = [['index.html', 'Inicio'], ['taza.html', 'Su taza'], ['experiencias.html', 'Experiencias'], ['evidencia.html', 'Evidencia'], ['instrumentos.html', 'Instrumentos'], ['acerca.html', 'Acerca']];
// menú según el tipo de cuenta: cada uno ve su parte del ciclo
const PRIVADAS = {
  caficultor: [['panel.html', 'Panel'], ['fincas.html', 'Fincas'], ['lotes.html', 'Lotes'], ['prediccion.html', 'Predicción'], ['rueda.html', 'Rueda'], ['experiencias.html', 'Experiencias'], ['recomendaciones.html', 'Guía'], ['evidencia.html', 'Evidencia'], ['ajustes.html', 'Cuenta']],
  experto: [['panel.html', 'Mis catas'], ['experiencias.html', 'Cafés'], ['taza.html', 'Su taza'], ['rueda.html', 'Rueda'], ['evidencia.html', 'Evidencia'], ['instrumentos.html', 'Instrumentos'], ['ajustes.html', 'Cuenta']],
  consumidor: [['panel.html', 'Mis cafés'], ['experiencias.html', 'Cafés'], ['taza.html', 'Su taza'], ['rueda.html', 'Rueda'], ['acerca.html', 'Acerca'], ['ajustes.html', 'Cuenta']],
};

// Protección contra clickjacking en el sitio publicado (GitHub Pages no permite cabeceras propias).
if (window.top !== window.self && /\.github\.io$/.test(location.hostname)) {
  document.documentElement.classList.add('hidden');
  try { window.top.location = window.self.location; } catch { /* bloqueado por el navegador */ }
}

function logo() {
  return s('svg', { viewBox: '0 0 32 32', 'aria-hidden': 'true' },
    s('ellipse', { cx: 13, cy: 17, rx: 8, ry: 10.5, fill: '#C0283E' }),
    s('ellipse', { cx: 21, cy: 15, rx: 7, ry: 9.5, fill: '#E04B5D' }),
    s('path', { d: 'M13 8 C11 14 15 20 13 27', stroke: '#7A1424', 'stroke-width': 1.6, fill: 'none' }),
    s('path', { d: 'M21 7 C19 12 23 18 21 24', stroke: '#8E1E2E', 'stroke-width': 1.4, fill: 'none' }));
}

export async function montar({ privada = false } = {}) {
  const actual = location.pathname.split('/').pop() || 'index.html';
  // conteo de visitas por página (sin cookies ni identificadores); la de administración no se cuenta
  const pagina = actual.replace(/\.html$/, '');
  if (pagina !== 'admin') registrarVisita(pagina);
  const sesion = await leerSesion();
  const enlaces = sesion ? (PRIVADAS[sesion.tipo] || PRIVADAS.caficultor) : PUBLICAS;
  const nav = h('nav', { class: 'nav', 'aria-label': 'Principal' },
    enlaces.map(([href, t]) => h('a', { href, 'aria-current': href === actual ? 'page' : null, text: t })),
    sesion ? h('button', { type: 'button', id: 'btn-salir', text: 'Salir', onclick: () => salir() })
      : h('a', { href: 'cuenta.html', 'aria-current': actual === 'cuenta.html' ? 'page' : null, text: 'Ingresar' }));
  const top = h('header', { class: 'top' }, h('div', { class: 'top-in' },
    h('a', { class: 'brand', href: sesion ? 'panel.html' : 'index.html' }, logo(), 'CaféHuila'),
    sesion ? h('span', { class: 'who', title: 'Sesión abierta', text: '@' + sesion.usuario }) : null,
    nav));
  document.body.prepend(top);

  document.body.append(h('footer', { class: 'pie' }, h('div', {},
    h('p', { text: 'CaféHuila · Prototipo del Proyecto de Desarrollo Profesional de David Felipe González Pérez, Universidad de los Andes (asesores: Diego Pradilla y Juliana Quintana Rojas).' }),
    h('p', { text: 'Herramienta educativa y de trazabilidad: sus modelos son exploratorios y no reemplazan la evaluación de un catador. Los datos de cada cuenta se guardan cifrados solo en este navegador; las experiencias que usted decide compartir se publican después de una revisión.' }),
    h('p', {}, h('a', { href: 'privacidad.html', text: 'Tratamiento de datos' }), ' · ', h('a', { href: 'acerca.html', text: 'Acerca de CaféHuila' }), ' · ', h('a', { href: 'https://github.com/Deedado71/CafeColombia', text: 'Código fuente' })))));

  document.body.append(h('dialog', { id: 'dlg-copia', 'aria-labelledby': 'dlg-copia-t' },
    h('h3', { id: 'dlg-copia-t' }, 'Copie el contenido de ', h('span', { id: 'dlg-copia-nombre' })),
    h('p', { class: 'muted', text: 'Este entorno no permite descargas. Copie el texto y péguelo en un archivo.' }),
    h('textarea', { id: 'dlg-copia-txt', class: 'copybox', readonly: true }),
    h('div', { class: 'row' },
      h('button', { class: 'btn', type: 'button', text: 'Copiar', onclick: async () => { try { await navigator.clipboard.writeText($('#dlg-copia-txt').value); } catch { $('#dlg-copia-txt').select(); } } }),
      h('button', { class: 'btn ghost', type: 'button', text: 'Cerrar', onclick: () => $('#dlg-copia').close() }))));

  if (privada && sesion) {
    // cierre automático por inactividad
    let ultimo = Date.now();
    ['click', 'keydown', 'pointermove'].forEach((ev) => addEventListener(ev, () => { ultimo = Date.now(); }, { passive: true }));
    setInterval(() => { if (Date.now() - ultimo > INACTIVIDAD_MS) salir('cuenta.html#expirada'); }, 30 * 1000);
  }
  return sesion;
}
