import type { Metadata } from "next"
import { EventDetailView } from "../_components/event-detail"

export const metadata: Metadata = { title: "Evento" }

// /eventos/[id] — a página de um evento (fatia E2). Cliente: o catálogo vem
// direto do Railway, atrás da flag `eventos`.
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <EventDetailView id={id} />
}
