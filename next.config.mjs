// F2.S1 — CSP em modo Report-Only: mapeia as fontes REAIS do app sem bloquear
// nada. Depois de ~1 semana sem violação legítima no console, vira
// Content-Security-Policy (enforce, F2.S2). Fontes mapeadas:
//   - backend Railway (fetch direto p/ upload grande + socket.io em /realtime)
//   - R2: pub-*.r2.dev (mídia pública) e *.r2.cloudflarestorage.com (PUT presigned)
//   - AdSense/GTM + Google OAuth (GIS)
//   - ⚠️ O STRIPE SAIU DAQUI (js.stripe.com no script-src/frame-src e
//     checkout.stripe.com no form-action). O Stripe.js NUNCA foi carregado
//     nesta aplicação — não há `loadStripe`, nem `@stripe/*` nas dependências,
//     nem uma tag de script apontando para lá: eram três permissões de graça,
//     sobrevivendo de um checkout que sempre foi por REDIRECIONAMENTO.
//     E o redirecionamento não precisa de CSP: `window.location.href` não é
//     submissão de formulário, então `form-action` nunca o governou — nem para
//     o Stripe, nem para a fatura do Asaas. Por isso nada foi posto no lugar.
//   - MediaPipe (wasm via jsdelivr + modelo via storage.googleapis.com)
//   - `wss:` genérico no connect-src: LiveKit ainda sem domínio fixo em prod
//     (env LIVEKIT_URL não setada) — ESTREITAR para o host real antes do enforce.
//   - brapi/CoinGecko/AwesomeAPI NÃO entram: são chamados server-side.
const BACKEND_PUBLIC = "https://freelandoo-backend-production.up.railway.app"
const R2_PUBLIC = "https://pub-3b9774a0af714847979058ea5677a840.r2.dev"

const cspReportOnly = [
  "default-src 'self'",
  // 'unsafe-inline' por causa dos scripts inline do próprio Next (sem nonce) e
  // do bootstrap do Consent Mode; 'wasm-unsafe-eval' pro MediaPipe.
  // 'unsafe-eval' só em dev (source maps do next dev).
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${process.env.NODE_ENV !== "production" ? " 'unsafe-eval'" : ""} https://pagead2.googlesyndication.com https://*.googlesyndication.com https://googleads.g.doubleclick.net https://www.googletagmanager.com https://accounts.google.com https://*.adtrafficquality.google https://vercel.live`,
  "style-src 'self' 'unsafe-inline'",
  // img-src largo (https:) de propósito: criativos do AdSense vêm de dezenas
  // de CDNs imprevisíveis. data:/blob: pros previews de upload e canvas.
  "img-src 'self' data: blob: https:",
  `media-src 'self' blob: ${R2_PUBLIC} https://*.r2.dev`,
  "font-src 'self' data:",
  `connect-src 'self' ${BACKEND_PUBLIC} wss://freelandoo-backend-production.up.railway.app https://*.r2.cloudflarestorage.com ${R2_PUBLIC} https://*.r2.dev https://cdn.jsdelivr.net https://storage.googleapis.com https://accounts.google.com https://pagead2.googlesyndication.com https://*.googlesyndication.com https://googleads.g.doubleclick.net https://*.adtrafficquality.google wss:`,
  "worker-src 'self' blob:",
  `frame-src https://accounts.google.com https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://www.google.com https://www.youtube-nocookie.com https://vercel.live https://gsrefrigeracao.tec.br https://hidrovap.com.br https://excelencia.tec.br https://xn--vivaarclimatizao-snb5e.com.br https://xn--rhclimatizao-dcb9c.com.br https://www.mfrefrigeracao.tec.br`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  // A4 (2026-11-14): o navegador manda as violações para o back, que guarda AGREGADO (diretiva,
  // origem bloqueada, caminho da página — sem query nem IP). Leitura em /administracao/csp. Com
  // ~1 semana de relatórios: fechar as fontes e trocar Report-Only por Content-Security-Policy.
  `report-uri ${BACKEND_PUBLIC}/csp-report`,
].join("; ")

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Ninguém embeda a Freelandoo em iframe (AdSense não exige o contrário).
  { key: "X-Frame-Options", value: "DENY" },
  // camera/microphone=(self): câmera in-browser (stories/bees/lives) roda no
  // próprio site; iframes de terceiros (ads) ficam sem acesso.
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(), payment=()" },
  { key: "Content-Security-Policy-Report-Only", value: cspReportOnly },
]

