-- =====================================================================
-- GESIMPLE · Correos de acceso con formato institucional
--   inicial del primer nombre + apellido paterno + @gesimple.cl
--   Ej.: "Juan Carlos Pérez González" -> jperez@gesimple.cl
--
-- 1) public.gesimple_login_email(nombre): propone el correo para un nombre.
-- 2) Sincroniza profiles.email cuando cambia el correo en auth.users
--    (antes quedaba fijo con el correo original).
-- Es idempotente: se puede ejecutar más de una vez.
-- =====================================================================

create or replace function public.gesimple_login_email(p_full_name text)
returns text language plpgsql immutable set search_path = public as $$
declare
  v_clean text;
  v_words text[];
  v_n int;
  v_surname text;
begin
  v_clean := lower(coalesce(p_full_name, ''));
  v_clean := translate(v_clean, 'áàäâéèëêíìïîóòöôúùüûñç', 'aaaaeeeeiiiioooouuuunc');
  v_clean := regexp_replace(v_clean, '[^a-z ]', '', 'g');
  v_words := regexp_split_to_array(trim(v_clean), '\s+');
  v_n := coalesce(array_length(v_words, 1), 0);
  if v_n < 2 or v_words[1] = '' then
    return null;
  end if;
  -- Chile: nombre(s) + apellido paterno + apellido materno.
  -- Con 3 o más palabras el paterno es la penúltima; con 2, la última.
  v_surname := case when v_n >= 3 then v_words[v_n - 1] else v_words[v_n] end;
  return left(v_words[1], 1) || v_surname || '@gesimple.cl';
end $$;

-- Permite actualizar profiles.email solo desde la sincronización con auth.users.
create or replace function public.protect_profile_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and not public.is_admin() then
    raise exception 'No autorizado para cambiar el rol';
  end if;
  new.id := old.id;
  if coalesce(current_setting('gesimple.sync_email', true), '') <> 'on' then
    new.email := old.email;
  end if;
  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end $$;

create or replace function public.sync_profile_email()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform set_config('gesimple.sync_email', 'on', true);
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  perform set_config('gesimple.sync_email', 'off', true);
  return new;
end $$;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (new.email is distinct from old.email)
  execute function public.sync_profile_email();
