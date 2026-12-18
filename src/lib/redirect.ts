/**
 * Valida el destino interno al que se vuelve tras iniciar sesión (parámetro `next`).
 * Solo acepta rutas del propio sitio: rechaza "//otro.com", "/\otro.com" (los navegadores
 * tratan "\" como "/") y caracteres de control, que permitirían redirigir a un sitio externo.
 */
export function destinoSeguro(v: string | null | undefined, porDefecto = "/dashboard"): string {
  if (!v || !v.startsWith("/") || v.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(v)) return porDefecto;
  try {
    const base = "https://gesimple.invalid";
    const url = new URL(v, base);
    const ruta = `${url.pathname}${url.search}${url.hash}`;
    // Tras normalizar ("/..//otro.com" → "//otro.com") se vuelve a comprobar.
    return url.origin === base && !ruta.startsWith("//") ? ruta : porDefecto;
  } catch {
    return porDefecto;
  }
}
