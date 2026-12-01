// Supabase falso para las pruebas: intercepta las peticiones al proyecto y las responde en memoria,
// con las mismas reglas que supabase/esquema.sql (aprobado público, pendientes solo para el administrador
// con doble factor, consentimiento obligatorio, puntajes y notas filtrados).
export const URL_NUBE = 'https://risofzqdgtksjctjemfb.supabase.co';
export const CLAVE = 'sb_publishable_TYNIaUpJCl4k341dZLG77w_OWGi0gGJ';
export const ADMIN = { correo: 'admin@cafehuila.test', clave: 'ClaveAdmin2026!', token: 'token-admin-aal2', tokenParcial: 'token-admin-aal1', codigo: '123456', tokenRecuperacion: 'token-recuperacion-aal1' };
// como la API real de Supabase: SVG crudo, sin el prefijo data: (ese lo agrega supabase-js)
const QR = '<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect width="200" height="200" fill="#fff"/><rect x="20" y="20" width="60" height="60" fill="#000"/></svg>';
const ATRIBUTOS = ['fragancia', 'aroma', 'acidez', 'dulzor', 'amargor', 'cuerpo', 'astringencia', 'residual', 'gusto'];
const NOTAS = ['Fresa', 'Ciruela', 'Cereza', 'Vino tinto', 'Maracuyá', 'Mango', 'Durazno', 'Lima', 'Limón', 'Limón mandarino', 'Naranja', 'Bergamota', 'Jazmín', 'Rosa', 'Manzanilla', 'Azúcar morena', 'Caramelo', 'Galleta', 'Malta', 'Miel de abejas', 'Nuez', 'Avellana', 'Almendra', 'Chocolate de leche', 'Cocoa', 'Chocolate amargo', 'Canela', 'Cardamomo', 'Tabaco', 'Tierra mojada', 'Madera'];

const uuid = () => crypto.randomUUID();

