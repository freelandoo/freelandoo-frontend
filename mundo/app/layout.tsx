// Raiz da zona do Meu Mundo (ver mundo/next.config.mjs). O jogo ocupa a tela inteira.
//
// Mesmos provedores do layout raiz do site, MENOS o chrome da plataforma (dock, gate de CPF,
// cookies, PWA): ele ficaria por cima dos controles do jogo. O PlatformChromeProvider fica para
// quem chama SuppressPlatformChrome. `viewportFit: cover` libera as áreas seguras no celular.
import type React from "react"
import type { Metadata, Viewport } from "next"
import { Geist, Geist_Mono, Anton, Caveat } from "next/font/google"
import localFont from "next/font/local"
import { PlatformChromeProvider } from "@/components/layout/platform-chrome"
import { I18nProvider } from "@/components/i18n/I18nProvider"
import { ConsentProvider } from "@/components/consent/ConsentProvider"
import { FeatureFlagsProvider } from "@/components/feature-flags/FeatureFlagsProvider"
import { UserFeaturesProvider } from "@/components/feature-flags/UserFeaturesProvider"
import "./game.css"

const geistSans = Geist({ subsets: ["latin"], variable: "--font-geist-sans" })
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" })
const anton = Anton({ subsets: ["latin"], weight: "400", variable: "--font-anton", display: "swap" })
const archivo = localFont({ src: "../../lib/fonts/Archivo-latin.woff2", weight: "100 900", variable: "--font-archivo", display: "swap", fallback: ["Arial", "sans-serif"] })
const caveat = Caveat({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-caveat", display: "swap" })

export const metadata: Metadata = {
  metadataBase: new URL("https://www.freelandoo.com.br"),
  title: "Falling Tails — Blood & Sun",
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#A8D4F2",
}

export default function MeuMundoRootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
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
                <PlatformChromeProvider>{children}</PlatformChromeProvider>
              </ConsentProvider>
            </UserFeaturesProvider>
          </FeatureFlagsProvider>
        </I18nProvider>
      </body>
    </html>
  )
}
