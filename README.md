# GESIMPLE

Aplicación web de gestión documental y administrativa. Módulos iniciales:

- **Trámites notariales** (Manual de Protocolos v1.2): ficha de ingreso, código único GS-AÑO-NNNN, los 18 estados con sus
  reglas, firmantes con control de firma y huella, documentos, historial inalterable y aviso por correo al cliente.
- **Dashboard**: indicadores calculados con los datos almacenados (finiquitos, trabajadores, documentos, registros de firma) y actividad reciente.
- **Finiquitos**: registro manual (nombre, RUT validado, archivo escaneado PDF/JPG/PNG), almacenamiento privado, visor integrado (PDF con páginas y zoom; imágenes con zoom), descarga, edición, eliminación con confirmación, búsqueda por nombre y RUT, filtro por fecha, orden y paginación.
- **Registro de firmas**: importación de Excel (.xlsx/.xls) con cualquier estructura de columnas, selección de hoja, detección de encabezados, vista previa con filas vacías y errores de lectura, confirmación explícita, tabla dinámica (búsqueda, filtro por columna, orden, paginación, desplazamiento horizontal), historial y respaldo del archivo original.

## Tecnologías

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS 4 · shadcn/ui (Base UI) · Lucide · Supabase (PostgreSQL, Auth, Storage) · SheetJS · pdf.js.

## Puesta en marcha

```bash
npm install
cp .env.example .env.local   # complete con los datos de Supabase
npm run dev                  # http://localhost:3000
```

Producción: `npm run build && npm start`.

### Modo local (sin Supabase)

Si `.env.local` no define las variables de Supabase, la aplicación funciona en **modo local**: los datos se guardan
únicamente en el navegador (IndexedDB), sin autenticación ni respaldo en servidor. Un aviso permanente lo indica en
pantalla. Sirve para revisar la aplicación, **no para uso real**.

## Configuración de Supabase (uso real)

