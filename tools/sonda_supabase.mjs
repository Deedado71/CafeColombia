// Sonda de seguridad contra el proyecto REAL de Supabase, con la clave publicable (la misma que tiene
// cualquier visitante). Intenta lo que haría un atacante y comprueba que todo falle.
// Deja como máximo 8 registros pendientes con el seudónimo "prueba-automatica"; el administrador los
// borra con el botón «Borrar registros de prueba» de admin.html.
// Uso: node tools/sonda_supabase.mjs
const URL_NUBE = 'https://risofzqdgtksjctjemfb.supabase.co';
const CLAVE = 'sb_publishable_TYNIaUpJCl4k341dZLG77w_OWGi0gGJ';
const resultados = [];
const ok = (nombre, cond, detalle = '') => { resultados.push({ nombre, ok: !!cond, detalle }); console.log((cond ? 'PASA ' : 'FALLA') + ' · ' + nombre + (detalle ? ' · ' + detalle : '')); };

async function pedir(ruta, { metodo = 'GET', cuerpo, cabeceras = {} } = {}) {
  const r = await fetch(URL_NUBE + ruta, {
    method: metodo,
    headers: { apikey: CLAVE, 'Content-Type': 'application/json', Accept: 'application/json', ...cabeceras },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  const txt = await r.text();
  let datos = null;
  try { datos = txt ? JSON.parse(txt) : null; } catch { datos = txt; }
  return { status: r.status, datos };
}
const rpc = (f, args, cab) => pedir(`/rest/v1/rpc/${f}`, { metodo: 'POST', cuerpo: args, cabeceras: cab });
const msg = (r) => (r.datos && typeof r.datos === 'object' ? r.datos.message || r.datos.msg || '' : String(r.datos || ''));
const vacio = (r) => r.status === 200 && Array.isArray(r.datos) && r.datos.length === 0;
const negado = (r) => r.status >= 400;

// 0. el esquema está instalado
const base = await pedir('/rest/v1/experiencias_compartidas?select=id&limit=1');
if (base.status === 404 || /does not exist|schema cache/i.test(msg(base))) {
  ok('El esquema está instalado (corra supabase/esquema.sql en el SQL Editor)', false, msg(base));
  process.exit(1);
}
ok('El esquema está instalado y el público tiene permiso de leer lo aprobado', base.status === 200, base.status === 200 ? '' : `HTTP ${base.status}: ${msg(base)} (falta el grant de lectura de la versión 2 del esquema)`);
const v3 = await pedir('/rest/v1/experiencias_compartidas?select=sentidos,defectos&limit=1');
ok('Está la versión 3 del esquema (catas con sentidos y defectos)', v3.status === 200, v3.status === 200 ? '' : 'vuelva a correr supabase/esquema.sql en el SQL Editor');
const cab = await rpc('cabeceras_presentes', {});
ok('El servidor recibe cf-connecting-ip, que el cliente no puede falsificar', cab.status === 200 && Array.isArray(cab.datos) && cab.datos.includes('cf-connecting-ip'), cab.status === 200 ? `cabeceras: ${JSON.stringify(cab.datos)}` : msg(cab));

// 1. lectura: solo lo aprobado
ok('El público no lee experiencias pendientes', vacio(await pedir('/rest/v1/experiencias_compartidas?select=id&estado=eq.pendiente')));
ok('El público no lee experiencias rechazadas', vacio(await pedir('/rest/v1/experiencias_compartidas?select=id&estado=eq.rechazada')));
ok('El público no lee cafés pendientes', vacio(await pedir('/rest/v1/cafes_compartidos?select=id&estado=neq.aprobada')));
{ const v = await pedir('/rest/v1/visitas?select=*'); ok('El público no lee las visitas', vacio(v) || negado(v), `HTTP ${v.status}`); }
{ const v = await pedir('/rest/v1/administradores?select=*'); ok('El público no lee la lista de administradores', vacio(v) || negado(v), `HTTP ${v.status}`); }
ok('El público no lee los límites de envío', negado(await pedir('/rest/v1/limite_envios?select=*')));

// 2. escritura directa: todo negado
const directo = await pedir('/rest/v1/experiencias_compartidas', { metodo: 'POST', cuerpo: { cafe: 'g', rol: 'consumidor', palabra: 'x', estado: 'aprobada' } });
ok('No se puede insertar directo en la tabla', negado(directo), `HTTP ${directo.status}`);
const cambio = await pedir('/rest/v1/experiencias_compartidas?id=not.is.null', { metodo: 'PATCH', cuerpo: { estado: 'aprobada' }, cabeceras: { Prefer: 'return=representation' } });
ok('No se puede aprobar cambiando el estado directo', negado(cambio) || vacio(cambio), `HTTP ${cambio.status}`);
const borrado = await pedir('/rest/v1/experiencias_compartidas?id=not.is.null', { metodo: 'DELETE', cabeceras: { Prefer: 'return=representation' } });
ok('No se puede borrar directo', negado(borrado) || vacio(borrado), `HTTP ${borrado.status}`);
ok('No se puede insertar un café directo', negado(await pedir('/rest/v1/cafes_compartidos', { metodo: 'POST', cuerpo: { id: 'abcdef1234', nombre: 'x', estado: 'aprobada' } })));
ok('No se puede volverse administrador', negado(await pedir('/rest/v1/administradores', { metodo: 'POST', cuerpo: { user_id: '00000000-0000-0000-0000-000000000000' } })));

// 3. funciones de administración: negadas sin sesión con doble factor
for (const [f, args] of [['moderar_experiencia', { p_id: '00000000-0000-0000-0000-000000000000', p_estado: 'aprobada' }], ['borrar_experiencia', { p_id: '00000000-0000-0000-0000-000000000000' }], ['moderar_cafe', { p_id: 'abcdef1234', p_estado: 'aprobada' }], ['borrar_cafe', { p_id: 'abcdef1234' }], ['borrar_pruebas', {}]]) {
  const r = await rpc(f, args);
  ok(`Sin sesión de administrador no se puede ${f.replace('_', ' ')}`, negado(r), msg(r).slice(0, 80));
}
ok('La función interna de límites no es pública', negado(await rpc('_limitar_envio', {})));

// 4. validación de envíos
const sinAcepta = await rpc('enviar_experiencia', { datos: { cafe: 'prueba', rol: 'consumidor', palabra: 'x', alias: 'prueba-automatica' } });
ok('Sin aceptar el tratamiento de datos no se comparte', negado(sinAcepta) && /tratamiento de datos/.test(msg(sinAcepta)), msg(sinAcepta));
const rolMalo = await rpc('enviar_experiencia', { datos: { acepta: 'si', cafe: 'prueba', rol: 'admin', palabra: 'x', alias: 'prueba-automatica' } });
ok('Un rol inventado se rechaza', negado(rolMalo) && /Rol no válido/.test(msg(rolMalo)), msg(rolMalo));
const cafeMalo = await rpc('publicar_cafe', { datos: { acepta: 'si', id: 'g', nombre: 'Falso Geisha' } });
ok('No se puede suplantar un café del panel', negado(cafeMalo), msg(cafeMalo));

// 5. un envío válido queda pendiente aunque pida "aprobada"
const valido = await rpc('enviar_experiencia', { datos: { acepta: 'si', cafe: 'prueba', rol: 'consumidor', alias: 'prueba-automatica', palabra: 'sonda', estado: 'aprobada', puntajes: { gusto: '7', hack: '9', acidez: '99' }, notas: ['Ciruela', '<b>'], sentidos: { nariz: ['Guayaba', 'guayaba', 7], oreja: ['x'] }, defectos: { papa: '2', hack: '1' } } });
ok('Un envío válido se acepta', valido.status === 200 && /^[0-9a-f-]{36}$/.test(String(valido.datos)), msg(valido));
const visible = await pedir(`/rest/v1/experiencias_compartidas?select=id&id=eq.${valido.datos}`);
ok('…y queda pendiente: el público no lo ve', vacio(visible));

// 6. límite de envíos: falsificar X-Forwarded-For no lo salta
let aceptados = 1, rechazadoEn = null;
for (let i = 0; i < 7; i++) {
  const r = await rpc('enviar_experiencia', { datos: { acepta: 'si', cafe: 'prueba', rol: 'consumidor', alias: 'prueba-automatica', palabra: `sonda ${i}` } }, { 'X-Forwarded-For': `203.0.113.${i + 10}`, 'X-Real-IP': `198.51.100.${i + 10}` });
  if (r.status === 200) aceptados++; else { rechazadoEn = i; ok('El límite responde con un mensaje claro', /Demasiados envíos/.test(msg(r)), msg(r)); break; }
}
ok('Cambiar X-Forwarded-For en cada envío no salta el límite de 6 cada 10 minutos', rechazadoEn !== null && aceptados <= 6, `aceptados ${aceptados}`);

// 7. visitas: solo páginas del sitio
ok('Registrar una visita funciona sin datos personales', (await rpc('registrar_visita', { p_pagina: 'index' })).status < 300);

const fallas = resultados.filter((r) => !r.ok).length;
console.log(`\n${resultados.length - fallas}/${resultados.length} pruebas contra Supabase pasan`);
console.log('Recuerde borrar los registros «prueba-automatica» desde admin.html → Mantenimiento.');
process.exit(fallas ? 1 : 0);
