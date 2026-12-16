// Zona de Esportes (Fitness + academias): um app Next próprio, montado (e, depois da PF10, publicado)
// à parte do site principal.
//
// Por quê: Fitness (~10 mil linhas de front) pesa no build do principal. Mesmo molde da zona
// politica/ (separação PF7): sem `basePath`, porque as páginas desta zona (só aqui desde a PF11;
// antes em app/(header-only)/{esportes,academias,academia}/*) usam <Link href="/esportes/...">,
// "/academias/..." e "/academia/..."; com basePath esses links quebrariam. Então as rotas moram em
// app/{esportes,academias,academia}/* com o mesmo endereço de hoje e só os arquivos do Next saem
// por `assetPrefix` "/esportes-static" (padrão de multi-zones da documentação do Next).
//
// Como continua parecendo um site só: o principal repassa `/esportes`, `/academias`, `/academia`
// (com e sem subcaminho) e `/esportes-static/*` para cá (rewrite beforeFiles em next.config.mjs da
// raiz, env ESPORTES_ORIGIN). Sem a env essas rotas dão 404 no principal (as páginas só existem aqui). Mesmo
// domínio: login (localStorage), `/api/*`, `/_next/image` e os arquivos de public/ seguem saindo
// do principal.
//
// Código compartilhado: alias `@/` = raiz do repositório (tsconfig desta pasta) e os mesmos
// node_modules. Montar: `npm run build:esportes`; rodar: `npm run start:esportes` (porta 3003).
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
  enablePrerenderSourceMaps: false,
  assetPrefix: "/esportes-static",
  turbopack: { root: raiz },
  outputFileTracingRoot: raiz,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }]
  },
  // Quem entra pela raiz da zona cai no feed de esportes.
  async redirects() {
    return [{ source: "/", destination: "/esportes", permanent: false }]
  },
  experimental: {
    optimizePackageImports: ["framer-motion", "date-fns", "lucide-react"],
    // Mapas de código só servem para depurar; no build custam memória.
    serverSourceMaps: false,
    turbopackSourceMaps: false,
    turbopackInputSourceMaps: false,
    // Mesmo motivo do principal e da zonas mundo/ e politica/: o cache em disco restaurado estourava a memória.
    turbopackFileSystemCacheForBuild: false,
  },
  compiler: {
    removeConsole: process.env.NODE_ENV === "production" ? { exclude: ["error"] } : false,
  },
  // Igual ao principal: <Image> daqui monta a URL /_next/image, que é servida pelo principal.
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 2678400,
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com", pathname: "/**" },
      { protocol: "https", hostname: "*.r2.dev", pathname: "/**" },
      { protocol: "https", hostname: "pub-3b9774a0af714847979058ea5677a840.r2.dev", pathname: "/**" },
    ],
  },
}

export default nextConfig