export function crearNube({ factorVerificado = false } = {}) {
  const estado = {
    experiencias: [
      { id: uuid(), creada: '2026-11-29T15:00:00Z', cafe: 'g', cafe_nombre: '', rol: 'barista', alias: 'Lucía', palabra: 'mandarina', analogo: '', familia: 'Cítrico', donde: 'Neiva', recuerdo: '<img src=x onerror="window.__xss=1">El primer café de mi turno', intensidad: 7, gusto: 8, compraria: 'Sí', puntajes: {}, notas: [], estado: 'aprobada' },
      { id: uuid(), creada: '2026-11-28T15:00:00Z', cafe: 'k7m2q9x4p1', cafe_nombre: 'Tostadores del Sur · Finca El Mirador', rol: 'caficultor', alias: '', palabra: 'panela', analogo: '', familia: 'Dulce', donde: 'Pitalito', recuerdo: 'La cosecha con mi papá', intensidad: null, gusto: 9, compraria: 'Sí', puntajes: {}, notas: [], estado: 'aprobada' },
      { id: uuid(), creada: '2026-11-30T15:00:00Z', cafe: 'brn', cafe_nombre: '', rol: 'consumidor', alias: 'spam', palabra: 'oculta', analogo: '', familia: '', donde: '', recuerdo: 'Esta no debe verse: está pendiente', intensidad: null, gusto: 1, compraria: 'No', puntajes: {}, notas: [], estado: 'pendiente' },
    ],
    cafes: [
      { id: 'k7m2q9x4p1', creada: '2026-11-27T15:00:00Z', nombre: 'Finca El Mirador', marca: 'Tostadores del Sur', origen: 'Vereda Charguayaco, Pitalito', variedad: 'Caturra', proceso: 'Lavado', tostador: '', estado: 'aprobada' },
    ],
    visitas: [{ dia: new Date().toISOString().slice(0, 10), pagina: 'evidencia', vistas: 4 }],
    factores: factorVerificado ? [{ id: 'factor-1', factor_type: 'totp', status: 'verified' }] : [],
    claveAdmin: ADMIN.clave,
    correosRecuperacion: [],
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
    const esAdmin = auth === `Bearer ${ADMIN.token}`;                 // aal2
    const conClave = esAdmin || auth === `Bearer ${ADMIN.tokenParcial}` || auth === `Bearer ${ADMIN.tokenRecuperacion}`; // aal1 o aal2
    let cuerpo = null;
    try { cuerpo = req.postData() ? JSON.parse(req.postData()) : null; } catch { cuerpo = null; }
    estado.peticiones.push({ metodo: req.method(), ruta: u.pathname, query: u.search, cuerpo, auth, apikey: hdr.apikey });
    if (hdr.apikey !== CLAVE || /sb_publishable/.test(auth)) estado.malas.push(u.pathname);
    const json = (status, body) => route.fulfill({ status, contentType: 'application/json', body: body === undefined ? '' : JSON.stringify(body) });
    const error = (msg) => json(400, { code: 'P0001', message: msg });
    const ruta = u.pathname;
    const pedido = (u.searchParams.get('estado') || '').replace('eq.', '');

    if (ruta === '/rest/v1/rpc/registrar_visita') { visita(String(cuerpo?.p_pagina)); return json(204); }
    if (ruta === '/rest/v1/rpc/enviar_experiencia') {
      const d = cuerpo?.datos || {};
      if (d.acepta !== 'si') return error('Debe aceptar el tratamiento de datos para compartir');
      if (!/^[a-z0-9]{1,20}$/.test(d.cafe || '')) return error('Café no válido');
      const puntajes = Object.fromEntries(ATRIBUTOS.filter((k) => /^[1-9]$/.test(String(d.puntajes?.[k] ?? ''))).map((k) => [k, Number(d.puntajes[k])]));
      const notas = [...new Set((Array.isArray(d.notas) ? d.notas : []).filter((n) => NOTAS.includes(n)))].slice(0, 8);
      if (!d.palabra && !d.recuerdo && !Object.keys(puntajes).length) return error('Escriba al menos una palabra o un recuerdo');
      const id = uuid();
      estado.experiencias.push({ ...d, id, creada: new Date().toISOString(), intensidad: d.intensidad ? Number(d.intensidad) : null, gusto: d.gusto ? Number(d.gusto) : null, puntajes, notas, sentidos: d.sentidos && typeof d.sentidos === 'object' && !Array.isArray(d.sentidos) ? d.sentidos : {}, defectos: Object.fromEntries(Object.entries(d.defectos || {}).filter(([, v]) => /^[1-3]$/.test(String(v))).map(([k, v]) => [k, Number(v)])), estado: 'pendiente' });
      return json(200, id);
    }
    if (ruta === '/rest/v1/rpc/publicar_cafe') {
      const d = cuerpo?.datos || {};
      if (d.acepta !== 'si') return error('Debe aceptar el tratamiento de datos para compartir');
      if (!/^[a-z0-9]{6,20}$/.test(d.id || '')) return error('Café no válido');
      if (!d.nombre) return error('Escriba el nombre del café');
      if (estado.cafes.some((c) => c.id === d.id)) return error('Este café ya fue enviado');
      estado.cafes.push({ id: d.id, nombre: d.nombre, marca: d.marca || '', origen: d.origen || '', variedad: d.variedad || '', proceso: d.proceso || '', tostador: d.tostador || '', creada: new Date().toISOString(), estado: 'pendiente' });
      return json(200, d.id);
    }
    if (ruta === '/rest/v1/experiencias_compartidas') {
      const visibles = estado.experiencias.filter((x) => x.estado === 'aprobada' || esAdmin);
      return json(200, visibles.filter((x) => !pedido || x.estado === pedido));
    }
    if (ruta === '/rest/v1/cafes_compartidos') {
      const visibles = estado.cafes.filter((x) => x.estado === 'aprobada' || esAdmin);
      return json(200, visibles.filter((x) => !pedido || x.estado === pedido));
    }
    // ----- autenticación con doble factor
    if (ruta === '/auth/v1/token') {
      if (cuerpo?.email === ADMIN.correo && cuerpo?.password === estado.claveAdmin) return json(200, { access_token: ADMIN.tokenParcial, expires_in: 3600, user: { email: ADMIN.correo } });
      if (cuerpo?.email === 'otro@cafehuila.test') return json(200, { access_token: 'token-sin-permiso', expires_in: 3600, user: { email: 'otro@cafehuila.test' } });
      return json(400, { error: 'invalid_grant', error_description: 'Invalid login credentials' });
    }
    if (ruta === '/auth/v1/logout') return json(204);
    if (ruta === '/auth/v1/recover' && req.method() === 'POST') {
      estado.correosRecuperacion.push({ email: cuerpo?.email, redirect: u.searchParams.get('redirect_to') });
      return json(200, {});
    }
    if (ruta === '/auth/v1/user' && req.method() === 'PUT') {
      // como Supabase: con MFA activo, cambiar la contraseña exige una sesión aal2
      const conMfa = estado.factores.some((f) => f.status === 'verified');
      if (!(conMfa ? esAdmin : conClave)) return json(403, { error_code: 'insufficient_aal', msg: 'AAL2 session is required' });
      if (typeof cuerpo?.password !== 'string' || cuerpo.password === estado.claveAdmin) return json(422, { error_code: 'same_password' });
      estado.claveAdmin = cuerpo.password;
      return json(200, { email: ADMIN.correo });
    }
    if (ruta === '/auth/v1/user') return conClave ? json(200, { email: ADMIN.correo, factors: estado.factores }) : json(401, { message: 'no' });
    if (ruta === '/auth/v1/factors' && req.method() === 'POST') {
      if (!conClave) return json(401, { message: 'no' });
      const f = { id: 'factor-' + (estado.factores.length + 1), factor_type: 'totp', status: 'unverified' };
      estado.factores.push(f);
      return json(200, { id: f.id, type: 'totp', totp: { qr_code: QR, secret: 'JBSWY3DPEHPK3PXP', uri: 'otpauth://totp/CafeHuila' } });
    }
    const mFactor = ruta.match(/^\/auth\/v1\/factors\/([\w-]+)(\/challenge|\/verify)?$/);
    if (mFactor) {
      if (!conClave) return json(401, { message: 'no' });
      const f = estado.factores.find((x) => x.id === mFactor[1]);
      if (!f) return json(404, { message: 'no existe' });
      if (req.method() === 'DELETE') { estado.factores = estado.factores.filter((x) => x !== f); return json(200, {}); }
      if (mFactor[2] === '/challenge') return json(200, { id: 'reto-1', expires_at: Date.now() / 1000 + 300 });
      if (mFactor[2] === '/verify') {
        if (cuerpo?.code !== ADMIN.codigo || cuerpo?.challenge_id !== 'reto-1') return json(422, { error_code: 'mfa_verification_failed', msg: 'Invalid TOTP code entered' });
        f.status = 'verified';
        return json(200, { access_token: ADMIN.token, expires_in: 3600, user: { email: ADMIN.correo } });
      }
    }
    if (ruta === '/rest/v1/administradores') return json(200, conClave ? [{ user_id: '11111111-1111-1111-1111-111111111111' }] : []);
    // ----- moderación (solo aal2)
    if (/^\/rest\/v1\/rpc\/(moderar|borrar)_(experiencia|cafe)$/.test(ruta) || ruta === '/rest/v1/rpc/borrar_pruebas') {
      if (!esAdmin) return error(ruta.includes('borrar') ? 'Solo un administrador puede borrar' : 'Solo un administrador puede moderar');
      if (ruta === '/rest/v1/rpc/borrar_pruebas') {
        const antes = estado.experiencias.length;
        estado.experiencias = estado.experiencias.filter((e) => e.alias !== 'prueba-automatica');
        return json(200, antes - estado.experiencias.length);
      }
      const lista = ruta.endsWith('cafe') ? 'cafes' : 'experiencias';
      if (ruta.includes('moderar')) {
        if (!['pendiente', 'aprobada', 'rechazada'].includes(cuerpo.p_estado)) return error('Estado no válido');
        const x = estado[lista].find((e) => e.id === cuerpo.p_id);
        if (x) x.estado = cuerpo.p_estado;
      } else estado[lista] = estado[lista].filter((e) => e.id !== cuerpo.p_id);
      return json(204);
    }
    if (ruta === '/rest/v1/visitas') return json(200, esAdmin ? estado.visitas : []);
    return json(404, { message: 'No existe' });
  }

  return { estado, async conectar(ctx) { await ctx.route(`${URL_NUBE}/**`, manejar); } };
}

/** Ingresa como administrador en admin.html con contraseña y código (registra el factor si es la primera vez). */
export async function entrarComoAdmin(page, base) {
  await page.goto(base + 'admin.html');
  await page.fill('#ad-correo', ADMIN.correo);
  await page.fill('#ad-clave', ADMIN.clave);
  await page.click('#ad-entrar');
  await page.waitForSelector('#form-mfa:not(.hidden)');
  await page.fill('#mfa-codigo', ADMIN.codigo);
  await page.click('#mfa-verificar');
  await page.waitForSelector('#vista-admin:not(.hidden)');
}
