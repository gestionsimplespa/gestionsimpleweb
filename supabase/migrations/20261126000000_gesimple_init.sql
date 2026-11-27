-- =====================================================================
-- GESIMPLE · Esquema inicial
-- Tablas: profiles, finiquitos, signature_imports, signature_import_rows, audit_logs
-- Storage: buckets privados "finiquitos" y "firmas-excel"
-- Seguridad: RLS en todas las tablas, auditoría por triggers.
-- Ejecutar en Supabase: SQL Editor (o `supabase db push`).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- PROFILES
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null default '',
  email       text not null default '',
  role        text not null default 'operador' check (role in ('admin', 'operador')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- El primer usuario creado queda como administrador.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_role text := 'operador';
begin
  if not exists (select 1 from public.profiles) then
    v_role := 'admin';
  end if;
  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(coalesce(new.email, ''), '@', 1)),
    coalesce(new.email, ''),
    v_role
  );
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.current_user_name()
returns text language sql stable security definer set search_path = public as $$
  select coalesce(nullif(full_name, ''), email, '') from public.profiles where id = auth.uid();
$$;

-- Impide que un usuario se asigne rol de administrador o cambie campos protegidos.
create or replace function public.protect_profile_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role is distinct from old.role and not public.is_admin() then
    raise exception 'No autorizado para cambiar el rol';
  end if;
  new.id := old.id;
  new.email := old.email;
  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists profiles_protect on public.profiles;
create trigger profiles_protect before update on public.profiles
  for each row execute function public.protect_profile_fields();

alter table public.profiles enable row level security;

drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles
  for select to authenticated using (true);

drop policy if exists "profiles_update_self_or_admin" on public.profiles;
create policy "profiles_update_self_or_admin" on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------
-- AUDIT LOGS (solo lectura para usuarios; escritura vía triggers / log_event)
-- ---------------------------------------------------------------------
create table if not exists public.audit_logs (
  id           bigint generated always as identity primary key,
  user_id      uuid references public.profiles (id) on delete set null,
  user_name    text,
  action       text not null,
  entity       text not null,
  entity_id    text,
  description  text,
  details      jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);
create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);

alter table public.audit_logs enable row level security;

drop policy if exists "audit_select" on public.audit_logs;
create policy "audit_select" on public.audit_logs
  for select to authenticated using (true);
-- Sin políticas de insert/update/delete: los registros de auditoría no se pueden alterar.

create or replace function public.write_audit(
  p_action text, p_entity text, p_entity_id text, p_description text, p_details jsonb default '{}'::jsonb
) returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.audit_logs (user_id, user_name, action, entity, entity_id, description, details)
  values (auth.uid(), public.current_user_name(), p_action, p_entity, p_entity_id, p_description, coalesce(p_details, '{}'::jsonb));
end $$;
revoke all on function public.write_audit(text, text, text, text, jsonb) from public, anon, authenticated;

-- Eventos que registra el cliente (visualizaciones y descargas).
create or replace function public.log_event(
  p_action text, p_entity text, p_entity_id text, p_description text
) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'No autenticado';
  end if;
  if p_action not in ('visualizar', 'descargar') then
    raise exception 'Acción no permitida';
  end if;
  if p_entity not in ('finiquito', 'registro_firmas') then
    raise exception 'Entidad no permitida';
  end if;
  perform public.write_audit(p_action, p_entity, left(p_entity_id, 64), left(p_description, 300));
