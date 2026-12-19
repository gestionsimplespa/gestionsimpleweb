-- =====================================================================
-- GESIMPLE · Cotizaciones de trámites
-- Basado en la hoja "Calculadora" de CALCULOS_GESIMPLE.xlsx:
--   honorario GESIMPLE = tarifa GESIMPLE + (redacta ? cargo de redacción : 0)
--   total línea        = cantidad × (tarifa notaría + honorario GESIMPLE)
-- Cada cotización queda guardada (versión N.º 1, 2, …) y no se modifica:
-- para corregir, se genera una nueva. Los totales los calcula la base.
-- Ejecutar en Supabase: SQL Editor → pegar todo → Run. Se puede ejecutar más de una vez.
-- =====================================================================

create table if not exists public.tramite_quotes (
  id               uuid primary key default gen_random_uuid(),
  tramite_id       uuid not null references public.tramites (id) on delete cascade,
  number           int not null,
  items            jsonb not null,
  total_notary     bigint not null,
  total_fees       bigint not null,
  total            bigint not null,
  valid_days       int not null check (valid_days between 1 and 90),
  notes            text not null default '' check (char_length(notes) <= 1000),
  created_by       uuid not null references public.profiles (id),
  created_by_name  text not null default '',
  created_at       timestamptz not null default now(),
  unique (tramite_id, number)
);
create index if not exists tramite_quotes_tramite_idx on public.tramite_quotes (tramite_id, number desc);

alter table public.tramite_quotes enable row level security;

drop policy if exists "tramite_quotes_select" on public.tramite_quotes;
create policy "tramite_quotes_select" on public.tramite_quotes for select to authenticated using (true);
-- Sin políticas de insert/update/delete: solo se crean con create_tramite_quote y no se modifican.

-- El historial del trámite acepta el tipo de evento "cotizacion".
alter table public.tramite_events drop constraint if exists tramite_events_kind_check;
alter table public.tramite_events add constraint tramite_events_kind_check
  check (kind in ('creado', 'estado', 'datos', 'firmante', 'documento', 'correo', 'nota', 'cotizacion'));

create or replace function public.create_tramite_quote(
  p_tramite uuid, p_items jsonb, p_valid_days int, p_notes text default ''
) returns public.tramite_quotes
language plpgsql security definer set search_path = public as $$
declare
  v_t        public.tramites;
  v_item     jsonb;
  v_items    jsonb := '[]'::jsonb;
  v_name     text;
  v_qty      int;
  v_notary   bigint;
  v_fee      bigint;
  v_draft    bigint;
  v_redacta  boolean;
  v_tot_n    bigint := 0;
  v_tot_f    bigint := 0;
  v_number   int;
  v_row      public.tramite_quotes;
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;

  -- Bloquea el trámite para numerar las cotizaciones sin choques.
  select * into v_t from public.tramites where id = p_tramite for update;
  if not found then raise exception 'Trámite no encontrado'; end if;
  if v_t.status = 17 then raise exception 'El trámite está cerrado: no se pueden generar cotizaciones.'; end if;
  if v_t.status = 18 and v_t.hold_kind in ('rechazado', 'anulado') then
    raise exception 'El trámite está %: no se pueden generar cotizaciones.', v_t.hold_kind;
  end if;

  if p_valid_days is null or p_valid_days not between 1 and 90 then
    raise exception 'La vigencia debe estar entre 1 y 90 días.';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 30 then
    raise exception 'La cotización debe tener entre 1 y 30 líneas.';
  end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    begin
      v_name    := btrim(regexp_replace(v_item ->> 'nombre', '\s+', ' ', 'g'));
      v_qty     := (v_item ->> 'cantidad')::int;
      v_notary  := (v_item ->> 'notaria')::bigint;
      v_fee     := (v_item ->> 'gesimple')::bigint;
      v_draft   := (v_item ->> 'cargo_redaccion')::bigint;
      v_redacta := (v_item ->> 'redacta')::boolean;
    exception when others then
      raise exception 'Hay una línea de la cotización con datos no válidos.';
    end;
    if v_name is null or char_length(v_name) not between 2 and 200 then
      raise exception 'Cada línea debe tener una descripción (2 a 200 caracteres).';
    end if;
    if v_qty is null or v_qty not between 1 and 99 then raise exception 'La cantidad debe estar entre 1 y 99.'; end if;
    if v_notary is null or v_fee is null or v_draft is null or v_redacta is null
       or v_notary not between 0 and 10000000 or v_fee not between 0 and 10000000 or v_draft not between 0 and 10000000 then
      raise exception 'Revise los montos de “%”.', v_name;
    end if;

    v_tot_n := v_tot_n + v_qty * v_notary;
    v_tot_f := v_tot_f + v_qty * (v_fee + case when v_redacta then v_draft else 0 end);
    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'tarifa_id', left(coalesce(v_item ->> 'tarifa_id', 'manual'), 80),
      'nombre', v_name, 'cantidad', v_qty, 'notaria', v_notary, 'gesimple', v_fee,
      'redacta', v_redacta, 'cargo_redaccion', v_draft));
  end loop;

  select coalesce(max(number), 0) + 1 into v_number from public.tramite_quotes where tramite_id = p_tramite;

  insert into public.tramite_quotes (tramite_id, number, items, total_notary, total_fees, total, valid_days, notes, created_by, created_by_name)
  values (p_tramite, v_number, v_items, v_tot_n, v_tot_f, v_tot_n + v_tot_f, p_valid_days,
          left(btrim(coalesce(p_notes, '')), 1000), auth.uid(), coalesce(public.current_user_name(), ''))
  returning * into v_row;

  perform public.tramite_log(p_tramite, 'cotizacion', null, v_t.status,
    format('Cotización N.º %s generada por $%s', v_number, replace(to_char(v_row.total, 'FM999,999,999,990'), ',', '.')),
    jsonb_build_object('cotizacion', v_row.id, 'numero', v_number, 'total', v_row.total));
  perform public.write_audit('cotizacion', 'tramite', p_tramite::text,
    format('%s · Cotización N.º %s por $%s', v_t.code, v_number, replace(to_char(v_row.total, 'FM999,999,999,990'), ',', '.')));

  return v_row;
end $$;
revoke all on function public.create_tramite_quote(uuid, jsonb, int, text) from public, anon;
grant execute on function public.create_tramite_quote(uuid, jsonb, int, text) to authenticated;