// ⚠️ A PRÉ-VISUALIZAÇÃO DO SITE PRONTO PRECISA SER ENQUADRÁVEL — pela PRÓPRIA
// origem, e por mais ninguém.
//
// O construtor mostra o site gerenciado dentro de um <iframe> (o tema tem barra
// fixa, botão flutuante e fundo de tela cheia, e cada um precisa de uma janela
// de verdade). Com o `X-Frame-Options: DENY` global, o navegador recusava o
// quadro e a tela do cliente ficava com o aviso cinza "a conexão foi recusada"
// — que parece site fora do ar, e não política de segurança.
//
// `SAMEORIGIN` (e `frame-ancestors 'self'`) mantém a proteção contra
// clickjacking de fora: quem pode enquadrar é o nosso próprio domínio. A rota
// só existe para o líder e desenha o site dele; enquadrada por terceiros não
// entregaria nada que o site público já não entregue, mas o padrão continua
// sendo negar — a exceção é UMA rota, declarada aqui e em nenhum outro lugar.
const previewHeaders = securityHeaders.map((h) =>
  h.key === "X-Frame-Options"
    ? { ...h, value: "SAMEORIGIN" }
    : h.key === "Content-Security-Policy-Report-Only"
      ? { ...h, value: cspReportOnly.replace("frame-ancestors 'none'", "frame-ancestors 'self'") }
      : h
)

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Fora do experimental desde o Next 16 (o log da Vercel avisou).
  enablePrerenderSourceMaps: false,
  async headers() {
    return [
      // ⚠️ TUDO, MENOS a pré-visualização. A exclusão é feita no PADRÃO (e não
      // por uma segunda regra que sobrescreveria a primeira) porque duas
      // entradas casando o mesmo caminho deixam a ordem decidir qual vale — e
      // essa ordem não está escrita em lugar nenhum. Aqui cada caminho casa
      // com exatamente uma regra.
      { source: "/:path((?!site-preview|(?:russamaisrussa|allineare)(?:/|$)).*)", headers: securityHeaders },
      { source: "/site-preview/:path*", headers: previewHeaders },
      // Sites externos aparecem em iframe na tela Site da comunidade (lib/external-sites.ts).
      { source: "/russamaisrussa", headers: previewHeaders },
      { source: "/russamaisrussa/:path*", headers: previewHeaders },
      { source: "/allineare", headers: previewHeaders },
      { source: "/allineare/:path*", headers: previewHeaders },
    ]
  },
  // Tree-shaking de barris grandes: framer-motion (29 arquivos) e date-fns não
  // são otimizados por padrão (lucide-react/@radix já são, mas listados por
  // garantia). Corta JS de import desnecessário no bundle.
  experimental: {
    optimizePackageImports: [
      "framer-motion",
      "date-fns",
      "lucide-react",
    ],
    // Mapas de código só servem para depurar; no build custam memória (medido 2026-12-15: o
    // pico caiu de 5,9 para 5,4 GB). O build da Vercel estourava os 8 GB.
    serverSourceMaps: false,
    turbopackSourceMaps: false,
    turbopackInputSourceMaps: false,
    // Sem o cache em disco do Turbopack no build: a Vercel restaura o de builds anteriores e,
    // desde 14/12, todo build com ele ficava 20+ min compilando até estourar os 8 GB.
    turbopackFileSystemCacheForBuild: false,
  },
  // Remove console.* do output de produção (exceto error) — menos JS no cliente
  // e menos ruído/custo de log em serverless.
  compiler: {
    removeConsole:
      process.env.NODE_ENV === "production" ? { exclude: ["error"] } : false,
  },
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 2678400, // 31 dias — derivadas otimizadas mudam pouco
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "*.r2.dev",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "pub-3b9774a0af714847979058ea5677a840.r2.dev",
        pathname: "/**",
      },
    ],
  },
  // A plataforma Fitness virou ESPORTES (2026-10-26): link antigo, PWA
  // instalado e post compartilhado continuam abrindo a tela certa.
  async redirects() {
    return [
      { source: "/fitness", destination: "/esportes", permanent: true },
      { source: "/fitness/:path*", destination: "/esportes/:path*", permanent: true },
      // Endereço com o nome novo da comunidade; as páginas continuam em /politica (links antigos valem).
      { source: "/brasil-de-todos", destination: "/politica", permanent: false },
      { source: "/brasil-de-todos/:path*", destination: "/politica/:path*", permanent: false },
      // GS, Hidrovap e Excelência ganharam domínio próprio (2026-11-12): os projetos da Vercel
      // deixaram de ter basePath, então o caminho antigo só redireciona.
      { source: "/gs", destination: "https://gsrefrigeracao.tec.br", permanent: true },
      { source: "/gs/:path*", destination: "https://gsrefrigeracao.tec.br/:path*", permanent: true },
      { source: "/hidrovap", destination: "https://hidrovap.com.br", permanent: true },
      { source: "/hidrovap/:path*", destination: "https://hidrovap.com.br/:path*", permanent: true },
      { source: "/excelencia", destination: "https://excelencia.tec.br", permanent: true },
      { source: "/excelencia/:path*", destination: "https://excelencia.tec.br/:path*", permanent: true },
      // VivaAr no domínio próprio vivaarclimatização.com.br (2026-11-12): o projeto deixou de ter basePath.
      { source: "/vivaar", destination: "https://xn--vivaarclimatizao-snb5e.com.br", permanent: true },
      { source: "/vivaar/:path*", destination: "https://xn--vivaarclimatizao-snb5e.com.br/:path*", permanent: true },
      // RH no domínio próprio rhclimatização.com.br (2026-11-13): o projeto deixou de ter basePath.
      { source: "/rh", destination: "https://xn--rhclimatizao-dcb9c.com.br", permanent: true },
      { source: "/rh/:path*", destination: "https://xn--rhclimatizao-dcb9c.com.br/:path*", permanent: true },
      // MF Refrigeração no domínio próprio www.mfrefrigeracao.tec.br: o caminho antigo só redireciona. O site
      // é o projeto próprio mf-refrigeracao na Vercel (16/12), que também atende o domínio sem www.
      { source: "/mf", destination: "https://www.mfrefrigeracao.tec.br", permanent: true },
      { source: "/mf/:path*", destination: "https://www.mfrefrigeracao.tec.br/:path*", permanent: true },
    ]
  },
  async rewrites() {
    const backend =
      process.env.BACKEND_API_URL?.trim() ||
      "https://freelandoo-backend-production.up.railway.app"
    // Meu Mundo 3D é outro app (pasta mundo/, basePath /meu-mundo), publicado à parte para não
    // pesar no build daqui. Em afterFiles de propósito: os arquivos de public/meu-mundo/* (modelos,
    // texturas, sons) continuam saindo daqui; só páginas e /meu-mundo/_next vão para a zona.
    // Mesmo domínio, então login, chat e /api/* seguem iguais. Sem a env, /meu-mundo/admin dá 404.
    const meuMundo = process.env.MEU_MUNDO_ORIGIN?.trim().replace(/\/$/, "")
    const meuMundoRewrites = meuMundo
      ? [
          { source: "/meu-mundo", destination: `${meuMundo}/meu-mundo` },
          { source: "/meu-mundo/:path*", destination: `${meuMundo}/meu-mundo/:path*` },
        ]
      : []
    // Política é outro app (pasta politica/, rotas /politica/*, arquivos do Next em /politica-static),
    // publicado à parte para não pesar no build daqui (separação PF6). Desde a PF11 as páginas moram
    // só na zona (politica/app/politica/*): sem a env, /politica dá 404 aqui. Voltar atrás = git revert
    // do commit da PF11.
    const politica = process.env.POLITICA_ORIGIN?.trim().replace(/\/$/, "")
    const politicaRewrites = politica
      ? [
          { source: "/politica", destination: `${politica}/politica` },
          { source: "/politica/:path*", destination: `${politica}/politica/:path*` },
          { source: "/politica-static/:path*", destination: `${politica}/politica-static/:path*` },
        ]
      : []
    // Esportes (Fitness + academias) é outro app (pasta esportes/, rotas /esportes, /academias e
    // /academia com o endereço de hoje, arquivos do Next em /esportes-static), publicado à parte
    // pelo mesmo motivo e do mesmo jeito da Política (separação PF7). Desde a PF11 as páginas moram só
    // na zona (esportes/app/*): sem a env essas rotas dão 404 aqui.
    const esportes = process.env.ESPORTES_ORIGIN?.trim().replace(/\/$/, "")
    const esportesRewrites = esportes
      ? ["esportes", "academias", "academia"].flatMap((r) => [
          { source: `/${r}`, destination: `${esportes}/${r}` },
          { source: `/${r}/:path*`, destination: `${esportes}/${r}/:path*` },
        ]).concat([{ source: "/esportes-static/:path*", destination: `${esportes}/esportes-static/:path*` }])
      : []
    return {
      beforeFiles: [...politicaRewrites, ...esportesRewrites],
      afterFiles: [
        ...meuMundoRewrites,
        { source: "/api/:path*", destination: `${backend.replace(/\/$/, "")}/:path*` },
        // Deck de investidores: HTML estatico em public/, servido em URL limpa.
        // Fica fora do chrome da plataforma de proposito (e um documento, nao uma tela).
        { source: "/investidores", destination: "/investidores.html" },
        // A Russa Mais Russa: plataforma com banco próprio (livros, contas), roda no Railway
        // (serviço russamaisrussa, basePath /russamaisrussa) porque o token da Vercel não cria projeto.
        { source: "/russamaisrussa", destination: "https://russamaisrussa-production.up.railway.app/russamaisrussa" },
        { source: "/russamaisrussa/:path*", destination: "https://russamaisrussa-production.up.railway.app/russamaisrussa/:path*" },
        // Allineare Odontologia (SITES/allineare-odontologia): site 3D com API própria (avaliações,
        // busca; agendamento só pelo WhatsApp, sem formulário), serviço allineare-odontologia no Railway com basePath /allineare,
        // até a clínica ter domínio (aí vira 308, como GS/RH/VivaAr). Em pré-lançamento: noindex.
        // A Vercel guarda a resposta do rewrite pelo s-maxage do Cache-Control (Vercel-CDN-Cache-Control
        // da origem é ignorado). O site usa revalidate 60 no layout: s-maxage=60; sem ele era 1 ano.
        { source: "/allineare", destination: "https://allineare-odontologia-production.up.railway.app/allineare" },
        { source: "/allineare/:path*", destination: "https://allineare-odontologia-production.up.railway.app/allineare/:path*" },
        // Projeto Trancoso: pitch estático da Tenka em public/trancoso (SITES/trancoso-tenka, tools/publicar.sh).
        { source: "/trancoso", destination: "/trancoso/index.html" },
        // Manual interno da Freelandoo (receita, comunidades e features): HTML estático em public/manual, noindex.
        { source: "/manual", destination: "/manual/index.html" },
      ],
    }
  },
}

export default nextConfig
