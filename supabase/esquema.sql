-- CaféHuila · esquema de Supabase
-- El ciclo: el caficultor publica su café → expertos y consumidores cuentan su experiencia o su cata →
-- el administrador revisa → todos ven lo publicado y el caficultor recibe la retroalimentación.
--
-- Versión 3: catas abiertas a todas las cuentas, con lo percibido por sentido y los defectos.
--
-- Cómo usarlo: en Supabase, abra SQL Editor → New query, pegue TODO este archivo y pulse Run.
-- Se puede correr varias veces sin romper nada (también sobre la versión anterior).
--
-- Seguridad:
--   * La página solo usa la clave publicable (sb_publishable_…). Nunca la secreta ni la service_role.
--   * RLS activado en todas las tablas. El público solo lee lo aprobado.
--   * Nadie escribe directamente en las tablas: solo a través de funciones que validan los datos.
--   * Todo lo nuevo entra como "pendiente"; solo un administrador lo publica.
--   * El administrador necesita contraseña y un código de una app autenticadora (MFA, aal2).
--   * Los envíos se limitan por origen (huella md5 de la IP, que nunca se muestra) y en total.
--   * Compartir exige aceptar el tratamiento de datos (Ley 1581 de 2012).

-- ---------------------------------------------------------------- tablas
create table if not exists public.experiencias_compartidas (
  id           uuid primary key default gen_random_uuid(),
  creada       timestamptz not null default now(),
  cafe         text not null check (cafe ~ '^[a-z0-9]{1,20}$'),
  cafe_nombre  text not null default '' check (char_length(cafe_nombre) <= 120),
  rol          text not null check (rol in ('caficultor', 'catador', 'tostador', 'barista', 'comerciante', 'consumidor')),
  alias        text not null default '' check (char_length(alias) <= 40),
  palabra      text not null default '' check (char_length(palabra) <= 40),
  analogo      text not null default '' check (char_length(analogo) <= 80),
  familia      text not null default '' check (familia in ('', 'Floral', 'Frutal', 'Cítrico', 'Dulce', 'Tostado', 'Especiado', 'Terroso', 'Fermentado', 'Nuez', 'Otra')),
  donde        text not null default '' check (char_length(donde) <= 80),
  recuerdo     text not null default '' check (char_length(recuerdo) <= 300),
  intensidad   smallint check (intensidad between 0 and 10),
  gusto        smallint check (gusto between 1 and 9),
  compraria    text not null default '' check (compraria in ('', 'Sí', 'Tal vez', 'No')),
  estado       text not null default 'pendiente' check (estado in ('pendiente', 'aprobada', 'rechazada')),
  revisada     timestamptz
);
-- columnas de la versión 2 (cata de experto)
alter table public.experiencias_compartidas add column if not exists puntajes jsonb not null default '{}'::jsonb;
alter table public.experiencias_compartidas add column if not exists notas text[] not null default '{}';
alter table public.experiencias_compartidas drop constraint if exists experiencias_compartidas_check;
alter table public.experiencias_compartidas drop constraint if exists experiencias_contenido;
alter table public.experiencias_compartidas add constraint experiencias_contenido
  check (palabra <> '' or recuerdo <> '' or puntajes <> '{}'::jsonb);
alter table public.experiencias_compartidas drop constraint if exists experiencias_puntajes_objeto;
alter table public.experiencias_compartidas add constraint experiencias_puntajes_objeto check (jsonb_typeof(puntajes) = 'object');
alter table public.experiencias_compartidas drop constraint if exists experiencias_notas_max;
alter table public.experiencias_compartidas add constraint experiencias_notas_max check (cardinality(notas) <= 8);
-- columnas de la versión 3: lo que se percibió por sentido (vista, nariz, lengua, boca) y los defectos
alter table public.experiencias_compartidas add column if not exists sentidos jsonb not null default '{}'::jsonb;
alter table public.experiencias_compartidas add column if not exists defectos jsonb not null default '{}'::jsonb;
alter table public.experiencias_compartidas drop constraint if exists experiencias_sentidos_objeto;
alter table public.experiencias_compartidas add constraint experiencias_sentidos_objeto check (jsonb_typeof(sentidos) = 'object');
alter table public.experiencias_compartidas drop constraint if exists experiencias_defectos_objeto;
alter table public.experiencias_compartidas add constraint experiencias_defectos_objeto check (jsonb_typeof(defectos) = 'object');
create index if not exists experiencias_estado_idx on public.experiencias_compartidas (estado, creada desc);

