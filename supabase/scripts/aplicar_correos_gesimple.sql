-- =====================================================================
-- Ejecutar en Supabase > SQL Editor DESPUÉS de la migración
-- 20261211000000_login_emails.sql
--
-- Javiera Rivera:
--   * prueba@gesimple.cl        -> jrivera@gesimple.cl, administradora
--                                  (misma contraseña de siempre)
--   * javierarivera@gesimple.cl -> cuenta antigua nunca usada: queda
--                                  bloqueada, como operador, sin borrarla
-- Resto de usuarios: inicial del primer nombre + apellido paterno.
-- =====================================================================

do $$
declare
  v_old uuid;
  v_new uuid;
begin
  select id into v_old from auth.users where email = 'javierarivera@gesimple.cl';
  select id into v_new from auth.users where email in ('prueba@gesimple.cl', 'jrivera@gesimple.cl') limit 1;
  if v_new is null then
    raise exception 'No se encontró la cuenta prueba@gesimple.cl';
  end if;

  -- Actuar como la administradora actual para poder cambiar roles.
  perform set_config('request.jwt.claim.sub', coalesce(v_old, v_new)::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', coalesce(v_old, v_new), 'role', 'authenticated')::text, true);
  perform set_config('request.uid', coalesce(v_old, v_new)::text, true);

  update public.profiles set role = 'admin', full_name = 'Javiera Rivera' where id = v_new;

  if v_old is not null and v_old <> v_new then
    update auth.users
       set email = 'javierarivera.antigua@gesimple.cl', banned_until = 'infinity', updated_at = now()
     where id = v_old;
    perform set_config('request.jwt.claim.sub', v_new::text, true);
    perform set_config('request.jwt.claims', json_build_object('sub', v_new, 'role', 'authenticated')::text, true);
    perform set_config('request.uid', v_new::text, true);
    update public.profiles set role = 'operador', full_name = 'Javiera Rivera (cuenta antigua)' where id = v_old;
  end if;

  update auth.users set email = 'jrivera@gesimple.cl', updated_at = now()
   where id = v_new and email <> 'jrivera@gesimple.cl';

  -- Resto de usuarios (si los hay)
  update auth.users u
     set email = public.gesimple_login_email(p.full_name), updated_at = now()
    from public.profiles p
   where p.id = u.id
     and u.id is distinct from v_new
     and u.id is distinct from v_old
     and u.banned_until is null
     and public.gesimple_login_email(p.full_name) is not null
     and u.email is distinct from public.gesimple_login_email(p.full_name);
end $$;

-- Mantener la identidad de inicio de sesión con el mismo correo
update auth.identities i
   set identity_data = jsonb_set(i.identity_data, '{email}', to_jsonb(u.email)), updated_at = now()
  from auth.users u
 where i.user_id = u.id and i.provider = 'email'
   and i.identity_data ->> 'email' is distinct from u.email;

-- Resultado
select p.full_name as nombre, p.role as rol, u.email as correo_de_acceso,
       case when u.banned_until is not null then 'bloqueada' else 'activa' end as estado
  from public.profiles p join auth.users u on u.id = p.id
 order by estado, p.role, p.full_name;
