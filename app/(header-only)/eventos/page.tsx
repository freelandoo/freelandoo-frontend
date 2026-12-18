import type { Metadata } from "next"
import { EventosPage } from "./_components/eventos-page"

// /eventos — a agenda de eventos da cidade (plataforma Eventos, fatia E2).
// A tela é cliente: a cidade vem do perfil ou do navegador.
export const metadata: Metadata = {
  title: "Eventos na sua cidade",
  description: "Shows, teatro, feiras, cinema, festivais e eventos gratuitos perto de você.",
}

export default function Page() {
  return <EventosPage />
}
