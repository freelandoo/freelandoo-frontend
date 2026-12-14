import type { Metadata } from "next"
import { PreferenciasPage } from "../_components/preferencias"

// /eventos/preferencias — sugestões personalizadas e avisos de eventos
// (fatia E8): o que recebe pelo sino e o teto por dia.
export const metadata: Metadata = { title: "Sugestões e avisos de eventos" }

export default function Page() {
  return <PreferenciasPage />
}
