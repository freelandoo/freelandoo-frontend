// Raiz da zona da Política (ver politica/next.config.mjs).
//
// Mesmos provedores e o MESMO chrome do layout raiz do site (dock, gates, cookies, toaster): a
// Política é uma página da plataforma, não um jogo de tela cheia como a zona mundo/. Peça global
// nova do site entra em components/layout/platform-chrome.tsx e chega aqui sozinha.
import type React from "react"
import type { Metadata, Viewport } from "next"
import Script from "next/script"
import { Geist, Geist_Mono, Anton, Caveat } from "next/font/google"
import localFont from "next/font/local"
import { PlatformChrome, PlatformChromeProvider } from "@/components/layout/platform-chrome"
import { I18nProvider } from "@/components/i18n/I18nProvider"
import { ConsentProvider } from "@/components/consent/ConsentProvider"
import { FeatureFlagsProvider } from "@/components/feature-flags/FeatureFlagsProvider"
import { UserFeaturesProvider } from "@/components/feature-flags/UserFeaturesProvider"
import "./politica.css"

const geistSans = Geist({ subsets: ["latin"], variable: "--font-geist-sans" })
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" })
const anton = Anton({ subsets: ["latin"], weight: "400", variable: "--font-anton", display: "swap" })
const archivo = localFont({ src: "../../lib/fonts/Archivo-latin.woff2", weight: "100 900", variable: "--font-archivo", display: "swap", fallback: ["Arial", "sans-serif"] })
const caveat = Caveat({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-caveat", display: "swap" })

export const metadata: Metadata = {
  metadataBase: new URL("https://www.freelandoo.com.br"),
  applicationName: "Freelandoo",
  title: {
    default: "Brasil de Todos — Freelandoo",
    template: "%s | Freelandoo",
  },
  description: "Diferentes histórias. Um país em comum.",
  openGraph: {
    title: "Brasil de Todos — Freelandoo",
    description: "Diferentes histórias. Um país em comum.",
    url: "/politica",
    siteName: "Freelandoo",
    locale: "pt_BR",
    type: "website",
  },
  icons: {
    icon: [
      { url: "/icon.png", type: "image/png" },
      { url: "/favicon.ico" },
    ],
    apple: "/apple-icon.png",
  },
}

export const viewport: Viewport = {
  themeColor: "#FFC600",
}

// Como no layout raiz do site: nada de cookies()/headers() aqui (tornaria tudo dinâmico).
export default function PoliticaRootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="pt-BR"
      className={`dark ${geistSans.variable} ${geistMono.variable} ${anton.variable} ${archivo.variable} ${caveat.variable}`}
      suppressHydrationWarning
    >
      <body className="font-sans antialiased">
        <I18nProvider>
          <FeatureFlagsProvider>
            <UserFeaturesProvider>
              <ConsentProvider>
                <PlatformChromeProvider>
                  {children}
                  <PlatformChrome />
                </PlatformChromeProvider>
              </ConsentProvider>
            </UserFeaturesProvider>
          </FeatureFlagsProvider>
        </I18nProvider>
        {/* Google Consent Mode v2: mesmo estado padrão "denied" do layout raiz do site (LGPD). */}
        <Script id="google-consent-default" strategy="beforeInteractive">
          {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',wait_for_update:500});`}
        </Script>
      </body>
    </html>
  )
}
