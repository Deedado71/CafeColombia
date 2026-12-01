-- CaféHuila · dar el rol de administrador a una cuenta.
-- Antes: en Supabase vaya a Authentication → Users → Add user → Create new user,
-- escriba su correo y una contraseña larga, marque "Auto Confirm User" y créelo.
-- Después: cambie el correo de abajo si usó otro, pegue esto en SQL Editor y pulse Run.
-- La primera vez que ingrese a admin.html la página le mostrará un código QR para su app
-- autenticadora (Google Authenticator, Microsoft Authenticator, Authy…). Sin ese código no se puede moderar.
insert into public.administradores (user_id)
select id from auth.users where email = 'df.gonzalezp1@uniandes.edu.co'
on conflict do nothing;

select u.email as administrador from public.administradores a join auth.users u on u.id = a.user_id;

-- Si pierde el celular con la app autenticadora: en Authentication → Users, abra su usuario,
-- borre el factor (MFA factors) y vuelva a ingresar a admin.html para registrar uno nuevo.
