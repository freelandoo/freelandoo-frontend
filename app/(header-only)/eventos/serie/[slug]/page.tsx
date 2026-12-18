import type { Metadata } from "next"
import { SeriesView } from "../../_components/series-view"

export const metadata: Metadata = { title: "Série de eventos" }

// /eventos/serie/[slug] — a série de um evento recorrente ("CCXP") e as edições
// dela ("CCXP 2026"…), fatia E4. Cliente: vem do Railway, atrás da flag `eventos`.
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  return <SeriesView slug={slug} />
}
