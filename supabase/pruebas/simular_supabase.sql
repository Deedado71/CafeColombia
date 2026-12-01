-- Simula lo mínimo de Supabase en un PostgreSQL normal para probar supabase/esquema.sql:
-- roles anon y authenticated, esquema auth con users, auth.uid() y auth.jwt() leyendo los mismos ajustes que PostgREST.
do $$ begin if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if; if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if; end $$;
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated;
-- Como en los proyectos nuevos de Supabase, las tablas nuevas NO dan permisos automáticos a anon ni a authenticated:
-- el esquema tiene que concederlos él mismo (así se detectó que la versión 1 no dejaba leer lo aprobado).
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
grant execute on function auth.jwt() to anon, authenticated;
