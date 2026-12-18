import type { Metadata } from "next"
import { MeusEventosPage } from "../_components/meus-eventos"

// /eventos/meus — o que a pessoa salvou, disse que vai, tem interesse ou
// disse que foi (fatia E3). Precisa de login; a lista vem do Railway.
export const metadata: Metadata = { title: "Meus eventos" }

export default function Page() {
  return <MeusEventosPage />
}