end $$;
revoke all on function public.log_event(text, text, text, text) from public, anon;
grant execute on function public.log_event(text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------
-- VALIDACIÓN DE RUT (módulo 11)
-- ---------------------------------------------------------------------
create or replace function public.rut_valido(p_rut text)
returns boolean language plpgsql immutable as $$
declare
  v_body text;
  v_dv   text;
  v_sum  int := 0;
  v_mul  int := 2;
  v_res  int;
  v_calc text;
  i      int;
begin
  if p_rut is null or p_rut !~ '^[1-9][0-9]{6,7}-[0-9K]$' then
    return false;
  end if;
  v_body := split_part(p_rut, '-', 1);
  v_dv   := split_part(p_rut, '-', 2);
  for i in reverse length(v_body)..1 loop
    v_sum := v_sum + substr(v_body, i, 1)::int * v_mul;
    v_mul := case when v_mul = 7 then 2 else v_mul + 1 end;
  end loop;
  v_res := 11 - (v_sum % 11);
  v_calc := case v_res when 11 then '0' when 10 then 'K' else v_res::text end;
  return v_calc = v_dv;
end $$;

-- ---------------------------------------------------------------------
-- FINIQUITOS
-- ---------------------------------------------------------------------
create table if not exists public.finiquitos (
  id                uuid primary key default gen_random_uuid(),
  worker_name       text not null check (char_length(btrim(worker_name)) between 3 and 150),
  worker_rut        text not null constraint finiquitos_rut_valido check (public.rut_valido(worker_rut)),
  rut_search        text generated always as (replace(worker_rut, '-', '')) stored,
  file_path         text not null unique,
  file_name         text not null check (char_length(file_name) between 1 and 255),
  file_mime         text not null check (file_mime in ('application/pdf', 'image/jpeg', 'image/png')),
  file_size         bigint not null check (file_size > 0 and file_size <= 20971520),
  uploaded_by       uuid not null references public.profiles (id),
  uploaded_by_name  text not null default '',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists finiquitos_created_idx on public.finiquitos (created_at desc);
create index if not exists finiquitos_rut_idx on public.finiquitos (rut_search);

create or replace function public.finiquitos_before_write()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.uploaded_by := auth.uid();
    new.uploaded_by_name := coalesce(public.current_user_name(), '');
    new.created_at := now();
    new.updated_at := now();
  else
    -- Solo se pueden modificar nombre y RUT; el documento y la trazabilidad son inmutables.
    new.id := old.id;
    new.file_path := old.file_path;
    new.file_name := old.file_name;
    new.file_mime := old.file_mime;
    new.file_size := old.file_size;
    new.uploaded_by := old.uploaded_by;
    new.uploaded_by_name := old.uploaded_by_name;
    new.created_at := old.created_at;
    new.updated_at := now();
  end if;
  new.worker_name := btrim(regexp_replace(new.worker_name, '\s+', ' ', 'g'));
  return new;
end $$;

drop trigger if exists finiquitos_before_write on public.finiquitos;
create trigger finiquitos_before_write before insert or update on public.finiquitos
  for each row execute function public.finiquitos_before_write();

create or replace function public.finiquitos_audit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.write_audit('registrar', 'finiquito', new.id::text,
      format('Finiquito de %s (%s)', new.worker_name, new.file_name),
      jsonb_build_object('rut', new.worker_rut, 'archivo', new.file_name, 'bytes', new.file_size));
  elsif tg_op = 'UPDATE' then
    perform public.write_audit('actualizar', 'finiquito', new.id::text,
      format('Datos de %s actualizados', new.worker_name),
      jsonb_build_object('antes', jsonb_build_object('nombre', old.worker_name, 'rut', old.worker_rut),
                         'despues', jsonb_build_object('nombre', new.worker_name, 'rut', new.worker_rut)));
  elsif tg_op = 'DELETE' then
    perform public.write_audit('eliminar', 'finiquito', old.id::text,
      format('Finiquito de %s eliminado', old.worker_name),
      jsonb_build_object('rut', old.worker_rut, 'archivo', old.file_name));
  end if;
  return null;
end $$;

drop trigger if exists finiquitos_audit on public.finiquitos;
create trigger finiquitos_audit after insert or update or delete on public.finiquitos
  for each row execute function public.finiquitos_audit();

alter table public.finiquitos enable row level security;

drop policy if exists "finiquitos_select" on public.finiquitos;
create policy "finiquitos_select" on public.finiquitos
  for select to authenticated using (true);

drop policy if exists "finiquitos_insert" on public.finiquitos;
create policy "finiquitos_insert" on public.finiquitos
  for insert to authenticated
  with check (uploaded_by = auth.uid() and file_path like auth.uid()::text || '/%');

drop policy if exists "finiquitos_update" on public.finiquitos;
create policy "finiquitos_update" on public.finiquitos
  for update to authenticated
  using (uploaded_by = auth.uid() or public.is_admin())
  with check (uploaded_by = auth.uid() or public.is_admin());

drop policy if exists "finiquitos_delete" on public.finiquitos;
create policy "finiquitos_delete" on public.finiquitos
  for delete to authenticated
  using (uploaded_by = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------
-- REGISTRO DE FIRMAS (importaciones de Excel con estructura variable)
-- ---------------------------------------------------------------------
create table if not exists public.signature_imports (
  id                uuid primary key default gen_random_uuid(),
  file_name         text not null check (char_length(file_name) between 1 and 255),
  file_path         text not null unique,
  file_size         bigint not null check (file_size > 0 and file_size <= 15728640),
  sheet_name        text not null,
  header_row        int not null default 1 check (header_row >= 1),
  headers           jsonb not null check (jsonb_typeof(headers) = 'array'),
  row_count         int not null default 0 check (row_count >= 0),
  status            text not null default 'procesando' check (status in ('procesando', 'completado')),
  imported_by       uuid not null references public.profiles (id),
  imported_by_name  text not null default '',
  created_at        timestamptz not null default now(),
  completed_at      timestamptz
);
create index if not exists signature_imports_created_idx on public.signature_imports (created_at desc);

-- Valores originales: arreglo JSONB alineado con signature_imports.headers
-- (permite encabezados repetidos y conserva el orden de las columnas).
create table if not exists public.signature_import_rows (
  id         bigint generated always as identity primary key,
  import_id  uuid not null references public.signature_imports (id) on delete cascade,
  row_index  int not null,
  excel_row  int,
  data       jsonb not null check (jsonb_typeof(data) = 'array'),
  unique (import_id, row_index)
);

create or replace function public.signature_imports_before_write()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.imported_by := auth.uid();
    new.imported_by_name := coalesce(public.current_user_name(), '');
    new.status := 'procesando';
    new.row_count := 0;
    new.created_at := now();
    new.completed_at := null;
  else
    if old.status = 'completado' then
      raise exception 'Una importación completada no se puede modificar';
    end if;
    new.id := old.id;
    new.file_name := old.file_name;
    new.file_path := old.file_path;
    new.file_size := old.file_size;
    new.sheet_name := old.sheet_name;
    new.header_row := old.header_row;
    new.headers := old.headers;
    new.imported_by := old.imported_by;
    new.imported_by_name := old.imported_by_name;
    new.created_at := old.created_at;
    if new.status = 'completado' then
      new.row_count := (select count(*) from public.signature_import_rows where import_id = new.id);
      new.completed_at := now();
    end if;
  end if;
  return new;
end $$;

drop trigger if exists signature_imports_before_write on public.signature_imports;
create trigger signature_imports_before_write before insert or update on public.signature_imports
  for each row execute function public.signature_imports_before_write();

create or replace function public.signature_imports_audit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.status = 'completado' and old.status <> 'completado' then
    perform public.write_audit('importar', 'registro_firmas', new.id::text,
      format('%s · hoja "%s" · %s registros', new.file_name, new.sheet_name, new.row_count),
      jsonb_build_object('archivo', new.file_name, 'hoja', new.sheet_name, 'registros', new.row_count));
  elsif tg_op = 'DELETE' and old.status = 'completado' then
    perform public.write_audit('eliminar', 'registro_firmas', old.id::text,
      format('Importación %s eliminada', old.file_name),
      jsonb_build_object('archivo', old.file_name, 'registros', old.row_count));
  end if;
  return null;
end $$;

drop trigger if exists signature_imports_audit on public.signature_imports;
create trigger signature_imports_audit after update or delete on public.signature_imports
  for each row execute function public.signature_imports_audit();

alter table public.signature_imports enable row level security;
alter table public.signature_import_rows enable row level security;

drop policy if exists "imports_select" on public.signature_imports;
create policy "imports_select" on public.signature_imports
  for select to authenticated using (status = 'completado' or imported_by = auth.uid());

drop policy if exists "imports_insert" on public.signature_imports;
create policy "imports_insert" on public.signature_imports
  for insert to authenticated
  with check (imported_by = auth.uid() and file_path like auth.uid()::text || '/%');

drop policy if exists "imports_update" on public.signature_imports;
create policy "imports_update" on public.signature_imports
  for update to authenticated
  using (imported_by = auth.uid() and status = 'procesando')
  with check (imported_by = auth.uid());

drop policy if exists "imports_delete" on public.signature_imports;
create policy "imports_delete" on public.signature_imports
  for delete to authenticated
  using (imported_by = auth.uid() or public.is_admin());

drop policy if exists "import_rows_select" on public.signature_import_rows;
create policy "import_rows_select" on public.signature_import_rows
  for select to authenticated using (
    exists (
      select 1 from public.signature_imports i
      where i.id = import_id and (i.status = 'completado' or i.imported_by = auth.uid())
    )
  );

drop policy if exists "import_rows_insert" on public.signature_import_rows;
create policy "import_rows_insert" on public.signature_import_rows
  for insert to authenticated with check (
    exists (
      select 1 from public.signature_imports i
      where i.id = import_id and i.imported_by = auth.uid() and i.status = 'procesando'
    )
  );
-- Sin update/delete directo de filas: se eliminan en cascada junto con su importación.

-- ---------------------------------------------------------------------
-- INDICADORES DEL DASHBOARD (respeta RLS: security invoker)
-- ---------------------------------------------------------------------
create or replace function public.dashboard_stats()
returns json language sql stable security invoker set search_path = public as $$
  select json_build_object(
    'finiquitos',     (select count(*) from public.finiquitos),
    'workers',        (select count(distinct worker_rut) from public.finiquitos),
    'documents',      (select count(*) from public.finiquitos),
    'storage_bytes',  (select coalesce(sum(file_size), 0) from public.finiquitos),
    'imports',        (select count(*) from public.signature_imports where status = 'completado'),
    'signature_rows', (select coalesce(sum(row_count), 0) from public.signature_imports where status = 'completado')
  );
$$;
revoke all on function public.dashboard_stats() from public, anon;
grant execute on function public.dashboard_stats() to authenticated;

revoke all on function public.is_admin() from anon;
revoke all on function public.current_user_name() from anon;

-- ---------------------------------------------------------------------
-- STORAGE: buckets privados (sin URLs públicas)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('finiquitos', 'finiquitos', false, 20971520,
    array['application/pdf', 'image/jpeg', 'image/png']),
  ('firmas-excel', 'firmas-excel', false, 15728640,
    array['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "gesimple_storage_select" on storage.objects;
create policy "gesimple_storage_select" on storage.objects
  for select to authenticated
  using (bucket_id in ('finiquitos', 'firmas-excel'));

drop policy if exists "gesimple_storage_insert" on storage.objects;
create policy "gesimple_storage_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('finiquitos', 'firmas-excel')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "gesimple_storage_delete" on storage.objects;
create policy "gesimple_storage_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('finiquitos', 'firmas-excel')
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );
-- Sin política de update: los archivos respaldados no se pueden sobrescribir.
