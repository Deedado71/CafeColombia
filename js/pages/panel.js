// Panel según el tipo de cuenta: caficultor, experto o consumidor.
import { montar } from '../layout.js';
import { $ } from '../util.js';
import { cargar } from '../store.js';
import { cargarCompartido } from '../ciclo.js';

await montar({ privada: true });
const { sesion, datos } = await cargar();
const MODULOS = {
  caficultor: () => import('./panel-caficultor.js'),
  experto: () => import('./panel-experto.js'),
  consumidor: () => import('./panel-consumidor.js'),
};
const pedido = sesion.tipo || datos.perfil?.tipo;
const tipo = Object.hasOwn(MODULOS, pedido) ? pedido : 'caficultor';
$('#saludo').textContent = datos.perfil?.nombre ? `Hola, ${datos.perfil.nombre}` : 'Mi panel';
$('#acciones-caficultor').classList.toggle('hidden', tipo !== 'caficultor');
$(`#panel-${tipo}`).classList.remove('hidden');

const modulo = await MODULOS[tipo]();
modulo.pintar(sesion, datos, null);
// lo publicado en Voz de Origen llega después
cargarCompartido().then((c) => {
  if (modulo.pintarRetro) modulo.pintarRetro(datos, c);
  else modulo.pintar(sesion, datos, c);
});
