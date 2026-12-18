import "./legal.css";

/** Marco de las páginas legales (privacidad, términos): título y estilos de texto largo. */
export function LegalPage({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <article className="legal-doc mx-auto max-w-3xl px-5 pt-12 pb-16 sm:pt-16">
      <h1>{title}</h1>
      {children}
    </article>
  );
}
