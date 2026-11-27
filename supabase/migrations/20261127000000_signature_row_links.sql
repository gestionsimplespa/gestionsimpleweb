-- =====================================================================
-- GESIMPLE · Hipervínculos de celdas en el registro de firmas
-- Conserva los vínculos originales del Excel (p. ej. el CI que abre su imagen
-- en Google Drive). Formato: {"<índice de columna>": "<url>"}.
-- Ejecutar en Supabase: SQL Editor (o `supabase db push`).
-- =====================================================================

alter table public.signature_import_rows
  add column if not exists links jsonb;

alter table public.signature_import_rows
  drop constraint if exists signature_import_rows_links_check;

-- Solo objetos JSON y únicamente URLs http(s), mailto o tel (nunca javascript:, file:, etc.).
create or replace function public.links_validos(p jsonb)
returns boolean language sql immutable as $$
  select p is null or (
    jsonb_typeof(p) = 'object'
    and not exists (
      select 1 from jsonb_each(p) e
      where jsonb_typeof(e.value) <> 'string'
         or e.key !~ '^[0-9]{1,4}$'
         or length(e.value #>> '{}') > 2048
         or (e.value #>> '{}') !~* '^(https?://|mailto:|tel:)'
    )
  );
$$;

alter table public.signature_import_rows
  add constraint signature_import_rows_links_check check (public.links_validos(links));
