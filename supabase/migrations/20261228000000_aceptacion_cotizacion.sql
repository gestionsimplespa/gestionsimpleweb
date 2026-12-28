-- =====================================================================
-- GESIMPLE · Aceptación de la cotización por el cliente
-- El correo de la cotización lleva un enlace único (/aceptar/<token>). El cliente, sin
-- iniciar sesión, revisa la cotización y acepta, con casillas separadas, los Términos y
-- condiciones y el tratamiento de sus datos según la Política de privacidad.
-- Queda registrado: fecha y hora, versión de cada documento, correo al que se envió,
-- IP y navegador. Se anota en el historial del trámite y en la actividad.
-- Ejecutar en Supabase: SQL Editor → pegar todo → Run. Se puede ejecutar más de una vez.
-- =====================================================================

alter table public.tramite_quotes
  add column if not exists accept_token             uuid not null default gen_random_uuid(),
  add column if not exists accepted_at              timestamptz,
  add column if not exists accepted_terms_version   text,
  add column if not exists accepted_privacy_version text,
  add column if not exists accepted_email           text,
  add column if not exists accepted_ip              text,
  add column if not exists accepted_user_agent      text;
create unique index if not exists tramite_quotes_accept_token_idx on public.tramite_quotes (accept_token);

-- El historial del trámite acepta el tipo de evento "aceptacion".
alter table public.tramite_events drop constraint if exists tramite_events_kind_check;
alter table public.tramite_events add constraint tramite_events_kind_check
  check (kind in ('creado', 'estado', 'datos', 'firmante', 'documento', 'correo', 'nota', 'cotizacion', 'aceptacion'));

-- Estado de una cotización vista desde el enlace del cliente.
create or replace function public.quote_link_state(q public.tramite_quotes, t public.tramites)
returns text language sql stable set search_path = public as $$
  select case
    when q.accepted_at is not null then 'aceptada'
    when t.status = 17 or (t.status = 18 and t.hold_kind in ('rechazado', 'anulado')) then 'cerrado'
    when exists (select 1 from public.tramite_quotes n where n.tramite_id = q.tramite_id and n.number > q.number) then 'reemplazada'
    when now() > q.created_at + make_interval(days => q.valid_days) then 'vencida'
    else 'vigente'
  end
$$;
revoke all on function public.quote_link_state(public.tramite_quotes, public.tramites) from public, anon, authenticated;

-- Lo que ve el cliente en la página de aceptación. Sin RUT, dirección, teléfono, correo ni documentos.
create or replace function public.quote_for_acceptance(p_token uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  q public.tramite_quotes;
  t public.tramites;
begin
  if p_token is null then return null; end if;
  select * into q from public.tramite_quotes where accept_token = p_token;
  if not found then return null; end if;
  select * into t from public.tramites where id = q.tramite_id;
  return jsonb_build_object(
    'code', t.code,
    'client_name', t.client_name,
    'document_type', t.document_type,
    'number', q.number,
    'items', (select coalesce(jsonb_agg(jsonb_build_object(
                'nombre', i ->> 'nombre', 'cantidad', (i ->> 'cantidad')::int,
                'notaria', (i ->> 'notaria')::bigint, 'gesimple', (i ->> 'gesimple')::bigint,
                'redacta', (i ->> 'redacta')::boolean, 'cargo_redaccion', (i ->> 'cargo_redaccion')::bigint)), '[]'::jsonb)
              from jsonb_array_elements(q.items) i),
    'total_notary', q.total_notary,
    'total_fees', q.total_fees,
    'total', q.total,
    'valid_days', q.valid_days,
    'notes', q.notes,
    'created_at', q.created_at,
    'valid_until', q.created_at + make_interval(days => q.valid_days),
    'state', public.quote_link_state(q, t),
    'accepted_at', q.accepted_at,
    'accepted_terms_version', q.accepted_terms_version,
    'accepted_privacy_version', q.accepted_privacy_version
  );
end $$;
revoke all on function public.quote_for_acceptance(uuid) from public;
grant execute on function public.quote_for_acceptance(uuid) to anon, authenticated;

-- El cliente acepta la cotización, los términos y el tratamiento de datos.
create or replace function public.accept_tramite_quote(
  p_token uuid, p_accept_terms boolean, p_accept_privacy boolean, p_terms_version text, p_privacy_version text
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  q       public.tramite_quotes;
  t       public.tramites;
  v_state text;
  v_h     jsonb;
  v_ip    text;
  v_ua    text;
  v_total text;
begin
  if p_token is null then raise exception 'El enlace no es válido.'; end if;
  select * into q from public.tramite_quotes where accept_token = p_token for update;
  if not found then raise exception 'El enlace no es válido.'; end if;
  select * into t from public.tramites where id = q.tramite_id;

  v_state := public.quote_link_state(q, t);
  if v_state = 'aceptada' then return public.quote_for_acceptance(p_token); end if;
  if v_state = 'cerrado' then raise exception 'El trámite ya no está activo. Contáctenos si necesita ayuda.'; end if;
  if v_state = 'reemplazada' then raise exception 'Esta cotización fue reemplazada por una versión más reciente. Revise el último correo que le enviamos.'; end if;
  if v_state = 'vencida' then raise exception 'La cotización está vencida. Contáctenos para enviarle una nueva.'; end if;

  if p_accept_terms is not true or p_accept_privacy is not true then
    raise exception 'Para continuar debe aceptar los Términos y condiciones y autorizar el tratamiento de sus datos.';
  end if;
  if coalesce(p_terms_version, '') !~ '^\d{4}-\d{2}-\d{2}$' or coalesce(p_privacy_version, '') !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'Versión de documento no válida.';
  end if;

  -- IP y navegador, de las cabeceras que recibe la base de datos (no de lo que envía la página).
  v_h  := coalesce(nullif(current_setting('request.headers', true), '')::jsonb, '{}'::jsonb);
  v_ip := left(coalesce(v_h ->> 'cf-connecting-ip', btrim(split_part(v_h ->> 'x-forwarded-for', ',', 1)), v_h ->> 'x-real-ip'), 100);
  v_ua := left(v_h ->> 'user-agent', 300);

  update public.tramite_quotes set
    accepted_at = now(),
    accepted_terms_version = p_terms_version,
    accepted_privacy_version = p_privacy_version,
    accepted_email = t.client_email,
    accepted_ip = nullif(v_ip, ''),
    accepted_user_agent = nullif(v_ua, '')
  where id = q.id;

  v_total := replace(to_char(q.total, 'FM999,999,999,990'), ',', '.');
  insert into public.tramite_events (tramite_id, kind, from_status, to_status, note, details, user_id, user_name)
  values (t.id, 'aceptacion', null, t.status,
          format('El cliente aceptó la cotización N.º %s ($%s), los Términos y condiciones y el tratamiento de sus datos', q.number, v_total),
          jsonb_build_object('cotizacion', q.id, 'numero', q.number, 'terminos', p_terms_version, 'privacidad', p_privacy_version,
                             'correo', t.client_email, 'ip', nullif(v_ip, '')),
          null, 'Cliente');
  insert into public.audit_logs (user_id, user_name, action, entity, entity_id, description)
  values (null, 'Cliente', 'aceptacion', 'tramite', t.id::text,
          format('%s · El cliente aceptó la cotización N.º %s por $%s', t.code, q.number, v_total));

  return public.quote_for_acceptance(p_token);
end $$;
revoke all on function public.accept_tramite_quote(uuid, boolean, boolean, text, text) from public;
grant execute on function public.accept_tramite_quote(uuid, boolean, boolean, text, text) to anon, authenticated;
