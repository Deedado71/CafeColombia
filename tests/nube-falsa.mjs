// Supabase falso para las pruebas: intercepta las peticiones al proyecto y las responde en memoria,
// con las mismas reglas que supabase/esquema.sql (aprobadas públicas, pendientes solo para el administrador).
export const URL_NUBE = 'https://risofzqdgtksjctjemfb.supabase.co';
export const CLAVE = 'sb_publishable_TYNIaUpJCl4k341dZLG77w_OWGi0gGJ';
export const ADMIN = { correo: 'admin@cafehuila.test', clave: 'ClaveAdmin2026!', token: 'token-admin-de-prueba' };

const uuid = () => crypto.randomUUID();

export function crearNube() {
  const estado = {
    experiencias: [
      { id: uuid(), creada: '2026-11-29T15:00:00Z', cafe: 'g', cafe_nombre: '', rol: 'barista', alias: 'Lucía', palabra: 'mandarina', analogo: '', familia: 'Cítrico', donde: 'Neiva', recuerdo: '<img src=x onerror="window.__xss=1">El primer café de mi turno', intensidad: 7, gusto: 8, compraria: 'Sí', estado: 'aprobada' },
      { id: uuid(), creada: '2026-11-28T15:00:00Z', cafe: 'k7m2q9x4p1', cafe_nombre: 'Tostadores del Sur · Finca El Mirador', rol: 'caficultor', alias: '', palabra: 'panela', analogo: '', familia: 'Dulce', donde: 'Pitalito', recuerdo: 'La cosecha con mi papá', intensidad: null, gusto: 9, compraria: 'Sí', estado: 'aprobada' },
      { id: uuid(), creada: '2026-11-30T15:00:00Z', cafe: 'brn', cafe_nombre: '', rol: 'consumidor', alias: 'spam', palabra: 'oculta', analogo: '', familia: '', donde: '', recuerdo: 'Esta no debe verse: está pendiente', intensidad: null, gusto: 1, compraria: 'No', estado: 'pendiente' },
    ],
    visitas: [{ dia: new Date().toISOString().slice(0, 10), pagina: 'evidencia', vistas: 4 }],
    peticiones: [],
    malas: [],
  };
  const visita = (p) => {
    const dia = new Date().toISOString().slice(0, 10);
    const f = estado.visitas.find((v) => v.dia === dia && v.pagina === p);
    if (f) f.vistas += 1; else estado.visitas.push({ dia, pagina: p, vistas: 1 });
  };

  async function manejar(route) {
    const req = route.request();
    const u = new URL(req.url());
    const hdr = req.headers();
    const auth = hdr.authorization || '';
    const esAdmin = auth === `Bearer ${ADMIN.token}`;
    const cuerpo = req.postData() ? JSON.parse(req.postData()) : null;
    estado.peticiones.push({ metodo: req.method(), ruta: u.pathname, query: u.search, cuerpo, auth, apikey: hdr.apikey });
    if (hdr.apikey !== CLAVE || /sb_publishable/.test(auth)) estado.malas.push(u.pathname);
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', body: body === undefined ? '' : JSON.stringify(body) });
    const ruta = u.pathname;
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });

    if (ruta === '/rest/v1/rpc/registrar_visita') { visita(String(cuerpo?.p_pagina)); return json(204); }
    if (ruta === '/rest/v1/rpc/enviar_experiencia') {
      const d = cuerpo?.datos || {};
      if (!/^[a-z0-9]{1,20}$/.test(d.cafe || '')) return json(400, { message: 'Café no válido' });
      if (!d.palabra && !d.recuerdo) return json(400, { message: 'Escriba al menos una palabra o un recuerdo' });
      const id = uuid();
      estado.experiencias.push({ ...d, id, creada: new Date().toISOString(), intensidad: d.intensidad ? Number(d.intensidad) : null, gusto: d.gusto ? Number(d.gusto) : null, estado: 'pendiente' });
      return json(200, id);
    }
    if (ruta === '/rest/v1/experiencias_compartidas') {
      const pedido = (u.searchParams.get('estado') || '').replace('eq.', '');
      const visibles = estado.experiencias.filter((x) => x.estado === 'aprobada' || esAdmin);
      return json(200, visibles.filter((x) => !pedido || x.estado === pedido));
    }
    if (ruta === '/auth/v1/token') {
      if (cuerpo?.email === ADMIN.correo && cuerpo?.password === ADMIN.clave) return json(200, { access_token: ADMIN.token, expires_in: 3600, user: { email: ADMIN.correo } });
      if (cuerpo?.email === 'otro@cafehuila.test') return json(200, { access_token: 'token-sin-permiso', expires_in: 3600, user: { email: 'otro@cafehuila.test' } });
      return json(400, { error: 'invalid_grant', error_description: 'Invalid login credentials' });
    }
    if (ruta === '/auth/v1/logout') return json(204);
    if (ruta === '/rest/v1/administradores') return json(200, esAdmin ? [{ user_id: '11111111-1111-1111-1111-111111111111' }] : []);
    if (ruta === '/rest/v1/rpc/moderar_experiencia') {
      if (!esAdmin) return json(400, { message: 'Solo un administrador puede moderar' });
      const x = estado.experiencias.find((e) => e.id === cuerpo.p_id);
      if (x) x.estado = cuerpo.p_estado;
      return json(204);
    }
    if (ruta === '/rest/v1/rpc/borrar_experiencia') {
      if (!esAdmin) return json(400, { message: 'Solo un administrador puede borrar' });
      estado.experiencias = estado.experiencias.filter((e) => e.id !== cuerpo.p_id);
      return json(204);
    }
    if (ruta === '/rest/v1/visitas') return json(200, esAdmin ? estado.visitas : []);
    return json(404, { message: 'No existe' });
  }

  return { estado, async conectar(ctx) { await ctx.route(`${URL_NUBE}/**`, manejar); } };
}
