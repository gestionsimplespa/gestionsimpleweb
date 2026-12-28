import type { Metadata } from "next";
import { LegalPage } from "@/components/sitio/legal-page";
import { PRIVACIDAD } from "@/lib/legal";

export const metadata: Metadata = { title: "Política de privacidad" };

export default function Page() {
  return (
    <LegalPage title="Política de privacidad">
      <p className="updated">Última actualización: {PRIVACIDAD.fecha}</p>

      <div className="summary"><strong>En resumen:</strong> usamos tus datos solo para gestionar tu trámite y mantenerte informado. Los compartimos únicamente con quienes intervienen en él (notaría, mensajería y nuestros proveedores tecnológicos), no los vendemos ni los usamos para publicidad de terceros, y puedes pedirnos en cualquier momento acceder a ellos, corregirlos o eliminarlos.</div>

      <h2>1. Quién es responsable de tus datos</h2>
      <p>El responsable del tratamiento es Javiera Rivera, RUT 20.223.152-7, con domicilio en Avenida Departamental 3175, Cerrillos, Región Metropolitana, que opera bajo el nombre GESIMPLE (en adelante, «GESIMPLE»).</p>
      <p>Contacto para temas de privacidad: <a href="mailto:gestionsimple.spa@gmail.com">gestionsimple.spa@gmail.com</a> · +56 9 2007 5810.</p>

      <h2>2. Qué datos tratamos</h2>
      <table>
      <tbody>
      <tr><th>Tipo de dato</th><th>Ejemplos</th></tr>
      <tr><td>Identificación</td><td>Nombre, RUT, domicilio y comuna de retiro de documentos.</td></tr>
      <tr><td>Contacto</td><td>Correo electrónico y teléfono.</td></tr>
      <tr><td>Datos del trámite</td><td>Tipo de documento, antecedentes que nos entregas, borradores, documentos firmados y comprobantes.</td></tr>
      <tr><td>Datos de otros firmantes</td><td>Nombre, RUT y contacto de las personas que firman contigo, que tú o ellas nos entregan.</td></tr>
      <tr><td>Agenda</td><td>Fecha, hora y enlace de las videollamadas con la notaría.</td></tr>
      <tr><td>Pagos</td><td>Monto, fecha y medio de pago. No almacenamos números de tarjeta.</td></tr>
      <tr><td>Dato sensible: huella dactilar</td><td>La huella del pulgar derecho que se estampa en el documento físico, a solicitud de la notaría.</td></tr>
      </tbody>
      </table>
      <p>Pedimos solo los antecedentes necesarios para prestar el servicio.</p>

      <h2>3. Para qué los usamos</h2>
      <ul>
      <li>Recibir, evaluar, cotizar y gestionar tu trámite.</li>
      <li>Redactar y preparar los documentos que nos solicites.</li>
      <li>Coordinar la videollamada, el retiro de documentos y la gestión con la notaría.</li>
      <li>Informarte por correo o WhatsApp el estado de tu trámite, con su código de seguimiento.</li>
      <li>Emitir boletas o facturas y cumplir obligaciones legales y tributarias.</li>
      <li>Atender tus consultas, reclamos y solicitudes.</li>
      </ul>
      <p>No usamos tus datos para otros fines ni los vendemos. Si alguna vez quisiéramos enviarte promociones, te pediremos autorización y podrás darte de baja en cualquier momento.</p>

      <h2>4. Base legal</h2>
      <ul>
      <li><strong>Ejecución del servicio</strong> que nos solicitas, y las gestiones previas a contratarlo (por ejemplo, la cotización).</li>
      <li><strong>Cumplimiento de obligaciones legales</strong>, como las tributarias.</li>
      <li><strong>Tu consentimiento expreso</strong> para el tratamiento de la huella dactilar, que es un dato sensible. Puedes retirarlo, pero sin él no es posible completar los trámites que la notaría exige firmar con huella.</li>
      </ul>

      <h2>5. Con quién los compartimos</h2>
      <ul>
      <li><strong>Notarías colaboradoras</strong>, que verifican identidad y voluntad y autorizan las firmas.</li>
      <li><strong>Empresas de mensajería</strong>, para retirar y trasladar documentos originales, bajo obligaciones de confidencialidad.</li>
      <li><strong>Proveedores tecnológicos</strong> que alojan o procesan la información por cuenta nuestra y solo según nuestras instrucciones: Supabase (base de datos y archivos), Vercel (alojamiento del sitio), Resend (envío de correos) y Google (planillas).</li>
      <li><strong>Autoridades</strong>, cuando la ley lo exija.</li>
      </ul>

      <h2>6. Transferencia internacional</h2>
      <p>Algunos de estos proveedores almacenan o procesan datos en servidores fuera de Chile, principalmente en Estados Unidos y Brasil. Trabajamos con proveedores que ofrecen garantías contractuales y de seguridad adecuadas para proteger tu información.</p>

      <h2>7. Cuánto tiempo los conservamos</h2>
      <p>Conservamos tus datos mientras dure tu trámite y, después, solo durante el tiempo necesario para cumplir obligaciones legales y tributarias, y para atender eventuales reclamos. Cumplidos esos plazos, los eliminamos o anonimizamos de forma segura. Las notarías conservan sus propios registros según sus obligaciones legales.</p>

      <h2>8. Cómo protegemos tu información</h2>
      <ul>
      <li>Acceso a nuestro sistema solo para personal autorizado, con usuario y contraseña personales.</li>
      <li>Permisos definidos en la base de datos y archivos guardados en almacenamiento privado.</li>
      <li>Conexiones cifradas (HTTPS).</li>
      <li>Registro de cada acción realizada sobre un trámite, con usuario y fecha.</li>
      <li>Acuerdos de confidencialidad con el equipo y los proveedores.</li>
      </ul>
      <p>Si ocurriera un incidente que afecte tus datos, lo informaremos a la autoridad y, cuando corresponda, a ti, conforme a la ley.</p>

      <h2>9. Tus derechos</h2>
      <p>Puedes ejercer en cualquier momento tus derechos de <strong>acceso, rectificación, supresión, oposición, portabilidad y bloqueo</strong> de tus datos personales, y retirar tu consentimiento.</p>
      <p>Para hacerlo, escríbenos a <a href="mailto:gestionsimple.spa@gmail.com">gestionsimple.spa@gmail.com</a> indicando tu nombre, RUT y, si lo tienes, tu código de seguimiento (GS-AÑO-NNNN). Responderemos dentro de los plazos legales. Si no quedas conforme, puedes reclamar ante la Agencia de Protección de Datos Personales.</p>

      <h2>10. Cookies</h2>
      <p>Nuestras páginas públicas (servicios, esta política y los términos) <strong>no usan cookies ni herramientas de seguimiento</strong>. El sistema interno del equipo usa solo cookies técnicas, necesarias para mantener la sesión iniciada. Si en el futuro incorporamos herramientas de medición, lo informaremos aquí y pediremos tu consentimiento cuando corresponda.</p>

      <h2>11. Menores de edad</h2>
      <p>Nuestros servicios están dirigidos a personas mayores de edad y empresas. Los trámites en que intervengan menores se gestionan con sus representantes legales.</p>

      <h2>12. Cambios a esta política</h2>
      <p>Podemos actualizar esta política para reflejar cambios legales o en nuestros servicios. Publicaremos aquí la versión vigente con su fecha de actualización.</p>

      <p>Esta política se rige por la legislación chilena, en particular la Ley N.º 19.628 sobre protección de datos personales, modificada por la Ley N.º 21.719.</p>
    </LegalPage>
  );
}
