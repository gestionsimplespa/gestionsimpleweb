-- ════════════════════════════════════════════════════════════════════
-- GESIMPLE · Dejar el portal "de fábrica"
--
-- BORRA PARA SIEMPRE todos los datos de trabajo:
--   trámites, firmantes, citas, documentos (registros), historial,
--   pagos, recordatorios, finiquitos, importaciones y fuentes de firmas,
--   y la actividad reciente (auditoría).
-- La numeración de trámites vuelve a empezar (GS-AAAA-0001).
--
-- NO toca: usuarios y perfiles (Javiera Rivera y el equipo siguen
-- entrando con las mismas claves), ni la estructura de la base.
--
-- Los ARCHIVOS subidos se borran aparte, desde Storage (ver al final).
--
-- Uso: Supabase → SQL Editor → pegar todo → Run.
-- ════════════════════════════════════════════════════════════════════

-- 1) Cuántos registros hay antes de borrar
select 'tramites' as tabla, count(*) from public.tramites
union all select 'firmantes', count(*) from public.tramite_signers
union all select 'documentos', count(*) from public.tramite_documents
union all select 'historial', count(*) from public.tramite_events
union all select 'pagos', count(*) from public.payments
union all select 'recordatorios', count(*) from public.reminders
union all select 'finiquitos', count(*) from public.finiquitos
union all select 'importaciones de firmas', count(*) from public.signature_imports
union all select 'fuentes de firmas', count(*) from public.signature_sources
union all select 'actividad reciente', count(*) from public.audit_logs
union all select 'usuarios (se mantienen)', count(*) from public.profiles;

-- 2) Borrado. TRUNCATE vacía las tablas de una vez, sin pasar por las
--    reglas de cada fila (por eso no deja rastro en la actividad).
--    Se nombran todas las tablas relacionadas, sin CASCADE: si faltara
--    alguna, se detiene con error en vez de borrar algo no previsto.
begin;

truncate table
  public.tramite_events,
  public.tramite_documents,
  public.tramite_signers,
  public.payments,
  public.tramites,
  public.tramite_counters,
  public.reminders,
  public.signature_import_rows,
  public.signature_sources,
  public.signature_imports,
  public.finiquitos,
  public.audit_logs
restart identity;

commit;

-- 3) Comprobación: todo en 0, salvo los usuarios
select 'tramites' as tabla, count(*) from public.tramites
union all select 'firmantes', count(*) from public.tramite_signers
union all select 'documentos', count(*) from public.tramite_documents
union all select 'historial', count(*) from public.tramite_events
union all select 'pagos', count(*) from public.payments
union all select 'recordatorios', count(*) from public.reminders
union all select 'finiquitos', count(*) from public.finiquitos
union all select 'importaciones de firmas', count(*) from public.signature_imports
union all select 'fuentes de firmas', count(*) from public.signature_sources
union all select 'actividad reciente', count(*) from public.audit_logs
union all select 'usuarios (se mantienen)', count(*) from public.profiles;

-- 4) ARCHIVOS: Supabase no permite borrarlos por SQL.
--    Supabase → Storage → bucket "tramites" → seleccionar todo → Delete.
--    Repetir con el bucket "finiquitos".
