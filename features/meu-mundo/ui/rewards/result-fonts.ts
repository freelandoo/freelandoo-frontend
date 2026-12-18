// features/meu-mundo/ui/rewards/result-fonts.ts — a serifa de leitura da tela de resultado (10/12/2026).
// Cinzel (já no projeto) faz os letreiros em caixa alta; a Spectral faz nomes, números e a frase em itálico.
import { Spectral } from "next/font/google"

export const spectral = Spectral({ subsets: ["latin"], weight: ["500", "600", "700"], style: ["normal", "italic"], display: "swap" })
