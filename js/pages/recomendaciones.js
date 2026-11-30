import { montar } from '../layout.js';
import { $, h, clear } from '../util.js';
import { cargar } from '../store.js';
import { RECOMENDACIONES, alertas } from '../model.js';

await montar({ privada: true });
const { datos } = await cargar();

const guia = clear($('#guia'));
for (const r of RECOMENDACIONES) guia.append(h('div', { class: 'msg ok' }, h('b', { text: r.etapa + ': ' }), r.texto));

const pers = clear($('#personales'));
const items = datos.lotes.flatMap((l) => alertas(l, datos.fincas.find((f) => f.id === l.fincaId)).map((a) => ({ ...a, l })));
const vistos = new Set();
for (const a of items) {
  const clave = a.etapa + a.texto;
  if (a.nivel === 'info' && vistos.has(a.texto)) continue;
  vistos.add(a.texto);
  if (vistos.has(clave)) continue;
  vistos.add(clave);
  pers.append(h('div', { class: 'msg ' + (a.nivel === 'info' ? 'warn' : a.nivel) },
    h('b', { text: `${a.l.codigo} · ${a.etapa}: ` }), a.texto, ' ', h('a', { href: `lote.html#lote-${a.l.id}`, text: 'Abrir lote' })));
}
if (!items.length) pers.append(h('p', { class: 'muted', text: datos.lotes.length ? 'Sus lotes no tienen alertas. Mantenga la fermentación y el secado por debajo de 40 °C.' : 'Registre un lote para recibir recomendaciones propias.' }));
