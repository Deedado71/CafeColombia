-- Pruebas de las reglas de seguridad de supabase/esquema.sql (correr con tools/probar_sql.sh).
-- Cada línea de resultado empieza por PASA o FALLA.
\set ON_ERROR_STOP 1
\pset tuples_only on
\pset format unaligned
insert into auth.users(id,email) values ('11111111-1111-1111-1111-111111111111','admin@x.co'),('22222222-2222-2222-2222-222222222222','otro@x.co');
insert into public.administradores select id from auth.users where email='admin@x.co';
create or replace function pg_temp.espera_error(q text, nombre text, debe text default '') returns text language plpgsql as $f$
begin
  begin execute q; return 'FALLA · ' || nombre || ' (no dio error)';
  exception when others then
    if debe <> '' and position(debe in sqlerrm) = 0 then return 'FALLA · ' || nombre || ' (' || sqlerrm || ')'; end if;
    return 'PASA  · ' || nombre;
  end;
end $f$;
grant execute on function pg_temp.espera_error(text,text,text) to anon, authenticated;
create or replace function pg_temp.ok(c boolean, nombre text) returns text language sql as $f$ select case when c then 'PASA  · ' else 'FALLA · ' end || nombre $f$;
grant execute on function pg_temp.ok(boolean,text) to anon, authenticated;

