import { montar } from '../layout.js';
import { $, aviso, h, clear } from '../util.js';
import { ingresar, registrar, recuperar, problemasClave, segundosBloqueo, almacenamientoDisponible, leerSesion } from '../auth.js';
import { pintarCodigo } from '../codigo-rec.js';
import { normalizarPerfil, TIPOS } from '../store.js';

await montar();
if (await leerSesion()) location.replace('panel.html');

const estado = $('#estado');
// tipos de cuenta: caficultor, experto o consumidor
const cajaTipos = clear($('#cr-tipos'));
for (const [k, t, d] of TIPOS) {
  cajaTipos.append(h('label', { class: 'opcion-tipo' },
    h('input', { type: 'radio', name: 'cr-tipo', value: k, checked: k === 'caficultor' }),
    h('span', {}, h('b', { text: t }), h('small', { class: 'muted', text: d }))));
}
const tipoElegido = () => document.querySelector('input[name="cr-tipo"]:checked')?.value || 'caficultor';
const ETIQUETA = { caficultor: 'Nombre del caficultor o de la finca', experto: 'Nombre (o el de su tostadora o café)', consumidor: 'Nombre o seudónimo' };
cajaTipos.addEventListener('change', () => { $('#cr-nombre-label').textContent = ETIQUETA[tipoElegido()]; });
const pestañas = { ingresar: [$('#tab-ingresar'), $('#form-ingresar')], crear: [$('#tab-crear'), $('#form-crear')], recuperar: [$('#tab-ingresar'), $('#form-recuperar')] };
function mostrar(cual) {
  for (const [k, [tab, form]] of Object.entries(pestañas)) {
    if (k !== 'recuperar') tab.setAttribute('aria-selected', String(k === cual || (k === 'ingresar' && cual === 'recuperar')));
    form.classList.toggle('hidden', k !== cual);
  }
  estado.textContent = '';
  if (cual === 'recuperar') $('#rc-usuario').value = $('#in-usuario').value.trim();
}
const segunHash = () => ({ '#crear': 'crear', '#recuperar': 'recuperar' })[location.hash] || 'ingresar';
$('#tab-ingresar').addEventListener('click', () => mostrar('ingresar'));
$('#tab-crear').addEventListener('click', () => mostrar('crear'));
if (segunHash() !== 'ingresar') mostrar(segunHash());
addEventListener('hashchange', () => mostrar(segunHash()));

/** Después de crear o recuperar la cuenta: se muestra el código una sola vez y luego se va al panel. */
function entregarCodigo(usuario, codigo, titulo) {
  $('#cuenta-principal').classList.add('hidden');
  const caja = $('#caja-codigo');
  caja.classList.remove('hidden');
  pintarCodigo(caja, { usuario, codigo, titulo, alSeguir: () => location.replace('panel.html'), textoSeguir: 'Ir a mi panel' });
  scrollTo(0, 0);
}
if (location.hash === '#expirada') aviso(estado, 'warn', 'La sesión se cerró por inactividad. Ingrese de nuevo.');
if (!almacenamientoDisponible()) aviso(estado, 'bad', 'Este navegador no permite guardar datos locales (modo privado o bloqueo de almacenamiento). Las cuentas no funcionarán aquí.');

/** Quien escribe un correo suele ser el administrador, que entra por admin.html con su cuenta de Supabase. */
function avisoAdmin() {
  clear(estado).append(h('div', { class: 'msg warn', role: 'alert' },
    'Aquí el usuario no es un correo. Si es el administrador de Voz de Origen, ingrese por ',
    h('a', { href: 'admin.html', text: 'la página de administración' }), '.'));
}

function ocupado(form, si) { for (const b of form.querySelectorAll('button')) b.disabled = si; }

$('#form-ingresar').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const form = ev.currentTarget;
  const u = $('#in-usuario').value, c = $('#in-clave').value;
  const espera = segundosBloqueo(u);
  if (espera > 0) { aviso(estado, 'bad', `Demasiados intentos. Espere ${espera} s.`); return; }
  if (u.includes('@')) { avisoAdmin(); return; }
  ocupado(form, true);
  aviso(estado, 'ok', 'Verificando…');
  try {
    await ingresar(u, c);
    location.replace('panel.html');
  } catch (e) {
    aviso(estado, 'bad', e.message);
    $('#in-clave').value = '';
  } finally { ocupado(form, false); }
});

$('#cr-clave').addEventListener('input', () => {
  const p = problemasClave($('#cr-clave').value, $('#cr-usuario').value);
  $('#cr-reglas').textContent = p.length ? 'Falta: ' + p.join(', ') + '.' : 'Contraseña válida.';
});

$('#form-crear').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const form = ev.currentTarget;
  if ($('#cr-clave').value !== $('#cr-clave2').value) { aviso(estado, 'bad', 'Las contraseñas no coinciden.'); return; }
  if (!$('#cr-nombre').value.trim()) { aviso(estado, 'bad', 'Escriba su nombre o un seudónimo.'); return; }
  ocupado(form, true);
  aviso(estado, 'ok', 'Creando la cuenta y cifrando sus datos…');
  try {
    const r = await registrar($('#cr-usuario').value, $('#cr-clave').value, normalizarPerfil({ nombre: $('#cr-nombre').value, municipio: $('#cr-municipio').value, departamento: $('#cr-depto').value, tipo: tipoElegido() }));
    $('#cr-clave').value = ''; $('#cr-clave2').value = '';
    entregarCodigo(r.usuario, r.codigo, 'Cuenta creada: guarde su código de recuperación');
  } catch (e) {
    aviso(estado, 'bad', e.message);
  } finally { ocupado(form, false); }
});

$('#rc-clave').addEventListener('input', () => {
  const p = problemasClave($('#rc-clave').value, $('#rc-usuario').value);
  $('#rc-reglas').textContent = p.length ? 'Falta: ' + p.join(', ') + '.' : 'Contraseña válida.';
});

$('#form-recuperar').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const form = ev.currentTarget;
  if ($('#rc-clave').value !== $('#rc-clave2').value) { aviso(estado, 'bad', 'Las contraseñas no coinciden.'); return; }
  ocupado(form, true);
  aviso(estado, 'ok', 'Buscando la cuenta y verificando el código…');
  try {
    const r = await recuperar($('#rc-usuario').value, $('#rc-codigo').value, $('#rc-clave').value);
    for (const id of ['#rc-codigo', '#rc-clave', '#rc-clave2']) $(id).value = '';
    entregarCodigo(r.usuario, r.codigo, 'Contraseña cambiada: este es su código nuevo');
    aviso(estado, 'ok', `Listo. Su usuario es «${r.usuario}». El código anterior ya no sirve.`);
  } catch (e) {
    aviso(estado, 'bad', e.message);
  } finally { ocupado(form, false); }
});
