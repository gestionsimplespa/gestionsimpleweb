import type { Metadata } from "next";
import { LegalPage } from "@/components/sitio/legal-page";
import { TERMINOS } from "@/lib/legal";

export const metadata: Metadata = { title: "Términos y condiciones" };

export default function Page() {
  return (
    <LegalPage title="Términos y condiciones">
      <p className="updated">Última actualización: {TERMINOS.fecha}</p>

      <div className="summary"><strong>En resumen:</strong> GESIMPLE gestiona, redacta y coordina tus trámites notariales para que no tengas que ir en persona. No somos una notaría: la autorización de firmas la realiza siempre el notario. Antes de empezar te informamos el precio, separando nuestros honorarios de los gastos de terceros.</div>

      <h2>1. Quiénes somos</h2>
      <p>Estos términos regulan los servicios prestados por Javiera Rivera, RUT 20.223.152-7, con domicilio en Avenida Departamental 3175, Cerrillos, Región Metropolitana, bajo el nombre GESIMPLE. Contacto: <a href="mailto:gestionsimple.spa@gmail.com">gestionsimple.spa@gmail.com</a> · +56 9 2007 5810.</p>
      <p>Al solicitar una cotización o contratar el servicio, aceptas estos términos.</p>

      <h2>2. Qué incluye el servicio</h2>
      <p>GESIMPLE es un servicio de gestión y coordinación administrativa de documentos privados que requieren autorización notarial de firma. Puede comprender:</p>
      <ul>
      <li>Recepción y revisión administrativa de tu solicitud y antecedentes.</li>
      <li>Redacción y preparación de documentos privados, con la información e instrucciones que nos entregues.</li>
      <li>Coordinación de la videollamada ante notario, cuando la notaría la admita.</li>
      <li>Retiro y traslado de documentos originales mediante empresas de mensajería.</li>
      <li>Coordinación con notarías colaboradoras y gestión del documento electrónico con firma electrónica avanzada del notario, cuando corresponda.</li>
      <li>Seguimiento del trámite y entrega digital del documento final.</li>
      </ul>
      <p>La cobertura inicial es Lo Barnechea y la Región Metropolitana.</p>

      <h2>3. Qué no incluye</h2>
      <p>GESIMPLE <strong>no es una notaría, ni un organismo público, ni un estudio jurídico</strong>. Por eso no:</p>
      <ul>
      <li>autoriza firmas, certifica identidades, legaliza documentos ni emite certificaciones notariales;</li>
      <li>utiliza la firma electrónica avanzada del notario;</li>
      <li>gestiona escrituras públicas ni actuaciones que por ley no puedan realizarse con este procedimiento;</li>
      <li>garantiza que un tercero acepte jurídicamente un documento.</li>
      </ul>
      <p>Todas las actuaciones propias de la función notarial las realiza exclusivamente el notario, quien puede rechazar o suspender una actuación. Si un documento requiere asesoría jurídica especializada, te recomendaremos acudir a un profesional competente.</p>

      <h2>4. Tus responsabilidades</h2>
      <ul>
      <li>Entregar información y antecedentes correctos, completos y vigentes.</li>
      <li>Revisar y aprobar el documento antes de firmarlo, verificando la exactitud de tus datos y declaraciones.</li>
      <li>Estar disponible en la fecha y hora acordadas para la videollamada.</li>
      <li>Firmar de forma manuscrita y estampar la huella del pulgar derecho cuando la notaría lo requiera, siguiendo sus instrucciones.</li>
      <li>Mantener datos de contacto válidos y revisar el documento electrónico que recibas.</li>
      </ul>

      <h2>5. Cotización, precios y pagos</h2>
      <p>Antes de iniciar el trámite te enviaremos una cotización con el precio, los plazos estimados y las condiciones. La cotización separa:</p>
      <ul>
      <li>los <strong>honorarios de GESIMPLE</strong> (redacción, gestión y coordinación, retiro y traslado, servicio prioritario u otros servicios que pidas), y</li>
      <li>los <strong>derechos notariales y gastos de terceros</strong>, que se informan aparte.</li>
      </ul>
      <p>El trámite se habilita para coordinar la videollamada una vez aceptada la cotización y confirmado el pago. Emitiremos el documento tributario que corresponda.</p>

      <h2>6. Modalidades y plazos</h2>
      <ul>
      <li><strong>GESIMPLE Prioritario:</strong> para solicitudes que requieren procesamiento y entrega digital el mismo día, sujeto a la disponibilidad de la notaría y de la mensajería.</li>
      <li><strong>GESIMPLE Programado:</strong> para solicitudes coordinadas con anticipación, según el calendario confirmado.</li>
      </ul>
      <p>Los plazos son estimados. La entrega el mismo día no es una garantía automática: depende de la aceptación de la notaría, sus horarios, la recepción del original y la capacidad de procesamiento. Si un plazo cambia, te informaremos el nuevo plazo estimado.</p>

      <h2>7. Seguimiento</h2>
      <p>Cada trámite recibe un código de seguimiento (GS-AÑO-NNNN). Te informaremos por correo o WhatsApp los cambios de estado relevantes, incluyendo si el trámite queda observado, en pausa o es rechazado por la notaría.</p>

      <h2>8. Desistimiento y reembolsos</h2>
      <p>Puedes desistir del trámite avisándonos por escrito. En ese caso te devolveremos lo pagado, descontando los servicios ya prestados (por ejemplo, una redacción ya entregada) y los gastos de terceros ya incurridos, como derechos notariales o despachos realizados. Si el trámite no puede completarse por una causa atribuible a GESIMPLE, te devolveremos los honorarios correspondientes a la parte no prestada.</p>

      <h2>9. Responsabilidad</h2>
      <p>GESIMPLE responde por la correcta gestión y coordinación de los servicios que presta. No responde por las decisiones del notario, por el rechazo de un documento por parte de terceros, ni por errores derivados de información incorrecta entregada por el cliente. Las empresas de mensajería responden por la pérdida, daño o extravío de documentos según sus propios contratos, y GESIMPLE te apoyará en la gestión del reclamo.</p>

      <h2>10. Datos personales y confidencialidad</h2>
      <p>Tratamos tus datos de forma confidencial y según nuestra <a href="/privacidad">Política de privacidad</a>.</p>

      <h2>11. Reclamos</h2>
      <p>Puedes enviarnos consultas o reclamos a <a href="mailto:gestionsimple.spa@gmail.com">gestionsimple.spa@gmail.com</a> indicando tu código de seguimiento. Los revisaremos y responderemos dentro del plazo informado. También puedes acudir al Servicio Nacional del Consumidor (SERNAC).</p>

      <h2>12. Cambios y ley aplicable</h2>
      <p>Podemos actualizar estos términos; la versión vigente estará siempre publicada en esta página. Un trámite ya contratado se rige por los términos vigentes al momento de aceptar la cotización. Estos términos se rigen por las leyes de la República de Chile, incluida la Ley N.º 19.496 sobre protección de los derechos de los consumidores.</p>
    </LegalPage>
  );
}
