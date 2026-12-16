/** @type {import('next').NextConfig} */

const nextConfig = {
  // NEXT_DIST_DIR permite um build de teste sem quebrar o `npm run dev` aberto.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },

  // Sem Cache-Control global: o Next já marca /_next/static como imutável, e
  // cada rota de API define o seu. Um valor global deixaria páginas antigas
  // presas no navegador e tornaria pública a resposta de /api/auth/verify.
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