1. Cree un proyecto en [supabase.com](https://supabase.com).
2. En **SQL Editor**, ejecute en orden los archivos de `supabase/migrations/`:
   `20261126000000_gesimple_init.sql`, `20261127000000_signature_row_links.sql` (vínculos de celdas, p. ej. CI → Google Drive)
   y `20261128000000_signature_sources.sql` (sincronización automática con Google Drive).
   El primero:
   Crea las tablas `profiles`, `finiquitos`, `signature_imports`, `signature_import_rows` y `audit_logs`, las políticas RLS,
   los triggers de auditoría y los buckets **privados** `finiquitos` y `firmas-excel` con sus políticas.
   (Con Supabase CLI: `supabase link` y `supabase db push`.)
3. En **Authentication → Sign In / Providers → Email**, desactive *Allow new users to sign up*: las cuentas las crea el administrador.
4. Cree los usuarios en **Authentication → Users → Add user** (correo + contraseña). Opcionalmente, indique el nombre en
   *User Metadata* como `{"full_name": "Nombre Apellido"}`. **El primer usuario creado queda como administrador**; los demás, como operadores.
   Para cambiar un rol: `update public.profiles set role = 'admin' where email = 'correo@empresa.cl';`
5. En **Authentication → URL Configuration**, defina *Site URL* (ej. `https://gesimple.suempresa.cl`) y agregue
   `https://<su-dominio>/auth/callback` en *Redirect URLs* (necesario para recuperar la contraseña).
6. En **Project Settings → API** copie la URL y la clave **anon / publishable** en `.env.local`:

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   ```

   **Nunca** use la `service_role` key en esta aplicación.

7. Reinicie `npm run dev` (o vuelva a compilar). Desde ese momento se exige inicio de sesión.

## Trámites notariales

Aplica la migración `supabase/migrations/20261202000000_tramites.sql` (SQL Editor). Solo agrega tablas y funciones nuevas;
no modifica las existentes.

- **Código GS-AÑO-NNNN**: lo genera la base de datos al registrar la solicitud. El correlativo se reinicia cada año
  (horario de Chile) y nunca se reutiliza: los trámites no se eliminan, se anulan con el estado 18.
- **Estados**: solo cambian mediante `change_tramite_status`, que valida las reglas de la Sección IV del manual:
  - antecedentes completos antes de pasar a redacción o a la consulta notarial;
  - con documento propio, del estado 2 al 5 (sin 3 y 4);
  - los firmantes registrados y con videollamada coordinada antes del 8;
  - todos con firma y huella antes del 9 y del 10;
  - el estado 18 exige motivo, y si es "observado" también el estado de regreso;
  - un trámite rechazado, anulado o cerrado (17) no se reactiva.
- **Historial** (`tramite_events`): fecha, hora, usuario y observación de cada cambio; nadie puede modificarlo.
- **Documentos**: bucket privado `tramites` (PDF, JPG, PNG, Word .docx; máx. 20 MB). Solo un administrador puede eliminarlos.

### Aviso por correo al cliente

Se envía con [Resend](https://resend.com) desde el servidor (`/api/tramites/notificar`). En Vercel → Settings →
Environment Variables agregue:

```
RESEND_API_KEY=re_...                         # clave de Resend (secreta, solo servidor)
EMAIL_FROM=GESIMPLE <avisos@su-dominio.cl>    # remitente de un dominio verificado en Resend
EMAIL_REPLY_TO=contacto@su-dominio.cl         # opcional: donde llegan las respuestas del cliente
```

Sin estas variables los estados se cambian igual. El historial deja registrado que el correo no se envió.

## Registro de firmas sincronizado con Google Drive

En **Registro de firmas → Conectar archivo de Drive** se pega el enlace del Excel (o de una hoja de Google Sheets), se
elige la hoja y la fila de encabezados y se confirma. Desde entonces:

- Mientras GESIMPLE esté abierto en algún navegador, el archivo se revisa cada 5 minutos (y al volver a la pestaña).
  También existe el botón **Sincronizar ahora**.
- Solo si cambia el contenido de la hoja configurada (encabezados, valores o vínculos) se crea una **versión nueva**;
  la tabla vigente se actualiza sola y las versiones anteriores quedan en el historial con su Excel original.
- Varios usuarios abiertos a la vez no generan versiones duplicadas (la base de datos reserva cada cambio).
- Requisito: el archivo debe estar compartido en Drive como **“Cualquier persona con el vínculo” (Lector)**. Esto
  implica que cualquiera que obtenga el enlace puede ver los datos; la descarga la hace el servidor de GESIMPLE
  (`/api/drive/[id]`), que exige sesión iniciada y solo contacta dominios de Google.
- Para que se actualice aunque nadie tenga la aplicación abierta, se debe publicar la app en un servidor y programar
  una tarea (por ejemplo Supabase Cron o un cron del hosting) que ejecute la sincronización.

## Seguridad

- Todas las rutas privadas exigen sesión (`src/proxy.ts`) y la protección efectiva de los datos la aplica **RLS** en PostgreSQL.
- Documentos y Excel en buckets **privados**: se descargan con la sesión del usuario; no existen enlaces públicos.
- Archivos validados por extensión, tamaño (20 MB documentos / 15 MB Excel) y firma binaria; el bucket restringe además los tipos MIME.
- El RUT se valida (módulo 11) en el navegador y también en la base de datos (`rut_valido`).
- Campos de trazabilidad (usuario, fecha de carga, archivo) los asigna la base de datos y no pueden modificarse.
- `audit_logs` registra altas, ediciones, eliminaciones, importaciones, visualizaciones y descargas; no admite modificaciones.
- Eliminar: el autor del registro o un administrador, siempre con confirmación previa.

## Paleta (referencia visual)

| Uso | HEX |
|---|---|
| Barra lateral | `#7B5D49` (degradado `#826450` → `#6E5241`) |
| Ítem activo del menú | `#EDE1D5` / texto `#3B2A1F` |
| Fondo principal | `#F1EFEC` |
| Encabezado | `#F7F5F2` |
| Tarjetas | `#FBFAF8`, borde `#DDD5CC` |
| Botón principal | `#7A5743` (hover `#694A38`) |
| Beige de avisos y etiquetas | `#EBDDCF` |
| Títulos | `#4B382B` (Cormorant Garamond) |
| Texto | `#2E241E` / `#6F6259` (Jost) |

Definida como variables CSS en `src/app/globals.css`.

## Estructura

```
src/
  app/(app)/            Rutas privadas: dashboard, finiquitos, firmas, firmas/[id], cuenta
  app/login, app/auth/  Inicio de sesión y callback de recuperación de contraseña
  components/           Diseño (layout, brand), módulos y componentes ui (shadcn)
  lib/data/             Repositorios: Supabase (real) y local (IndexedDB)
  lib/excel.ts          Lectura flexible de Excel
  lib/rut.ts, files.ts  Validación de RUT y archivos
  proxy.ts              Protección de rutas / refresco de sesión
supabase/migrations/    Esquema, RLS, Storage y auditoría
```
