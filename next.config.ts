import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
];

const nextConfig: NextConfig = {
  // Cache Components se desactiva: la app es un panel privado con datos por usuario
  // (todo dinámico) y el modo <Activity> mantendría montados diálogos y vistas ocultas.
  cacheComponents: false,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // El sitio público es de una sola página: las rutas antiguas llevan a su sección.
  async redirects() {
    return [
      { source: "/servicios", destination: "/#servicios", permanent: false },
      { source: "/contacto", destination: "/#contacto", permanent: false },
      // Módulo retirado del portal.
      { source: "/finiquitos", destination: "/dashboard", permanent: false },
      {
        source: "/como-funciona",
        destination: "/#servicios",
        permanent: false,
      },
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
