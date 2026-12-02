-- =====================================================================
-- GESIMPLE · Etapa 1: Trámites notariales (Manual de Protocolos v1.2)
-- Tablas: tramite_counters, tramites, tramite_signers, tramite_documents, tramite_events
-- Storage: bucket privado "tramites"
--
-- Implementa:
--   · Código único GS-AÑO-NNNN generado al recibir la solicitud; correlativo anual, nunca reutilizado.
--   · Los 18 estados de la Sección IV y sus reglas de aplicación (validadas aquí, no solo en la web).
--   · Control de firma y huella por firmante (estados 8 y 9).
--   · Historial inalterable de cada cambio (fecha, hora, usuario y observación).
--
-- Solo AGREGA objetos nuevos: no modifica tablas, funciones ni políticas existentes.
-- Requiere haber aplicado antes 20261126000000_gesimple_init.sql.
-- Ejecutar completo en Supabase → SQL Editor. Se puede volver a ejecutar sin perder datos.
-- =====================================================================

-- ---------------------------------------------------------------------
-- CORRELATIVO ANUAL (sin acceso directo de los usuarios)
-- ---------------------------------------------------------------------
create table if not exists public.tramite_counters (
  year        int primary key,
  last_value  int not null default 0
);
alter table public.tramite_counters enable row level security;
-- Sin políticas: solo lo usa la función que genera el código.

