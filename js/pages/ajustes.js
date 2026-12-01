import { montar } from '../layout.js';
import { $, aviso, aCSV, descargar, hoy } from '../util.js';
import { cargar, guardar, normalizarPerfil, normalizarBoveda, TIPOS } from '../store.js';
import { guardarSesion } from '../session.js';
import { llenarSelect } from '../forms.js';
import { cambiarClave, borrarCuenta, tieneRecuperacion, nuevoCodigoRecuperacion } from '../auth.js';
import { pintarCodigo } from '../codigo-rec.js';
import { ATRIBUTOS } from '../model.js';

await montar({ privada: true });
const { sesion, datos } = await cargar();
const estado = $('#estado');

$('#p-nombre').value = datos.perfil?.nombre || '';
$('#p-municipio').value = datos.perfil?.municipio || '';
$('#p-depto').value = datos.perfil?.departamento || '';
llenarSelect($('#p-tipo'), TIPOS.map(([k, t]) => [k, t]), datos.perfil?.tipo || sesion.tipo || 'caficultor');

$('#form-perfil').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const antes = datos.perfil?.tipo || sesion.tipo || 'caficultor';
  datos.perfil = normalizarPerfil({ nombre: $('#p-nombre').value, municipio: $('#p-municipio').value, departamento: $('#p-depto').value, tipo: $('#p-tipo').value });
  await guardar(sesion, datos);
  if (datos.perfil.tipo !== antes) {
    // el menú depende del tipo: se actualiza la sesión y se recarga
    await guardarSesion({ ...sesion, tipo: datos.perfil.tipo });
    location.assign('panel.html');
    return;
  }
  aviso(estado, 'ok', 'Perfil guardado.');
});

$('#form-clave').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  if ($('#c-nueva').value !== $('#c-nueva2').value) { aviso(estado, 'bad', 'Las contraseñas nuevas no coinciden.'); return; }
  try {
    await cambiarClave(sesion, $('#c-actual').value, $('#c-nueva').value);
    for (const id of ['c-actual', 'c-nueva', 'c-nueva2']) $('#' + id).value = '';
    aviso(estado, 'ok', 'Contraseña cambiada. Su código de recuperación sigue sirviendo.');
  } catch (e) { aviso(estado, 'bad', e.message); }
});

function estadoRecuperacion() {
  const tiene = tieneRecuperacion(sesion.usuario);
  const p = $('#rec-estado');
  p.classList.toggle('aviso-rec', !tiene);
  p.textContent = tiene
    ? 'Su cuenta tiene código de recuperación. Si lo perdió o cree que alguien lo vio, genere uno nuevo: el anterior deja de servir.'
    : 'Esta cuenta todavía no tiene código de recuperación: si olvida la contraseña no podrá abrir sus datos. Genérelo ahora y guárdelo.';
  $('#g-generar').textContent = tiene ? 'Generar código nuevo' : 'Generar mi código';
}
estadoRecuperacion();

$('#form-codigo').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const boton = $('#g-generar');
  boton.disabled = true;
  try {
    const codigo = await nuevoCodigoRecuperacion(sesion, $('#g-clave').value);
    $('#g-clave').value = '';
    const caja = $('#g-codigo');
    caja.classList.remove('hidden');
    pintarCodigo(caja, {
      usuario: sesion.usuario, codigo, titulo: 'Su código nuevo', textoSeguir: 'Listo',
      alSeguir: () => { caja.classList.add('hidden'); caja.textContent = ''; aviso(estado, 'ok', 'Código de recuperación guardado.'); },
    });
    estadoRecuperacion();
  } catch (e) { aviso(estado, 'bad', e.message); } finally { boton.disabled = false; }
});

$('#btn-respaldo').addEventListener('click', () => {
  descargar(`respaldo_vozdeorigen_${sesion.usuario}_${hoy()}.json`, JSON.stringify({ app: 'Voz de Origen', version: 1, exportado: new Date().toISOString(), datos }, null, 2), 'application/json');
});

$('#btn-csv').addEventListener('click', () => {
  const cab = ['codigo', 'variedad', 'proceso', 'fecha_cosecha', ...ATRIBUTOS.map((a) => a.k), 'gusto'];
  descargar('lotes_cafehuila.csv', aCSV([cab, ...datos.lotes.map((l) => [l.codigo, l.variedad, l.proceso, l.fechaCosecha || '', ...ATRIBUTOS.map((a) => l.cata[a.k] ?? ''), l.cata.gusto ?? ''])]), 'text/csv');
});

$('#in-importar').addEventListener('change', async (ev) => {
  const archivo = ev.target.files?.[0];
  ev.target.value = '';
  if (!archivo) return;
  try {
    if (archivo.size > 5 * 1024 * 1024) throw new Error('El archivo supera 5 MB.');
    const json = JSON.parse(await archivo.text());
    const nueva = normalizarBoveda(json && (json.app === 'Voz de Origen' || json.app === 'CaféHuila') ? json.datos : json);
    Object.assign(datos, nueva);
    await guardar(sesion, datos);
    aviso(estado, 'ok', `Respaldo restaurado: ${nueva.fincas.length} fincas, ${nueva.lotes.length} lotes y ${nueva.notas.length} notas.`);
  } catch (e) { aviso(estado, 'bad', 'No se pudo restaurar: ' + e.message); }
});

$('#form-borrar').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  try {
    await borrarCuenta(sesion, $('#b-clave').value);
    location.replace('index.html');
  } catch (e) { aviso(estado, 'bad', e.message); }
});
