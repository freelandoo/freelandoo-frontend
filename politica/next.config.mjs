// Zona da Política: um app Next próprio, montado (e, depois da PF10, publicado) à parte do site principal.
//
// Por quê: a Política (hoje Brasil de Todos) pesa no build do principal. Mesmo molde
// da zona mundo/, com UMA diferença de propósito: aqui não há `basePath`. As páginas desta zona
// (só aqui desde a PF11; antes moravam em app/(header-only)/politica/*) usam <Link href="/politica/...">
// e router.push("/politica/..."); com basePath "/politica" esses links virariam
// "/politica/politica/...". Então as rotas moram em app/politica/* e só os arquivos do Next saem por
// `assetPrefix` "/politica-static" (o padrão de multi-zones da documentação do Next).
//
// Como continua parecendo um site só: o principal repassa `/politica`, `/politica/*` e
// `/politica-static/*` para cá (rewrite beforeFiles em next.config.mjs da raiz, env POLITICA_ORIGIN).
// Sem a env essas rotas dão 404 no principal (as páginas só existem aqui). Mesmo domínio: login
// (localStorage), `/api/*`, `/_next/image` e os arquivos de public/ (ícones) seguem
// saindo do principal.
//
// Código compartilhado: alias `@/` = raiz do repositório (tsconfig desta pasta) e os mesmos
// node_modules. Montar: `npm run build:politica`; rodar: `npm run start:politica` (porta 3002).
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
  assetPrefix: "/politica-static",
  turbopack: { root: raiz },
  outputFileTracingRoot: raiz,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }]
  },
  // Quem fora daqui entra em /politica sem nada depois (ou pela raiz da zona) cai no portal.
  async redirects() {
    return [
      { source: "/", destination: "/politica", permanent: false },
      // O simulador saiu do produto: link antigo cai na comunidade.
      { source: "/politica/simulador", destination: "/politica", permanent: false },
      { source: "/politica/simulador/:path*", destination: "/politica", permanent: false },
    ]
  },
  experimental: {
    optimizePackageImports: ["framer-motion", "date-fns", "lucide-react"],
    // Mapas de código só servem para depurar; no build custam memória.
    serverSourceMaps: false,
    turbopackSourceMaps: false,
    turbopackInputSourceMaps: false,
    // Mesmo motivo do principal e da zona mundo/: o cache em disco restaurado estourava a memória.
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
