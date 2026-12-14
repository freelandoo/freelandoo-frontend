import type { Metadata } from "next"
import { MeusCadastrosPage } from "../_components/cadastros"

// /eventos/cadastros — os eventos que a pessoa cadastrou e a situação (fatia E7).
export const metadata: Metadata = { title: "Meus cadastros" }

export default function Page() {
  return <MeusCadastrosPage />
}
