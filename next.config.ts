import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    // Fotos del escaparate, guardadas en Supabase Storage del ERP
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/escaparate/**" },
    ],
  },
  async rewrites() {
    return [
      // Invitación de la inauguración (HTML estático en public/)
      { source: "/invitacion", destination: "/invitacion.html" },
      { source: "/invitacion/enlaces", destination: "/generar-enlaces.html" },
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
