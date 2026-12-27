import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Fotos del escaparate, guardadas en Supabase Storage del ERP
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/escaparate/**" },
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/productos/**" },
    ],
  },
  async redirects() {
    return [
      // La invitación del 29 de octubre ya no existe. Las urls antiguas vuelven al inicio.
      { source: "/invitacion", destination: "/", statusCode: 301 },
      { source: "/invitacion/enlaces", destination: "/", statusCode: 301 },
      { source: "/invitacion.html", destination: "/", statusCode: 301 },
      { source: "/generar-enlaces.html", destination: "/", statusCode: 301 },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
