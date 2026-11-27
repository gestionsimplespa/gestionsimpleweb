/**
 * Configuración pública de Supabase. Solo se usan la URL del proyecto y la clave
 * pública (anon / publishable). La service_role key NUNCA debe ir en el frontend.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const BUCKET_FINIQUITOS = "finiquitos";
export const BUCKET_EXCEL = "firmas-excel";
