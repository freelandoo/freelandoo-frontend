import type { Metadata } from "next"
import { MovieDetailView } from "../../_components/movie-detail"

export const metadata: Metadata = { title: "Filme" }

// /eventos/filme/[id] — a ficha de um filme (Cinema, fatia E6). Cliente: vem
// direto do Railway, atrás da flag `eventos`.
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <MovieDetailView id={id} />
}