-- ---------------------------------------------------------------------
-- TRÁMITES
-- ---------------------------------------------------------------------
create table if not exists public.tramites (
  id                uuid primary key default gen_random_uuid(),
  code              text not null unique,
  code_year         int not null,
  code_seq          int not null,
  -- Antecedentes del Protocolo N.º 01
  client_type       text not null default 'persona' check (client_type in ('persona', 'empresa')),
  client_name       text not null check (char_length(btrim(client_name)) between 3 and 200),
  client_rut        text not null default ''
                      constraint tramites_rut_valido check (client_rut = '' or public.rut_valido(client_rut)),
  rut_search        text generated always as (replace(client_rut, '-', '')) stored,
  client_phone      text not null default '' check (char_length(client_phone) <= 30),
  client_email      text not null default ''
                      check (client_email = '' or client_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  comuna            text not null default '' check (char_length(comuna) <= 80),
  pickup_address    text not null default '' check (char_length(pickup_address) <= 250),
  document_type     text not null default '' check (char_length(document_type) <= 150),
  signers_count     int not null default 1 check (signers_count between 1 and 20),
  deadline          date,
  channel           text not null check (channel in ('whatsapp', 'correo', 'telefono', 'formulario')),
  -- 'propio': el cliente ya dispone del documento · 'redaccion': GESIMPLE lo redacta (Protocolo N.º 02)
  doc_origin        text check (doc_origin in ('propio', 'redaccion')),
  instructions      text not null default '' check (char_length(instructions) <= 5000),
  internal_notes    text not null default '' check (char_length(internal_notes) <= 5000),
  notify_client     boolean not null default true,
  -- Estado (Sección IV)
  status            smallint not null default 1 check (status between 1 and 18),
  status_changed_at timestamptz not null default now(),
  hold_kind         text check (hold_kind in ('observado', 'rechazado', 'anulado')),
  hold_reason       text,
  hold_from         smallint check (hold_from between 1 and 17),
  return_status     smallint check (return_status between 1 and 16),
  -- Trazabilidad
  created_by        uuid not null references public.profiles (id),
  created_by_name   text not null default '',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (code_year, code_seq)
);
create index if not exists tramites_created_idx on public.tramites (created_at desc);
create index if not exists tramites_status_idx on public.tramites (status);
create index if not exists tramites_rut_idx on public.tramites (rut_search);

-- ---------------------------------------------------------------------
-- FIRMANTES (estados 8 y 9 se controlan por firmante)
-- ---------------------------------------------------------------------
create table if not exists public.tramite_signers (
  id                uuid primary key default gen_random_uuid(),
  tramite_id        uuid not null references public.tramites (id) on delete cascade,
  full_name         text not null check (char_length(btrim(full_name)) between 3 and 200),
  rut               text not null default ''
                      constraint tramite_signers_rut_valido check (rut = '' or public.rut_valido(rut)),
  email             text not null default '' check (email = '' or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone             text not null default '' check (char_length(phone) <= 30),
  status            text not null default 'pendiente' check (status in ('pendiente', 'coordinada', 'firmado')),
  meeting_at        timestamptz,
  meeting_platform  text not null default '' check (char_length(meeting_platform) <= 80),
  meeting_link      text not null default '' check (char_length(meeting_link) <= 500),
  signed_at         timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists tramite_signers_tramite_idx on public.tramite_signers (tramite_id, created_at);

-- ---------------------------------------------------------------------
-- DOCUMENTOS DEL TRÁMITE (registros obligatorios de los protocolos)
-- ---------------------------------------------------------------------
create table if not exists public.tramite_documents (
  id                uuid primary key default gen_random_uuid(),
  tramite_id        uuid not null references public.tramites (id) on delete cascade,
  category          text not null check (category in (
                      'antecedente', 'borrador', 'aprobacion', 'definitivo', 'comprobante', 'notaria', 'otro')),
  file_name         text not null check (char_length(file_name) between 1 and 255),
  file_mime         text not null check (file_mime in (
                      'application/pdf', 'image/jpeg', 'image/png',
                      'application/vnd.openxmlformats-officedocument.wordprocessingml.document')),
  file_size         bigint not null check (file_size > 0 and file_size <= 20971520),
  file_path         text not null unique,
  note              text not null default '' check (char_length(note) <= 500),
  uploaded_by       uuid not null references public.profiles (id),
  uploaded_by_name  text not null default '',
  created_at        timestamptz not null default now()
);
create index if not exists tramite_documents_tramite_idx on public.tramite_documents (tramite_id, created_at desc);

-- ---------------------------------------------------------------------
-- HISTORIAL (inalterable: solo se escribe mediante funciones del servidor)
-- ---------------------------------------------------------------------
create table if not exists public.tramite_events (
  id           bigint generated always as identity primary key,
  tramite_id   uuid not null references public.tramites (id) on delete cascade,
  kind         text not null check (kind in ('creado', 'estado', 'datos', 'firmante', 'documento', 'correo', 'nota')),
  from_status  smallint,
  to_status    smallint,
  note         text,
  details      jsonb not null default '{}'::jsonb,
  user_id      uuid references public.profiles (id) on delete set null,
  user_name    text,
  created_at   timestamptz not null default now()
);
create index if not exists tramite_events_tramite_idx on public.tramite_events (tramite_id, created_at desc);

create or replace function public.tramite_log(
  p_tramite uuid, p_kind text, p_from int, p_to int, p_note text, p_details jsonb default '{}'::jsonb
) returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.tramite_events (tramite_id, kind, from_status, to_status, note, details, user_id, user_name)
  values (p_tramite, p_kind, p_from, p_to, nullif(btrim(coalesce(p_note, '')), ''), coalesce(p_details, '{}'::jsonb),
          auth.uid(), public.current_user_name());
end $$;
revoke all on function public.tramite_log(uuid, text, int, int, text, jsonb) from public, anon, authenticated;

create or replace function public.tramite_status_label(p int)
returns text language sql immutable as $$
  select (array[
    'Solicitud recibida', 'Antecedentes pendientes', 'En redacción documental',
    'Documento enviado al cliente para aprobación', 'En consulta de admisibilidad notarial', 'Cotización enviada',
    'Pago confirmado', 'Videollamada coordinada', 'Firma y huella realizadas', 'Retiro solicitado',
    'Documento retirado', 'Documento recibido en notaría', 'En proceso de autorización', 'Autorizado',
    'Documento electrónico emitido', 'Documento enviado al cliente', 'Entregado y cerrado',
    'Observado, rechazado o anulado'
  ])[p];
$$;

-- ---------------------------------------------------------------------
-- TRIGGERS DE TRÁMITES: código, campos protegidos e historial de datos
-- ---------------------------------------------------------------------
create or replace function public.tramites_before_write()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_year int;
  v_seq  int;
begin
  if tg_op = 'INSERT' then
    -- Código único al recibir la solicitud (Protocolo N.º 01, punto 2). Año calendario de Chile.
    v_year := extract(year from (now() at time zone 'America/Santiago'))::int;
    insert into public.tramite_counters as c (year, last_value) values (v_year, 1)
      on conflict (year) do update set last_value = c.last_value + 1
      returning last_value into v_seq;
    new.code_year := v_year;
    new.code_seq := v_seq;
    new.code := format('GS-%s-%s', v_year, lpad(v_seq::text, 4, '0'));
    new.status := 1;
    new.status_changed_at := now();
    new.hold_kind := null;
    new.hold_reason := null;
    new.hold_from := null;
    new.return_status := null;
    new.created_by := auth.uid();
    new.created_by_name := coalesce(public.current_user_name(), '');
    new.created_at := now();
  else
    new.id := old.id;
    new.code := old.code;
    new.code_year := old.code_year;
    new.code_seq := old.code_seq;
    new.created_by := old.created_by;
    new.created_by_name := old.created_by_name;
    new.created_at := old.created_at;
    -- El estado solo cambia mediante change_tramite_status(), que valida las reglas.
    if coalesce(current_setting('gesimple.tramite_status', true), '') <> 'on' then
      new.status := old.status;
      new.status_changed_at := old.status_changed_at;
      new.hold_kind := old.hold_kind;
      new.hold_reason := old.hold_reason;
      new.hold_from := old.hold_from;
      new.return_status := old.return_status;
      -- Con la redacción o la consulta notarial en curso, el origen del documento ya no se cambia.
      if old.status >= 3 then
        new.doc_origin := old.doc_origin;
      end if;
    end if;
  end if;
  new.client_name := btrim(regexp_replace(new.client_name, '\s+', ' ', 'g'));
  new.client_email := lower(btrim(new.client_email));
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists tramites_before_write on public.tramites;
create trigger tramites_before_write before insert or update on public.tramites
  for each row execute function public.tramites_before_write();

create or replace function public.tramites_after_write()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_changes jsonb := '{}'::jsonb;
  v_labels  text[] := '{}';
begin
  if tg_op = 'INSERT' then
    perform public.tramite_log(new.id, 'creado', null, 1, null,
      jsonb_build_object('canal', new.channel, 'documento', new.document_type));
    perform public.write_audit('tramite_creado', 'tramite', new.id::text,
      format('%s · %s', new.code, new.client_name), jsonb_build_object('codigo', new.code));
    return null;
  end if;

  -- Cambios de datos (los cambios de estado los registra change_tramite_status)
  if new.client_type    is distinct from old.client_type    then v_labels := array_append(v_labels, 'tipo de cliente'); end if;
  if new.client_name    is distinct from old.client_name    then v_labels := array_append(v_labels, 'nombre o razón social'); end if;
  if new.client_rut     is distinct from old.client_rut     then v_labels := array_append(v_labels, 'RUT'); end if;
  if new.client_phone   is distinct from old.client_phone   then v_labels := array_append(v_labels, 'teléfono'); end if;
  if new.client_email   is distinct from old.client_email   then v_labels := array_append(v_labels, 'correo'); end if;
  if new.comuna         is distinct from old.comuna         then v_labels := array_append(v_labels, 'comuna'); end if;
  if new.pickup_address is distinct from old.pickup_address then v_labels := array_append(v_labels, 'domicilio de retiro'); end if;
  if new.document_type  is distinct from old.document_type  then v_labels := array_append(v_labels, 'tipo de documento'); end if;
  if new.signers_count  is distinct from old.signers_count  then v_labels := array_append(v_labels, 'cantidad de firmantes'); end if;
  if new.deadline       is distinct from old.deadline       then v_labels := array_append(v_labels, 'plazo'); end if;
  if new.channel        is distinct from old.channel        then v_labels := array_append(v_labels, 'canal'); end if;
  if new.doc_origin     is distinct from old.doc_origin     then v_labels := array_append(v_labels, 'origen del documento'); end if;
  if new.instructions   is distinct from old.instructions   then v_labels := array_append(v_labels, 'instrucciones'); end if;
  if new.internal_notes is distinct from old.internal_notes then v_labels := array_append(v_labels, 'notas internas'); end if;
  if new.notify_client  is distinct from old.notify_client  then v_labels := array_append(v_labels, 'aviso por correo'); end if;

  if array_length(v_labels, 1) > 0 then
    v_changes := jsonb_build_object('campos', to_jsonb(v_labels));
    perform public.tramite_log(new.id, 'datos', null, null, 'Datos actualizados: ' || array_to_string(v_labels, ', '), v_changes);
  end if;
  return null;
end $$;

drop trigger if exists tramites_after_write on public.tramites;
create trigger tramites_after_write after insert or update on public.tramites
  for each row execute function public.tramites_after_write();

-- ---------------------------------------------------------------------
-- REGLAS DE ESTADO (Sección IV)
-- ---------------------------------------------------------------------
-- Antecedentes faltantes del Protocolo N.º 01, punto 3 y 4.
create or replace function public.tramite_missing(t public.tramites)
returns text[] language sql stable as $$
  select array_remove(array[
    case when t.client_rut = '' then 'RUT' end,
    case when t.client_phone = '' then 'teléfono' end,
    case when t.client_email = '' then 'correo electrónico' end,
    case when t.comuna = '' then 'comuna' end,
    case when t.pickup_address = '' then 'domicilio de retiro' end,
    case when t.document_type = '' then 'tipo de documento' end,
    case when t.deadline is null then 'plazo requerido' end,
    case when t.doc_origin is null then 'si el cliente tiene documento propio o requiere redacción' end
  ], null);
$$;

create or replace function public.change_tramite_status(
  p_tramite uuid, p_to int, p_note text default null,
  p_hold_kind text default null, p_return_status int default null
) returns int language plpgsql security definer set search_path = public as $$
declare
  t           public.tramites;
  v_from      int;
  v_missing   text[];
  v_total     int;
  v_ready     int;
  v_signed    int;
  v_note      text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  select * into t from public.tramites where id = p_tramite for update;
  if not found then raise exception 'Trámite no encontrado'; end if;
  v_from := t.status;

  if v_from = 17 then
    raise exception 'El trámite está entregado y cerrado; no admite cambios de estado.';
  end if;

  -- Estado 18: observado, rechazado o anulado (en cualquier etapa, siempre con motivo).
  if p_to = 18 then
    if v_from = 18 then raise exception 'El trámite ya está observado, rechazado o anulado.'; end if;
    if p_hold_kind is null or p_hold_kind not in ('observado', 'rechazado', 'anulado') then
      raise exception 'Indique si el trámite queda observado, rechazado o anulado.';
    end if;
    if v_note is null then raise exception 'Debe registrar el motivo.'; end if;
    if p_hold_kind = 'observado' then
      if p_return_status is null or p_return_status < 1 or p_return_status > 16 then
        raise exception 'Indique el estado al que regresará el trámite una vez subsanada la observación.';
      end if;
      if p_return_status > v_from then
        raise exception 'El estado de regreso no puede ser posterior al estado actual.';
      end if;
      if t.doc_origin = 'propio' and p_return_status in (3, 4) then
        raise exception 'Con documento propio no se usan los estados de redacción (3 y 4).';
      end if;
    end if;
    perform set_config('gesimple.tramite_status', 'on', true);
    update public.tramites set
      status = 18, status_changed_at = now(), hold_kind = p_hold_kind, hold_reason = v_note, hold_from = v_from,
      return_status = case when p_hold_kind = 'observado' then p_return_status end
    where id = p_tramite;
    perform set_config('gesimple.tramite_status', 'off', true);
    perform public.tramite_log(p_tramite, 'estado', v_from, 18, v_note,
      jsonb_build_object('tipo', p_hold_kind, 'regresa_a', case when p_hold_kind = 'observado' then p_return_status end));
    perform public.write_audit('tramite_estado', 'tramite', p_tramite::text,
      format('%s · %s (%s)', t.code, p_hold_kind, left(v_note, 120)), jsonb_build_object('de', v_from, 'a', 18));
    return 18;
  end if;

  -- Salida del estado 18: solo si quedó observado y hacia el estado indicado.
  if v_from = 18 then
    if t.hold_kind <> 'observado' then
      raise exception 'Un trámite % no puede reactivarse.', t.hold_kind;
    end if;
    if p_to <> t.return_status then
      raise exception 'Una vez subsanada la observación, el trámite regresa a "%".', public.tramite_status_label(t.return_status);
    end if;
  else
    -- Avance normal
    if not (
      (v_from = 1 and p_to in (2, 3, 5)) or
      (v_from = 2 and p_to in (3, 5)) or
      (v_from = 3 and p_to = 4) or
      (v_from = 4 and p_to in (3, 5)) or
      (v_from between 5 and 16 and p_to = v_from + 1)
    ) then
      raise exception 'No se puede pasar de "%" a "%".',
        public.tramite_status_label(v_from), public.tramite_status_label(p_to);
    end if;

    -- Antecedentes completos antes de redactar o consultar a la notaría (Protocolo N.º 01, punto 7).
    if p_to in (3, 5) and v_from in (1, 2) then
      v_missing := public.tramite_missing(t);
      if array_length(v_missing, 1) > 0 then
        raise exception 'Faltan antecedentes: %.', array_to_string(v_missing, ', ');
      end if;
      if p_to = 3 and t.doc_origin <> 'redaccion' then
        raise exception 'Con documento propio el trámite pasa directamente a la consulta de admisibilidad (estado 5).';
      end if;
      if p_to = 5 and t.doc_origin <> 'propio' then
        raise exception 'El documento debe redactarse y aprobarse por el cliente antes de la consulta notarial.';
      end if;
    end if;

    -- Firmantes (estados 8, 9 y 10).
    if p_to in (8, 9, 10) then
      select count(*),
             count(*) filter (where status in ('coordinada', 'firmado')),
             count(*) filter (where status = 'firmado')
        into v_total, v_ready, v_signed
        from public.tramite_signers where tramite_id = p_tramite;
      if v_total < t.signers_count then
        raise exception 'Registre los % firmante(s) del trámite (hay %).', t.signers_count, v_total;
      end if;
      if p_to = 8 and v_ready < v_total then
        raise exception 'Coordine la videollamada de todos los firmantes (% de %).', v_ready, v_total;
      end if;
      if p_to in (9, 10) and v_signed < v_total then
        raise exception 'Todos los firmantes deben completar su firma y huella (% de %).', v_signed, v_total;
      end if;
    end if;
  end if;

  perform set_config('gesimple.tramite_status', 'on', true);
  update public.tramites set
    status = p_to, status_changed_at = now(), hold_kind = null, hold_reason = null, hold_from = null, return_status = null
  where id = p_tramite;
  perform set_config('gesimple.tramite_status', 'off', true);

  perform public.tramite_log(p_tramite, 'estado', v_from, p_to, v_note,
    case when v_from = 18 then jsonb_build_object('subsanado', true) else '{}'::jsonb end);
  perform public.write_audit('tramite_estado', 'tramite', p_tramite::text,
    format('%s · %s', t.code, public.tramite_status_label(p_to)), jsonb_build_object('de', v_from, 'a', p_to));
  return p_to;
end $$;
revoke all on function public.change_tramite_status(uuid, int, text, text, int) from public, anon;
grant execute on function public.change_tramite_status(uuid, int, text, text, int) to authenticated;

-- Nota manual en el historial.
create or replace function public.add_tramite_note(p_tramite uuid, p_note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  if nullif(btrim(coalesce(p_note, '')), '') is null then raise exception 'La nota está vacía.'; end if;
  if not exists (select 1 from public.tramites where id = p_tramite) then raise exception 'Trámite no encontrado'; end if;
  perform public.tramite_log(p_tramite, 'nota', null, null, left(p_note, 2000));
end $$;
revoke all on function public.add_tramite_note(uuid, text) from public, anon;
grant execute on function public.add_tramite_note(uuid, text) to authenticated;

-- Registro de correos enviados al cliente (lo llama el servidor de la web con la sesión del usuario).
create or replace function public.log_tramite_email(
  p_tramite uuid, p_to text, p_status int, p_ok boolean, p_error text default null
) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'No autenticado'; end if;
  if not exists (select 1 from public.tramites where id = p_tramite) then raise exception 'Trámite no encontrado'; end if;
  perform public.tramite_log(p_tramite, 'correo', null, p_status,
    case when p_ok then 'Correo enviado al cliente' else 'No se pudo enviar el correo al cliente' end,
    jsonb_build_object('para', left(p_to, 200), 'enviado', p_ok, 'error', left(p_error, 300)));
end $$;
revoke all on function public.log_tramite_email(uuid, text, int, boolean, text) from public, anon;
grant execute on function public.log_tramite_email(uuid, text, int, boolean, text) to authenticated;

-- ---------------------------------------------------------------------
-- TRIGGERS DE FIRMANTES
-- ---------------------------------------------------------------------
create or replace function public.tramite_signers_before_write()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_status smallint;
begin
  select status into v_status from public.tramites where id = coalesce(new.tramite_id, old.tramite_id);
  if v_status in (17, 18) then
    raise exception 'El trámite está cerrado, observado, rechazado o anulado: no se pueden modificar los firmantes.';
  end if;
  if v_status >= 10 then
    raise exception 'La firma ya se completó (estado 10 o posterior): los firmantes no se pueden modificar.';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  if tg_op = 'UPDATE' then
    new.id := old.id;
    new.tramite_id := old.tramite_id;
    new.created_at := old.created_at;
  else
    new.created_at := now();
  end if;
  new.full_name := btrim(regexp_replace(new.full_name, '\s+', ' ', 'g'));
  new.email := lower(btrim(new.email));
  if new.status = 'pendiente' then
    new.signed_at := null;
  elsif new.status = 'coordinada' then
    if new.meeting_at is null then raise exception 'Indique la fecha y hora de la videollamada.'; end if;
    new.signed_at := null;
  elsif new.status = 'firmado' then
    if new.meeting_at is null then raise exception 'Primero se debe coordinar la videollamada del firmante.'; end if;
    if tg_op = 'INSERT' or old.status <> 'firmado' then new.signed_at := now(); else new.signed_at := old.signed_at; end if;
  end if;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists tramite_signers_before_write on public.tramite_signers;
create trigger tramite_signers_before_write before insert or update or delete on public.tramite_signers
  for each row execute function public.tramite_signers_before_write();

create or replace function public.tramite_signers_after_write()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_label text;
begin
  if tg_op = 'INSERT' then
    perform public.tramite_log(new.tramite_id, 'firmante', null, null, format('Firmante agregado: %s', new.full_name));
  elsif tg_op = 'DELETE' then
    perform public.tramite_log(old.tramite_id, 'firmante', null, null, format('Firmante eliminado: %s', old.full_name));
  elsif new.status is distinct from old.status or new.meeting_at is distinct from old.meeting_at then
    v_label := case new.status
      when 'pendiente' then 'pendiente de coordinación'
      when 'coordinada' then format('videollamada coordinada para el %s',
                                    to_char(new.meeting_at at time zone 'America/Santiago', 'DD-MM-YYYY HH24:MI'))
      else 'firma y huella realizadas' end;
    perform public.tramite_log(new.tramite_id, 'firmante', null, null, format('%s: %s', new.full_name, v_label),
      jsonb_build_object('firmante', new.id, 'estado', new.status, 'plataforma', new.meeting_platform));
  elsif row(new.full_name, new.rut, new.email, new.phone, new.meeting_platform, new.meeting_link)
        is distinct from row(old.full_name, old.rut, old.email, old.phone, old.meeting_platform, old.meeting_link) then
    perform public.tramite_log(new.tramite_id, 'firmante', null, null, format('Datos del firmante %s actualizados', new.full_name));
  end if;
  return null;
end $$;

drop trigger if exists tramite_signers_after_write on public.tramite_signers;
create trigger tramite_signers_after_write after insert or update or delete on public.tramite_signers
  for each row execute function public.tramite_signers_after_write();

-- ---------------------------------------------------------------------
-- TRIGGERS DE DOCUMENTOS
-- ---------------------------------------------------------------------
create or replace function public.tramite_documents_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.uploaded_by := auth.uid();
  new.uploaded_by_name := coalesce(public.current_user_name(), '');
  new.created_at := now();
  return new;
end $$;

drop trigger if exists tramite_documents_before_insert on public.tramite_documents;
create trigger tramite_documents_before_insert before insert on public.tramite_documents
  for each row execute function public.tramite_documents_before_insert();

create or replace function public.tramite_documents_after_write()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.tramite_log(new.tramite_id, 'documento', null, null,
      format('Documento agregado (%s): %s', new.category, new.file_name), jsonb_build_object('documento', new.id));
  elsif tg_op = 'DELETE' then
    perform public.tramite_log(old.tramite_id, 'documento', null, null,
      format('Documento eliminado (%s): %s', old.category, old.file_name), jsonb_build_object('documento', old.id));
  end if;
  return null;
end $$;

drop trigger if exists tramite_documents_after_write on public.tramite_documents;
create trigger tramite_documents_after_write after insert or delete on public.tramite_documents
  for each row execute function public.tramite_documents_after_write();

-- ---------------------------------------------------------------------
-- RLS: uso exclusivo del equipo de GESIMPLE (usuarios autenticados)
-- ---------------------------------------------------------------------
alter table public.tramites enable row level security;
alter table public.tramite_signers enable row level security;
alter table public.tramite_documents enable row level security;
alter table public.tramite_events enable row level security;

drop policy if exists "tramites_select" on public.tramites;
create policy "tramites_select" on public.tramites for select to authenticated using (true);
drop policy if exists "tramites_insert" on public.tramites;
create policy "tramites_insert" on public.tramites for insert to authenticated with check (true);
drop policy if exists "tramites_update" on public.tramites;
create policy "tramites_update" on public.tramites for update to authenticated using (true) with check (true);
-- Sin política de delete: un trámite nunca se elimina (su código no puede reutilizarse); se anula con el estado 18.

drop policy if exists "tramite_signers_select" on public.tramite_signers;
create policy "tramite_signers_select" on public.tramite_signers for select to authenticated using (true);
drop policy if exists "tramite_signers_insert" on public.tramite_signers;
create policy "tramite_signers_insert" on public.tramite_signers for insert to authenticated with check (true);
drop policy if exists "tramite_signers_update" on public.tramite_signers;
create policy "tramite_signers_update" on public.tramite_signers for update to authenticated using (true) with check (true);
drop policy if exists "tramite_signers_delete" on public.tramite_signers;
create policy "tramite_signers_delete" on public.tramite_signers for delete to authenticated using (true);

drop policy if exists "tramite_documents_select" on public.tramite_documents;
create policy "tramite_documents_select" on public.tramite_documents for select to authenticated using (true);
drop policy if exists "tramite_documents_insert" on public.tramite_documents;
create policy "tramite_documents_insert" on public.tramite_documents for insert to authenticated
  with check (uploaded_by = auth.uid() and file_path like tramite_id::text || '/%');
drop policy if exists "tramite_documents_delete" on public.tramite_documents;
create policy "tramite_documents_delete" on public.tramite_documents for delete to authenticated using (public.is_admin());
-- Sin política de update: los documentos respaldados no se modifican.

drop policy if exists "tramite_events_select" on public.tramite_events;
create policy "tramite_events_select" on public.tramite_events for select to authenticated using (true);
-- Sin insert/update/delete: el historial solo lo escriben las funciones del servidor.

-- ---------------------------------------------------------------------
-- STORAGE: bucket privado "tramites"
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tramites', 'tramites', false, 20971520, array[
  'application/pdf', 'image/jpeg', 'image/png',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "gesimple_tramites_storage_select" on storage.objects;
create policy "gesimple_tramites_storage_select" on storage.objects
  for select to authenticated using (bucket_id = 'tramites');

drop policy if exists "gesimple_tramites_storage_insert" on storage.objects;
create policy "gesimple_tramites_storage_insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'tramites');

drop policy if exists "gesimple_tramites_storage_delete" on storage.objects;
create policy "gesimple_tramites_storage_delete" on storage.objects
  for delete to authenticated using (bucket_id = 'tramites' and public.is_admin());
-- Sin política de update: los archivos no se pueden sobrescribir.
