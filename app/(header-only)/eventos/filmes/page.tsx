import type { Metadata } from "next"
import { MeusFilmesPage } from "../_components/meus-filmes"

// /eventos/filmes — quero ver / vi / favoritos (Cinema, fatia E6). Só a
// própria pessoa vê; precisa de login.
export const metadata: Metadata = { title: "Meus filmes" }

export default function Page() {
  return <MeusFilmesPage />
}
