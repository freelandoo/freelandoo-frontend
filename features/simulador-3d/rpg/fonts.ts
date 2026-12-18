// Fontes do jogo (licença OFL, servidas pelo next/font): serifada nos títulos,
// níveis e cabeçalhos; semicondensada legível nos textos e valores.
import { Barlow_Semi_Condensed, Crimson_Pro } from "next/font/google"

export const rpgSerif = Crimson_Pro({ subsets: ["latin"], weight: ["600", "700"], style: ["normal", "italic"], variable: "--rpg-serif", display: "swap" })
export const rpgSans = Barlow_Semi_Condensed({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--rpg-sans", display: "swap" })

export const rpgFontVars = `${rpgSerif.variable} ${rpgSans.variable}`
