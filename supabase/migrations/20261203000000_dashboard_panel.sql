-- =====================================================================
-- GESIMPLE · Dashboard: recordatorios personales y registro de recaudación
-- Solo AGREGA objetos nuevos. Requiere 20261126000000_gesimple_init.sql y 20261202000000_tramites.sql.
-- Ejecutar completo en Supabase → SQL Editor. Se puede volver a ejecutar sin perder datos.
-- =====================================================================

-- ---------------------------------------------------------------------
-- RECORDATORIOS (personales: cada usuario ve solo los suyos)
-- ---------------------------------------------------------------------
create table if not exists public.reminders (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title       text not null check (char_length(btrim(title)) between 1 and 200),
  note        text not null default '' check (char_length(note) <= 1000),
  due_at      timestamptz,
  done        boolean not null default false,
  done_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists reminders_user_idx on public.reminders (user_id, done, due_at);

create or replace function public.reminders_before_write()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.user_id := auth.uid();
    new.created_at := now();
  else
    new.id := old.id;
    new.user_id := old.user_id;
    new.created_at := old.created_at;
  end if;
  new.title := btrim(new.title);
  if new.done and (tg_op = 'INSERT' or not old.done) then new.done_at := now(); end if;
  if not new.done then new.done_at := null; end if;
  return new;
end $$;

drop trigger if exists reminders_before_write on public.reminders;
create trigger reminders_before_write before insert or update on public.reminders
  for each row execute function public.reminders_before_write();

alter table public.reminders enable row level security;

drop policy if exists "reminders_own" on public.reminders;
create policy "reminders_own" on public.reminders for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------------
-- RECAUDACIÓN (registro manual de pagos recibidos; visible para todo el equipo)
-- ---------------------------------------------------------------------
create table if not exists public.payments (
  id               uuid primary key default gen_random_uuid(),
  amount           bigint not null check (amount > 0 and amount <= 100000000000),
  paid_on          date not null,
  concept          text not null check (char_length(btrim(concept)) between 2 and 200),
  method           text not null check (method in ('transferencia', 'efectivo', 'tarjeta', 'otro')),
  tramite_id       uuid references public.tramites (id) on delete set null,
  tramite_code     text,
  note             text not null default '' check (char_length(note) <= 500),
  created_by       uuid not null references public.profiles (id),
  created_by_name  text not null default '',
  created_at       timestamptz not null default now()
);
create index if not exists payments_paid_on_idx on public.payments (paid_on desc, created_at desc);

create or replace function public.payments_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.created_by := auth.uid();
  new.created_by_name := coalesce(public.current_user_name(), '');
  new.created_at := now();
  new.concept := btrim(new.concept);
  -- El código GS se toma del trámite vinculado (no se acepta uno escrito a mano).
  new.tramite_code := (select code from public.tramites where id = new.tramite_id);
  return new;
end $$;

drop trigger if exists payments_before_insert on public.payments;
create trigger payments_before_insert before insert on public.payments
  for each row execute function public.payments_before_insert();

-- Monto en pesos chilenos: $25.000
create or replace function public.clp(p bigint)
returns text language sql immutable as $$
  select '$' || replace(to_char(p, 'FM999,999,999,999'), ',', '.');
$$;

create or replace function public.payments_audit()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.write_audit('pago_registrado', 'pago', new.id::text,
      format('%s · %s%s', public.clp(new.amount), new.concept,
             coalesce(' · ' || new.tramite_code, '')),
      jsonb_build_object('monto', new.amount, 'fecha', new.paid_on, 'medio', new.method));
    if new.tramite_id is not null then
      perform public.tramite_log(new.tramite_id, 'nota', null, null,
        format('Pago registrado: %s (%s) · %s', public.clp(new.amount), new.method, new.concept));
    end if;
  elsif tg_op = 'DELETE' then
    perform public.write_audit('pago_eliminado', 'pago', old.id::text,
      format('%s · %s', public.clp(old.amount), old.concept),
      jsonb_build_object('monto', old.amount, 'fecha', old.paid_on));
  end if;
  return null;
end $$;

drop trigger if exists payments_audit on public.payments;
create trigger payments_audit after insert or delete on public.payments
  for each row execute function public.payments_audit();

alter table public.payments enable row level security;

drop policy if exists "payments_select" on public.payments;
create policy "payments_select" on public.payments for select to authenticated using (true);
drop policy if exists "payments_insert" on public.payments;
create policy "payments_insert" on public.payments for insert to authenticated with check (created_by = auth.uid());
drop policy if exists "payments_delete" on public.payments;
create policy "payments_delete" on public.payments for delete to authenticated
  using (created_by = auth.uid() or public.is_admin());
-- Sin política de update: un pago mal ingresado se elimina y se vuelve a registrar (queda en la auditoría).
