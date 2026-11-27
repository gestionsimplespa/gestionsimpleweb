import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/supabase/config";
import { MAX_EXCEL_BYTES } from "@/lib/files";

/**
 * Descarga un archivo Excel de Google Drive compartido como "cualquier persona con el vínculo".
 * El navegador no puede hacerlo directamente (Google no permite CORS), por eso pasa por el servidor.
 * Solo acepta IDs de archivos de Drive, solo contacta dominios de Google y exige sesión iniciada.
 */
const ID_RE = /^[A-Za-z0-9_-]{20,100}$/;
const GOOGLE_HOSTS = /(^|\.)(google\.com|googleusercontent\.com)$/;

function fail(status: number, error: string) {
  return NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

function isExcel(buf: Uint8Array) {
  const zip = buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
  const ole = buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0;
  return zip || ole;
}

function fileNameFrom(disposition: string | null): string | null {
  if (!disposition) return null;
  const star = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
  if (star) {
    try {
      return decodeURIComponent(star[1].trim());
    } catch {}
  }
  const plain = /filename="?([^";]+)"?/i.exec(disposition);
  return plain ? plain[1].trim() : null;
}

async function tryDownload(url: string): Promise<{ bytes: Uint8Array; name: string | null } | null> {
  const res = await fetch(url, {
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(25_000),
    headers: { "User-Agent": "GESIMPLE-Sync/1.0" },
  });
  const finalHost = new URL(res.url).hostname;
  if (!res.ok || !GOOGLE_HOSTS.test(finalHost)) return null;
  const type = res.headers.get("content-type") ?? "";
  if (type.includes("text/html")) return null; // página de inicio de sesión o de error: el archivo no es público
  const declared = Number(res.headers.get("content-length") ?? 0);
  if (declared > MAX_EXCEL_BYTES) throw new Error("too-big");
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.byteLength > MAX_EXCEL_BYTES) throw new Error("too-big");
  if (!isExcel(bytes)) return null;
  return { bytes, name: fileNameFrom(res.headers.get("content-disposition")) };
}

export async function GET(_request: NextRequest, ctx: RouteContext<"/api/drive/[fileId]">) {
  const { fileId } = await ctx.params;
  if (!ID_RE.test(fileId)) return fail(400, "El identificador del archivo de Drive no es válido.");

  if (isSupabaseConfigured) {
    const cookieStore = await cookies();
    const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} },
    });
    const { data } = await supabase.auth.getUser();
    if (!data.user) return fail(401, "Debe iniciar sesión.");
  }

  try {
    // 1) Archivo Office (.xlsx/.xls) guardado en Drive. 2) Hoja nativa de Google Sheets exportada como .xlsx.
    const result =
      (await tryDownload(`https://drive.google.com/uc?export=download&id=${fileId}`)) ??
      (await tryDownload(`https://docs.google.com/spreadsheets/d/${fileId}/export?format=xlsx`));
    if (!result) {
      return fail(
        403,
        "No fue posible descargar el archivo. Verifique en Google Drive que esté compartido como “Cualquier persona con el vínculo” y que sea un Excel o una hoja de cálculo.",
      );
    }
    return new NextResponse(Buffer.from(result.bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/octet-stream",
        "Cache-Control": "no-store",
        "X-File-Name": encodeURIComponent(result.name ?? "registro-drive.xlsx"),
      },
    });
  } catch (e) {
    if (e instanceof Error && e.message === "too-big") return fail(413, "El archivo de Drive supera el máximo de 15 MB.");
    return fail(502, "Google Drive no respondió. Intente nuevamente en unos minutos.");
  }
}
