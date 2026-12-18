// Zona do Meu Mundo 3D: um app Next próprio, montado e publicado à parte do site principal.
//
// Por quê: o jogo é quase metade do código e, junto com o resto, levava o build da Vercel ao
// limite de memória. Medido na mesma versão (2026-12-15): tirar o jogo do build principal baixou
// o pico de 6,2 para 4,4 GB.
//
// Como continua parecendo um site só: `basePath` "/meu-mundo" e o site principal repassa
// `/meu-mundo/*` para cá (rewrite em next.config.mjs da raiz, env MEU_MUNDO_ORIGIN). Mesmo domínio,
// então o login (localStorage), o chat (socket do backend) e o `/api/*` seguem iguais.
// Os arquivos estáticos de `public/meu-mundo/*` continuam servidos pelo site principal: o
// rewrite de lá só vale para o que não é arquivo.
//
// Código compartilhado: o app usa a raiz do repositório pelo alias `@/` (tsconfig desta pasta)
// e os mesmos node_modules. Montar: `npm run build:mundo`; rodar: `npm run start:mundo`.
import path from "node:path"
import { fileURLToPath } from "node:url"

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(), payment=()" },
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Fora do experimental desde o Next 16 (o log da Vercel avisou).
  enablePrerenderSourceMaps: false,
  basePath: "/meu-mundo",
  turbopack: { root: raiz },
  outputFileTracingRoot: raiz,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }]
  },
  experimental: {
    optimizePackageImports: ["framer-motion", "date-fns", "lucide-react"],
    // Mapas de código só servem para depurar; no build custam memória (~9% do pico, medido).
    serverSourceMaps: false,
    turbopackSourceMaps: false,
    turbopackInputSourceMaps: false,
    // Sem o cache em disco do Turbopack no build: a Vercel restaura o de builds anteriores e,
    // desde 14/12, todo build com ele ficava 20+ min compilando até estourar os 8 GB.
    turbopackFileSystemCacheForBuild: false,
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === "production" ? { exclude: ["error"] } : false,
  },
}

export default nextConfig
