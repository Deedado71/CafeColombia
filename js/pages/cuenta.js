import { montar } from '../layout.js';
import { $, aviso } from '../util.js';
import { ingresar, registrar, problemasClave, segundosBloqueo, almacenamientoDisponible, leerSesion } from '../auth.js';
import { normalizarPerfil } from '../store.js';

await montar();
if (await leerSesion()) location.replace('panel.html');

const estado = $('#estado');
const pestañas = { ingresar: [$('#tab-ingresar'), $('#form-ingresar')], crear: [$('#tab-crear'), $('#form-crear')] };
function mostrar(cual) {
  for (const [k, [tab, form]] of Object.entries(pestañas)) {
    tab.setAttribute('aria-selected', String(k === cual));
    form.classList.toggle('hidden', k !== cual);
  }
  estado.textContent = '';
}
$('#tab-ingresar').addEventListener('click', () => mostrar('ingresar'));
$('#tab-crear').addEventListener('click', () => mostrar('crear'));
if (location.hash === '#crear') mostrar('crear');
addEventListener('hashchange', () => mostrar(location.hash === '#crear' ? 'crear' : 'ingresar'));
if (location.hash === '#expirada') aviso(estado, 'warn', 'La sesión se cerró por inactividad. Ingrese de nuevo.');
if (!almacenamientoDisponible()) aviso(estado, 'bad', 'Este navegador no permite guardar datos locales (modo privado o bloqueo de almacenamiento). Las cuentas no funcionarán aquí.');

function ocupado(form, si) { for (const b of form.querySelectorAll('button')) b.disabled = si; }

$('#form-ingresar').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const form = ev.currentTarget;
  const u = $('#in-usuario').value, c = $('#in-clave').value;
  const espera = segundosBloqueo(u);
  if (espera > 0) { aviso(estado, 'bad', `Demasiados intentos. Espere ${espera} s.`); return; }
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
  if (!$('#cr-nombre').value.trim()) { aviso(estado, 'bad', 'Escriba el nombre del caficultor.'); return; }
  ocupado(form, true);
  aviso(estado, 'ok', 'Creando la cuenta y cifrando sus datos…');
  try {
    await registrar($('#cr-usuario').value, $('#cr-clave').value, normalizarPerfil({ nombre: $('#cr-nombre').value, municipio: $('#cr-municipio').value, departamento: $('#cr-depto').value }));
    location.replace('panel.html');
  } catch (e) {
    aviso(estado, 'bad', e.message);
  } finally { ocupado(form, false); }
});
