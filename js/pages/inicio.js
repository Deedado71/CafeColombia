import { montar } from '../layout.js';
import { $ } from '../util.js';
import { crearCuentaDemo } from '../demo.js';
import { almacenamientoDisponible } from '../auth.js';

const sesion = await montar();
const btn = $('#btn-demo');
if (sesion) {
  btn.textContent = 'Ir a mi panel';
  btn.addEventListener('click', () => location.assign('panel.html'));
} else {
  btn.addEventListener('click', async () => {
    if (!almacenamientoDisponible()) { $('#demo-msg').textContent = 'Este navegador no permite guardar datos locales (modo privado o bloqueo de almacenamiento).'; return; }
    btn.disabled = true;
    $('#demo-msg').textContent = 'Creando la cuenta de demostración…';
    try {
      await crearCuentaDemo();
      location.assign('panel.html');
    } catch (e) {
      $('#demo-msg').textContent = 'No se pudo crear la demostración: ' + e.message;
      btn.disabled = false;
    }
  });
}
