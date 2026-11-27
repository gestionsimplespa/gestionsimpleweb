-- =====================================================================
-- GESIMPLE · Fuentes sincronizadas del registro de firmas (Google Drive)
-- Un archivo Excel en Drive, compartido como "cualquier persona con el vínculo",
-- se revisa periódicamente; cada cambio en la hoja configurada genera una
-- nueva versión (importación) y la fuente apunta a la versión vigente.
-- Ejecutar en Supabase: SQL Editor (o `supabase db push`).
-- =====================================================================

create table if not exists public.signature_sources (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null check (char_length(name) between 1 and 255),
  drive_file_id      text not null unique check (drive_file_id ~ '^[A-Za-z0-9_-]{20,100}$'),
  source_url         text not null check (source_url ~* '^https://(drive|docs)\.google\.com/'),
  sheet_name         text not null,
  header_row         int not null default 1 check (header_row >= 1),
  skip_empty         boolean not null default true,
  active             boolean not null default true,
  last_hash          text,
  last_checked_at    timestamptz,
  last_synced_at     timestamptz,
  last_error         text,
  current_import_id  uuid,
  created_by         uuid not null references public.profiles (id),
  created_by_name    text not null default '',
  created_at         timestamptz not null default now()
);

alter table public.signature_imports
  add column if not exists source_id uuid references public.signature_sources (id) on delete set null,
  add column if not exists content_hash text;

create index if not exists signature_imports_source_idx on public.signature_imports (source_id, created_at desc);

alter table public.signature_sources
  drop constraint if exists signature_sources_current_import_fk;
alter table public.signature_sources
  add constraint signature_sources_current_import_fk
  foreign key (current_import_id) references public.signature_imports (id) on delete set null;

-- Campos de control: los asigna la base de datos.
create or replace function public.signature_sources_before_write()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    new.created_by_name := coalesce(public.current_user_name(), '');
    new.created_at := now();
    new.last_hash := null;
    new.last_checked_at := null;
    new.last_synced_at := null;
    new.last_error := null;
    new.current_import_id := null;
  else
    new.id := old.id;
    new.drive_file_id := old.drive_file_id;
    new.created_by := old.created_by;
    new.created_by_name := old.created_by_name;
    new.created_at := old.created_at;
  end if;
  return new;
end $$;

drop trigger if exists signature_sources_before_write on public.signature_sources;
create trigger signature_sources_before_write before insert or update on public.signature_sources
  for each row execute function public.signature_sources_before_write();

create or replace function public.signature_sources_audit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.write_audit('conectar', 'registro_firmas', new.id::text,
      format('Fuente de Drive "%s" · hoja "%s"', new.name, new.sheet_name),
      jsonb_build_object('archivo', new.name, 'hoja', new.sheet_name, 'drive_file_id', new.drive_file_id));
  elsif tg_op = 'DELETE' then
    perform public.write_audit('desconectar', 'registro_firmas', old.id::text,
      format('Fuente de Drive "%s" desconectada', old.name),
      jsonb_build_object('archivo', old.name, 'drive_file_id', old.drive_file_id));
  end if;
  return null;
end $$;

drop trigger if exists signature_sources_audit on public.signature_sources;
create trigger signature_sources_audit after insert or delete on public.signature_sources
  for each row execute function public.signature_sources_audit();

alter table public.signature_sources enable row level security;

drop policy if exists "sources_select" on public.signature_sources;
create policy "sources_select" on public.signature_sources
  for select to authenticated using (true);

drop policy if exists "sources_insert" on public.signature_sources;
create policy "sources_insert" on public.signature_sources
  for insert to authenticated with check (created_by = auth.uid());

drop policy if exists "sources_update" on public.signature_sources;
create policy "sources_update" on public.signature_sources
  for update to authenticated
  using (created_by = auth.uid() or public.is_admin())
  with check (created_by = auth.uid() or public.is_admin());

drop policy if exists "sources_delete" on public.signature_sources;
create policy "sources_delete" on public.signature_sources
  for delete to authenticated
  using (created_by = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------
-- Sincronización: cualquier usuario autenticado puede ejecutarla, pero solo
-- a través de estas funciones (no puede cambiar la configuración de la fuente).
-- ---------------------------------------------------------------------

-- Reserva la sincronización de un contenido nuevo. Devuelve true solo a quien
-- detecta primero el cambio, para evitar versiones duplicadas entre usuarios.
create or replace function public.begin_source_sync(p_source uuid, p_hash text)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  v_won boolean;
begin
  if auth.uid() is null then
    raise exception 'No autenticado';
  end if;
  update public.signature_sources
     set last_hash = p_hash, last_checked_at = now(), last_error = null
   where id = p_source and active and last_hash is distinct from p_hash
  returning true into v_won;
  if v_won then
    return true;
  end if;
  update public.signature_sources
     set last_checked_at = now(), last_error = null
   where id = p_source;
  return false;
end $$;

-- Cierra la sincronización: registra la nueva versión vigente o el error.
create or replace function public.finish_source_sync(
  p_source uuid, p_import uuid, p_error text, p_restore_hash text
) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'No autenticado';
  end if;
  if p_error is not null then
    update public.signature_sources
       set last_error = left(p_error, 500), last_checked_at = now(),
           last_hash = case when p_restore_hash = '__keep__' then last_hash else p_restore_hash end
     where id = p_source;
    return;
  end if;
  if p_import is not null and not exists (
    select 1 from public.signature_imports
     where id = p_import and source_id = p_source and status = 'completado'
  ) then
    raise exception 'La importación no corresponde a la fuente';
  end if;
  update public.signature_sources
     set current_import_id = coalesce(p_import, current_import_id),
         last_synced_at = case when p_import is not null then now() else last_synced_at end,
         last_error = null
   where id = p_source;
end $$;

revoke all on function public.begin_source_sync(uuid, text) from public, anon;
revoke all on function public.finish_source_sync(uuid, uuid, text, text) from public, anon;
grant execute on function public.begin_source_sync(uuid, text) to authenticated;
grant execute on function public.finish_source_sync(uuid, uuid, text, text) to authenticated;

-- Las versiones sincronizadas se registran en auditoría como "sincronizar".
create or replace function public.signature_imports_audit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and new.status = 'completado' and old.status <> 'completado' then
    perform public.write_audit(
      case when new.source_id is not null then 'sincronizar' else 'importar' end,
      'registro_firmas', new.id::text,
      format('%s · hoja "%s" · %s registros', new.file_name, new.sheet_name, new.row_count),
      jsonb_build_object('archivo', new.file_name, 'hoja', new.sheet_name, 'registros', new.row_count,
                         'fuente', new.source_id));
  elsif tg_op = 'DELETE' and old.status = 'completado' then
    perform public.write_audit('eliminar', 'registro_firmas', old.id::text,
      format('Importación %s eliminada', old.file_name),
      jsonb_build_object('archivo', old.file_name, 'registros', old.row_count));
  end if;
  return null;
end $$;
