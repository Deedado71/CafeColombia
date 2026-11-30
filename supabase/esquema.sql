-- CaféHuila · esquema de Supabase: experiencias compartidas con moderación y conteo de visitas.
-- Cómo usarlo: en Supabase, abra SQL Editor → New query, pegue TODO este archivo y pulse Run.
-- Se puede correr varias veces sin romper nada.
--
-- Seguridad:
--   * La página solo usa la clave publicable (sb_publishable_…). Nunca la secreta ni la service_role.
--   * Todas las tablas tienen RLS activado. El público solo lee experiencias aprobadas.
--   * Nadie escribe directamente en las tablas: solo a través de funciones que validan los datos.
--   * Las experiencias nuevas entran siempre como "pendiente"; solo un administrador las publica.
--   * Los envíos se limitan por origen (huella md5 de la IP, que nunca se muestra) y en total.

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
  revisada     timestamptz,
  check (palabra <> '' or recuerdo <> '')
);
create index if not exists experiencias_estado_idx on public.experiencias_compartidas (estado, creada desc);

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
alter table public.administradores enable row level security;
alter table public.visitas enable row level security;
alter table public.limite_envios enable row level security;

-- Nadie escribe directo en las tablas desde la página (las funciones lo hacen por ellos).
revoke insert, update, delete, truncate on public.experiencias_compartidas, public.administradores, public.visitas, public.limite_envios from anon, authenticated;
revoke select on public.limite_envios from anon, authenticated;

-- ---------------------------------------------------------------- ¿es administrador?
create or replace function public.es_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.administradores where user_id = auth.uid());
$$;
revoke all on function public.es_admin() from public;
grant execute on function public.es_admin() to anon, authenticated;

-- ---------------------------------------------------------------- políticas de lectura
drop policy if exists "publico lee aprobadas" on public.experiencias_compartidas;
create policy "publico lee aprobadas" on public.experiencias_compartidas
  for select to anon, authenticated using (estado = 'aprobada' or public.es_admin());

drop policy if exists "admin ve visitas" on public.visitas;
create policy "admin ve visitas" on public.visitas
  for select to authenticated using (public.es_admin());

drop policy if exists "cada quien ve su fila" on public.administradores;
create policy "cada quien ve su fila" on public.administradores
  for select to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------- enviar una experiencia
create or replace function public.enviar_experiencia(datos jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  ip     text := split_part(coalesce(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1);
  v_huella text := md5('cafehuila:' || trim(ip));
  nuevo  uuid;
  limpiar text := '[[:cntrl:]]';
  v_cafe text := coalesce(datos ->> 'cafe', '');
  v_palabra text := left(trim(regexp_replace(coalesce(datos ->> 'palabra', ''), limpiar, ' ', 'g')), 40);
  v_recuerdo text := left(trim(regexp_replace(coalesce(datos ->> 'recuerdo', ''), limpiar, ' ', 'g')), 300);
begin
  if jsonb_typeof(datos) is distinct from 'object' then raise exception 'Datos no válidos'; end if;
  if v_cafe !~ '^[a-z0-9]{1,20}$' then raise exception 'Café no válido'; end if;
  if coalesce(datos ->> 'rol', 'consumidor') not in ('caficultor', 'catador', 'tostador', 'barista', 'comerciante', 'consumidor') then raise exception 'Rol no válido'; end if;
  if coalesce(datos ->> 'familia', '') not in ('', 'Floral', 'Frutal', 'Cítrico', 'Dulce', 'Tostado', 'Especiado', 'Terroso', 'Fermentado', 'Nuez', 'Otra') then raise exception 'Familia no válida'; end if;
  if coalesce(datos ->> 'compraria', '') not in ('', 'Sí', 'Tal vez', 'No') then raise exception 'Respuesta de compra no válida'; end if;
  if v_palabra = '' and v_recuerdo = '' then raise exception 'Escriba al menos una palabra o un recuerdo'; end if;
  if (select count(*) from public.limite_envios where huella = v_huella and momento > now() - interval '10 minutes') >= 6 then
    raise exception 'Demasiados envíos seguidos. Intente de nuevo en unos minutos.';
  end if;
  if (select count(*) from public.limite_envios where momento > now() - interval '1 hour') >= 300 then
    raise exception 'El sitio recibió muchos envíos. Intente más tarde.';
  end if;
  delete from public.limite_envios where momento < now() - interval '1 day';
  insert into public.limite_envios (huella) values (v_huella);

  insert into public.experiencias_compartidas (cafe, cafe_nombre, rol, alias, palabra, analogo, familia, donde, recuerdo, intensidad, gusto, compraria)
  values (
    v_cafe,
    left(trim(regexp_replace(coalesce(datos ->> 'cafe_nombre', ''), limpiar, ' ', 'g')), 120),
    coalesce(datos ->> 'rol', 'consumidor'),
    left(trim(regexp_replace(coalesce(datos ->> 'alias', ''), limpiar, ' ', 'g')), 40),
    v_palabra,
    left(trim(regexp_replace(coalesce(datos ->> 'analogo', ''), limpiar, ' ', 'g')), 80),
    coalesce(datos ->> 'familia', ''),
    left(trim(regexp_replace(coalesce(datos ->> 'donde', ''), limpiar, ' ', 'g')), 80),
    v_recuerdo,
    case when (datos ->> 'intensidad') ~ '^([0-9]|10)$' then (datos ->> 'intensidad')::smallint end,
    case when (datos ->> 'gusto') ~ '^[1-9]$' then (datos ->> 'gusto')::smallint end,
    coalesce(datos ->> 'compraria', '')
  ) returning id into nuevo;               -- estado queda en 'pendiente' por defecto
  return nuevo;
end;
$$;
revoke all on function public.enviar_experiencia(jsonb) from public;
grant execute on function public.enviar_experiencia(jsonb) to anon, authenticated;

-- ---------------------------------------------------------------- moderar (solo administradores)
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
revoke all on function public.moderar_experiencia(uuid, text) from public;
revoke all on function public.borrar_experiencia(uuid) from public;
grant execute on function public.moderar_experiencia(uuid, text) to authenticated;
grant execute on function public.borrar_experiencia(uuid) to authenticated;

-- ---------------------------------------------------------------- visitas (sin cookies ni datos personales)
create or replace function public.registrar_visita(p_pagina text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_pagina not in ('index', 'experiencias', 'evidencia', 'instrumentos', 'acerca', 'cuenta', 'panel', 'fincas', 'lotes', 'lote',
                      'prediccion', 'rueda', 'recomendaciones', 'ajustes') then return; end if;
  insert into public.visitas (dia, pagina, vistas) values (current_date, p_pagina, 1)
  on conflict (dia, pagina) do update set vistas = public.visitas.vistas + 1;
end;
$$;
revoke all on function public.registrar_visita(text) from public;
grant execute on function public.registrar_visita(text) to anon, authenticated;
