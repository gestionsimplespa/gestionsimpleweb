import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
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
  async rewrites() {
    // Páginas públicas (HTML estático en public/).
    return [
      { source: "/servicios", destination: "/servicios.html" },
      { source: "/privacidad", destination: "/privacidad.html" },
      { source: "/terminos", destination: "/terminos.html" },
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