-- ===== anónimo
set role anon;
select set_config('request.headers','{"cf-connecting-ip":"1.1.1.1","x-forwarded-for":"9.9.9.9, 1.1.1.1"}',false) is not null;
select pg_temp.espera_error($$select public.enviar_experiencia('{"cafe":"g","rol":"consumidor","palabra":"x"}')$$, 'Sin aceptar datos no comparte', 'tratamiento de datos');
select pg_temp.ok(public.enviar_experiencia('{"acepta":"si","cafe":"g","rol":"catador","palabra":"suave","puntajes":{"acidez":"7","gusto":"8","fragancia":"99","hack":"5","dulzor":7},"notas":["Ciruela","Ciruela","Panela","<b>x</b>","Cocoa"],"estado":"aprobada"}') is not null, 'Cata de experto se envía');
select pg_temp.ok(public.enviar_experiencia('{"acepta":"si","cafe":"brn","rol":"consumidor","puntajes":{"acidez":"6"},"sentidos":{"vista":["Ámbar rojizo"],"nariz":["Panela quemada","mora","MORA","",5,"a\u0001b","sexto"],"lengua":["Sal"],"oreja":["x"],"boca":"no-es-lista"},"defectos":{"fermentado":"2","papa":3,"moho":"9","hack":"1","quemado":"1.5"}}') is not null, 'Un consumidor también cata, con sentidos y defectos');
select pg_temp.espera_error($$select public.enviar_experiencia('{"acepta":"si","cafe":"g","rol":"catador","puntajes":{"acidez":"0"}}')$$, 'Puntaje fuera de 1–9 no cuenta como contenido', 'al menos una palabra');
select pg_temp.espera_error($$select public.enviar_experiencia('{"acepta":"si","cafe":"g","rol":"admin","palabra":"a"}')$$, 'Rol inválido', 'Rol no válido');
select pg_temp.espera_error($$select public.enviar_experiencia('[1]')$$, 'JSON que no es objeto', 'Datos no válidos');
select pg_temp.espera_error($$select public.enviar_experiencia(null)$$, 'JSON nulo', 'Datos no válidos');
select pg_temp.ok((select count(*) from public.experiencias_compartidas) = 0, 'Anónimo no ve pendientes');
select pg_temp.espera_error($$insert into public.experiencias_compartidas(cafe,rol,palabra,estado) values ('g','consumidor','x','aprobada')$$, 'Anónimo no inserta directo', 'permission denied');
select pg_temp.espera_error($$update public.experiencias_compartidas set estado='aprobada'$$, 'Anónimo no actualiza directo', 'permission denied');
select pg_temp.espera_error($$delete from public.experiencias_compartidas$$, 'Anónimo no borra directo', 'permission denied');
select pg_temp.espera_error($$select * from public.limite_envios$$, 'Anónimo no lee los límites', 'permission denied');
select pg_temp.espera_error($$select count(*) from public.visitas$$, 'Anónimo no lee visitas', 'permission denied');
select pg_temp.espera_error($$select count(*) from public.administradores$$, 'Anónimo no lee administradores', 'permission denied');
select pg_temp.espera_error($$select public.moderar_experiencia(gen_random_uuid(),'aprobada')$$, 'Anónimo no modera');
select pg_temp.espera_error($$select public.borrar_pruebas()$$, 'Anónimo no borra pruebas');
select pg_temp.espera_error($$select public._limitar_envio()$$, 'Función interna de límites no es pública', 'permission denied');
-- cafés
select pg_temp.ok(public.publicar_cafe('{"acepta":"si","id":"k7m2q9x4p1","nombre":"Finca El Mirador","marca":"Tostadores del Sur","estado":"aprobada"}') = 'k7m2q9x4p1', 'Publica un café (pendiente)');
select pg_temp.espera_error($$select public.publicar_cafe('{"acepta":"si","id":"k7m2q9x4p1","nombre":"Otro nombre"}')$$, 'No se puede sobrescribir un café ya enviado', 'ya fue enviado');
select pg_temp.espera_error($$select public.publicar_cafe('{"acepta":"si","id":"g","nombre":"Falso Geisha"}')$$, 'No se puede suplantar un café del panel', 'Café no válido');
select pg_temp.espera_error($$select public.publicar_cafe('{"id":"abcdef1234","nombre":"x"}')$$, 'Publicar café exige aceptar datos', 'tratamiento de datos');
select pg_temp.ok((select count(*) from public.cafes_compartidos) = 0, 'Anónimo no ve cafés pendientes');
-- límite por IP: ya van 3 envíos de 1.1.1.1; 3 más llegan a 6
select public.enviar_experiencia('{"acepta":"si","cafe":"g","rol":"consumidor","palabra":"a"}') is not null;
select public.enviar_experiencia('{"acepta":"si","cafe":"g","rol":"consumidor","palabra":"b"}') is not null;
select public.enviar_experiencia('{"acepta":"si","cafe":"g","rol":"consumidor","palabra":"c"}') is not null;
select pg_temp.espera_error($$select public.enviar_experiencia('{"acepta":"si","cafe":"g","rol":"consumidor","palabra":"d"}')$$, 'El séptimo envío de la misma IP se rechaza', 'Demasiados envíos');
select set_config('request.headers','{"cf-connecting-ip":"1.1.1.1","x-forwarded-for":"6.6.6.6"}',false) is not null;
select pg_temp.espera_error($$select public.enviar_experiencia('{"acepta":"si","cafe":"g","rol":"consumidor","palabra":"e"}')$$, 'Cambiar X-Forwarded-For no salta el límite (manda cf-connecting-ip)', 'Demasiados envíos');
select set_config('request.headers','{"cf-connecting-ip":"2.2.2.2"}',false) is not null;
select pg_temp.ok(public.enviar_experiencia('{"acepta":"si","cafe":"brn","rol":"consumidor","palabra":"f","alias":"prueba-automatica"}') is not null, 'Otra IP sí puede enviar');
select public.registrar_visita('experiencias'); select public.registrar_visita('privacidad'); select public.registrar_visita('<script>');
reset role;
select pg_temp.ok((select puntajes from public.experiencias_compartidas where palabra='suave') = '{"acidez":7,"gusto":8,"dulzor":7}'::jsonb, 'Solo se guardan los atributos válidos (sin "hack" ni 99)');
select pg_temp.ok((select notas from public.experiencias_compartidas where palabra='suave') = '{Ciruela,Cocoa}', 'Solo notas de la hoja, sin repetir');
select pg_temp.ok((select bool_and(estado='pendiente') from public.experiencias_compartidas), 'Todo entra como pendiente aunque pida "aprobada"');
select pg_temp.ok((select estado from public.cafes_compartidos) = 'pendiente', 'El café entra como pendiente');
select pg_temp.ok((select count(*) from public.visitas where pagina !~ '^(experiencias|privacidad)$') = 0, 'Visitas solo de páginas del sitio');

