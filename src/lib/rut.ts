/** Utilidades para RUT chileno (módulo 11). */

/** Deja solo dígitos y K mayúscula. */
export function cleanRut(value: string): string {
  return value.replace(/[^0-9kK]/g, "").toUpperCase();
}

export function computeDv(body: string): string {
  let sum = 0;
  let mul = 2;
  for (let i = body.length - 1; i >= 0; i--) {
    sum += Number(body[i]) * mul;
    mul = mul === 7 ? 2 : mul + 1;
  }
  const r = 11 - (sum % 11);
  if (r === 11) return "0";
  if (r === 10) return "K";
  return String(r);
}

/** Valida formato y dígito verificador. Acepta con o sin puntos/guion. */
export function validateRut(value: string): boolean {
  const c = cleanRut(value);
  if (c.length < 8 || c.length > 9) return false;
  const body = c.slice(0, -1);
  const dv = c.slice(-1);
  if (!/^\d{7,8}$/.test(body) || /^0/.test(body)) return false;
  return computeDv(body) === dv;
}

/** Forma canónica para almacenar: 12345678-5 */
export function normalizeRut(value: string): string {
  const c = cleanRut(value);
  return `${c.slice(0, -1)}-${c.slice(-1)}`;
}

/** Forma de despliegue: 12.345.678-5 */
export function formatRut(value: string): string {
  const c = cleanRut(value);
  if (c.length < 2) return c;
  const body = c.slice(0, -1).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${body}-${c.slice(-1)}`;
}

/** ¿El texto parece una búsqueda por RUT? (solo dígitos, puntos, guion y K) */
export function looksLikeRut(value: string): boolean {
  const v = value.trim();
  return v.length >= 3 && /^[0-9.\-kK\s]+$/.test(v) && /\d{3}/.test(v);
}