create table if not exists public.cafes_compartidos (
  id        text primary key check (id ~ '^[a-z0-9]{6,20}$'),
  creada    timestamptz not null default now(),
  nombre    text not null check (char_length(nombre) between 1 and 80),
  marca     text not null default '' check (char_length(marca) <= 60),
  origen    text not null default '' check (char_length(origen) <= 80),
  variedad  text not null default '' check (char_length(variedad) <= 40),
  proceso   text not null default '' check (char_length(proceso) <= 40),
  tostador  text not null default '' check (char_length(tostador) <= 60),
  estado    text not null default 'pendiente' check (estado in ('pendiente', 'aprobada', 'rechazada')),
  revisada  timestamptz
);

create table if not exists public.administradores (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table if not exists public.visitas (
  dia     date not null default current_date,
  pagina  text not null check (pagina ~ '^[a-z0-9-]{1,30}$'),
  vistas  integer not null default 0,
  primary key (dia, pagina)
);

-- privada: solo la usan las funciones para limitar envíos
create table if not exists public.limite_envios (
  huella  text not null,
  momento timestamptz not null default now()
);
create index if not exists limite_envios_idx on public.limite_envios (huella, momento);

alter table public.experiencias_compartidas enable row level security;
alter table public.cafes_compartidos enable row level security;
alter table public.administradores enable row level security;
alter table public.visitas enable row level security;
alter table public.limite_envios enable row level security;

-- Nadie escribe directo en las tablas desde la página (las funciones lo hacen por ellos).
revoke insert, update, delete, truncate on public.experiencias_compartidas, public.cafes_compartidos, public.administradores, public.visitas, public.limite_envios from anon, authenticated;
revoke select on public.limite_envios from anon, authenticated;
-- Supabase ya no da permisos automáticos sobre tablas nuevas: se conceden solo los de lectura que hacen falta.
-- Qué filas se ven lo decide RLS (más abajo): el público solo ve lo aprobado.
grant usage on schema public to anon, authenticated;
grant select on public.experiencias_compartidas, public.cafes_compartidos to anon, authenticated;
grant select on public.visitas, public.administradores to authenticated;

-- ---------------------------------------------------------------- ¿es administrador?
-- Exige que la sesión haya pasado el segundo factor (aal2: código de una app autenticadora).
create or replace function public.es_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
     and exists (select 1 from public.administradores where user_id = auth.uid());
$$;
revoke all on function public.es_admin() from public;
grant execute on function public.es_admin() to anon, authenticated;

-- ---------------------------------------------------------------- políticas de lectura
drop policy if exists "publico lee aprobadas" on public.experiencias_compartidas;
create policy "publico lee aprobadas" on public.experiencias_compartidas
  for select to anon, authenticated using (estado = 'aprobada' or public.es_admin());

drop policy if exists "publico lee cafes aprobados" on public.cafes_compartidos;
create policy "publico lee cafes aprobados" on public.cafes_compartidos
  for select to anon, authenticated using (estado = 'aprobada' or public.es_admin());

drop policy if exists "admin ve visitas" on public.visitas;
create policy "admin ve visitas" on public.visitas
  for select to authenticated using (public.es_admin());

drop policy if exists "cada quien ve su fila" on public.administradores;
create policy "cada quien ve su fila" on public.administradores
  for select to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------- utilidades internas
-- Límite de envíos. cf-connecting-ip la pone Cloudflare (delante de Supabase) y el cliente no la puede
-- falsificar; x-forwarded-for solo se usa entera como respaldo, porque su primer valor sí lo puede inventar el cliente.
create or replace function public._limitar_envio()
returns void language plpgsql security definer set search_path = '' as $$
declare
  cab json := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json;
  ip  text := coalesce(nullif(cab ->> 'cf-connecting-ip', ''), nullif(cab ->> 'x-real-ip', ''), cab ->> 'x-forwarded-for', '');
  v_huella text := md5('cafehuila:' || trim(ip));
begin
  if (select count(*) from public.limite_envios where huella = v_huella and momento > now() - interval '10 minutes') >= 6 then
    raise exception 'Demasiados envíos seguidos. Intente de nuevo en unos minutos.';
  end if;
  if (select count(*) from public.limite_envios where momento > now() - interval '1 hour') >= 300 then
    raise exception 'El sitio recibió muchos envíos. Intente más tarde.';
  end if;
  delete from public.limite_envios where momento < now() - interval '1 day';
  insert into public.limite_envios (huella) values (v_huella);
end;
$$;
revoke all on function public._limitar_envio() from public, anon, authenticated;

create or replace function public._texto(v text, n integer)
returns text language sql immutable set search_path = '' as $$
  select left(trim(regexp_replace(coalesce(v, ''), '[[:cntrl:]]', ' ', 'g')), n);
$$;

-- ---------------------------------------------------------------- enviar una experiencia o una cata
create or replace function public.enviar_experiencia(datos jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  nuevo uuid;
  v_cafe text;
  v_palabra text;
  v_recuerdo text;
  v_puntajes jsonb := '{}'::jsonb;
  v_notas text[] := '{}';
  v_sentidos jsonb := '{}'::jsonb;
  v_defectos jsonb := '{}'::jsonb;
  v_lista jsonb;
  k text;
  lista_sentidos constant text[] := array['vista', 'nariz', 'lengua', 'boca'];
  lista_defectos constant text[] := array['fermentado', 'moho', 'sucio', 'quimico', 'papa', 'quemado', 'rancio', 'verde', 'reseco'];
  atributos constant text[] := array['fragancia', 'aroma', 'acidez', 'dulzor', 'amargor', 'cuerpo', 'astringencia', 'residual', 'gusto'];
  lista_notas constant text[] := array['Fresa', 'Ciruela', 'Cereza', 'Vino tinto', 'Maracuyá', 'Mango', 'Durazno', 'Lima', 'Limón', 'Limón mandarino', 'Naranja', 'Bergamota', 'Jazmín', 'Rosa', 'Manzanilla', 'Azúcar morena', 'Caramelo', 'Galleta', 'Malta', 'Miel de abejas', 'Nuez', 'Avellana', 'Almendra', 'Chocolate de leche', 'Cocoa', 'Chocolate amargo', 'Canela', 'Cardamomo', 'Tabaco', 'Tierra mojada', 'Madera'];
begin
  if jsonb_typeof(datos) is distinct from 'object' then raise exception 'Datos no válidos'; end if;
  v_cafe := coalesce(datos ->> 'cafe', '');
  v_palabra := public._texto(datos ->> 'palabra', 40);
  v_recuerdo := public._texto(datos ->> 'recuerdo', 300);
  if coalesce(datos ->> 'acepta', '') <> 'si' then raise exception 'Debe aceptar el tratamiento de datos para compartir'; end if;
  if v_cafe !~ '^[a-z0-9]{1,20}$' then raise exception 'Café no válido'; end if;
  if coalesce(datos ->> 'rol', 'consumidor') not in ('caficultor', 'catador', 'tostador', 'barista', 'comerciante', 'consumidor') then raise exception 'Rol no válido'; end if;
  if coalesce(datos ->> 'familia', '') not in ('', 'Floral', 'Frutal', 'Cítrico', 'Dulce', 'Tostado', 'Especiado', 'Terroso', 'Fermentado', 'Nuez', 'Otra') then raise exception 'Familia no válida'; end if;
  if coalesce(datos ->> 'compraria', '') not in ('', 'Sí', 'Tal vez', 'No') then raise exception 'Respuesta de compra no válida'; end if;
  -- puntajes de la cata: solo los nueve atributos del protocolo, enteros de 1 a 9
  if jsonb_typeof(datos -> 'puntajes') = 'object' then
    foreach k in array atributos loop
      if (datos -> 'puntajes' ->> k) ~ '^[1-9]$' then v_puntajes := v_puntajes || jsonb_build_object(k, (datos -> 'puntajes' ->> k)::int); end if;
    end loop;
  end if;
  -- notas de la cata: solo las de la hoja, sin repetir, máximo 8
  if jsonb_typeof(datos -> 'notas') = 'array' then
    select coalesce(array_agg(n order by n), '{}') into v_notas
    from (select distinct x as n from jsonb_array_elements_text(datos -> 'notas') as t(x) where x = any (lista_notas) limit 8) s;
  end if;
  -- lo que percibió por sentido (vista, nariz, lengua, boca): textos cortos en minúsculas, sin repetir, máximo 4 por sentido
  foreach k in array lista_sentidos loop
    if jsonb_typeof(datos -> 'sentidos' -> k) = 'array' then
      select coalesce(jsonb_agg(t order by o), '[]'::jsonb) into v_lista from (
        select t, min(o) as o from (
          select public._texto(lower(e #>> '{}'), 30) as t, o
          from jsonb_array_elements(datos -> 'sentidos' -> k) with ordinality as x(e, o)
          where jsonb_typeof(e) = 'string' and o <= 20
        ) a where t <> '' group by t order by min(o) limit 4
      ) b;
      if v_lista <> '[]'::jsonb then v_sentidos := v_sentidos || jsonb_build_object(k, v_lista); end if;
    end if;
  end loop;
  -- defectos: solo los de la lista, intensidad 1 (leve), 2 (media) o 3 (fuerte)
  if jsonb_typeof(datos -> 'defectos') = 'object' then
    foreach k in array lista_defectos loop
      if (datos -> 'defectos' ->> k) ~ '^[1-3]$' then v_defectos := v_defectos || jsonb_build_object(k, (datos -> 'defectos' ->> k)::int); end if;
    end loop;
  end if;
  if v_palabra = '' and v_recuerdo = '' and v_puntajes = '{}'::jsonb then raise exception 'Escriba al menos una palabra o un recuerdo'; end if;
  perform public._limitar_envio();

  insert into public.experiencias_compartidas (cafe, cafe_nombre, rol, alias, palabra, analogo, familia, donde, recuerdo, intensidad, gusto, compraria, puntajes, notas, sentidos, defectos)
  values (
    v_cafe,
    public._texto(datos ->> 'cafe_nombre', 120),
    coalesce(datos ->> 'rol', 'consumidor'),
    public._texto(datos ->> 'alias', 40),
    v_palabra,
    public._texto(datos ->> 'analogo', 80),
    coalesce(datos ->> 'familia', ''),
    public._texto(datos ->> 'donde', 80),
    v_recuerdo,
    case when (datos ->> 'intensidad') ~ '^([0-9]|10)$' then (datos ->> 'intensidad')::smallint end,
    case when (datos ->> 'gusto') ~ '^[1-9]$' then (datos ->> 'gusto')::smallint end,
    coalesce(datos ->> 'compraria', ''),
    v_puntajes,
    v_notas,
    v_sentidos,
    v_defectos
  ) returning id into nuevo;               -- estado queda en 'pendiente' por defecto
  return nuevo;
end;
$$;
revoke all on function public.enviar_experiencia(jsonb) from public;
grant execute on function public.enviar_experiencia(jsonb) to anon, authenticated;

-- ---------------------------------------------------------------- publicar un café o una marca
create or replace function public.publicar_cafe(datos jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_id text;
  v_nombre text;
begin
  if jsonb_typeof(datos) is distinct from 'object' then raise exception 'Datos no válidos'; end if;
  v_id := coalesce(datos ->> 'id', '');
  v_nombre := public._texto(datos ->> 'nombre', 80);
  if coalesce(datos ->> 'acepta', '') <> 'si' then raise exception 'Debe aceptar el tratamiento de datos para compartir'; end if;
  if v_id !~ '^[a-z0-9]{6,20}$' then raise exception 'Café no válido'; end if;
  if v_nombre = '' then raise exception 'Escriba el nombre del café'; end if;
  if exists (select 1 from public.cafes_compartidos where id = v_id) then raise exception 'Este café ya fue enviado'; end if;
  perform public._limitar_envio();
  insert into public.cafes_compartidos (id, nombre, marca, origen, variedad, proceso, tostador)
  values (v_id, v_nombre, public._texto(datos ->> 'marca', 60), public._texto(datos ->> 'origen', 80), public._texto(datos ->> 'variedad', 40),
          public._texto(datos ->> 'proceso', 40), public._texto(datos ->> 'tostador', 60));
  return v_id;
end;
$$;
revoke all on function public.publicar_cafe(jsonb) from public;
grant execute on function public.publicar_cafe(jsonb) to anon, authenticated;

-- ---------------------------------------------------------------- moderar (solo administradores con doble factor)
create or replace function public.moderar_experiencia(p_id uuid, p_estado text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.es_admin() then raise exception 'Solo un administrador puede moderar'; end if;
  if p_estado not in ('pendiente', 'aprobada', 'rechazada') then raise exception 'Estado no válido'; end if;
  update public.experiencias_compartidas set estado = p_estado, revisada = now() where id = p_id;
end;
$$;
create or replace function public.borrar_experiencia(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.es_admin() then raise exception 'Solo un administrador puede borrar'; end if;
  delete from public.experiencias_compartidas where id = p_id;
end;
$$;
create or replace function public.moderar_cafe(p_id text, p_estado text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.es_admin() then raise exception 'Solo un administrador puede moderar'; end if;
  if p_estado not in ('pendiente', 'aprobada', 'rechazada') then raise exception 'Estado no válido'; end if;
  update public.cafes_compartidos set estado = p_estado, revisada = now() where id = p_id;
end;
$$;
create or replace function public.borrar_cafe(p_id text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.es_admin() then raise exception 'Solo un administrador puede borrar'; end if;
  delete from public.cafes_compartidos where id = p_id;
end;
$$;
-- borra lo que deja la prueba automática contra el servidor (alias o nombre "prueba-automatica")
create or replace function public.borrar_pruebas()
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer; m integer;
begin
  if not public.es_admin() then raise exception 'Solo un administrador puede borrar'; end if;
  delete from public.experiencias_compartidas where alias = 'prueba-automatica';
  get diagnostics n = row_count;
  delete from public.cafes_compartidos where nombre = 'prueba-automatica';
  get diagnostics m = row_count;
  return n + m;
end;
$$;
revoke all on function public.moderar_experiencia(uuid, text) from public;
revoke all on function public.borrar_experiencia(uuid) from public;
revoke all on function public.moderar_cafe(text, text) from public;
revoke all on function public.borrar_cafe(text) from public;
revoke all on function public.borrar_pruebas() from public;
grant execute on function public.moderar_experiencia(uuid, text) to authenticated;
grant execute on function public.borrar_experiencia(uuid) to authenticated;
grant execute on function public.moderar_cafe(text, text) to authenticated;
grant execute on function public.borrar_cafe(text) to authenticated;
grant execute on function public.borrar_pruebas() to authenticated;

-- ---------------------------------------------------------------- diagnóstico del límite de envíos
-- Devuelve solo los NOMBRES de las cabeceras que llegan (nunca sus valores), para que la sonda compruebe
-- que cf-connecting-ip existe y el límite por IP no se puede saltar.
create or replace function public.cabeceras_presentes()
returns text[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(k order by k), '{}')
  from json_object_keys(coalesce(nullif(current_setting('request.headers', true), ''), '{}')::json) as t(k)
  where k in ('cf-connecting-ip', 'x-real-ip', 'x-forwarded-for', 'x-client-ip', 'true-client-ip');
$$;
revoke all on function public.cabeceras_presentes() from public;
grant execute on function public.cabeceras_presentes() to anon;

-- ---------------------------------------------------------------- visitas (sin cookies ni datos personales)
create or replace function public.registrar_visita(p_pagina text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_pagina not in ('index', 'experiencias', 'evidencia', 'instrumentos', 'acerca', 'cuenta', 'panel', 'fincas', 'lotes', 'lote',
                      'prediccion', 'rueda', 'recomendaciones', 'ajustes', 'privacidad') then return; end if;
  insert into public.visitas (dia, pagina, vistas) values (current_date, p_pagina, 1)
  on conflict (dia, pagina) do update set vistas = public.visitas.vistas + 1;
end;
$$;
revoke all on function public.registrar_visita(text) from public;
grant execute on function public.registrar_visita(text) to anon, authenticated;