-- ===== administrador SIN doble factor (aal1)
set role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false) is not null;
select set_config('request.jwt.claims','{"aal":"aal1"}',false) is not null;
select pg_temp.ok((select count(*) from public.experiencias_compartidas) = 0, 'Administrador sin MFA no ve pendientes');
select pg_temp.espera_error($$select public.moderar_experiencia((select gen_random_uuid()),'aprobada')$$, 'Administrador sin MFA no modera', 'Solo un administrador');
select pg_temp.ok((select count(*) from public.administradores) = 1, 'Pero sí sabe que es administrador (para pedir el segundo factor)');
-- ===== otro usuario con aal2 pero sin rol
select set_config('request.jwt.claim.sub','22222222-2222-2222-2222-222222222222',false) is not null;
select set_config('request.jwt.claims','{"aal":"aal2"}',false) is not null;
select pg_temp.ok((select count(*) from public.experiencias_compartidas) = 0, 'Usuario con MFA pero sin rol no ve pendientes');
select pg_temp.espera_error($$select public.moderar_cafe('k7m2q9x4p1','aprobada')$$, 'Usuario sin rol no modera cafés', 'Solo un administrador');
-- ===== administrador con MFA
select set_config('request.jwt.claim.sub','11111111-1111-1111-1111-111111111111',false) is not null;
select pg_temp.ok((select count(*) from public.experiencias_compartidas) = 6, 'Administrador con MFA ve todo (los 6 envíos aceptados)');
select public.moderar_experiencia(id,'aprobada') from public.experiencias_compartidas where palabra='suave';
select public.moderar_cafe('k7m2q9x4p1','aprobada');
select pg_temp.espera_error($$select public.moderar_cafe('k7m2q9x4p1','publicada')$$, 'Estado inválido', 'Estado no válido');
select pg_temp.ok((select count(*) from public.visitas) = 2, 'Administrador lee visitas');
select pg_temp.ok(public.borrar_pruebas() = 1, 'Borra las de prueba automática');
reset role;
set role anon;
select set_config('request.jwt.claim.sub','',false) is not null; select set_config('request.jwt.claims','',false) is not null;
select pg_temp.ok((select count(*) from public.experiencias_compartidas) = 1 and (select palabra from public.experiencias_compartidas) = 'suave', 'El público ve solo la aprobada');
select pg_temp.ok((select count(*) from public.cafes_compartidos where estado = 'aprobada') = 1, 'El público tiene permiso de leer los cafés aprobados');
select pg_temp.ok(public.cabeceras_presentes() = '{cf-connecting-ip}', 'El diagnóstico devuelve solo los nombres de las cabeceras de IP (sin valores)');
select pg_temp.ok((select nombre from public.cafes_compartidos) = 'Finca El Mirador', 'El público ve el café aprobado');
reset role;
select pg_temp.ok((select sentidos from public.experiencias_compartidas where cafe = 'brn') = '{"vista":["ámbar rojizo"],"nariz":["panela quemada","mora","a b","sexto"],"lengua":["sal"]}'::jsonb, 'Sentidos: solo vista, nariz, lengua y boca, en minúsculas, sin repetir ni controles, máximo 4');
select pg_temp.ok((select defectos from public.experiencias_compartidas where cafe = 'brn') = '{"fermentado":2,"papa":3}'::jsonb, 'Defectos: solo los de la lista con intensidad 1 a 3');
select pg_temp.ok((select sentidos = '{}' and defectos = '{}' from public.experiencias_compartidas where palabra = 'suave'), 'Sin sentidos ni defectos quedan objetos vacíos');
select pg_temp.espera_error($$update public.experiencias_compartidas set sentidos = '[]' where cafe = 'brn'$$, 'La tabla exige que sentidos sea un objeto', 'experiencias_sentidos_objeto');
