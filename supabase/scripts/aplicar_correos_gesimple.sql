-- =====================================================================
-- Ejecutar en Supabase > SQL Editor DESPUÉS de la migración
-- 20261211000000_login_emails.sql
--
-- Cambia el correo de acceso de cada usuario al formato
--   inicial del primer nombre + apellido paterno + @gesimple.cl
-- La contraseña NO cambia.
-- =====================================================================

-- 1) Administradora: Javiera Rivera -> jrivera@gesimple.cl
update public.profiles set full_name = 'Javiera Rivera' where role = 'admin';

with nuevos as (
  select p.id,
         case when p.role = 'admin' then 'jrivera@gesimple.cl'
              else public.gesimple_login_email(p.full_name) end as correo
  from public.profiles p
)
update auth.users u
set email = n.correo, updated_at = now()
from nuevos n
where u.id = n.id
  and n.correo is not null
  and u.email is distinct from n.correo;

-- 2) Mantener la identidad de inicio de sesión con el mismo correo
update auth.identities i
set identity_data = jsonb_set(i.identity_data, '{email}', to_jsonb(u.email)), updated_at = now()
from auth.users u
where i.user_id = u.id and i.provider = 'email'
  and i.identity_data ->> 'email' is distinct from u.email;

-- 3) Resultado
select p.full_name as nombre, p.role as rol, u.email as correo_de_acceso
from public.profiles p join auth.users u on u.id = p.id
order by p.role, p.full_name;
